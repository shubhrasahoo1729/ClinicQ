import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./routes/authRoutes.js";
import clinicRoutes from "./routes/clinicRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import queueRoutes from "./routes/queueRoutes.js";
import tokenRoutes from "./routes/tokenRoutes.js";
import { allowedOrigins } from "./config/origins.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

// Hosting platforms put a proxy in front of the app. Trusting it lets us see each visitor's real address.
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: allowedOrigins() }));
app.use(express.json());

const health = (req, res) =>
  res.json({ status: "ok", message: "ClinicQ server is running" });
app.get("/health", health);
app.get("/api/health", health);

app.use("/api/auth", authRoutes);
app.use("/api/clinics", clinicRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/queue", queueRoutes);
app.use("/api/tokens", tokenRoutes);

app.use((req, res) => {
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler); // must stay LAST

export default app;
