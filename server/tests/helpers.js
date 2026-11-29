import "dotenv/config"; // must stay first: loads JWT_SECRET and MONGO_URI
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import { connectDB } from "../src/config/db.js";
import Clinic from "../src/models/Clinic.js";
import Doctor from "../src/models/Doctor.js";
import User from "../src/models/User.js";

export const TEST_PASSWORD = "Test@1234";

// Low "cost" (4 instead of 10) makes hashing fast, which is fine for tests
const passwordHash = bcrypt.hashSync(TEST_PASSWORD, 4);
let userCount = 0;

/* ---------- Database ---------- */

export async function setupDb() {
  await connectDB();
  // Make sure every index (including the unique ones) exists before tests run
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function resetDb() {
  // Safety lock: never wipe anything except the test database
  if (mongoose.connection.name !== "clinicq_test") {
    throw new Error(
      `Refusing to wipe "${mongoose.connection.name}". Tests must use clinicq_test.`,
    );
  }
  await Promise.all(
    Object.values(mongoose.models).map((m) => m.deleteMany({})),
  );
}

export async function closeDb() {
  await mongoose.disconnect();
}

/* ---------- Test data ---------- */

export async function makeUser(role, extra = {}) {
  userCount += 1;
  return User.create({
    name: `${role} ${userCount}`,
    email: `${role}${userCount}@test.com`,
    passwordHash,
    role,
    ...extra,
  });
}

// A clinic with one open doctor and one receptionist. Call it twice to get two separate clinics.
export async function seedClinic({
  queueStatus = "open",
  workingDays = [0, 1, 2, 3, 4, 5, 6],
} = {}) {
  const clinic = await Clinic.create({
    name: "Test Clinic",
    address: "1 Test Road, Kolkata",
    openTime: "09:00",
    closeTime: "18:00",
  });
  const doctorUser = await makeUser("doctor", { clinic: clinic._id });
  const doctor = await Doctor.create({
    user: doctorUser._id,
    clinic: clinic._id,
    specialization: "General Physician",
    workingDays,
    startTime: "09:00",
    endTime: "13:00",
    queueStatus,
  });
  const receptionist = await makeUser("receptionist", { clinic: clinic._id });
  return { clinic, doctorUser, doctor, receptionist };
}

/* ---------- Making requests as a given user ---------- */

export const tokenFor = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1h" });

// Usage: await as(patient).post('/api/queue/join').send({ doctorId })
export function as(user) {
  const token = tokenFor(user);
  const wrap = (method) => (url) =>
    request(app)[method](url).set("Authorization", `Bearer ${token}`);
  return { get: wrap("get"), post: wrap("post"), patch: wrap("patch") };
}

export { app, request };
