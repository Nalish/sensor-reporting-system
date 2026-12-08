
import { mockSensorReadings } from "../mock/sensor-data.js";
import { SensorReading } from "./sensor-data.types.js";

export function getSensorReadings(): SensorReading[] {
  return mockSensorReadings;
}

export function getReadingsBySensor(
  sensorId: string
): SensorReading[] {
  return mockSensorReadings.filter(
    (reading) => reading.sensorId === sensorId
  );
}
