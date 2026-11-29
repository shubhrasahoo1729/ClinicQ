import {
  as,
  makeUser,
  seedClinic,
  setupDb,
  resetDb,
  closeDb,
} from "./helpers.js";
import Clinic from "../src/models/Clinic.js";
import Doctor from "../src/models/Doctor.js";
import Token from "../src/models/Token.js";
import { todayIST, weekdayIST } from "../src/utils/dates.js";

let ctx; // a fresh clinic, doctor and receptionist for every test

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(async () => {
  await resetDb();
  ctx = await seedClinic();
});

/* Small shortcuts, so each test reads like a sentence */
const walkIn = (receptionist, doctor, name = "Walk In Patient") =>
  as(receptionist)
    .post("/api/queue/walk-in")
    .send({ doctorId: String(doctor._id), patientName: name });

const join = (patient, doctor) =>
  as(patient)
    .post("/api/queue/join")
    .send({ doctorId: String(doctor._id) });

const callNext = (doctorUser, doctor) =>
  as(doctorUser).post(`/api/queue/${doctor._id}/call-next`);

const act = (user, tokenId, action) =>
  as(user).patch(`/api/tokens/${tokenId}/${action}`);

/* ================= Issuing tokens ================= */

describe("issuing tokens", () => {
  test("walk-in tokens get consecutive numbers and a growing patientsAhead", async () => {
    const a = await walkIn(ctx.receptionist, ctx.doctor);
    const b = await walkIn(ctx.receptionist, ctx.doctor);
    const c = await walkIn(ctx.receptionist, ctx.doctor);

    expect(a.status).toBe(201);
    expect([a, b, c].map((r) => r.body.token.number)).toEqual([1, 2, 3]);
    expect([a, b, c].map((r) => r.body.patientsAhead)).toEqual([0, 1, 2]);
    expect(a.body.token.date).toBe(todayIST());
  });

  test.each(["closed", "paused"])(
    "a %s queue refuses new tokens",
    async (status) => {
      await Doctor.updateOne({ _id: ctx.doctor._id }, { queueStatus: status });
      const res = await walkIn(ctx.receptionist, ctx.doctor);
      expect(res.status).toBe(409);
    },
  );

  test("a doctor who does not work today cannot get tokens", async () => {
    const otherDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== weekdayIST());
    await Doctor.updateOne({ _id: ctx.doctor._id }, { workingDays: otherDays });

    const res = await walkIn(ctx.receptionist, ctx.doctor);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/does not work today/);
  });

  test("an inactive clinic cannot issue tokens", async () => {
    await Clinic.updateOne({ _id: ctx.clinic._id }, { isActive: false });
    const res = await walkIn(ctx.receptionist, ctx.doctor);
    expect(res.status).toBe(409);
  });

  test("a receptionist cannot issue tokens for a doctor at another clinic", async () => {
    const other = await seedClinic();
    const res = await walkIn(other.receptionist, ctx.doctor);
    expect(res.status).toBe(403);
  });

  test("a patient can join once, and a second join is rejected", async () => {
    const patient = await makeUser("patient");

    const first = await join(patient, ctx.doctor);
    expect(first.status).toBe(201);
    expect(first.body.token.number).toBe(1);

    const second = await join(patient, ctx.doctor);
    expect(second.status).toBe(409);
    expect(await Token.countDocuments({ patient: patient._id })).toBe(1);
  });

  test("a patient can join again once their previous token is finished", async () => {
    const patient = await makeUser("patient");
    const first = await join(patient, ctx.doctor);

    await callNext(ctx.doctorUser, ctx.doctor);
    await act(ctx.doctorUser, first.body.token.id, "start");
    await act(ctx.doctorUser, first.body.token.id, "complete");

    const again = await join(patient, ctx.doctor);
    expect(again.status).toBe(201);
    expect(again.body.token.number).toBe(2);
  });
});

/* ================= The state machine ================= */

