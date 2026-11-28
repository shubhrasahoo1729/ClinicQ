import Clinic from "../models/Clinic.js";
import Token from "../models/Token.js";
import { getNextSequence } from "./counterService.js";
import { todayIST, weekdayIST } from "../utils/dates.js";
import { HttpError } from "../utils/httpError.js";

const IN_PLAY = ["waiting", "called", "in_consultation"];
const BEING_SEEN = ["called", "in_consultation"];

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

  // Friendly check first, before we use up a token number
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
    // Two requests slipped past the check at the same instant: the database index stops the second one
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

  return { token, patientsAhead };
}

/* ---------- The state machine ---------- */

// For each target state: which states may it be reached from?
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

export async function transitionToken(tokenId, toStatus) {
  const changes = { status: toStatus };
  if (TIMESTAMP_FOR[toStatus]) changes[TIMESTAMP_FOR[toStatus]] = new Date();
  if (FINAL_STATES.includes(toStatus)) changes.active = false;

  // Compare-and-set: this only succeeds if the token is in an allowed state RIGHT NOW
  const token = await Token.findOneAndUpdate(
    { _id: tokenId, status: { $in: ALLOWED_FROM[toStatus] } },
    { $set: changes },
    { new: true },
  );

  if (!token) {
    const current = await Token.findById(tokenId);
    if (!current) throw new HttpError(404, "Token not found");
    throw new HttpError(
      409,
      `Cannot move a token from "${current.status}" to "${toStatus}"`,
    );
  }

  return token;
}

/* ---------- Doctor: call the next patient ---------- */

export async function callNext(doctor) {
  if (doctor.queueStatus !== "open") {
    throw new HttpError(409, "Open your queue before calling patients");
  }

  const date = todayIST();

  // One patient at a time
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

  // Take the lowest-numbered waiting token and mark it called, in one atomic step
  const token = await Token.findOneAndUpdate(
    { doctor: doctor._id, date, status: "waiting" },
    { $set: { status: "called", calledAt: new Date() } },
    { sort: { number: 1 }, new: true },
  );

  if (!token) throw new HttpError(404, "No patients are waiting");
  return token;
}

/* ---------- Reading the queue ---------- */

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
