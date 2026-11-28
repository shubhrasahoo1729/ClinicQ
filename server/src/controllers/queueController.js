import Doctor from "../models/Doctor.js";
import Token from "../models/Token.js";
import {
  issueToken,
  callNext,
  getTodayQueue,
} from "../services/queueService.js";
import { todayIST } from "../utils/dates.js";
import { canManageDoctor } from "../utils/permissions.js";
import { staffToken, viewToken } from "../utils/tokenShapes.js";

export async function issueWalkIn(req, res) {
  const { doctorId, patientName, patientPhone } = req.body;

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    return res.status(404).json({ message: "Doctor not found" });
  }

  if (String(doctor.clinic) !== String(req.user.clinic)) {
    return res
      .status(403)
      .json({ message: "This doctor belongs to a different clinic" });
  }

  const { token, patientsAhead } = await issueToken({
    doctor,
    patientName,
    patientPhone,
    source: "walk_in",
  });

  res.status(201).json({
    message: "Token issued",
    token: {
      id: token._id,
      number: token.number,
      status: token.status,
      patientName: token.patientName,
      date: token.date,
      issuedAt: token.issuedAt,
    },
    patientsAhead,
  });
}

export async function joinQueue(req, res) {
  const doctor = await Doctor.findById(req.body.doctorId);
  if (!doctor) {
    return res.status(404).json({ message: "Doctor not found" });
  }

  const { token, patientsAhead } = await issueToken({
    doctor,
    patient: req.user._id,
    patientName: req.user.name,
    patientPhone: req.user.phone,
    source: "online",
  });

  res.status(201).json({
    message: "You are in the queue",
    token: {
      id: token._id,
      number: token.number,
      status: token.status,
      date: token.date,
      issuedAt: token.issuedAt,
    },
    patientsAhead,
  });
}

export async function getQueue(req, res) {
  const doctor = await Doctor.findById(req.params.doctorId).populate(
    "user",
    "name",
  );
  if (!doctor) {
    return res.status(404).json({ message: "Doctor not found" });
  }

  const staff = canManageDoctor(req.user, doctor);

  // Patients may look at any queue, but staff from other clinics (or other doctors) may not
  if (!staff && req.user.role !== "patient") {
    return res
      .status(403)
      .json({ message: "You do not have access to this queue" });
  }

  const { date, current, waiting, completedToday } =
    await getTodayQueue(doctor);
  const view = { staff, userId: req.user._id };

  res.json({
    doctor: {
      id: doctor._id,
      name: doctor.user?.name,
      specialization: doctor.specialization,
      queueStatus: doctor.queueStatus,
    },
    date,
    current: current ? viewToken(current, view) : null,
    waiting: waiting.map((t, index) => ({
      ...viewToken(t, view),
      patientsAhead: index,
    })),
    waitingCount: waiting.length,
    completedToday,
  });
}

export async function myTokens(req, res) {
  const date = todayIST();

  const tokens = await Token.find({
    patient: req.user._id,
    date,
    active: true,
  }).populate({
    path: "doctor",
    select: "user specialization",
    populate: { path: "user", select: "name" },
  });

  const result = await Promise.all(
    tokens.map(async (t) => {
      const doctorId = t.doctor._id;

      const patientsAhead =
        t.status === "waiting"
          ? await Token.countDocuments({
              doctor: doctorId,
              date,
              status: "waiting",
              number: { $lt: t.number },
            })
          : 0;

      const serving = await Token.findOne({
        doctor: doctorId,
        date,
        status: { $in: ["called", "in_consultation"] },
      }).select("number");

      return {
        id: t._id,
        number: t.number,
        status: t.status,
        doctor: {
          id: doctorId,
          name: t.doctor.user?.name,
          specialization: t.doctor.specialization,
        },
        patientsAhead,
        nowServing: serving ? serving.number : null,
      };
    }),
  );

  res.json({ tokens: result });
}

export async function callNextPatient(req, res) {
  const doctor = await Doctor.findById(req.params.doctorId);
  if (!doctor) {
    return res.status(404).json({ message: "Doctor not found" });
  }

  // A doctor can only call patients from their own queue
  if (!canManageDoctor(req.user, doctor)) {
    return res.status(403).json({ message: "This is not your queue" });
  }

  const token = await callNext(doctor);

  res.json({
    message: `Now calling token ${token.number}`,
    token: staffToken(token),
  });
}
