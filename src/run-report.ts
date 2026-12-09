import "dotenv/config";
import { readFile } from "node:fs/promises";
import { generatePDFReport } from "./utils/generate-pdf.js";
import { sendReportEmail } from "./services/email.service.js";

async function runReport() {
  try {
    const recipient = process.env.REPORT_EMAIL;

    if (!recipient) {
      throw new Error("REPORT_EMAIL is not configured.");
    }

    console.log("Generating sensor report...");

    const filePath = await generatePDFReport();

    console.log("PDF generated:", filePath);

    const pdfBuffer = await readFile(filePath);

    console.log("Sending report email...");

    await sendReportEmail(recipient, pdfBuffer);

    console.log("REPORT PROCESS COMPLETED SUCCESSFULLY.");
  } catch (error) {
    console.error("Report process failed:", error);
    process.exitCode = 1;
  }
}

runReport();
