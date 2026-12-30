import Doctor from "../models/Doctor.js";
import Token from "../models/Token.js";
import { issueToken, callNext } from "../services/queueService.js";
import { buildQueueView, getTodayQueue } from "../services/queueSnapshot.js";
import { estimateWaitMinutes } from "../services/waitTime.js";
import { todayIST } from "../utils/dates.js";
import { canManageDoctor } from "../utils/permissions.js";
import { staffToken } from "../utils/tokenShapes.js";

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
  const doctor = await Doctor.findById(req.params.doctorId);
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

  res.json(await buildQueueView(doctor, { staff, userId: req.user._id }));
}

export async function myTokens(req, res) {
  const date = todayIST();

  const tokens = await Token.find({
    patient: req.user._id,
    date,
    active: true,
  }).populate({
    path: "doctor",
    select: "user clinic specialization avgConsultMinutes queueStatus",
    populate: { path: "user", select: "name" },
  });

  const result = await Promise.all(
    tokens.map(async (t) => {
      const data = await getTodayQueue(t.doctor);
      const waiting = t.status === "waiting";

      const patientsAhead = waiting
        ? data.waiting.filter((w) => w.number < t.number).length
        : 0;

      return {
        id: t._id,
        number: t.number,
        status: t.status,
        doctor: {
          id: t.doctor._id,
          name: t.doctor.user?.name,
          specialization: t.doctor.specialization,
          queueStatus: t.doctor.queueStatus,
          ...(data.clinicActive !== undefined && {
            clinicActive: data.clinicActive,
          }),
        },
        patientsAhead,
        nowServing: data.current ? data.current.number : null,
        estimatedWaitMinutes: waiting
          ? estimateWaitMinutes({
              patientsAhead,
              avgMinutes: data.avgMinutes,
              current: data.current,
            })
          : null,
        estimateSamples: data.samples,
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
