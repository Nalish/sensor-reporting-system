
import { generatePDFReport } from "./utils/generate-pdf";
import { sendReportEmail } from "./services/email.service.js";

async function runReport() {
  try {
    console.log("Generating sensor report...");

    const filePath = await generatePDFReport();

    console.log("PDF generated:", filePath);

    console.log("Sending report email...");

    await sendReportEmail(filePath);

    console.log("REPORT PROCESS COMPLETED SUCCESSFULLY.");
  } catch (error) {
    console.error("Report process failed:", error);
    process.exitCode = 1;
  }
}

runReport();
