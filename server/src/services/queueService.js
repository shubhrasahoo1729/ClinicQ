import Clinic from "../models/Clinic.js";
import Token from "../models/Token.js";
import { getNextSequence } from "./counterService.js";
import { broadcastQueue, notifyUser } from "./realtime.js"; // NEW
import { todayIST, weekdayIST } from "../utils/dates.js";
import { HttpError } from "../utils/httpError.js";

const BEING_SEEN = ["called", "in_consultation"];

// NEW: tell the queue watchers, and the token's owner, that this token changed
function announceChange(token) {
  broadcastQueue(token.doctor);
  notifyUser(token.patient, "token:updated", {
    id: token._id,
    number: token.number,
    status: token.status,
    doctorId: token.doctor,
    endReason: token.endReason ?? null,
  });
}

/* ---------- Issuing tokens ---------- */

export async function issueToken({
  doctor,
  patient = null,
  patientName,
  patientPhone,
  source,
}) {
  if (!doctor.workingDays.includes(weekdayIST())) {
    throw new HttpError(409, "This doctor does not work today");
  }

  const clinic = await Clinic.findById(doctor.clinic);
  if (!clinic || !clinic.isActive) {
    throw new HttpError(409, "This clinic is not active");
  }

  if (doctor.queueStatus === "closed") {
    throw new HttpError(409, "The queue is closed right now");
  }
  if (doctor.queueStatus === "paused") {
    throw new HttpError(409, "The queue is paused. Please try again shortly");
  }

  const date = todayIST();

  if (patient) {
    const existing = await Token.findOne({
      doctor: doctor._id,
      date,
      patient,
      active: true,
    });
    if (existing) {
      throw new HttpError(
        409,
        "You already have an active token with this doctor",
      );
    }
  }

  const number = await getNextSequence(`${doctor._id}:${date}`);

  let token;
  try {
    token = await Token.create({
      doctor: doctor._id,
      clinic: doctor.clinic,
      patient,
      patientName,
      patientPhone,
      date,
      number,
      source,
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.patient) {
      throw new HttpError(
        409,
        "You already have an active token with this doctor",
      );
    }
    throw err;
  }

  const patientsAhead = await Token.countDocuments({
    doctor: doctor._id,
    date,
    status: "waiting",
    number: { $lt: number },
  });

  broadcastQueue(doctor._id); // NEW

  return { token, patientsAhead };
}

/* ---------- The state machine ---------- */

const ALLOWED_FROM = {
  called: ["waiting"],
  in_consultation: ["called"],
  completed: ["in_consultation"],
  skipped: ["waiting"],
  cancelled: ["waiting"],
  no_show: ["called"],
};

const TIMESTAMP_FOR = {
  called: "calledAt",
  in_consultation: "startedAt",
  completed: "completedAt",
};

const FINAL_STATES = ["completed", "skipped", "cancelled", "no_show"];

export async function transitionToken(tokenId, toStatus, { reason } = {}) {
  const changes = { status: toStatus };
  if (TIMESTAMP_FOR[toStatus]) changes[TIMESTAMP_FOR[toStatus]] = new Date();
  if (FINAL_STATES.includes(toStatus)) changes.active = false;
  if (reason) changes.endReason = reason;

  const token = await Token.findOneAndUpdate(
    { _id: tokenId, status: { $in: ALLOWED_FROM[toStatus] } },
    { $set: changes },
    { returnDocument: "after" },
  );

  if (!token) {
    const current = await Token.findById(tokenId);
    if (!current) throw new HttpError(404, "Token not found");
    throw new HttpError(
      409,
      `Cannot move a token from "${current.status}" to "${toStatus}"`,
    );
  }

  announceChange(token); // NEW
  return token;
}

/* ---------- Doctor: call the next patient ---------- */

export async function callNext(doctor) {
  if (doctor.queueStatus !== "open") {
    throw new HttpError(409, "Open your queue before calling patients");
  }

  const date = todayIST();

  const busy = await Token.findOne({
    doctor: doctor._id,
    date,
    status: { $in: BEING_SEEN },
  });
  if (busy) {
    throw new HttpError(
      409,
      "Finish or mark no-show for the current patient first",
    );
  }

  const token = await Token.findOneAndUpdate(
    { doctor: doctor._id, date, status: "waiting" },
    { $set: { status: "called", calledAt: new Date() } },
    { sort: { number: 1 }, returnDocument: "after" },
  );

  if (!token) throw new HttpError(404, "No patients are waiting");

  announceChange(token); // NEW
  notifyUser(token.patient, "token:called", {
    // NEW: a dedicated event the patient's phone can use for an alert or sound
    id: token._id,
    number: token.number,
    doctorId: token.doctor,
  });

  return token;
}
