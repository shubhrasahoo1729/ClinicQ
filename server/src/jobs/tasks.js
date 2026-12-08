import Clinic from "../models/Clinic.js";
import Doctor from "../models/Doctor.js";
import Token from "../models/Token.js";
import { transitionToken } from "../services/queueService.js";
import { broadcastQueue } from "../services/realtime.js";
import { timeIST, todayIST } from "../utils/dates.js";

const MINUTE = 60 * 1000;

export const defaultNoShowMinutes = () =>
  Number(process.env.NO_SHOW_AFTER_MINUTES) || 10;

// A 404 or 409 means someone else got there first (for example, the doctor just clicked Start).
// That is fine, so we skip the token. Anything else is a real problem.
async function tryTransition(tokenId, toStatus, reason) {
  try {
    await transitionToken(tokenId, toStatus, { reason });
    return true;
  } catch (err) {
    if (err.status === 404 || err.status === 409) return false;
    throw err;
  }
}

/* ---------- 1. No-show sweeper ---------- */
// A patient was called, but never started within N minutes. Release them.
export async function sweepNoShows(
  now = new Date(),
  minutes = defaultNoShowMinutes(),
) {
  const cutoff = new Date(now.getTime() - minutes * MINUTE);
  const stale = await Token.find({
    status: "called",
    calledAt: { $lt: cutoff },
  }).select("_id");

  let marked = 0;
  for (const { _id } of stale) {
    if (await tryTransition(_id, "no_show", "timeout")) marked += 1;
  }
  return marked;
}

/* ---------- 2. End-of-day closer ---------- */
// After a clinic's closing time, close each doctor's queue once and end the leftover tokens.
export async function closeEndedDays(now = new Date()) {
  const date = todayIST(now);
  const time = timeIST(now);

  // 'HH:mm' text compares correctly, because every time has two digits
  const clinics = await Clinic.find({ closeTime: { $lte: time } }).select(
    "_id",
  );
  if (clinics.length === 0) return { doctors: 0, tokens: 0 };

  const doctors = await Doctor.find({
    clinic: { $in: clinics.map((c) => c._id) },
    autoClosedOn: { $ne: date },
  }).select("_id");

  let closed = 0;
  let ended = 0;

  for (const { _id } of doctors) {
    // Claim this doctor for today. If another copy of the server got there first, nothing matches.
    const before = await Doctor.findOneAndUpdate(
      { _id, autoClosedOn: { $ne: date } },
      { $set: { queueStatus: "closed", autoClosedOn: date } },
    );
    if (!before) continue;

    // Leave anyone who is with the doctor right now. End everyone else.
    const leftovers = await Token.find({
      doctor: _id,
      date,
      status: { $in: ["waiting", "called"] },
    }).select("_id status");

    for (const t of leftovers) {
      const toStatus = t.status === "waiting" ? "cancelled" : "no_show";
      if (await tryTransition(t._id, toStatus, "closing")) ended += 1;
    }

    if (before.queueStatus !== "closed" || leftovers.length > 0) {
      closed += 1;
      broadcastQueue(_id);
    }
  }

  return { doctors: closed, tokens: ended };
}

/* ---------- 3. Live refresh ---------- */
// An estimate changes with the clock only while a consultation is running,
// so those are the only queues worth re-sending.
export async function refreshLiveQueues(now = new Date()) {
  const doctorIds = await Token.distinct("doctor", {
    date: todayIST(now),
    status: "in_consultation",
  });

  await Promise.all(doctorIds.map((id) => broadcastQueue(id)));
  return doctorIds.length;
}
