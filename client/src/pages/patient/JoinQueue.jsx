import { useEffect, useState } from "react";
import api from "../../api/axios";
import QueueStatusBadge from "../../components/QueueStatusBadge";
import { getErrorMessage } from "../../utils/errors";
import { inputClass, cardClass, primaryButton, DAYS } from "../../utils/ui";

export default function JoinQueue({
  activeDoctorIds,
  onJoined,
  refreshSignal = 0,
}) {
  const [clinics, setClinics] = useState(null);
  const [clinicId, setClinicId] = useState("");
  const [doctorsState, setDoctorsState] = useState({
    clinicId: "",
    list: null,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [joiningId, setJoiningId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const onFocus = () => setReloadKey((k) => k + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    let ignore = false;
    api
      .get("/clinics")
      .then((res) => {
        if (!ignore) setClinics(res.data.clinics);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey, refreshSignal]);

  useEffect(() => {
    if (!clinicId) return;
    let ignore = false;
    api
      .get("/doctors", { params: { clinic: clinicId } })
      .then((res) => {
        if (!ignore) setDoctorsState({ clinicId, list: res.data.doctors });
      })
      .catch((err) => {
        if (!ignore) setError(getErrorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [clinicId, reloadKey, refreshSignal]);

  // Ignore a list that belongs to a previously selected clinic
  const doctors = doctorsState.clinicId === clinicId ? doctorsState.list : null;
  const clinicInactive =
    Boolean(clinicId) &&
    clinics !== null &&
    !clinics.some((c) => c._id === clinicId);

  async function join(doctorId) {
    setError("");
    setJoiningId(doctorId);
    try {
      await api.post("/queue/join", { doctorId });
      await onJoined();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getErrorMessage(err));
      setReloadKey((k) => k + 1);
    } finally {
      setJoiningId("");
    }
  }

  return (
    <div className={`${cardClass} space-y-3`}>
      <h2 className="font-semibold">Join a queue</h2>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {clinics === null ? (
        <p>Loading clinics...</p>
      ) : (
        <select
          value={clinicId}
          onChange={(e) => {
            setError("");
            setClinicId(e.target.value);
          }}
          className={inputClass}
        >
          <option value="">Select a clinic</option>
          {clinicInactive && (
            <option value={clinicId}>Selected clinic (deactivated)</option>
          )}
          {clinics.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      {clinicInactive && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          This clinic is currently deactivated by the admin. You cannot join its
          queue until it is reactivated.
        </div>
      )}

      {clinicId && doctors === null && <p>Loading doctors...</p>}
      {doctors?.length === 0 && (
        <p className="text-gray-500">No doctors at this clinic yet.</p>
      )}

      {doctors && (
        <>
          <button
            onClick={() => {
              setError("");
              setReloadKey((k) => k + 1);
            }}
            className="text-sm text-brand-600"
          >
            Refresh status
          </button>
          <ul className="divide-y">
            {doctors.map((d) => {
              const hasToken = activeDoctorIds.includes(d._id);
              const joining = joiningId === d._id;
              const disabled =
                joining ||
                hasToken ||
                clinicInactive ||
                d.queueStatus !== "open";

              let buttonLabel = "Join queue";
              if (hasToken) buttonLabel = "Already in queue";
              else if (joining) buttonLabel = "Joining...";
              else if (clinicInactive) buttonLabel = "Clinic deactivated";
              else if (d.queueStatus === "closed") buttonLabel = "Queue closed";
              else if (d.queueStatus === "paused") buttonLabel = "Queue paused";

              return (
                <li
                  key={d._id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800"
                    >
                      {(d.user?.name || "?")
                        .replace(/^Dr\.?\s*/i, "")
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold leading-tight">
                        {d.user?.name}
                      </p>
                      <p className="text-sm text-gray-600">
                        {d.specialization}
                      </p>
                      <p className="text-sm text-gray-600">
                        {d.workingDays.map((n) => DAYS[n]).join(", ")},{" "}
                        {d.startTime} to {d.endTime}
                      </p>
                      <QueueStatusBadge
                        status={clinicInactive ? "closed" : d.queueStatus}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => join(d._id)}
                    disabled={disabled}
                    className={`${primaryButton} w-full sm:w-auto`}
                  >
                    {buttonLabel}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
