
import cron from "node-cron";
import { generatePDFReport } from "../utils/generate-pdf.js";
import { sendSensorReportEmail } from "../services/email.service.js";

export function startReportSchedule() {

  // Run every day at 8:00 AM
  cron.schedule(
    "0 8 * * *",
    async () => {
      console.log("Starting scheduled sensor report...");

      try {
        const sensorId = "SENSOR-001";

        // Generate PDF
        const filePath = await generatePDFReport(sensorId);

        console.log("PDF generated:", filePath);

        // Email PDF to client
        await sendSensorReportEmail(
          process.env.REPORT_RECIPIENT!,
          filePath,
          sensorId
        );

        console.log("Scheduled report sent successfully.");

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