describe("token state machine", () => {
  const makeWaiting = async () =>
    (await walkIn(ctx.receptionist, ctx.doctor)).body.token.id;

  test("a token goes through the full lifecycle and records every timestamp", async () => {
    const id = await makeWaiting();

    const called = await callNext(ctx.doctorUser, ctx.doctor);
    expect(called.status).toBe(200);
    expect(called.body.token.id).toBe(id);

    expect((await act(ctx.doctorUser, id, "start")).status).toBe(200);
    expect((await act(ctx.doctorUser, id, "complete")).status).toBe(200);

    const saved = await Token.findById(id);
    expect(saved.status).toBe("completed");
    expect(saved.active).toBe(false);
    expect(saved.calledAt).toBeDefined();
    expect(saved.startedAt).toBeDefined();
    expect(saved.completedAt).toBeDefined();
  });

  test("cannot start a token that has not been called", async () => {
    const id = await makeWaiting();
    expect((await act(ctx.doctorUser, id, "start")).status).toBe(409);
  });

  test("cannot complete a token that has not started", async () => {
    const id = await makeWaiting();
    await callNext(ctx.doctorUser, ctx.doctor);

    const res = await act(ctx.doctorUser, id, "complete");
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/called/);
  });

  test("a finished token cannot be changed again", async () => {
    const id = await makeWaiting();
    await callNext(ctx.doctorUser, ctx.doctor);
    await act(ctx.doctorUser, id, "start");
    await act(ctx.doctorUser, id, "complete");

    for (const action of ["start", "complete", "no-show", "skip"]) {
      expect((await act(ctx.doctorUser, id, action)).status).toBe(409);
    }
    expect((await act(ctx.receptionist, id, "cancel")).status).toBe(409);
  });

  test("only a waiting token can be skipped", async () => {
    const id = await makeWaiting();
    await callNext(ctx.doctorUser, ctx.doctor);
    expect((await act(ctx.doctorUser, id, "skip")).status).toBe(409);
  });

  test("a called token can be marked no-show, which ends it", async () => {
    const id = await makeWaiting();
    await callNext(ctx.doctorUser, ctx.doctor);

    expect((await act(ctx.doctorUser, id, "no-show")).status).toBe(200);

    const saved = await Token.findById(id);
    expect(saved.status).toBe("no_show");
    expect(saved.active).toBe(false);
  });

  test("call-next always takes the lowest-numbered waiting token", async () => {
    await makeWaiting();
    await makeWaiting();
    await makeWaiting();

    const first = await callNext(ctx.doctorUser, ctx.doctor);
    expect(first.body.token.number).toBe(1);

    await act(ctx.doctorUser, first.body.token.id, "no-show");
    const second = await callNext(ctx.doctorUser, ctx.doctor);
    expect(second.body.token.number).toBe(2);
  });

  test("only one patient can be called at a time", async () => {
    await makeWaiting();
    await makeWaiting();

    expect((await callNext(ctx.doctorUser, ctx.doctor)).status).toBe(200);
    expect((await callNext(ctx.doctorUser, ctx.doctor)).status).toBe(409);
  });

  test("call-next with nobody waiting returns 404", async () => {
    expect((await callNext(ctx.doctorUser, ctx.doctor)).status).toBe(404);
  });

  test("call-next is refused when the queue is paused", async () => {
    await makeWaiting();
    await Doctor.updateOne({ _id: ctx.doctor._id }, { queueStatus: "paused" });
    expect((await callNext(ctx.doctorUser, ctx.doctor)).status).toBe(409);
  });

  test("an unknown token id gives 404, and a malformed id gives 400", async () => {
    expect(
      (await act(ctx.doctorUser, "64b64c4f5f3e4a0000000000", "start")).status,
    ).toBe(404);
    expect((await act(ctx.doctorUser, "abc", "start")).status).toBe(400);
  });
});

/* ================= Privacy ================= */

