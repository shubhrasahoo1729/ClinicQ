import Clinic from "../models/Clinic.js";
import Token from "../models/Token.js";
import { todayIST } from "../utils/dates.js";
import { viewToken } from "../utils/tokenShapes.js";
import { getRecentDurations } from "./waitTimeService.js"; // NEW
import { consultStats, estimateWaitMinutes } from "./waitTime.js"; // NEW

const IN_PLAY = ["waiting", "called", "in_consultation"];

// Raw queue data for today (the same for everyone)
export async function getTodayQueue(doctor) {
  const date = todayIST();

  const [inPlay, completedToday, durations, clinic] = await Promise.all([
    Token.find({ doctor: doctor._id, date, status: { $in: IN_PLAY } }).sort({
      number: 1,
    }),
    Token.countDocuments({ doctor: doctor._id, date, status: "completed" }),
    getRecentDurations(doctor._id), // NEW
    doctor.clinic ? Clinic.findById(doctor.clinic).select("isActive") : null,
  ]);

  const current = inPlay.find((t) => t.status !== "waiting") || null;
  const waiting = inPlay.filter((t) => t.status === "waiting");
  const { avgMinutes, samples } = consultStats(
    durations,
    doctor.avgConsultMinutes,
  ); // NEW
  const clinicActive = doctor.clinic ? Boolean(clinic?.isActive) : undefined;

  return {
    date,
    current,
    waiting,
    completedToday,
    avgMinutes,
    samples,
    clinicActive,
  }; // NEW: avgMinutes, samples
}

// Shapes the raw data for one kind of viewer. The doctor must have `user` populated.
export function formatQueueView(
  doctor,
  data,
  { staff, userId = null },
  sentAt = Date.now(),
) {
  const view = { staff, userId };

  // NEW: how long until a patient with this many people ahead sees the doctor
  const estimate = (patientsAhead) =>
    estimateWaitMinutes({
      patientsAhead,
      avgMinutes: data.avgMinutes,
      current: data.current,
      now: sentAt,
    });

  return {
    sentAt,
    doctor: {
      id: doctor._id,
      name: doctor.user?.name,
      specialization: doctor.specialization,
      queueStatus: doctor.queueStatus,
      ...(data.clinicActive !== undefined && {
        clinicActive: data.clinicActive,
      }),
    },
    date: data.date,
    current: data.current ? viewToken(data.current, view) : null,
    waiting: data.waiting.map((t, index) => ({
      ...viewToken(t, view),
      patientsAhead: index,
      estimatedWaitMinutes: estimate(index), // NEW
    })),
    waitingCount: data.waiting.length,
    completedToday: data.completedToday,
    avgConsultMinutes: Math.round(data.avgMinutes), // NEW
    estimateSamples: data.samples, // NEW
  };
}

// Convenience: load, then shape, for one viewer
export async function buildQueueView(doctor, view) {
  const sentAt = Date.now();
  if (!doctor.populated("user")) await doctor.populate("user", "name");
  const data = await getTodayQueue(doctor);
  return formatQueueView(doctor, data, view, sentAt);
}
