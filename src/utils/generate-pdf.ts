
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

import { getSensorReportData } from "../services/sensor-data.service";

export async function generatePDFReport(): Promise<string> {
const endDate = new Date();

const startDate = new Date(
  endDate.getTime() - 24 * 60 * 60 * 1000
);

const report = await getSensorReportData(startDate, endDate);

  const reportsDirectory = path.join(process.cwd(), "reports");

  if (!fs.existsSync(reportsDirectory)) {
    fs.mkdirSync(reportsDirectory, { recursive: true });
  }

  const fileName = `sensor-report-${Date.now()}.pdf`;
  const filePath = path.join(reportsDirectory, fileName);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 50,
      size: "A4",
    });

    const stream = fs.createWriteStream(filePath);

    stream.on("finish", () => resolve(filePath));
    stream.on("error", reject);

    doc.on("error", reject);

    doc.pipe(stream);

    // Report heading
    doc
      .fontSize(20)
      .text("SENSOR MONITORING REPORT", { align: "center" });

    doc.moveDown();

    doc.fontSize(10);
    doc.text(`Generated: ${report.reportGeneratedAt.toLocaleString()}`);
    doc.text(`Reporting Period: ${report.startDate.toLocaleString()} - ${report.endDate.toLocaleString()}`);

    doc.moveDown();

    // Coldroom summaries
    doc.fontSize(16).text("Coldroom Summary");
    doc.moveDown(0.5);

    for (const summary of report.summaries) {
      doc.fontSize(13).text(summary.coldroom);
      doc.moveDown(0.3);

      doc.fontSize(10);

      doc.text(`Total Readings: ${summary.total_readings}`);
      doc.text(`Minimum Temperature: ${summary.minimum_temperature ?? "N/A"} °C`);
      doc.text(`Maximum Temperature: ${summary.maximum_temperature ?? "N/A"} °C`);
      doc.text(`Average Temperature: ${summary.average_temperature ?? "N/A"} °C`);
      doc.text(`Latest Temperature: ${summary.latest_temperature ?? "N/A"} °C`);

      doc.text(
        `Latest Reading Time: ${
          summary.latest_reading_time
            ? new Date(summary.latest_reading_time).toLocaleString()
            : "N/A"
        }`
      );

      doc.moveDown();
    }

    // Individual readings
    doc.addPage();

    doc.fontSize(16).text("Individual Sensor Readings");
    doc.moveDown();

    doc.fontSize(9);

    for (const reading of report.readings) {
      if (doc.y > 740) {
        doc.addPage();
        doc.fontSize(9);
      }

      doc.text(
        `${reading.coldroom} | ${new Date(reading.reading_time).toLocaleString()} | ${reading.temperature.toFixed(2)} °C`
      );
    }

    // Footer
    doc.moveDown();

    doc
      .fontSize(9)
      .text("Generated automatically by Sensor Reporting System", {
        align: "center",
      });

    doc.end();
  });
}
