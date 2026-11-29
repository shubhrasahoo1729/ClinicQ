import {
  as,
  makeUser,
  seedClinic,
  setupDb,
  resetDb,
  closeDb,
} from "./helpers.js";
import Token from "../src/models/Token.js";
import { getNextSequence } from "../src/services/counterService.js";

let ctx;

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(async () => {
  await resetDb();
  ctx = await seedClinic();
});

const join = (patient) =>
  as(patient)
    .post("/api/queue/join")
    .send({ doctorId: String(ctx.doctor._id) });

const oneToN = (n) => Array.from({ length: n }, (_, i) => i + 1);

describe("things that happen at the same instant", () => {
  test("50 parallel counter calls give 50 unique, consecutive numbers", async () => {
    const key = `race-${Date.now()}`;
    const numbers = await Promise.all(
      Array.from({ length: 50 }, () => getNextSequence(key)),
    );

    expect([...numbers].sort((a, b) => a - b)).toEqual(oneToN(50));
  });

  test("20 different patients joining at once get 20 unique numbers", async () => {
    const patients = [];
    for (let i = 0; i < 20; i++) patients.push(await makeUser("patient"));

    const responses = await Promise.all(patients.map((p) => join(p)));

    expect(responses.every((r) => r.status === 201)).toBe(true);
    const numbers = responses
      .map((r) => r.body.token.number)
      .sort((a, b) => a - b);
    expect(numbers).toEqual(oneToN(20));
  });

  test("one patient pressing Join 10 times at once gets exactly one token", async () => {
    const patient = await makeUser("patient");

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => join(patient)),
    );
    const statuses = responses.map((r) => r.status);

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
    expect(await Token.countDocuments({ patient: patient._id })).toBe(1);
  });
});
