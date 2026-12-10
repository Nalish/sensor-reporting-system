import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

import {
  getSensorReportData,
  COLDROOMS,
  type ColdroomSummary,
  type SensorReading,
} from "../services/sensor-data.service";

const TZ = "Africa/Nairobi";

// Acceptable range per cold room (°C). Adjust to the real limits.
const LIMITS: Record<string, { min: number; max: number }> = {
  Pharma: { min: 2, max: 8 },
  Pharma_Bulk: { min: 2, max: 8 },
  BCR_Animal_Health: { min: 2, max: 8 },
};
const DEFAULT_LIMITS = { min: 2, max: 8 };

const pretty = (s: string) => s.replace(/_/g, " ");
const num = (n: number | null, d = 2) => (n == null ? "-" : n.toFixed(d));
const dateStr = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
const timeStr = (d: Date | string) =>
  new Date(d).toLocaleTimeString("en-GB", { timeZone: TZ, hour12: false });
const stamp = (d: Date | string) => `${dateStr(d)} ${timeStr(d)}`;

const LEFT = 50;
const ROW_H = 18;
const HEADER_BG = "#1f3a5f";
const ZEBRA_BG = "#f3f6fa";
const BAD_BG = "#fdecea";

type Col = { label: string; width: number; align?: "left" | "center" | "right" };

