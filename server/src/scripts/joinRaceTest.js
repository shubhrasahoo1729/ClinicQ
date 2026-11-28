const BASE = "http://localhost:5000/api";
const [doctorId, email, password] = process.argv.slice(2);

if (!doctorId || !email || !password) {
  console.log(
    "Usage: npm run test:join-race -- <doctorId> <patientEmail> <patientPassword>",
  );
  process.exit(1);
}

const headers = { "Content-Type": "application/json" };

const loginRes = await fetch(`${BASE}/auth/login`, {
  method: "POST",
  headers,
  body: JSON.stringify({ email, password }),
});
const { token } = await loginRes.json();
if (!token) {
  console.log("Login failed. Check the email and password.");
  process.exit(1);
}

const attempts = 10;
const statuses = await Promise.all(
  Array.from({ length: attempts }, () =>
    fetch(`${BASE}/queue/join`, {
      method: "POST",
      headers: { ...headers, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ doctorId }),
    }).then((r) => r.status),
  ),
);

const created = statuses.filter((s) => s === 201).length;
const rejected = statuses.filter((s) => s === 409).length;
console.log(
  `201 created: ${created}, 409 rejected: ${rejected}, other: ${attempts - created - rejected}`,
);
console.log(
  created === 1
    ? "PASS: only one token was created"
    : "FAIL: duplicates got through",
);
