import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import "dotenv/config";
import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { initSocket } from "./sockets/index.js";
import { runTick, startJobs } from "./jobs/scheduler.js";

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  const server = http.createServer(app);
  initSocket(server);

  let jobs = null;

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    jobs = startJobs();
    if (jobs) runTick(); // catch up straight away instead of waiting up to a minute
  });

  // Hosting platforms send SIGTERM before replacing a server. Stop cleanly.
  process.on("SIGTERM", () => {
    jobs?.stop();
    server.close(() => process.exit(0));
  });
});
