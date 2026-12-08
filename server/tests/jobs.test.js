import { as, seedClinic, setupDb, resetDb, closeDb } from "./helpers.js";
import Clinic from "../src/models/Clinic.js";
import Doctor from "../src/models/Doctor.js";
import Token from "../src/models/Token.js";
import { todayIST } from "../src/utils/dates.js";
import {
  closeEndedDays,
  refreshLiveQueues,
  sweepNoShows,
} from "../src/jobs/tasks.js";

let ctx;

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(async () => {
  await resetDb();
  ctx = await seedClinic(); // the clinic closes at 18:00
});

const MINUTE = 60 * 1000;

const walkIn = (name = "Walk In Patient") =>
  as(ctx.receptionist)
    .post("/api/queue/walk-in")
    .send({ doctorId: String(ctx.doctor._id), patientName: name });

const callNext = () =>
  as(ctx.doctorUser).post(`/api/queue/${ctx.doctor._id}/call-next`);
const act = (tokenId, action) =>
  as(ctx.doctorUser).patch(`/api/tokens/${tokenId}/${action}`);

// A moment on today's date at the given Indian clock time, for example istTime('18:30')
const istTime = (hhmm) => new Date(`${todayIST()}T${hhmm}:00+05:30`);

const statusOf = async (id) => (await Token.findById(id)).status;

/* ================= No-show sweeper ================= */

describe("no-show sweeper", () => {
  test("releases a patient who was called but never started, and unblocks the queue", async () => {
    await walkIn();
    await walkIn();
    const called = await callNext();
    const id = called.body.token.id;

    await Token.updateOne(
      { _id: id },
      { calledAt: new Date(Date.now() - 11 * MINUTE) },
    );

    expect(await sweepNoShows(new Date(), 10)).toBe(1);

    const saved = await Token.findById(id);
    expect(saved.status).toBe("no_show");
    expect(saved.active).toBe(false);
    expect(saved.endReason).toBe("timeout");

    // The doctor can call the next patient again
    expect((await callNext()).status).toBe(200);
  });

  test("leaves a patient alone who was called less than 10 minutes ago", async () => {
    await walkIn();
    const called = await callNext();
    await Token.updateOne(
      { _id: called.body.token.id },
      { calledAt: new Date(Date.now() - 5 * MINUTE) },
    );

    expect(await sweepNoShows(new Date(), 10)).toBe(0);
    expect(await statusOf(called.body.token.id)).toBe("called");
  });

  test("never touches a patient who is already in consultation", async () => {
    await walkIn();
    const called = await callNext();
    const id = called.body.token.id;
    await act(id, "start");
    await Token.updateOne(
      { _id: id },
      { calledAt: new Date(Date.now() - 30 * MINUTE) },
    );

    expect(await sweepNoShows(new Date(), 10)).toBe(0);
    expect(await statusOf(id)).toBe("in_consultation");
  });

  test("is safe to run twice", async () => {
    await walkIn();
    const called = await callNext();
    await Token.updateOne(
      { _id: called.body.token.id },
      { calledAt: new Date(Date.now() - 11 * MINUTE) },
    );

    expect(await sweepNoShows(new Date(), 10)).toBe(1);
    expect(await sweepNoShows(new Date(), 10)).toBe(0);
  });
});

/* ================= End-of-day closer ================= */

describe("end-of-day closer", () => {
  test("does nothing before the clinic closes", async () => {
    await walkIn();

    expect(await closeEndedDays(istTime("17:59"))).toEqual({
      doctors: 0,
      tokens: 0,
    });
    expect((await Doctor.findById(ctx.doctor._id)).queueStatus).toBe("open");
  });

  test("after closing time, closes the queue and ends the leftover tokens", async () => {
    const first = await walkIn();
    const second = await walkIn();
    const third = await walkIn();
    await callNext(); // token 1 is called, 2 and 3 are waiting

    expect(await closeEndedDays(istTime("18:01"))).toEqual({
      doctors: 1,
      tokens: 3,
    });

    const called = await Token.findById(first.body.token.id);
    expect(called.status).toBe("no_show");
    expect(called.endReason).toBe("closing");

    for (const t of [second, third]) {
      const saved = await Token.findById(t.body.token.id);
      expect(saved.status).toBe("cancelled");
      expect(saved.active).toBe(false);
      expect(saved.endReason).toBe("closing");
    }

    const doctor = await Doctor.findById(ctx.doctor._id);
    expect(doctor.queueStatus).toBe("closed");
    expect(doctor.autoClosedOn).toBe(todayIST());

    expect((await walkIn()).status).toBe(409); // no new tokens once it is closed
  });

  test("lets a consultation in progress finish", async () => {
    const first = await walkIn();
    const second = await walkIn();
    const called = await callNext();
    await act(called.body.token.id, "start");

    expect(await closeEndedDays(istTime("18:01"))).toEqual({
      doctors: 1,
      tokens: 1,
    });

    expect(await statusOf(first.body.token.id)).toBe("in_consultation");
    expect(await statusOf(second.body.token.id)).toBe("cancelled");
    expect((await act(first.body.token.id, "complete")).status).toBe(200);
  });

  test("closes only once a day, so a doctor can reopen late", async () => {
    await walkIn();
    await closeEndedDays(istTime("18:01"));

    await as(ctx.doctorUser)
      .patch(`/api/doctors/${ctx.doctor._id}/queue-status`)
      .send({ status: "open" });

    expect(await closeEndedDays(istTime("18:05"))).toEqual({
      doctors: 0,
      tokens: 0,
    });
    expect((await Doctor.findById(ctx.doctor._id)).queueStatus).toBe("open");
  });

  test("only affects clinics that are past their closing time", async () => {
    const other = await seedClinic();
    await Clinic.updateOne({ _id: other.clinic._id }, { closeTime: "20:00" });

    await closeEndedDays(istTime("18:30"));

    expect((await Doctor.findById(ctx.doctor._id)).queueStatus).toBe("closed");
    expect((await Doctor.findById(other.doctor._id)).queueStatus).toBe("open");
  });

  test("closes an idle open queue too", async () => {
    expect(await closeEndedDays(istTime("18:30"))).toEqual({
      doctors: 1,
      tokens: 0,
    });
    expect((await Doctor.findById(ctx.doctor._id)).queueStatus).toBe("closed");
  });
});

/* ================= Live refresh ================= */

describe("live refresh", () => {
  test("picks only doctors with a consultation in progress", async () => {
    await walkIn();
    await walkIn();
    expect(await refreshLiveQueues()).toBe(0);

    const called = await callNext();
    expect(await refreshLiveQueues()).toBe(0); // called, but not started yet

    await act(called.body.token.id, "start");
    expect(await refreshLiveQueues()).toBe(1);
  });
});
