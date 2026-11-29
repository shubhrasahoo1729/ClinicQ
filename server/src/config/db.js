import dns from "dns";
import mongoose from "mongoose";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

export async function connectDB() {
  // Jest sets NODE_ENV to "test" automatically
  const options =
    process.env.NODE_ENV === "test" ? { dbName: "clinicq_test" } : {};

  try {
    await mongoose.connect(process.env.MONGO_URI, options);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
}
