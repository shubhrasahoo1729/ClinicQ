import cron from "node-cron";
import { closeEndedDays, refreshLiveQueues, sweepNoShows } from "./tasks.js";

let running = false;

const autoCloseEnabled = () => process.env.AUTO_CLOSE_ENABLED !== "false";

// One failing job must never stop the others, or crash the server
async function attempt(name, task, { log = true } = {}) {
  try {
    const result = await task();
    const changed =
      typeof result === "number"
        ? result > 0
        : Object.values(result).some((n) => n > 0);
    if (log && changed) console.log(`[jobs] ${name}:`, result);
  } catch (err) {
    console.error(`[jobs] ${name} failed:`, err.message);
  }
}

export async function runTick(now = new Date()) {
  if (running) return; // the previous run is still going, so skip this one instead of piling up
  running = true;

  try {
    await attempt("no-show sweeper", () => sweepNoShows(now));
    if (autoCloseEnabled())
      await attempt("end-of-day closer", () => closeEndedDays(now));
    await attempt("live refresh", () => refreshLiveQueues(now), { log: false }); // runs every minute, so stay quiet
  } finally {
    running = false;
  }
}

export function startJobs() {
  if (process.env.NODE_ENV === "test" || process.env.JOBS_ENABLED === "false") {
    console.log("Background jobs are off");
    return null;
  }

  const task = cron.schedule("* * * * *", () => runTick()); // every minute
  console.log(
    `Background jobs started (end-of-day closer ${autoCloseEnabled() ? "on" : "off"})`,
  );
  return task;
}
