
import cron from "node-cron";
import { readFile } from "node:fs/promises";
import { generatePDFReport } from "../utils/generate-pdf.js";
import { sendReportEmail } from "../services/email.service.js";

// Generate and send the consolidated three-coldroom report
export async function runSensorReport() {
  console.log("Starting sensor report...");

  const recipient = process.env.REPORT_EMAIL;

  if (!recipient) {
    throw new Error("REPORT_EMAIL is not configured.");
  }

  // Generate PDF for all three coldrooms
  const filePath = await generatePDFReport();

  console.log("PDF generated:", filePath);

  // Read the generated PDF into a Buffer
  const pdfBuffer = await readFile(filePath);

  console.log("PDF loaded. Sending report email...");

  // Send the PDF to the configured recipient
  await sendReportEmail(recipient, pdfBuffer);

  console.log("Sensor report sent successfully.");
}

// Run the report every 15 minutes
export function startReportSchedule() {
  cron.schedule(
    "*/15 * * * *",
    async () => {
      try {
        await runSensorReport();
      } catch (error) {
        console.error("Scheduled report failed:", error);
      }
    },
    {
      timezone: "Africa/Nairobi",
    }
  );

  console.log("15-minute sensor report schedule started.");
}
