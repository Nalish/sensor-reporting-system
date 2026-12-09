import { pool } from "../db";
import { getSensorReportData } from "./sensor-data.service";
import {
  COLDROOMS,
  type ColdroomSummary,
  type SensorReading,
} from "./sensor-data.service.js";

const TZ = "Africa/Nairobi";
const OFFSET_MS = 3 * 60 * 60 * 1000; // Nairobi is UTC+3, no DST
const DAY_MS = 24 * 60 * 60 * 1000;
const EXPECTED_PER_DAY = 240; // one reading every ~6 minutes
const MAX_LISTED = 50; // max out-of-range rows listed in the email (CSV has all)

// Acceptable range per cold room (°C). Adjust to the real limits.
const LIMITS: Record<string, { min: number; max: number }> = {
  Pharma: { min: 2, max: 8 },
  Pharma_Bulk: { min: 2, max: 8 },
  BCR_Animal_Health: { min: 2, max: 8 },
};

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const pretty = (s: string) => s.replace(/_/g, " ");
const f = (n: number | null, d = 2) => (n == null ? "-" : n.toFixed(d));
const dayKey = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const stamp = (d: Date | string) =>
  `${dayKey(d)} ${new Date(d).toLocaleTimeString("en-GB", { timeZone: TZ, hour12: false })}`;

/** Calendar-month window in Nairobi time. No argument = previous month. */
export function monthWindow(month?: string) {
  let y: number, m: number; // m is 0-based
  if (month) {
    const [yy, mm] = month.split("-").map(Number);
    y = yy;
    m = mm - 1;
  } else {
    const n = new Date(Date.now() + OFFSET_MS);
    y = n.getUTCFullYear();
    m = n.getUTCMonth() - 1;
  }
  const start = new Date(Date.UTC(y, m, 1) - OFFSET_MS);
  const end = new Date(Date.UTC(y, m + 1, 1) - OFFSET_MS);
  const period = new Date(start.getTime() + OFFSET_MS).toISOString().slice(0, 7);
  return { start, end, period };
}

type Day = { day: string; count: number; avg: number | null; min: number | null; max: number | null; out: number };

function dailyBreakdown(rows: SensorReading[], start: Date, end: Date, lim: { min: number; max: number }): Day[] {
  const acc = new Map<string, { count: number; sum: number; min: number; max: number; out: number }>();
  for (const r of rows) {
    const k = dayKey(r.reading_time);
    const a = acc.get(k) ?? { count: 0, sum: 0, min: Infinity, max: -Infinity, out: 0 };
    a.count++;
    a.sum += r.temperature;
    a.min = Math.min(a.min, r.temperature);
    a.max = Math.max(a.max, r.temperature);
    if (r.temperature < lim.min || r.temperature > lim.max) a.out++;
    acc.set(k, a);
  }
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const days: Day[] = [];
  for (let i = 0; i < totalDays; i++) {
    const key = dayKey(new Date(start.getTime() + i * DAY_MS + 12 * 3600_000));
    const a = acc.get(key);
    days.push(
      a
        ? { day: key, count: a.count, avg: a.sum / a.count, min: a.min, max: a.max, out: a.out }
        : { day: key, count: 0, avg: null, min: null, max: null, out: 0 }
    );
  }
  return days;
}

