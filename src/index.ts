import express from "express";
import ingestRouter from "./routes/ingest.js";
import { startReportSchedule } from "./jobs/report.job.js";

console.log("Sensor Reporting System is running...");

const app = express();
app.use(ingestRouter);

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));

// The monthly report will move to GitHub Actions, so the schedule only runs
// when explicitly enabled (leave this unset on Render).
if (process.env.ENABLE_CRON === "true") {
  startReportSchedule();
}