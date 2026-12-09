import { Router, json, Request, Response } from 'express';
import { pool } from '../db';

export interface Reading {
  device: string;
  name: string;
  value: number;
  ts: string; // ISO 8601
}

// Turns the gateway's JSON into rows. We don't know the real payload yet,
// so this returns nothing for now.
function extractReadings(_body: unknown): Reading[] {
  return [];
}

const router = Router();

// Keeps Render awake and lets a monitor check the app (skip if you already have one)
router.get('/health', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});

router.post('/ingest', json({ limit: '1mb' }), async (req: Request, res: Response) => {
  if (req.get('x-api-key') !== process.env.INGEST_KEY) {
    return res.sendStatus(401);
  }

  try {
    // Temporary: log the raw payload so we can see what the gateway sends
    console.log('PAYLOAD', JSON.stringify(req.body).slice(0, 4000));

    const rows = extractReadings(req.body);
    for (const r of rows) {
      await pool.query(
        `INSERT INTO readings (device, name, value, ts)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [r.device, r.name, r.value, r.ts]
      );
    }
    return res.status(200).json({ received: rows.length });
  } catch (err) {
    console.error('INGEST ERROR', err);
    return res.sendStatus(500); // tells the gateway to retry
  }
});

export default router;