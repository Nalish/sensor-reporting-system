
import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendReportEmail(
  recipient: string,
  pdfBuffer: Buffer
) {
  try {
    const { data, error } = await resend.emails.send({
      from: "Sensor Reports <onboarding@resend.dev>",
      to: recipient,
      subject: "Daily Coldroom Sensor Report",
      html: `
        <h2>Coldroom Sensor Report</h2>
        <p>Hello,</p>
        <p>Please find attached the latest consolidated coldroom sensor report.</p>
        <p>Regards,<br>Sensor Reporting System</p>
      `,
      attachments: [
        {
          filename: "coldroom-report.pdf",
          content: pdfBuffer.toString("base64"),
        },
      ],
    });

    if (error) {
      console.error("Resend email error:", error);
      throw new Error(error.message);
    }

    console.log("Email sent successfully:", data?.id);

    return data;
  } catch (error) {
    console.error("Failed to send report email:", error);
    throw error;
  }
}
