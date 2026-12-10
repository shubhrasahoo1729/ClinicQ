import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Clinic from "../models/Clinic.js";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";

if (process.env.NODE_ENV === "production") {
  console.error("Demo data must not be created in production.");
  process.exit(1);
}

const PASSWORD = "Demo@12345";

async function run() {
  await connectDB();
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // Each helper finds the record first, so running the script twice creates nothing twice
  const ensureUser = async (data) =>
    (await User.findOne({ email: data.email })) ||
    User.create({ ...data, passwordHash });

  const ensureDoctor = async (user, clinic, profile) =>
    (await Doctor.findOne({ user: user._id })) ||
    Doctor.create({ user: user._id, clinic: clinic._id, ...profile });

  const clinic =
    (await Clinic.findOne({ name: "Demo Care Clinic" })) ||
    (await Clinic.create({
      name: "Demo Care Clinic",
      address: "12 Park Street, Kolkata",
      phone: "9830012345",
      openTime: "09:00",
      closeTime: "23:59",
    }));

  const doctor1 = await ensureUser({
    name: "Dr. Anita Sen",
    email: "doctor@clinicq.demo",
    role: "doctor",
    clinic: clinic._id,
  });
  const doctor2 = await ensureUser({
    name: "Dr. Rahul Verma",
    email: "doctor2@clinicq.demo",
    role: "doctor",
    clinic: clinic._id,
  });
  await ensureUser({
    name: "Rina Das",
    email: "reception@clinicq.demo",
    role: "receptionist",
    clinic: clinic._id,
  });

  // Working every day, so the demo works whichever day you run it
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  await ensureDoctor(doctor1, clinic, {
    specialization: "General Physician",
    workingDays: everyDay,
    startTime: "09:00",
    endTime: "17:00",
  });
  await ensureDoctor(doctor2, clinic, {
    specialization: "Pediatrician",
    workingDays: everyDay,
    startTime: "10:00",
    endTime: "16:00",
  });

  for (const n of [1, 2, 3]) {
    await ensureUser({
      name: `Demo Patient ${n}`,
      email: `patient${n}@clinicq.demo`,
      role: "patient",
    });
  }

  console.log(
    "\nDemo data is ready. Every account uses the password:",
    PASSWORD,
    "\n",
  );
  console.table([
    { role: "doctor", email: "doctor@clinicq.demo" },
    { role: "doctor", email: "doctor2@clinicq.demo" },
    { role: "receptionist", email: "reception@clinicq.demo" },
    { role: "patient", email: "patient1@clinicq.demo" },
    { role: "patient", email: "patient2@clinicq.demo" },
    { role: "patient", email: "patient3@clinicq.demo" },
  ]);
  console.log("The admin account comes from: npm run seed:admin\n");

  await mongoose.disconnect();
}

run();