export async function generatePDFReport(): Promise<string> {
  const endDate = new Date();
  const startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);

  const report = await getSensorReportData(startDate, endDate);
  const generatedAt = new Date(); // getSensorReportData doesn't return this field

  const reportsDirectory = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportsDirectory)) {
    fs.mkdirSync(reportsDirectory, { recursive: true });
  }

  const fileName = `sensor-report-${Date.now()}.pdf`;
  const filePath = path.join(reportsDirectory, fileName);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const stream = fs.createWriteStream(filePath);

    stream.on("finish", () => resolve(filePath));
    stream.on("error", reject);
    doc.on("error", reject);
    doc.pipe(stream);

    const bottomLimit = () => doc.page.height - doc.page.margins.bottom - 10;

    // ---- table helpers ----
    function drawRow(
      y: number,
      cols: Col[],
      cells: string[],
      opts: { header?: boolean; bg?: string; colors?: (string | undefined)[] } = {}
    ) {
      const totalWidth = cols.reduce((sum, c) => sum + c.width, 0);

      if (opts.header) {
        doc.rect(LEFT, y, totalWidth, ROW_H).fill(HEADER_BG);
      } else if (opts.bg) {
        doc.rect(LEFT, y, totalWidth, ROW_H).fill(opts.bg);
      }

      let x = LEFT;
      cols.forEach((col, i) => {
        const color = opts.header ? "#ffffff" : opts.colors?.[i] ?? "#222222";
        doc
          .fillColor(color)
          .font(opts.header ? "Helvetica-Bold" : "Helvetica")
          .fontSize(8.5)
          .text(cells[i] ?? "", x + 5, y + 5, {
            width: col.width - 10,
            align: col.align ?? "left",
            lineBreak: false,
            ellipsis: true,
          });
        x += col.width;
      });

      // thin bottom border
      doc
        .moveTo(LEFT, y + ROW_H)
        .lineTo(LEFT + totalWidth, y + ROW_H)
        .strokeColor("#d9dee5")
        .lineWidth(0.5)
        .stroke();

      doc.fillColor("#000000");
    }

    // Draws a full table, repeating the header on every new page.
    function drawTable(
      cols: Col[],
      rows: { cells: string[]; bg?: string; colors?: (string | undefined)[] }[]
    ) {
      let y = doc.y;

      if (y + ROW_H * 2 > bottomLimit()) {
        doc.addPage();
        y = doc.y;
      }
      drawRow(y, cols, cols.map((c) => c.label), { header: true });
      y += ROW_H;

      rows.forEach((row, idx) => {
        if (y + ROW_H > bottomLimit()) {
          doc.addPage();
          y = doc.page.margins.top;
          drawRow(y, cols, cols.map((c) => c.label), { header: true });
          y += ROW_H;
        }
        drawRow(y, cols, row.cells, {
          bg: row.bg ?? (idx % 2 === 1 ? ZEBRA_BG : undefined),
          colors: row.colors,
        });
        y += ROW_H;
      });

      doc.x = LEFT;
      doc.y = y + 8;
    }

    // ---- Title ----
    doc
      .font("Helvetica-Bold")
      .fontSize(20)
      .fillColor("#1f3a5f")
      .text("SENSOR MONITORING REPORT", { align: "center" });
    doc.moveDown(0.5);

    doc.font("Helvetica").fontSize(10).fillColor("#444444");
    doc.text(`Generated: ${stamp(generatedAt)} (Nairobi time)`);
    doc.text(`Reporting period: ${stamp(report.startDate)} to ${stamp(report.endDate)}`);
    doc.moveDown();

    // ---- Overview table ----
    doc.font("Helvetica-Bold").fontSize(14).fillColor("#000000").text("Overview");
    doc.moveDown(0.4);

    const overviewCols: Col[] = [
      { label: "Cold room", width: 115 },
      { label: "Readings", width: 55, align: "right" },
      { label: "Min °C", width: 50, align: "right" },
      { label: "Max °C", width: 50, align: "right" },
      { label: "Avg °C", width: 50, align: "right" },
      { label: "Latest °C", width: 55, align: "right" },
      { label: "Last reading", width: 120 },
    ];

    const summaries = COLDROOMS.map(
      (name) => report.summaries.find((s: ColdroomSummary) => s.coldroom === name)!
    );

    drawTable(
      overviewCols,
      summaries.map((s) => ({
        cells: [
          pretty(s.coldroom),
          String(s.total_readings),
          num(s.minimum_temperature),
          num(s.maximum_temperature),
          num(s.average_temperature),
          num(s.latest_temperature),
          s.latest_reading_time ? stamp(s.latest_reading_time) : "No data",
        ],
      }))
    );

    // ---- One table per cold room ----
    const readingCols: Col[] = [
      { label: "No.", width: 45, align: "center" },
      { label: "Date", width: 120 },
      { label: "Time", width: 120 },
      { label: "Temperature °C", width: 110, align: "right" },
      { label: "Status", width: 100, align: "center" },
    ];

    for (const summary of summaries) {
      const lim = LIMITS[summary.coldroom] ?? DEFAULT_LIMITS;
      const rows: SensorReading[] = report.readings.filter(
        (r: SensorReading) => r.coldroom === summary.coldroom
      );
      const outCount = rows.filter(
        (r) => r.temperature < lim.min || r.temperature > lim.max
      ).length;

      doc.addPage();

      doc
        .font("Helvetica-Bold")
        .fontSize(14)
        .fillColor("#1f3a5f")
        .text(pretty(summary.coldroom));
      doc.moveDown(0.2);

      doc.font("Helvetica").fontSize(9).fillColor("#444444");
      doc.text(
        `Readings: ${summary.total_readings}   |   Min: ${num(summary.minimum_temperature)} °C   |   ` +
          `Max: ${num(summary.maximum_temperature)} °C   |   Avg: ${num(summary.average_temperature)} °C`
      );
      doc.text(
        outCount === 0
          ? `All readings within ${lim.min} to ${lim.max} °C.`
          : `${outCount} reading(s) outside ${lim.min} to ${lim.max} °C.`
      );
      doc.moveDown(0.6);

      if (rows.length === 0) {
        doc
          .fillColor("#8a6d00")
          .fontSize(10)
          .text("No readings received in this period. Please check the sensor and gateway.");
        continue;
      }

      drawTable(
        readingCols,
        rows.map((r, i) => {
          const low = r.temperature < lim.min;
          const high = r.temperature > lim.max;
          const status = low ? "LOW" : high ? "HIGH" : "OK";
          const statusColor = low || high ? "#b00020" : "#1b7f3b";
          return {
            cells: [
              String(i + 1),
              dateStr(r.reading_time),
              timeStr(r.reading_time),
              r.temperature.toFixed(2),
              status,
            ],
            bg: low || high ? BAD_BG : undefined,
            colors: [undefined, undefined, undefined, undefined, statusColor],
          };
        })
      );
    }

    // ---- Footer note ----
    doc.font("Helvetica").fontSize(8).fillColor("#888888");
    doc.text("Generated automatically by Sensor Reporting System", LEFT, doc.y, {
      align: "center",
      width: doc.page.width - 100,
    });

    doc.end();
  });
}