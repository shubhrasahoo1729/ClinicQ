import Doctor from "../models/Doctor.js";
import { getTodayQueue, formatQueueView } from "./queueSnapshot.js";

let io = null;

export function setIO(instance) {
  io = instance;
}

// One place that defines room names, so they can never be mistyped
export const rooms = {
  staff: (doctorId) => `doctor:${doctorId}:staff`,
  public: (doctorId) => `doctor:${doctorId}:public`,
  user: (userId) => `user:${userId}`,
};

// Tell everyone watching this doctor's queue that something changed
export async function broadcastQueue(doctorId) {
  if (!io) return;

  try {
    const sentAt = Date.now();
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return;

    await doctor.populate("user", "name");
    const data = await getTodayQueue(doctor);

    const id = String(doctor._id);
    io.to(rooms.staff(id)).emit(
      "queue:updated",
      formatQueueView(doctor, data, { staff: true }, sentAt),
    );
    io.to(rooms.public(id)).emit(
      "queue:updated",
      formatQueueView(doctor, data, { staff: false }, sentAt),
    );
  } catch (err) {
    // A failed broadcast must never break the request that caused it
    console.error("Broadcast failed:", err.message);
  }
}

// Tell one specific user something about their own token
export function notifyUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(rooms.user(userId)).emit(event, payload);
}
