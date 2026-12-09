
import cron from "node-cron";
import { generatePDFReport } from "../utils/generate-pdf.js";
import { sendReportEmail } from "../services/email.service.js";

// Generate and send the consolidated three-coldroom report
export async function runSensorReport() {
  console.log("Starting sensor report...");

  // Generate PDF for all three coldrooms
  const filePath = await generatePDFReport();

  console.log("PDF generated:", filePath);

  // Send the PDF to the configured recipient
  await sendReportEmail(filePath);

  console.log("Sensor report sent successfully.");
}

// Run the report every three hours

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

