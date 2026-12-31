# ClinicQ

Real-time OPD queue management for clinics. Patients join a queue from their
phone, clinics run it from a dashboard, and token numbers stay correct even
when many people join at the same instant.

**Stack:** React (Vite), Tailwind, Node, Express, MongoDB (Mongoose), JWT, Zod, Jest

## The problem

Patients at small and government clinics wait for hours with no idea when their
turn will come, and receptionists run the queue on paper. ClinicQ gives every
patient a digital token and gives the clinic one place to run the queue.

## Status

- [x] Authentication with four roles: patient, receptionist, doctor, admin
- [x] Admin dashboard: create clinics, doctors and receptionists
- [x] Token issuing: walk-in (receptionist) and online (patient)
- [x] Token state machine: waiting, called, in consultation, completed, skipped, cancelled, no-show
- [x] Doctor actions: open/pause/close queue, call next, start, complete, no-show
- [x] Privacy: patients see queue numbers only, never other patients' details
- [x] Automated tests (authentication, permissions, state machine, concurrency)
- [x] Live queue updates with Socket.io (server side)
- [x] Patient dashboard: join a queue and follow a live token card
- [x] Receptionist and doctor dashboards with live queues
- [x] Wait-time estimate, live on patient and staff screens
- [x] Background jobs: live estimate refresh, no-show sweeper, end-of-day closer
- [ ] Email notifications
- [ ] Analytics dashboard
- [x] Deployment

## Design decisions

- **Atomic token numbers.** Numbers come from a MongoDB counter updated with
  `$inc`, not from counting documents, so two patients can never get the same
  number. A test fires 50 parallel requests to prove it.
- **Token state machine.** A token can only follow allowed moves (for example,
  a waiting token cannot be completed). Each move is a single compare-and-set
  update, so two simultaneous requests cannot both succeed.
- **Double-click protection.** A partial unique index allows only one active
  token per patient per doctor per day, enforced by the database itself.
- **Roles and ownership.** Role checks say what type of user you are. Ownership
  checks say whether this clinic, doctor or token is actually yours.
- **Indian time.** Queue dates are calculated in `Asia/Kolkata`, so a queue
  resets at local midnight, not at 5:30 AM.
- **Hand-picked responses.** Password hashes never leave the server.
- **Wait-time estimate.** The average consultation time blends the doctor's
  default with their last 10 real consultations, so the estimate is sensible
  from the first patient and improves with data. Accidental clicks (under 30
  seconds) and forgotten Complete buttons (over 2 hours) are ignored. The
  remaining time of the patient currently with the doctor is subtracted, so an
  estimate falls as a consultation progresses.

## Real-time events

Clients connect with `io(url, { auth: { token } })`. The token is verified before
the connection is accepted.

| Direction        | Event                             | Meaning                                                       |
| ---------------- | --------------------------------- | ------------------------------------------------------------- |
| Client to server | `queue:join-room` `{ doctorId }`  | Start watching a queue. The reply contains the current queue. |
| Client to server | `queue:leave-room` `{ doctorId }` | Stop watching                                                 |
| Server to client | `queue:updated`                   | The full queue snapshot, sent after every change              |
| Server to client | `token:updated`                   | A patient's own token changed status                          |
| Server to client | `token:called`                    | A patient's own token was just called                         |

Each doctor has a **staff** room (full details) and a **public** room (numbers
only). The server chooses the room, so a patient can never receive another
patient's name or phone number. Snapshots carry a `sentAt` timestamp so clients
can ignore stale ones.

### Test & Concurrency Proof

![Concurrency test](docs/screenshots/concurrency.png)

![Join race test](docs/screenshots/join-race.png)

![Real-time queue demo](docs/screenshots/realtime-demo.png)

![Patient live token card](docs/screenshots/patient-live.png)

![Doctor dashboard](docs/screenshots/doctor-dashboard.png)

![Reception dashboard](docs/screenshots/reception-dashboard.png)

## Run locally

You need Node.js and a free MongoDB Atlas cluster.

### 1. Server

```
cd server
npm install
copy .env.example .env      (on Mac/Linux: cp .env.example .env)
```

Open `.env` and fill in your own values. Generate a JWT secret with:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Then:

```
npm run seed:admin
npm run dev
```

### 2. Client

```
cd client
npm install
copy .env.example .env      (on Mac/Linux: cp .env.example .env)
npm run dev
```

Open http://localhost:5173 and log in with the admin account you seeded.

## Run the tests

```
cd server
npm test
```

Tests run against a separate `clinicq_test` database in the same cluster. They
cover authentication, role and ownership rules, the token state machine, queue
privacy, and concurrency (parallel token numbering and double-click protection).

## API

A Postman collection is included in `docs/ClinicQ.postman_collection.json`.

## Project structure

```
clinicq/
├── client/    React app
├── server/    Express API
└── docs/      Postman collection and screenshots
```

## Demo & Local Setup

To try ClinicQ locally with sample data, run `npm run seed:demo` inside `server/` (and `npm run seed:admin` for the admin user). The demo seed creates a clinic, two doctors, a receptionist, and three patients—all using the password `Demo@12345`:

- **Doctor:** `doctor@clinicq.demo` (and `doctor2@clinicq.demo`)
- **Receptionist:** `reception@clinicq.demo`
- **Patients:** `patient1@clinicq.demo`, `patient2@clinicq.demo`, `patient3@clinicq.demo`

## Background jobs

A scheduler (`node-cron`) runs once a minute. Every job is a plain function that
takes the current time as an argument, so tests can fake the clock.

| Job               | What it does                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| No-show sweeper   | A patient called but not started within 10 minutes is marked no-show, so one absent person cannot block the queue                  |
| End-of-day closer | After a clinic's closing time, closes each doctor's queue once, cancels waiting tokens, and lets a consultation in progress finish |
| Live refresh      | While a consultation is running, re-sends the queue so wait estimates keep falling without anyone clicking                         |

Jobs change tokens only through the same compare-and-set state machine as the API,
so a job and a doctor's click can never both win. The closer claims each doctor with
an atomic update, so running two copies of the server cannot close a queue twice.

Settings (see `.env.example`): `JOBS_ENABLED`, `AUTO_CLOSE_ENABLED`, `NO_SHOW_AFTER_MINUTES`.

## Known Limitations

- No email or SMS notifications yet
- No pre-booked appointments yet
- A consultation left "in progress" overnight stays open until staff complete it

## Design

The interface is built around the objects of a clinic waiting room: the patient's
queue token is drawn as a paper ticket, and "now serving" is a dark display board
with amber digits. Type is Big Shoulders Display for numbers and titles, and
Public Sans for text. All colours live in `client/src/index.css`.

## Live demo

- App: https://clinicq-nine.vercel.app
- API health check: https://clinicq-api-ibk2.onrender.com/api/health

Try each role with the password `Demo@12345`:
`patient1@clinicq.demo`, `reception@clinicq.demo`, `doctor@clinicq.demo`

The server runs on a free plan and sleeps when idle, so the first visit after a
quiet period can take up to a minute while it wakes up.
