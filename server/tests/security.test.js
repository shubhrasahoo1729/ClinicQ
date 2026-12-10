import { app, request, setupDb, resetDb, closeDb } from "./helpers.js";
import { allowedOrigins } from "../src/config/origins.js";

process.env.TEST_RATE_LIMIT = "true"; // switches the rate limiter on for this file only

beforeAll(setupDb);
afterAll(closeDb);
beforeEach(resetDb);

describe("production hardening", () => {
  test("the health check answers without a login", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  test("allows the configured front-end origin", async () => {
    const origin = allowedOrigins()[0];
    const res = await request(app).get("/api/health").set("Origin", origin);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
  });

  test("does not allow other origins", async () => {
    const res = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("sends security headers and hides the framework name", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  test("slows down repeated failed logins", async () => {
    const body = { email: "nobody@example.com", password: "Wrong@1234" };

    let last;
    for (let i = 0; i < 16; i++) {
      last = await request(app).post("/api/auth/login").send(body);
    }

    expect(last.status).toBe(429);
    expect(last.body.message).toMatch(/Too many failed attempts/);
  });
});
