
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

import { getSensorReadings } from "../services/sensor-data.service.js";
import { generateSensorReport } from "../services/report.service.js";

export function generatePDFReport(sensorId: string): Promise<string> {
  return new Promise((resolve, reject) => {

    const readings = getSensorReadings().filter(
      (reading) => reading.sensorId === sensorId
    );

    const report = generateSensorReport(sensorId);

    const reportsDirectory = path.join(process.cwd(), "reports");

    if (!fs.existsSync(reportsDirectory)) {
      fs.mkdirSync(reportsDirectory, { recursive: true });
    }

    const fileName = `${sensorId}-${Date.now()}.pdf`;
    const filePath = path.join(reportsDirectory, fileName);

    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);

    stream.on("finish", () => resolve(filePath));
    stream.on("error", reject);

    doc.pipe(stream);

    // Report heading
    doc
      .fontSize(22)
      .text("SENSOR MONITORING REPORT", { align: "center" });

    doc.moveDown();

    doc
      .fontSize(11)
      .text(`Sensor ID: ${report.sensorId}`);

    doc.text(`Generated: ${report.reportGeneratedAt.toLocaleString()}`);

    doc.text(`Reporting Period: ${
      readings[0].timestamp.toLocaleString()
    } - ${
      readings[readings.length - 1].timestamp.toLocaleString()
    }`);

    doc.moveDown();

    // Statistics
    doc.fontSize(15).text("Reading Summary");

    doc.moveDown(0.5);

    doc.fontSize(11);

    doc.text(`Total Readings: ${report.totalReadings}`);

    doc.text(
      `Minimum Temperature: ${report.minimumTemperature} ${report.unit}`
    );

    doc.text(
      `Maximum Temperature: ${report.maximumTemperature} ${report.unit}`
    );

    doc.text(
      `Average Temperature: ${report.averageTemperature} ${report.unit}`
    );

    doc.moveDown();

    // Status summary
    doc.fontSize(15).text("Sensor Status Summary");

    doc.moveDown(0.5);

    doc.fontSize(11);

    doc.text(`Normal Readings: ${report.normalReadings}`);
    doc.text(`Warning Readings: ${report.warningReadings}`);
    doc.text(`Critical Readings: ${report.criticalReadings}`);

    doc.moveDown();

    // Individual readings
    doc.fontSize(15).text("Individual Sensor Readings");

    doc.moveDown(0.5);

    doc.fontSize(10);

    doc.text("Timestamp", 50, doc.y, { continued: true });
    doc.text("Temperature", 230, doc.y, { continued: true });
    doc.text("Status", 390, doc.y);

    doc.moveDown(0.5);

    doc.moveTo(50, doc.y)
      .lineTo(550, doc.y)
      .stroke();

    doc.moveDown(0.5);

    readings.forEach((reading) => {
      doc.text(reading.timestamp.toLocaleString(), 50, doc.y, {
        continued: true
      });

      doc.text(`${reading.temperature} ${reading.unit}`, 230, doc.y, {
        continued: true
      });

      doc.text(reading.status, 390, doc.y);

      doc.moveDown(0.5);
    });

    // Footer
    doc.moveDown(2);

    doc
      .fontSize(9)
      .text("Generated automatically by Sensor Reporting System", {
        align: "center"
      });

    doc.end();
  });
}
