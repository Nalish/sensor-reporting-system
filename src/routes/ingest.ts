import { Router, json, Request, Response } from 'express';
import { pool } from '../db';
import { runMonthlyReports } from '../services/report.service';



const router = Router();

type Reading = {
  server_name: string;
  name: string;
  data: number;
  date_iso_8601: string;
};

function hexToText(hex: string): string {
  return /^([0-9a-fA-F]{2})+$/.test(hex)
    ? Buffer.from(hex, 'hex').toString('ascii').trim()
    : '';
}

function extractReadings(body: any): Reading[] {
  const items = Array.isArray(body?.collection2_input1) ? body.collection2_input1 : [];
  const rows: Reading[] = [];

  for (const i of items) {
    // Prefer the decoded `data` field; fall back to decoding the hex `raw_data`
    let valueStr = String(i?.data ?? '').trim();
    if (valueStr === '') valueStr = hexToText(String(i?.raw_data ?? ''));

    const data = Number(valueStr);
    const tsStr = String(i?.date_iso_8601 ?? '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    const ts = new Date(tsStr);

    if (!i?.server_name || !i?.name || valueStr === '' || !Number.isFinite(data) || isNaN(ts.getTime())) {
      console.warn('INGEST SKIPPED', JSON.stringify(i).slice(0, 300));
      continue;
    }

    rows.push({
      server_name: String(i.server_name),
      name: String(i.name),
      data,
      date_iso_8601: ts.toISOString(),
    });
  }
  return rows;
}

router.post("/reports/run", async (req: Request, res: Response) => {
  if (!process.env.REPORT_KEY || req.get("x-api-key") !== process.env.REPORT_KEY) {
    return res.sendStatus(401);
  }

  const month =
    typeof req.query.month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month)
      ? req.query.month
      : undefined;
  const force = req.query.force === "1";

  // wait=1: run now and return the results (for testing)
  if (req.query.wait === "1") {
    try {
      return res.json(await runMonthlyReports(month, force));
    } catch (err) {
      console.error("REPORT RUN ERROR", err);
      return res.sendStatus(500);
    }
  }

  // Default (used by the scheduler): reply immediately, work in the background
  res.status(202).json({ accepted: true });
  runMonthlyReports(month, force)
    .then((r) => console.log("REPORT RESULT", JSON.stringify(r)))
    .catch((err) => console.error("REPORT RUN ERROR", err));
});

router.post('/ingest', json({ limit: '1mb' }), async (req: Request, res: Response) => {
  const keyOk = !!process.env.INGEST_KEY && req.get('x-api-key') === process.env.INGEST_KEY;
  console.log('INGEST REQUEST', new Date().toISOString(), 'keyOk=', keyOk, 'ip=', req.ip);

  if (!keyOk) {
    return res.sendStatus(401);
  }

  try {
    const rows = extractReadings(req.body);
    console.log('INGEST BODY', JSON.stringify(req.body).slice(0, 500));

    let inserted = 0;
    if (rows.length > 0) {
      const result = await pool.query(
        `INSERT INTO readings (server_name, name, data, date_iso_8601)
         SELECT server_name, name, data, date_iso_8601
         FROM jsonb_to_recordset($1::jsonb) AS x(
           server_name text,
           name text,
           data double precision,
           date_iso_8601 timestamptz
         )
         ON CONFLICT (server_name, name, date_iso_8601) DO NOTHING`,
        [JSON.stringify(rows)]
      );
      inserted = result.rowCount ?? 0;
    }

    const received = Array.isArray(req.body?.collection2_input1) ? req.body.collection2_input1.length : 0;
    console.log('INGEST RESULT', { received, valid: rows.length, inserted });
    return res.status(200).json({ received, valid: rows.length, inserted });
  } catch (err) {
    console.error('INGEST ERROR', err);
    return res.sendStatus(500);
  }
});


// Keeps Render awake and lets a monitor check the app (skip if you already have one)
router.get('/health', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});


export default router;