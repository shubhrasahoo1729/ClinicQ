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
import { inputClass, primaryButton, cardClass } from "../../utils/ui";

export default function ReceptionDashboard() {
  const { doctors, error: loadError } = useMyDoctors();
  const { connected } = useSocket();
  const { run, busy, error } = useAction();

  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState({ patientName: "", patientPhone: "" });
  const [notice, setNotice] = useState("");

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
    setNotice("");
  }

  async function issueToken(e) {
    e.preventDefault();
    setNotice("");

    const payload = { doctorId, patientName: form.patientName };
    if (form.patientPhone) payload.patientPhone = form.patientPhone;

    const res = await run(() => api.post("/queue/walk-in", payload));
    if (res) {
      const { token, patientsAhead } = res.data;
      setForm({ patientName: "", patientPhone: "" });
      setNotice(
        `Token ${token.number} issued to ${token.patientName}. ${patientsAhead} ${
          patientsAhead === 1 ? "person is" : "people are"
        } ahead.`,
      );
    }
  }

  const skip = (t) => run(() => api.patch(`/tokens/${t.id}/skip`));

  function cancel(t) {
    if (!window.confirm(`Cancel token ${t.number} for ${t.patientName}?`))
      return;
    run(() => api.patch(`/tokens/${t.id}/cancel`));
  }

  const message = loadError || queueError || error;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Reception</h1>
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
                    ? "bg-blue-600 text-white"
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
              <h2 className="font-semibold">
                {snapshot.doctor.name}{" "}
                <span className="text-gray-500 font-normal">
                  · {snapshot.doctor.specialization}
                </span>
              </h2>
              <QueueStatusBadge status={status} />
              <span className="text-sm text-gray-600">
                Waiting {snapshot.waitingCount} · Completed today{" "}
                {snapshot.completedToday}
              </span>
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
                  {notice && <p className="text-sm text-green-700">{notice}</p>}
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
                        className="border rounded px-3 py-1 text-sm disabled:opacity-50"
                      >
                        Skip
                      </button>
                      <button
                        onClick={() => cancel(t)}
                        disabled={busy || !connected}
                        className="border border-red-300 text-red-700 rounded px-3 py-1 text-sm disabled:opacity-50"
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
