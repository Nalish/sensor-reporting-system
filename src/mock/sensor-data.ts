
import { SensorReading } from "../services/sensor-data.types.js";

export const mockSensorReadings: SensorReading[] = [
  {
    sensorId: "SENSOR-001",
    temperature: 24.5,
    unit: "°C",
    timestamp: new Date("2026-12-08T06:00:00"),
    status: "NORMAL"
  },
  {
    sensorId: "SENSOR-001",
    temperature: 25.2,
    unit: "°C",
    timestamp: new Date("2026-12-08T07:00:00"),
    status: "NORMAL"
  },
  {
    sensorId: "SENSOR-001",
    temperature: 26.8,
    unit: "°C",
    timestamp: new Date("2026-12-08T08:00:00"),
    status: "NORMAL"
  },
  {
    sensorId: "SENSOR-001",
    temperature: 28.4,
    unit: "°C",
    timestamp: new Date("2026-12-08T09:00:00"),
    status: "WARNING"
  },
  {
    sensorId: "SENSOR-001",
    temperature: 30.1,
    unit: "°C",
    timestamp: new Date("2026-12-08T10:00:00"),
    status: "CRITICAL"
  }
];
