
import { emailTransporter } from "../config/email.js";
import fs from "fs";

export async function sendSensorReportEmail(
  recipient: string,
  pdfFilePath: string,
  sensorId: string
): Promise<void> {

  // Verify the Gmail SMTP connection
  await emailTransporter.verify();

  // Send the email with the PDF attached
  await emailTransporter.sendMail({
    from: process.env.SMTP_USER,
    to: recipient,
    subject: `Sensor Monitoring Report - ${sensorId}`,
    text: `
Hello,

Please find attached the latest sensor monitoring report.

Sensor ID: ${sensorId}

Regards,
Sensor Reporting System
    `,
    attachments: [
      {
        filename: `${sensorId}-report.pdf`,
        path: pdfFilePath,
        contentType: "application/pdf"
      }
    ]
  });

  console.log(`Report successfully sent to ${recipient}`);
}
