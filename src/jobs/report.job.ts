
import cron from "node-cron";
import { generatePDFReport } from "../utils/generate-pdf.js";
import { sendSensorReportEmail } from "../services/email.service.js";

// Generate and send one sensor report
export async function runSensorReport() {
  console.log("Starting sensor report...");

  const sensorId = "SENSOR-001";

  const recipient = process.env.REPORT_RECIPIENT;

  if (!recipient) {
    throw new Error("REPORT_RECIPIENT environment variable is missing.");
  }

  // Generate PDF
  const filePath = await generatePDFReport(sensorId);

  console.log("PDF generated:", filePath);

  // Send PDF to client
  await sendSensorReportEmail(
    recipient,
    filePath,
    sensorId
  );

  console.log("Sensor report sent successfully.");
}

// Existing daily scheduler
export function startReportSchedule() {
  cron.schedule(
    "0 8 * * *",
    async () => {
      try {
        await runSensorReport();
      } catch (error) {
        console.error("Scheduled report failed:", error);
      }
    },
    {
      timezone: "Africa/Nairobi"
    }
  );

  console.log("Daily sensor report schedule started.");
}
