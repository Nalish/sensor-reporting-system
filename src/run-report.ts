
import "dotenv/config";
import { runSensorReport } from "./jobs/report.job.js";

async function main() {
  try {
    await runSensorReport();
  } catch (error) {
    console.error("Sensor report execution failed:", error);
    process.exitCode = 1;
  }
}

main();