function renderHtml(s: ColdroomSummary, rows: SensorReading[], period: string, start: Date, end: Date) {
  const lim = LIMITS[s.coldroom];
  const out = rows.filter((r) => r.temperature < lim.min || r.temperature > lim.max);
  const days = dailyBreakdown(rows, start, end, lim);
  const expected = days.length * EXPECTED_PER_DAY;
  const coverage = ((s.total_readings / expected) * 100).toFixed(1);
  const gapDays = days.filter((d) => d.count < EXPECTED_PER_DAY * 0.5).length;

  const banner =
    s.total_readings === 0
      ? `<p style="padding:10px;border-radius:6px;background:#fff3cd">No readings were received this month. Please check the sensor and gateway.</p>`
      : out.length === 0
      ? `<p style="padding:10px;border-radius:6px;background:#e8f5e9">All readings were within ${lim.min} to ${lim.max} °C.</p>`
      : `<p style="padding:10px;border-radius:6px;background:#fdecea">${out.length} of ${s.total_readings} readings were outside ${lim.min} to ${lim.max} °C.</p>`;

  const dayRows = days
    .map((d) => {
      const bad = d.out > 0 || d.count < EXPECTED_PER_DAY * 0.5;
      return `<tr${bad ? ' style="background:#fdecea"' : ""}><td>${d.day}</td><td>${d.count}</td><td>${f(d.avg)}</td><td>${f(d.min)}</td><td>${f(d.max)}</td><td>${d.out}</td></tr>`;
    })
    .join("");

  const listed = out
    .slice(0, MAX_LISTED)
    .map((r) => `<tr><td>${stamp(r.reading_time)}</td><td>${f(r.temperature)}</td></tr>`)
    .join("");

  return `<div style="font-family:Arial,sans-serif;max-width:680px">
  <h2>${esc(pretty(s.coldroom))}: Monthly Temperature Report</h2>
  <p>${period} (${stamp(start)} to ${stamp(end)}, Nairobi time)</p>
  ${banner}
  <table cellpadding="6" style="border-collapse:collapse;margin-bottom:16px">
    <tr><td>Readings</td><td><b>${s.total_readings}</b> (${coverage}% of expected)</td></tr>
    <tr><td>Days with large data gaps</td><td><b>${gapDays}</b></td></tr>
    <tr><td>Average</td><td><b>${f(s.average_temperature)} °C</b></td></tr>
    <tr><td>Minimum</td><td><b>${f(s.minimum_temperature)} °C</b></td></tr>
    <tr><td>Maximum</td><td><b>${f(s.maximum_temperature)} °C</b></td></tr>
  </table>
  <h3>Daily breakdown</h3>
  <table cellpadding="6" border="1" style="border-collapse:collapse;border-color:#ddd">
    <tr style="background:#f5f5f5"><th>Date</th><th>Readings</th><th>Avg °C</th><th>Min °C</th><th>Max °C</th><th>Out of range</th></tr>
    ${dayRows}
  </table>
  ${
    out.length
      ? `<h3>Out-of-range readings${out.length > MAX_LISTED ? ` (first ${MAX_LISTED} of ${out.length}; see the CSV for all)` : ""}</h3>
  <table cellpadding="6" border="1" style="border-collapse:collapse;border-color:#ddd">
    <tr style="background:#f5f5f5"><th>Time</th><th>°C</th></tr>${listed}</table>`
      : ""
  }
  <p style="color:#888;font-size:12px">Rows shaded red had out-of-range readings or under 50% of the expected readings.</p>
  </div>`;
}

function renderCsv(rows: SensorReading[], lim: { min: number; max: number }) {
  return [
    "reading_time_nairobi,temperature_c,status",
    ...rows.map(
      (r) =>
        `${stamp(r.reading_time)},${f(r.temperature)},${
          r.temperature < lim.min ? "LOW" : r.temperature > lim.max ? "HIGH" : "OK"
        }`
    ),
  ].join("\n");
}

async function sendEmail(to: string[], subject: string, html: string, csvName: string, csv: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to,
      subject,
      html,
      attachments: [{ filename: csvName, content: Buffer.from(csv).toString("base64") }],
    }),
  });
  if (!res.ok) throw new Error(`Email failed ${res.status}: ${await res.text()}`);
}

export async function runMonthlyReports(month?: string, force = false) {
  const to = (process.env.CLIENT_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (to.length === 0) throw new Error("CLIENT_EMAIL is not set");

  const { start, end, period } = monthWindow(month);
  const report = await getSensorReportData(start, end);
  const results: Record<string, string> = {};

  for (const coldroom of COLDROOMS) {
    try {
      if (!force) {
        const done = await pool.query(
          "SELECT 1 FROM report_log WHERE period = $1 AND name = $2",
          [period, coldroom]
        );
        if (done.rowCount) { results[coldroom] = "already sent"; continue; }
      }

      const summary = report.summaries.find((s) => s.coldroom === coldroom)!;
      const rows = report.readings.filter((r) => r.coldroom === coldroom);

      await sendEmail(
        to,
        `${pretty(coldroom)}: Monthly Temperature Report ${period}`,
        renderHtml(summary, rows, period, start, end),
        `${coldroom}_${period}.csv`,
        renderCsv(rows, LIMITS[coldroom])
      );

      await pool.query(
        "INSERT INTO report_log (period, name) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [period, coldroom]
      );
      results[coldroom] = "sent";
    } catch (err) {
      console.error("REPORT ERROR", coldroom, err);
      results[coldroom] = "failed"; // not logged, so a rerun retries only this room
    }
  }
  return { period, results };
}