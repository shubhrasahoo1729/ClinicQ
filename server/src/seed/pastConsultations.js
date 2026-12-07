import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Doctor from "../models/Doctor.js";
import Token from "../models/Token.js";
import User from "../models/User.js";
import { todayIST } from "../utils/dates.js";

if (process.env.NODE_ENV === "production") {
  console.error("Fake history must not be created in production.");
  process.exit(1);
}

const [email = "doctor@clinicq.demo", baseArg = "12"] = process.argv.slice(2);
const base = Number(baseArg);

async function run() {
  await connectDB();

  const user = await User.findOne({ email });
  const doctor = user && (await Doctor.findOne({ user: user._id }));
  if (!doctor) {
    console.error(
      `No doctor found for ${email}. Did you run "npm run seed:demo"?`,
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  // Running the script again replaces the old fake history instead of piling it up
  await Token.deleteMany({ doctor: doctor._id, patientName: /^Past patient/ });

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const date = todayIST(yesterday);
  const offsets = [-3, -1, 0, 2, 1, -2, 3, 0, -1, 2]; // a little variety around the base time

  const docs = offsets.map((offset, i) => {
    const minutes = Math.max(2, base + offset);
    const completedAt = new Date(
      yesterday.getTime() - (offsets.length - i) * 25 * 60000,
    );
    const startedAt = new Date(completedAt.getTime() - minutes * 60000);

    return {
      doctor: doctor._id,
      clinic: doctor.clinic,
      patientName: `Past patient ${i + 1}`,
      date,
      number: 9000 + i,
      source: "walk_in",
      status: "completed",
      active: false,
      issuedAt: new Date(startedAt.getTime() - 20 * 60000),
      calledAt: new Date(startedAt.getTime() - 60000),
      startedAt,
      completedAt,
    };
  });

  await Token.insertMany(docs);
  console.log(
    `Created ${docs.length} past consultations for ${email}, averaging about ${base} minutes.`,
  );

  await mongoose.disconnect();
}

run();
