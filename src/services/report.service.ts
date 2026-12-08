
import { getSensorReadings } from "./sensor-data.service.js";

export interface SensorReport {
  sensorId: string;
  totalReadings: number;
  minimumTemperature: number;
  maximumTemperature: number;
  averageTemperature: number;
  normalReadings: number;
  warningReadings: number;
  criticalReadings: number;
  unit: string;
  reportGeneratedAt: Date;
}

export function generateSensorReport(
  sensorId: string
): SensorReport {

  const readings = getSensorReadings().filter(
    (reading) => reading.sensorId === sensorId
  );

  if (readings.length === 0) {
    throw new Error(`No readings found for sensor ${sensorId}`);
  }

  const temperatures = readings.map(
    (reading) => reading.temperature
  );

  const total = temperatures.reduce(
    (sum, temperature) => sum + temperature,
    0
  );

  return {
    sensorId,

    totalReadings: readings.length,

    minimumTemperature: Math.min(...temperatures),

    maximumTemperature: Math.max(...temperatures),

    averageTemperature: Number(
      (total / temperatures.length).toFixed(2)
    ),

    normalReadings: readings.filter(
      (reading) => reading.status === "NORMAL"
    ).length,

    warningReadings: readings.filter(
      (reading) => reading.status === "WARNING"
    ).length,

    criticalReadings: readings.filter(
      (reading) => reading.status === "CRITICAL"
    ).length,

    unit: readings[0].unit,

    reportGeneratedAt: new Date()
  };
}
