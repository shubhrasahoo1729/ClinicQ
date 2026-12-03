import { useEffect, useState } from "react";
import api from "../../api/axios";
import { getErrorMessage } from "../../utils/errors";
import { inputClass, cardClass, DAYS } from "../../utils/ui";

const STATUS_LABEL = {
  open: "Queue open",
  paused: "Queue paused",
  closed: "Queue closed",
};
const STATUS_COLOR = {
  open: "text-green-700",
  paused: "text-amber-700",
  closed: "text-gray-500",
};

export default function JoinQueue({ activeDoctorIds, onJoined }) {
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
  }, []);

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
  }, [clinicId, reloadKey]);

  // Ignore a list that belongs to a previously selected clinic
  const doctors = doctorsState.clinicId === clinicId ? doctorsState.list : null;

  async function join(doctorId) {
    setError("");
    setJoiningId(doctorId);
    try {
      await api.post("/queue/join", { doctorId });
      await onJoined();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(getErrorMessage(err));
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
          onChange={(e) => setClinicId(e.target.value)}
          className={inputClass}
        >
          <option value="">Select a clinic</option>
          {clinics.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
      )}

      {clinicId && doctors === null && <p>Loading doctors...</p>}
      {doctors?.length === 0 && (
        <p className="text-gray-500">No doctors at this clinic yet.</p>
      )}

      {doctors && (
        <>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="text-sm text-blue-600"
          >
            Refresh status
          </button>
          <ul className="divide-y">
            {doctors.map((d) => {
              const hasToken = activeDoctorIds.includes(d._id);
              const joining = joiningId === d._id;

              return (
                <li
                  key={d._id}
                  className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {d.user?.name}{" "}
                      <span className="text-gray-500 font-normal">
                        · {d.specialization}
                      </span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {d.workingDays.map((n) => DAYS[n]).join(", ")} ·{" "}
                      {d.startTime} to {d.endTime}
                    </p>
                    <p className={`text-sm ${STATUS_COLOR[d.queueStatus]}`}>
                      {STATUS_LABEL[d.queueStatus]}
                    </p>
                  </div>
                  <button
                    onClick={() => join(d._id)}
                    disabled={joining || hasToken || d.queueStatus !== "open"}
                    className="bg-blue-600 text-white rounded px-3 py-2 text-sm disabled:opacity-50 w-full sm:w-auto"
                  >
                    {hasToken
                      ? "Already in queue"
                      : joining
                        ? "Joining..."
                        : "Join queue"}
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
