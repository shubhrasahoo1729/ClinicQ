import { shortWait } from "../utils/waitTime";

const SOURCE_LABEL = {
  walk_in: "Walk-in",
  online: "Joined online",
  booked: "Booked",
};

export default function WaitingList({ waiting, renderActions }) {
  if (waiting.length === 0) {
    return <p className="text-gray-500">Nobody is waiting.</p>;
  }

  return (
    <ul className="divide-y">
      {waiting.map((t) => (
        <li
          key={t.id}
          className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-full bg-blue-50 text-blue-700 font-semibold flex items-center justify-center">
              {t.number}
            </span>
            <div className="min-w-0">
              <p className="font-medium break-words">{t.patientName}</p>
              <p className="text-sm text-gray-600">
                {t.patientPhone || "No phone"} ·{" "}
                {SOURCE_LABEL[t.source] || t.source}
                {typeof t.estimatedWaitMinutes === "number" &&
                  ` · ${shortWait(t.estimatedWaitMinutes)}`}
              </p>
            </div>
          </div>
          <div className="flex gap-2">{renderActions(t)}</div>
        </li>
      ))}
    </ul>
  );
}
