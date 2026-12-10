import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import { setIO, rooms } from "../services/realtime.js";
import { buildQueueView } from "../services/queueSnapshot.js";
import { canManageDoctor } from "../utils/permissions.js";
import { allowedOrigins } from "../config/origins.js";

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins() },
  });

  setIO(io);

  /* ---- Gate: runs once per connection, before anything else ---- */
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not logged in"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-passwordHash");
      if (!user || !user.isActive)
        return next(new Error("Account is no longer available"));

      socket.user = user;
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    // Everyone gets a personal room for messages meant only for them
    socket.join(rooms.user(socket.user._id));

    /* ---- Start watching a doctor's queue ---- */
    socket.on("queue:join-room", async (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};

      try {
        const doctorId = payload?.doctorId;
        if (!mongoose.isValidObjectId(doctorId)) {
          return reply({ ok: false, error: "Invalid doctor id" });
        }

        const doctor = await Doctor.findById(doctorId);
        if (!doctor) return reply({ ok: false, error: "Doctor not found" });

        // The same rule as the REST endpoint GET /api/queue/:doctorId
        const staff = canManageDoctor(socket.user, doctor);
        if (!staff && socket.user.role !== "patient") {
          return reply({
            ok: false,
            error: "You do not have access to this queue",
          });
        }

        // Join FIRST, then read the snapshot, so no update can slip through the gap
        const id = String(doctor._id);
        socket.join(staff ? rooms.staff(id) : rooms.public(id));

        const snapshot = await buildQueueView(doctor, {
          staff,
          userId: socket.user._id,
        });
        reply({ ok: true, view: staff ? "staff" : "public", snapshot });
      } catch (err) {
        console.error("join-room failed:", err.message);
        reply({ ok: false, error: "Something went wrong" });
      }
    });

    /* ---- Stop watching ---- */
    socket.on("queue:leave-room", (payload) => {
      const id = String(payload?.doctorId ?? "");
      socket.leave(rooms.staff(id));
      socket.leave(rooms.public(id));
    });
  });

  return io;
}
