
import {
  getSensorReportData,
  type SensorReportData,
} from "./sensor-data.service.js";

export interface SensorReport extends SensorReportData {
  reportGeneratedAt: Date;
}

/**
 * Generate a sensor report for a selected timeframe.
 *
 * Defaults to the previous 3 hours when no dates are supplied.
 */
export async function generateSensorReport(
  startDate?: Date,
  endDate?: Date
): Promise<SensorReport> {
  const reportEndDate = endDate ?? new Date();

  const reportStartDate =
    startDate ??
    new Date(reportEndDate.getTime() - 3 * 60 * 60 * 1000);

  const sensorData = await getSensorReportData(
    reportStartDate,
    reportEndDate
  );

  return {
    ...sensorData,
    reportGeneratedAt: new Date(),
  };
}
