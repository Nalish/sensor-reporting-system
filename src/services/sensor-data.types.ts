
export interface SensorReading {
  sensorId: string;
  temperature: number;
  unit: string;
  timestamp: Date;
  status: "NORMAL" | "WARNING" | "CRITICAL";
}
