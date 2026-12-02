import {
  as,
  app,
  request,
  makeUser,
  seedClinic,
  setupDb,
  resetDb,
  closeDb,
} from "./helpers.js";
import Doctor from "../src/models/Doctor.js";

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(resetDb);

describe("GET /api/doctors/mine", () => {
  test("a doctor gets only their own profile", async () => {
    const mine = await seedClinic();
    await seedClinic(); // another clinic's doctor, who must not appear

    const res = await as(mine.doctorUser).get("/api/doctors/mine");

    expect(res.status).toBe(200);
    expect(res.body.doctors).toHaveLength(1);
    expect(String(res.body.doctors[0]._id)).toBe(String(mine.doctor._id));
  });

  test("a receptionist gets every doctor at their own clinic, and nobody else", async () => {
    const ctx = await seedClinic();

    const secondUser = await makeUser("doctor", { clinic: ctx.clinic._id });
    const second = await Doctor.create({
      user: secondUser._id,
      clinic: ctx.clinic._id,
      specialization: "Dermatologist",
      workingDays: [1],
      startTime: "09:00",
      endTime: "13:00",
    });
    const other = await seedClinic();

    const res = await as(ctx.receptionist).get("/api/doctors/mine");
    const ids = res.body.doctors.map((d) => String(d._id));

    expect(res.status).toBe(200);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(String(ctx.doctor._id));
    expect(ids).toContain(String(second._id));
    expect(ids).not.toContain(String(other.doctor._id));
  });

  test("patients and admins are refused, and a login is required", async () => {
    const patient = await makeUser("patient");
    const admin = await makeUser("admin");

    expect((await as(patient).get("/api/doctors/mine")).status).toBe(403);
    expect((await as(admin).get("/api/doctors/mine")).status).toBe(403);
    expect((await request(app).get("/api/doctors/mine")).status).toBe(401);
  });
});
