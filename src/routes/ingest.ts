import { Router, json, Request, Response } from 'express';
import { pool } from '../db';

type Reading = {
  server_name: string;
  name: string;
  data: number;
  date_iso_8601: string;
};



const router = Router();

function extractReadings(body: any): Reading[] {
  const items = Array.isArray(body?.collection2_input1) ? body.collection2_input1 : [];
  const rows: Reading[] = [];

  for (const i of items) {
    const rawStr = String(i?.raw_data ?? '').trim();
    const data = Number(rawStr);
    // "+0300" -> "+03:00" so Date parsing is reliable everywhere
    const tsStr = String(i?.date_iso_8601 ?? '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    const ts = new Date(tsStr);

    if (!i?.server_name || !i?.name || rawStr === '' || !Number.isFinite(data) || isNaN(ts.getTime())) {
      continue; // skip bad rows rather than failing the whole batch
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

router.post('/ingest', json({ limit: '1mb' }), async (req: Request, res: Response) => {
  if (req.get('x-api-key') !== process.env.INGEST_KEY) {
    return res.sendStatus(401);
  }

  try {
    const rows = extractReadings(req.body);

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
    return res.status(200).json({ received, valid: rows.length, inserted });
  } catch (err) {
    console.error('INGEST ERROR', err);
    return res.sendStatus(500); // tells the gateway to retry
  }
});


// Keeps Render awake and lets a monitor check the app (skip if you already have one)
router.get('/health', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});


export default router;