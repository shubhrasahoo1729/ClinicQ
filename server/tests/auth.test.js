import {
  as,
  app,
  request,
  makeUser,
  setupDb,
  resetDb,
  closeDb,
  TEST_PASSWORD,
} from "./helpers.js";
import User from "../src/models/User.js";

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(resetDb);

const newUser = {
  name: "Ravi Kumar",
  email: "ravi@example.com",
  phone: "9876543210",
  password: TEST_PASSWORD,
};

describe("register", () => {
  test("creates a patient, ignores a requested role, and never returns the password hash", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...newUser, role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("patient");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");

    const saved = await User.findOne({ email: newUser.email });
    expect(saved.role).toBe("patient");
    expect(saved.passwordHash).not.toBe(newUser.password); // stored scrambled, never as typed
  });

  test("rejects a duplicate email", async () => {
    await request(app).post("/api/auth/register").send(newUser);
    const res = await request(app).post("/api/auth/register").send(newUser);
    expect(res.status).toBe(409);
  });

  test("rejects a weak password", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...newUser, password: "abc" });
    expect(res.status).toBe(400);
  });
});

describe("login and sessions", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(newUser);
  });

  test("returns a token for correct credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: newUser.email, password: newUser.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  test("gives the same message for a wrong password and an unknown email", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: newUser.email, password: "Wrong@1234" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: TEST_PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  test("/me needs a token, and returns the user without the hash", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);

    const user = await User.findOne({ email: newUser.email });
    const res = await as(user).get("/api/auth/me");
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(newUser.email);
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  test("rejects a tampered token", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: newUser.email, password: newUser.password });
    const t = login.body.token;
    const tampered = t.slice(0, 10) + (t[10] === "a" ? "b" : "a") + t.slice(11);

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tampered}`);
    expect(res.status).toBe(401);
  });

  test("a deactivated user is locked out immediately, even with an old token", async () => {
    const user = await User.findOne({ email: newUser.email });
    const oldRequest = as(user); // token created while the account was active

    await User.updateOne({ _id: user._id }, { isActive: false });

    const res = await oldRequest.get("/api/auth/me");
    expect(res.status).toBe(401);
  });
});

describe("role protection", () => {
  test("a patient cannot use admin routes", async () => {
    const patient = await makeUser("patient");
    const res = await as(patient).post("/api/clinics").send({});
    expect(res.status).toBe(403);
  });
});
