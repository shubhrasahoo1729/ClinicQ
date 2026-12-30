import api from "../../api/axios";
import Navbar from "../../components/Navbar";
import ConnectionBadge from "../../components/ConnectionBadge";
import QueueStatusBadge from "../../components/QueueStatusBadge";
import CurrentPatient from "../../components/CurrentPatient";
import WaitingList from "../../components/WaitingList";
import Stat from "../../components/Stat";
import { useMyDoctors } from "../../hooks/useMyDoctors";
import { useQueue } from "../../hooks/useQueue";
import { useAction } from "../../hooks/useAction";
import { useSocket } from "../../context/useSocket";
import { cardClass, smallButton } from "../../utils/ui";

const STATUS_BUTTONS = [
  ["open", "Open"],
  ["paused", "Pause"],
  ["closed", "Close"],
];

export default function DoctorDashboard() {
  const { doctors, error: loadError } = useMyDoctors();
  const { connected } = useSocket();
  const { run, busy, error } = useAction();

  const doctor = doctors?.[0] || null; // a doctor login has exactly one profile
  const doctorId = doctor?._id || null;
  const { snapshot, error: queueError } = useQueue(doctorId);

  const status = snapshot?.doctor.queueStatus;
  const clinicInactive = snapshot?.doctor.clinicActive === false;
  const current = snapshot?.current || null;
  const waiting = snapshot?.waiting || [];
  const nextUp = waiting[0];

  const ready = connected && Boolean(snapshot);
  const canCall =
    ready &&
    !busy &&
    !clinicInactive &&
    status === "open" &&
    !current &&
    waiting.length > 0;

  // The button explains itself, so staff never have to guess why it is greyed out
  let callLabel = nextUp
    ? `Call next: token ${nextUp.number} (${nextUp.patientName})`
    : "";
  if (busy) callLabel = "Working...";
  else if (clinicInactive) callLabel = "This clinic is deactivated";
  else if (status !== "open") callLabel = "Open the queue to call patients";
  else if (current) callLabel = "Finish the current patient first";
  else if (!nextUp) callLabel = "Nobody is waiting";

  const callNext = () => run(() => api.post(`/queue/${doctorId}/call-next`));
  const act = (id, action) => run(() => api.patch(`/tokens/${id}/${action}`));

  function changeStatus(next) {
    if (next === "closed" && (waiting.length > 0 || current)) {
      const ok = window.confirm(
        "Patients are still in the queue. Close it anyway? Tokens already issued stay in the queue.",
      );
      if (!ok) return;
    }
    run(() => api.patch(`/doctors/${doctorId}/queue-status`, { status: next }));
  }

  const message = loadError || queueError || error;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto p-4 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-wide">
              {snapshot ? snapshot.doctor.name : "Doctor"}
            </h1>
            {snapshot && (
              <p className="text-gray-600">{snapshot.doctor.specialization}</p>
            )}
          </div>
          <ConnectionBadge />
        </div>

        {message && <p className="text-sm text-red-600">{message}</p>}
        {doctors === null && <p>Loading...</p>}
        {doctorId && !snapshot && !queueError && <p>Loading the queue...</p>}

        {snapshot && clinicInactive && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            This clinic is currently deactivated by the admin. Opening or
            pausing the queue is disabled until it is reactivated.
          </div>
        )}

        {snapshot && (
          <>
            <div className={`${cardClass} flex flex-wrap items-center gap-3`}>
              <QueueStatusBadge status={status} />
              <div className="flex gap-2">
                {STATUS_BUTTONS.map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => changeStatus(value)}
                    disabled={
                      busy ||
                      !connected ||
                      status === value ||
                      (clinicInactive && value !== "closed")
                    }
                    className={`px-3 py-2 rounded border text-sm disabled:opacity-60 ${
                      status === value ? "bg-brand-600 text-white" : "bg-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-6 sm:ml-auto">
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
                <button
                  onClick={callNext}
                  disabled={!canCall}
                  className="w-full rounded-2xl bg-brand-600 px-5 py-5 font-display text-2xl font-bold tracking-wide text-white shadow-card transition hover:bg-brand-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 disabled:shadow-none"
                >
                  {callLabel}
                </button>

                <CurrentPatient current={current}>
                  {current?.status === "called" && (
                    <>
                      <button
                        onClick={() => act(current.id, "start")}
                        disabled={busy || !connected}
                        className="bg-brand-600 text-white rounded px-4 py-2 disabled:opacity-50"
                      >
                        Start consultation
                      </button>
                      <button
                        onClick={() => act(current.id, "no-show")}
                        disabled={busy || !connected}
                        className="border rounded px-4 py-2 disabled:opacity-50"
                      >
                        No-show
                      </button>
                    </>
                  )}
                  {current?.status === "in_consultation" && (
                    <button
                      onClick={() => act(current.id, "complete")}
                      disabled={busy || !connected}
                      className="bg-green-600 text-white rounded px-4 py-2 disabled:opacity-50"
                    >
                      Complete
                    </button>
                  )}
                </CurrentPatient>
              </div>

              <div className={cardClass}>
                <h2 className="font-semibold mb-3">Waiting</h2>
                <WaitingList
                  waiting={waiting}
                  renderActions={(t) => (
                    <button
                      onClick={() => act(t.id, "skip")}
                      disabled={busy || !connected}
                      className={smallButton}
                    >
                      Skip
                    </button>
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
