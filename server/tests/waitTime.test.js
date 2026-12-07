import {
  as,
  makeUser,
  seedClinic,
  setupDb,
  resetDb,
  closeDb,
} from "./helpers.js";
import Token from "../src/models/Token.js";
import { todayIST } from "../src/utils/dates.js";

let ctx;

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(async () => {
  await resetDb();
  ctx = await seedClinic(); // the doctor's default consultation time is 10 minutes
});

const DAY = 24 * 60 * 60 * 1000;

const walkIn = (name = "Walk In Patient") =>
  as(ctx.receptionist)
    .post("/api/queue/walk-in")
    .send({ doctorId: String(ctx.doctor._id), patientName: name });

const callNext = () =>
  as(ctx.doctorUser).post(`/api/queue/${ctx.doctor._id}/call-next`);
const act = (tokenId, action) =>
  as(ctx.doctorUser).patch(`/api/tokens/${tokenId}/${action}`);
const staffView = () =>
  as(ctx.receptionist).get(`/api/queue/${ctx.doctor._id}`);
const estimates = (res) => res.body.waiting.map((t) => t.estimatedWaitMinutes);

// Creates finished consultations directly in the database, so we control the durations exactly
async function addHistory(minutesList, daysAgo) {
  const base = Date.now() - daysAgo * DAY;

  await Token.insertMany(
    minutesList.map((minutes, i) => {
      const completedAt = new Date(base - i * 30 * 60000);
      return {
        doctor: ctx.doctor._id,
        clinic: ctx.clinic._id,
        patientName: `History ${i}`,
        date: todayIST(new Date(base)),
        number: daysAgo * 100 + i,
        source: "walk_in",
        status: "completed",
        active: false,
        startedAt: new Date(completedAt.getTime() - minutes * 60000),
        completedAt,
      };
    }),
  );
}

describe("wait-time estimates in the queue view", () => {
  test("with no history, each patient ahead adds the default consultation time", async () => {
    await walkIn();
    await walkIn();
    await walkIn();

    const res = await staffView();
    expect(estimates(res)).toEqual([0, 10, 20]);
    expect(res.body.avgConsultMinutes).toBe(10);
    expect(res.body.estimateSamples).toBe(0);
  });

  test("learns from recent consultations", async () => {
    await addHistory([20, 20, 20], 1);
    await walkIn();
    await walkIn();
    await walkIn();

    // (20 + 20 + 20 + 3 x 10) / 6 = 15 minutes
    const res = await staffView();
    expect(estimates(res)).toEqual([0, 15, 30]);
    expect(res.body.avgConsultMinutes).toBe(15);
    expect(res.body.estimateSamples).toBe(3);
  });

  test("history from earlier days counts, but history older than two weeks does not", async () => {
    await addHistory([20, 20, 20], 1);
    await addHistory([60, 60, 60], 30); // too old, so ignored
    await walkIn();

    const res = await staffView();
    expect(res.body.avgConsultMinutes).toBe(15);
    expect(res.body.estimateSamples).toBe(3);
  });

  test("ignores accidental clicks (consultations under 30 seconds)", async () => {
    await addHistory([0.1, 0.1, 0.1], 1);
    await walkIn();
    await walkIn();

    const res = await staffView();
    expect(res.body.estimateSamples).toBe(0);
    expect(estimates(res)).toEqual([0, 10]);
  });

  test("counts the remaining time of the patient who is with the doctor", async () => {
    await walkIn();
    await walkIn();
    await walkIn();

    const called = await callNext();
    // Called but not started: a full consultation is still ahead of everyone
    expect(estimates(await staffView())).toEqual([10, 20]);

    await act(called.body.token.id, "start");
    // Just started: about 10 minutes left
    expect(estimates(await staffView())).toEqual([10, 20]);
  });

  test("the estimate drops when the patient ahead finishes", async () => {
    await walkIn();
    await walkIn();
    await walkIn();

    const called = await callNext();
    await act(called.body.token.id, "start");
    await act(called.body.token.id, "complete");

    expect(estimates(await staffView())).toEqual([0, 10]);
  });
});

describe("wait-time estimates for patients", () => {
  test("a patient sees their own estimate, and the public view carries no names", async () => {
    await walkIn("Secret Walkin");
    await walkIn("Another Walkin");
    const patient = await makeUser("patient");
    await as(patient)
      .post("/api/queue/join")
      .send({ doctorId: String(ctx.doctor._id) });

    const mine = await as(patient).get("/api/queue/my-token");
    expect(mine.body.tokens[0].patientsAhead).toBe(2);
    expect(mine.body.tokens[0].estimatedWaitMinutes).toBe(20);
    expect(mine.body.tokens[0].estimateSamples).toBe(0);

    const view = await as(patient).get(`/api/queue/${ctx.doctor._id}`);
    expect(estimates(view)).toEqual([0, 10, 20]);
    expect(JSON.stringify(view.body)).not.toContain("Secret Walkin");
  });

  test("a patient who has been called no longer gets an estimate", async () => {
    const patient = await makeUser("patient");
    await as(patient)
      .post("/api/queue/join")
      .send({ doctorId: String(ctx.doctor._id) });
    await callNext();

    const mine = await as(patient).get("/api/queue/my-token");
    expect(mine.body.tokens[0].status).toBe("called");
    expect(mine.body.tokens[0].estimatedWaitMinutes).toBeNull();
  });
});
