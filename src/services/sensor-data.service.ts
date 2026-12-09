
import { pool } from "../db";

export const COLDROOMS = [
  "Pharma_Bulk",
  "BCR_Animal_Health",
  "Pharma",
] as const;

export interface SensorReading {
  id: string;
  coldroom: string;
  temperature: number;
  reading_time: Date;
  received_at: Date;
}

export interface ColdroomSummary {
  coldroom: string;
  total_readings: number;
  minimum_temperature: number | null;
  maximum_temperature: number | null;
  average_temperature: number | null;
  latest_temperature: number | null;
  latest_reading_time: Date | null;
}

export interface SensorReportData {
  reportGeneratedAt: any;
  startDate: Date;
  endDate: Date;
  summaries: ColdroomSummary[];
  readings: SensorReading[];
}

/**
 * Fetch sensor readings and summaries for the selected timeframe.
 * Uses the gateway reading timestamp (date_iso_8601).
 */
export async function getSensorReportData(
  startDate: Date,
  endDate: Date
): Promise<SensorReportData> {
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    startDate >= endDate
  ) {
    throw new Error("Invalid reporting timeframe.");
  }

  const readingsQuery = `
    SELECT
      id::text AS id,
      name AS coldroom,
      data AS temperature,
      date_iso_8601 AS reading_time,
      received_at
    FROM readings
    WHERE date_iso_8601 >= $1
      AND date_iso_8601 < $2
      AND name = ANY($3::text[])
    ORDER BY name ASC, date_iso_8601 ASC;
  `;

  const summariesQuery = `
    SELECT
      name AS coldroom,
      COUNT(*)::int AS total_readings,
      ROUND(MIN(data)::numeric, 2)::float8 AS minimum_temperature,
      ROUND(MAX(data)::numeric, 2)::float8 AS maximum_temperature,
      ROUND(AVG(data)::numeric, 2)::float8 AS average_temperature,
      (
        ARRAY_AGG(data ORDER BY date_iso_8601 DESC)
      )[1] AS latest_temperature,
      MAX(date_iso_8601) AS latest_reading_time
    FROM readings
    WHERE date_iso_8601 >= $1
      AND date_iso_8601 < $2
      AND name = ANY($3::text[])
    GROUP BY name;
  `;

  const [readingsResult, summariesResult] = await Promise.all([
    pool.query(readingsQuery, [startDate, endDate, [...COLDROOMS]]),
    pool.query(summariesQuery, [startDate, endDate, [...COLDROOMS]]),
  ]);

  const summaryMap = new Map<string, ColdroomSummary>(
    summariesResult.rows.map((row) => [
      row.coldroom,
      {
        coldroom: row.coldroom,
        total_readings: Number(row.total_readings),
        minimum_temperature:
          row.minimum_temperature === null
            ? null
            : Number(row.minimum_temperature),
        maximum_temperature:
          row.maximum_temperature === null
            ? null
            : Number(row.maximum_temperature),
        average_temperature:
          row.average_temperature === null
            ? null
            : Number(row.average_temperature),
        latest_temperature:
          row.latest_temperature === null
            ? null
            : Number(row.latest_temperature),
        latest_reading_time: row.latest_reading_time,
      },
    ])
  );

  // Include all three coldrooms, even if one has no readings.
  const summaries = COLDROOMS.map(
    (coldroom) =>
      summaryMap.get(coldroom) ?? {
        coldroom,
        total_readings: 0,
        minimum_temperature: null,
        maximum_temperature: null,
        average_temperature: null,
        latest_temperature: null,
        latest_reading_time: null,
      }
  );

  const readings: SensorReading[] = readingsResult.rows.map((row) => ({
    id: row.id,
    coldroom: row.coldroom,
    temperature: Number(row.temperature),
    reading_time: row.reading_time,
    received_at: row.received_at,
  }));

 return {
  reportGeneratedAt: new Date(),
  startDate,
  endDate,
  summaries,
  readings,
};
}
