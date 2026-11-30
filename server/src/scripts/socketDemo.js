import { io } from "socket.io-client";

const BASE = process.env.API_URL || "http://localhost:5000";
const [email, password, doctorId] = process.argv.slice(2);

if (!email || !password || !doctorId) {
  console.log("Usage: npm run demo:socket -- <email> <password> <doctorId>");
  process.exit(1);
}

const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const { token, user } = await loginRes.json();
if (!token) {
  console.log("Login failed. Check the email and password.");
  process.exit(1);
}

const socket = io(BASE, { auth: { token } });

const summary = (q) =>
  `[${q.doctor.queueStatus}] now serving: ${q.current?.number ?? "-"} | waiting: ${
    q.waiting.map((t) => t.number).join(", ") || "-"
  }`;

socket.on("connect", () => {
  console.log(`Connected as ${user.name} (${user.role})`);
  socket.emit("queue:join-room", { doctorId }, (res) => {
    console.log("Join result:", res.ok ? `ok, ${res.view} view` : res.error);
    if (res.ok) console.log("Current queue:", summary(res.snapshot));
  });
});

socket.on("connect_error", (err) =>
  console.log("Connection refused:", err.message),
);
socket.on("queue:updated", (q) => {
  console.log("queue:updated   ", summary(q));
  console.log("   first waiting entry:", JSON.stringify(q.waiting[0] ?? null));
});
socket.on("token:updated", (t) =>
  console.log("token:updated   ", JSON.stringify(t)),
);
socket.on("token:called", (t) =>
  console.log("token:called    ", JSON.stringify(t)),
);
