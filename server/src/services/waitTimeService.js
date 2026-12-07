import Token from "../models/Token.js";
import { SAMPLE_SIZE } from "./waitTime.js";

const HISTORY_DAYS = 14;

// Durations (in minutes) of this doctor's most recent completed consultations, newest first
export async function getRecentDurations(doctorId) {
  const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000);

  const tokens = await Token.find({
    doctor: doctorId,
    status: "completed",
    startedAt: { $exists: true },
    completedAt: { $gte: since },
  })
    .sort({ completedAt: -1 })
    .limit(SAMPLE_SIZE * 2) // fetch extra, because some will be thrown out as invalid
    .select("startedAt completedAt")
    .lean();

  return tokens.map((t) => (t.completedAt - t.startedAt) / 60000);
}
