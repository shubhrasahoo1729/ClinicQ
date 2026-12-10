import { useState } from "react";
import api from "../../api/axios";
import Navbar from "../../components/Navbar";
import ConnectionBadge from "../../components/ConnectionBadge";
import QueueStatusBadge from "../../components/QueueStatusBadge";
import CurrentPatient from "../../components/CurrentPatient";
import WaitingList from "../../components/WaitingList";
import { useMyDoctors } from "../../hooks/useMyDoctors";
import { useQueue } from "../../hooks/useQueue";
import { useAction } from "../../hooks/useAction";
import { useSocket } from "../../context/useSocket";
import Stat from "../../components/Stat";
import {
  inputClass,
  primaryButton,
  cardClass,
  smallButton,
  dangerButton,
} from "../../utils/ui";

export default function ReceptionDashboard() {
  const { doctors, error: loadError } = useMyDoctors();
  const { connected } = useSocket();
  const { run, busy, error } = useAction();

  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState({ patientName: "", patientPhone: "" });
  const [issuedToken, setIssuedToken] = useState(null);

  // Until the receptionist picks one, show the first doctor
  const doctorId = selectedId || doctors?.[0]?._id || null;
  const { snapshot, error: queueError } = useQueue(doctorId);

  const status = snapshot?.doctor.queueStatus;
  const ready = connected && Boolean(snapshot);
  const canIssue = ready && status === "open" && !busy;

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  function chooseDoctor(id) {
    setSelectedId(id);
    setIssuedToken(null);
  }

  async function issueToken(e) {
    e.preventDefault();
    setIssuedToken(null);

    const payload = { doctorId, patientName: form.patientName };
    if (form.patientPhone) payload.patientPhone = form.patientPhone;

    const res = await run(() => api.post("/queue/walk-in", payload));
    if (res) {
      const { token } = res.data;
      setForm({ patientName: "", patientPhone: "" });
      setIssuedToken({
        id: token.id || token._id,
        number: token.number,
        patientName: token.patientName,
      });
    }
  }

  const skip = (t) => run(() => api.patch(`/tokens/${t.id}/skip`));

  function cancel(t) {
    if (!window.confirm(`Cancel token ${t.number} for ${t.patientName}?`))
      return;
    run(() => api.patch(`/tokens/${t.id}/cancel`));
  }

  let liveNotice = "";
  if (issuedToken && snapshot) {
    const waitingIndex = snapshot.waiting.findIndex(
      (t) => t.id === issuedToken.id,
    );

    if (waitingIndex !== -1) {
      const ahead = waitingIndex + (snapshot.current ? 1 : 0);
      liveNotice = `Token ${issuedToken.number} issued to ${issuedToken.patientName}. ${ahead} ${
        ahead === 1 ? "person is" : "people are"
      } ahead.`;
    } else if (snapshot.current?.id === issuedToken.id) {
      liveNotice = `Token ${issuedToken.number} (${issuedToken.patientName}) is now being served.`;
    }
  }

  const message = loadError || queueError || error;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-4xl font-bold tracking-wide">
            Reception
          </h1>
          <ConnectionBadge />
        </div>

        {message && <p className="text-sm text-red-600">{message}</p>}
        {doctors === null && <p>Loading...</p>}
        {doctors?.length === 0 && !loadError && (
          <p className="text-gray-600">
            No doctors at your clinic yet. Ask the admin to add one.
          </p>
        )}

        {doctors?.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {doctors.map((d) => (
              <button
                key={d._id}
                onClick={() => chooseDoctor(d._id)}
                className={`px-4 py-2 rounded ${
                  d._id === doctorId
                    ? "bg-brand-600 text-white"
                    : "bg-white border"
                }`}
              >
                {d.user?.name}
              </button>
            ))}
          </div>
        )}

        {doctorId && !snapshot && !queueError && <p>Loading the queue...</p>}

        {snapshot && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">
                {snapshot.doctor.name}
                <span className="ml-2 text-base font-normal text-gray-600">
                  {snapshot.doctor.specialization}
                </span>
              </h2>
              <QueueStatusBadge status={status} />
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                <Stat label="Waiting" value={snapshot.waitingCount} />
                <Stat label="Completed today" value={snapshot.completedToday} />
                <Stat
                  label="Avg visit"
                  value={`${snapshot.avgConsultMinutes} min`}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-4">
                <form
                  onSubmit={issueToken}
                  className={`${cardClass} space-y-3`}
                >
                  <h2 className="font-semibold">Issue a walk-in token</h2>
                  <input
                    name="patientName"
                    placeholder="Patient name"
                    value={form.patientName}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                  <input
                    name="patientPhone"
                    placeholder="Phone (10 digits, optional)"
                    value={form.patientPhone}
                    onChange={handleChange}
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={!canIssue}
                    className={primaryButton}
                  >
                    {busy ? "Working..." : "Issue token"}
                  </button>
                  {status !== "open" && (
                    <p className="text-sm text-amber-700">
                      Tokens can be issued only while the doctor's queue is
                      open.
                    </p>
                  )}
                  {liveNotice && (
                    <p className="text-sm text-green-700">{liveNotice}</p>
                  )}
                </form>

                <CurrentPatient current={snapshot.current} />
              </div>

              <div className={cardClass}>
                <h2 className="font-semibold mb-3">Waiting</h2>
                <WaitingList
                  waiting={snapshot.waiting}
                  renderActions={(t) => (
                    <>
                      <button
                        onClick={() => skip(t)}
                        disabled={busy || !connected}
                        className={smallButton}
                      >
                        Skip
                      </button>
                      <button
                        onClick={() => cancel(t)}
                        disabled={busy || !connected}
                        className={dangerButton}
                      >
                        Cancel
                      </button>
                    </>
                  )}
                />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
