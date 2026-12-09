
import path from "path";
import { emailTransporter } from "../config/email.js";

export async function sendReportEmail(pdfPath: string): Promise<void> {
  const recipient = process.env.REPORT_EMAIL;

  if (!recipient) {
    throw new Error("REPORT_EMAIL is not configured.");
  }

  await emailTransporter.sendMail({
    from: process.env.SMTP_USER,
    to: recipient,
    subject: "Sensor Monitoring Report - Three Coldrooms",
    text: `
Hello,

Please find attached the latest sensor monitoring report.

The report contains temperature readings and summaries for:

- Pharma_Bulk
- BCR_Animal_Health
- Pharma

The report was generated automatically by the Sensor Reporting System.

Regards,
Sensor Reporting System
    `,
    attachments: [
      {
        filename: path.basename(pdfPath),
        path: pdfPath,
        contentType: "application/pdf",
      },
    ],
  });

  console.log("Sensor report email sent successfully.");
}
