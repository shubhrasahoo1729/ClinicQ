import Token from "../models/Token.js";
import { todayIST } from "../utils/dates.js";
import { viewToken } from "../utils/tokenShapes.js";

const IN_PLAY = ["waiting", "called", "in_consultation"];

// Raw queue data for today (the same for everyone)
export async function getTodayQueue(doctor) {
  const date = todayIST();

  const [inPlay, completedToday] = await Promise.all([
    Token.find({ doctor: doctor._id, date, status: { $in: IN_PLAY } }).sort({
      number: 1,
    }),
    Token.countDocuments({ doctor: doctor._id, date, status: "completed" }),
  ]);

  const current = inPlay.find((t) => t.status !== "waiting") || null;
  const waiting = inPlay.filter((t) => t.status === "waiting");

  return { date, current, waiting, completedToday };
}

// Shapes the raw data for one kind of viewer. The doctor must have `user` populated.
export function formatQueueView(
  doctor,
  data,
  { staff, userId = null },
  sentAt = Date.now(),
) {
  const view = { staff, userId };

  return {
    sentAt,
    doctor: {
      id: doctor._id,
      name: doctor.user?.name,
      specialization: doctor.specialization,
      queueStatus: doctor.queueStatus,
    },
    date: data.date,
    current: data.current ? viewToken(data.current, view) : null,
    waiting: data.waiting.map((t, index) => ({
      ...viewToken(t, view),
      patientsAhead: index,
    })),
    waitingCount: data.waiting.length,
    completedToday: data.completedToday,
  };
}

// Convenience: load, then shape, for one viewer
export async function buildQueueView(doctor, view) {
  const sentAt = Date.now();
  if (!doctor.populated("user")) await doctor.populate("user", "name");
  const data = await getTodayQueue(doctor);
  return formatQueueView(doctor, data, view, sentAt);
}
