import http from "http";
import { io as connect } from "socket.io-client";
import {
  as,
  app,
  makeUser,
  seedClinic,
  tokenFor,
  setupDb,
  resetDb,
  closeDb,
} from "./helpers.js";
import User from "../src/models/User.js";
import { initSocket } from "../src/sockets/index.js";
import Token from "../src/models/Token.js";
import { refreshLiveQueues } from "../src/jobs/tasks.js";

let server;
let io;
let url;
let ctx;
const clients = [];

beforeAll(async () => {
  await setupDb();
  server = http.createServer(app);
  io = initSocket(server);
  await new Promise((resolve) => server.listen(0, resolve)); // port 0 = pick any free port
  url = `http://localhost:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => io.close(resolve));
  await closeDb();
});

beforeEach(async () => {
  await resetDb();
  ctx = await seedClinic();
});

afterEach(async () => {
  clients.splice(0).forEach((c) => c.close());
  await wait(150); // let any last broadcast finish before the next test wipes the database
});

/* ---------- Small helpers, so each test reads like a sentence ---------- */

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const options = (auth) => ({
  auth,
  transports: ["websocket"],
  forceNew: true,
  reconnection: false,
});

function connectAs(user) {
  const socket = connect(url, options({ token: tokenFor(user) }));
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
}

// Resolves with the error message the server refused us with
function connectExpectingError(auth) {
  const socket = connect(url, options(auth));
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.on("connect", () =>
      reject(new Error("Should not have been allowed to connect")),
    );
    socket.on("connect_error", (err) => resolve(err.message));
  });
}

const joinRoom = (socket, doctorId) =>
  new Promise((resolve) =>
    socket.emit("queue:join-room", { doctorId: String(doctorId) }, resolve),
  );

// Register BEFORE triggering the action, then await after
const nextEvent = (socket, event, timeout = 5000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for "${event}"`)),
      timeout,
    );
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

const expectNoEvent = (socket, event, ms = 700) =>
  new Promise((resolve, reject) => {
    const handler = () => reject(new Error(`Unexpected "${event}"`));
    socket.once(event, handler);
    setTimeout(() => {
      socket.off(event, handler);
      resolve();
    }, ms);
  });

const walkIn = (name = "Walk In Patient") =>
  as(ctx.receptionist)
    .post("/api/queue/walk-in")
    .send({ doctorId: String(ctx.doctor._id), patientName: name });

const joinQueue = (patient) =>
  as(patient)
    .post("/api/queue/join")
    .send({ doctorId: String(ctx.doctor._id) });

const callNext = () =>
  as(ctx.doctorUser).post(`/api/queue/${ctx.doctor._id}/call-next`);

/* ================= Connecting ================= */

describe("connecting", () => {
  test("refuses a connection with no token", async () => {
    expect(await connectExpectingError({})).toBe("Not logged in");
  });

  test("refuses a connection with a bad token", async () => {
    expect(await connectExpectingError({ token: "not-a-real-token" })).toBe(
      "Invalid or expired token",
    );
  });

  test("refuses a deactivated user, even with an old token", async () => {
    const patient = await makeUser("patient");
    const token = tokenFor(patient);
    await User.updateOne({ _id: patient._id }, { isActive: false });

    expect(await connectExpectingError({ token })).toBe(
      "Account is no longer available",
    );
  });

  test("accepts a valid token", async () => {
    const socket = await connectAs(await makeUser("patient"));
    expect(socket.connected).toBe(true);
  });
});

/* ================= Joining a room ================= */

describe("joining a queue room", () => {
  test("staff are put in the staff view, patients in the public view", async () => {
    const staffSocket = await connectAs(ctx.receptionist);
    const patientSocket = await connectAs(await makeUser("patient"));

    expect((await joinRoom(staffSocket, ctx.doctor._id)).view).toBe("staff");
    expect((await joinRoom(patientSocket, ctx.doctor._id)).view).toBe("public");
  });

  test("the reply includes the current queue, shaped for that viewer", async () => {
    await walkIn("Secret Walkin");
    await walkIn("Second Patient");

    const staffReply = await joinRoom(
      await connectAs(ctx.receptionist),
      ctx.doctor._id,
    );
    expect(staffReply.snapshot.waitingCount).toBe(2);
    expect(staffReply.snapshot.waiting[0].patientName).toBe("Secret Walkin");

    const patientReply = await joinRoom(
      await connectAs(await makeUser("patient")),
      ctx.doctor._id,
    );
    expect(patientReply.snapshot.waitingCount).toBe(2);
    expect(JSON.stringify(patientReply.snapshot)).not.toContain(
      "Secret Walkin",
    );
  });

  test("refuses staff from another clinic", async () => {
    const other = await seedClinic();
    const socket = await connectAs(other.receptionist);

    const reply = await joinRoom(socket, ctx.doctor._id);
    expect(reply.ok).toBe(false);
    expect(reply.error).toMatch(/do not have access/);
  });

  test("refuses a malformed doctor id and an unknown doctor", async () => {
    const socket = await connectAs(ctx.receptionist);

    expect((await joinRoom(socket, "abc")).error).toBe("Invalid doctor id");
    expect((await joinRoom(socket, "64b64c4f5f3e4a0000000000")).error).toBe(
      "Doctor not found",
    );
  });
});