describe("queue privacy", () => {
  test("patients see numbers only, never names or phones of others", async () => {
    const patient = await makeUser("patient");
    await join(patient, ctx.doctor);
    await walkIn(ctx.receptionist, ctx.doctor, "Secret Walkin");

    const res = await as(patient).get(`/api/queue/${ctx.doctor._id}`);

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain("Secret Walkin");
    expect(res.body.waiting[0].patientName).toBeUndefined();
    expect(res.body.waiting[0].patientPhone).toBeUndefined();
    expect(res.body.waiting.filter((t) => t.isMine)).toHaveLength(1);
  });

  test("staff of the same clinic see full details", async () => {
    await walkIn(ctx.receptionist, ctx.doctor, "Secret Walkin");

    const res = await as(ctx.receptionist).get(`/api/queue/${ctx.doctor._id}`);
    expect(res.status).toBe(200);
    expect(res.body.waiting.map((t) => t.patientName)).toContain(
      "Secret Walkin",
    );
  });

  test("staff from another clinic cannot view this queue", async () => {
    const other = await seedClinic();
    expect(
      (await as(other.receptionist).get(`/api/queue/${ctx.doctor._id}`)).status,
    ).toBe(403);
    expect(
      (await as(other.doctorUser).get(`/api/queue/${ctx.doctor._id}`)).status,
    ).toBe(403);
  });
});

/* ================= Ownership and roles ================= */

describe("who may do what", () => {
  test("a doctor cannot run another doctor's queue", async () => {
    const other = await seedClinic();
    await walkIn(ctx.receptionist, ctx.doctor);

    expect((await callNext(other.doctorUser, ctx.doctor)).status).toBe(403);
  });

  test("a doctor cannot change another doctor's token", async () => {
    const other = await seedClinic();
    const id = (await walkIn(ctx.receptionist, ctx.doctor)).body.token.id;
    await callNext(ctx.doctorUser, ctx.doctor);

    expect((await act(other.doctorUser, id, "start")).status).toBe(403);
  });

  test("a receptionist from another clinic cannot skip this clinic's token", async () => {
    const other = await seedClinic();
    const id = (await walkIn(ctx.receptionist, ctx.doctor)).body.token.id;

    expect((await act(other.receptionist, id, "skip")).status).toBe(403);
  });

  test("a patient cannot use doctor actions", async () => {
    const patient = await makeUser("patient");
    const joined = await join(patient, ctx.doctor);
    await callNext(ctx.doctorUser, ctx.doctor);

    expect((await act(patient, joined.body.token.id, "start")).status).toBe(
      403,
    );
  });

  test("a patient can cancel their own waiting token but not someone else's", async () => {
    const patientA = await makeUser("patient");
    const patientB = await makeUser("patient");
    const joined = await join(patientA, ctx.doctor);
    const id = joined.body.token.id;

    expect((await act(patientB, id, "cancel")).status).toBe(403);

    expect((await act(patientA, id, "cancel")).status).toBe(200);
    const saved = await Token.findById(id);
    expect(saved.status).toBe("cancelled");
    expect(saved.active).toBe(false);
  });

  test("a patient cannot cancel once they have been called", async () => {
    const patient = await makeUser("patient");
    const joined = await join(patient, ctx.doctor);
    await callNext(ctx.doctorUser, ctx.doctor);

    expect((await act(patient, joined.body.token.id, "cancel")).status).toBe(
      409,
    );
  });

  test("a receptionist can cancel a walk-in at their own clinic", async () => {
    const id = (await walkIn(ctx.receptionist, ctx.doctor)).body.token.id;
    expect((await act(ctx.receptionist, id, "cancel")).status).toBe(200);
  });

  test("only the doctor themselves can open, pause or close their queue", async () => {
    const other = await seedClinic();
    const url = `/api/doctors/${ctx.doctor._id}/queue-status`;

    expect(
      (await as(ctx.receptionist).patch(url).send({ status: "paused" })).status,
    ).toBe(403);
    expect(
      (await as(other.doctorUser).patch(url).send({ status: "paused" })).status,
    ).toBe(403);

    const own = await as(ctx.doctorUser).patch(url).send({ status: "paused" });
    expect(own.status).toBe(200);
    expect((await Doctor.findById(ctx.doctor._id)).queueStatus).toBe("paused");

    const invalid = await as(ctx.doctorUser).patch(url).send({ status: "abc" });
    expect(invalid.status).toBe(400);
  });
});