/* ================= Live updates ================= */

describe("live queue updates", () => {
  test("a new token reaches both rooms, and the public one never contains names", async () => {
    const staffSocket = await connectAs(ctx.receptionist);
    const patientSocket = await connectAs(await makeUser("patient"));
    await joinRoom(staffSocket, ctx.doctor._id);
    await joinRoom(patientSocket, ctx.doctor._id);

    const staffEvent = nextEvent(staffSocket, "queue:updated");
    const patientEvent = nextEvent(patientSocket, "queue:updated");
    await walkIn("Secret Walkin");

    const staffView = await staffEvent;
    const publicView = await patientEvent;

    expect(staffView.waitingCount).toBe(1);
    expect(staffView.waiting[0].patientName).toBe("Secret Walkin");

    expect(publicView.waitingCount).toBe(1);
    expect(publicView.waiting[0].number).toBe(1);
    expect(JSON.stringify(publicView)).not.toContain("Secret Walkin");
  });

  test("calling the next patient updates the current patient for everyone", async () => {
    await walkIn();
    const patientSocket = await connectAs(await makeUser("patient"));
    await joinRoom(patientSocket, ctx.doctor._id);

    const update = nextEvent(patientSocket, "queue:updated");
    await callNext();
    const view = await update;

    expect(view.current.number).toBe(1);
    expect(view.current.status).toBe("called");
    expect(view.waitingCount).toBe(0);
  });

  test("pausing the queue is broadcast, including the new status", async () => {
    const doctorSocket = await connectAs(ctx.doctorUser);
    await joinRoom(doctorSocket, ctx.doctor._id);

    const update = nextEvent(doctorSocket, "queue:updated");
    await as(ctx.doctorUser)
      .patch(`/api/doctors/${ctx.doctor._id}/queue-status`)
      .send({ status: "paused" });

    expect((await update).doctor.queueStatus).toBe("paused");
  });

  test("snapshots carry a sentAt timestamp so clients can ignore stale ones", async () => {
    const socket = await connectAs(ctx.receptionist);
    await joinRoom(socket, ctx.doctor._id);

    const first = nextEvent(socket, "queue:updated");
    await walkIn();
    const a = await first;

    const second = nextEvent(socket, "queue:updated");
    await walkIn();
    const b = await second;

    expect(typeof a.sentAt).toBe("number");
    expect(b.sentAt).toBeGreaterThanOrEqual(a.sentAt);
  });

  test("after leaving a room, updates stop", async () => {
    const socket = await connectAs(ctx.receptionist);
    await joinRoom(socket, ctx.doctor._id);

    socket.emit("queue:leave-room", { doctorId: String(ctx.doctor._id) });
    await wait(100);

    const quiet = expectNoEvent(socket, "queue:updated");
    await walkIn();
    await quiet;
  });

  test("a client that never joined a room hears nothing", async () => {
    const socket = await connectAs(ctx.receptionist);

    const quiet = expectNoEvent(socket, "queue:updated");
    await walkIn();
    await quiet;
  });
});

/* ================= Personal messages ================= */

describe("messages to one patient", () => {
  test("the patient is told when their token is called, and others are not", async () => {
    const patientA = await makeUser("patient");
    const patientB = await makeUser("patient");
    await joinQueue(patientA);

    const socketA = await connectAs(patientA);
    const socketB = await connectAs(patientB);

    const calledA = nextEvent(socketA, "token:called");
    const updatedA = nextEvent(socketA, "token:updated");
    const nothingForB = expectNoEvent(socketB, "token:updated");

    await callNext();

    expect((await calledA).number).toBe(1);
    expect((await updatedA).status).toBe("called");
    await nothingForB;
  });

  test("the patient is told when staff cancel their token", async () => {
    const patient = await makeUser("patient");
    const joined = await joinQueue(patient);
    const socket = await connectAs(patient);

    const update = nextEvent(socket, "token:updated");
    await as(ctx.receptionist).patch(
      `/api/tokens/${joined.body.token.id}/cancel`,
    );

    expect((await update).status).toBe("cancelled");
  });
});

/* ================= Background refresh ================= */

describe("the minute refresh", () => {
  test("re-sends estimates while a consultation runs, so they tick down", async () => {
    await walkIn();
    await walkIn();
    const called = await callNext();
    await as(ctx.doctorUser).patch(`/api/tokens/${called.body.token.id}/start`);

    const socket = await connectAs(ctx.receptionist);
    const first = await joinRoom(socket, ctx.doctor._id);
    expect(first.snapshot.waiting[0].estimatedWaitMinutes).toBe(10);

    // Pretend the consultation started 4 minutes ago
    await Token.updateOne(
      { _id: called.body.token.id },
      { startedAt: new Date(Date.now() - 4 * 60000) },
    );

    const update = nextEvent(socket, "queue:updated");
    await refreshLiveQueues();

    expect((await update).waiting[0].estimatedWaitMinutes).toBe(6);
  });

  test("stays quiet when nobody is in consultation", async () => {
    await walkIn();
    const socket = await connectAs(ctx.receptionist);
    await joinRoom(socket, ctx.doctor._id);

    const quiet = expectNoEvent(socket, "queue:updated");
    await refreshLiveQueues();
    await quiet;
  });
});
