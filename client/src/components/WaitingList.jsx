import { shortWait } from "../utils/waitTime";

const SOURCE_LABEL = { walk_in: "Walk-in", online: "Online", booked: "Booked" };

export default function WaitingList({ waiting, renderActions }) {
  if (waiting.length === 0) {
    return (
      <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-gray-600">
        Nobody is waiting right now.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {waiting.map((t) => (
        <li
          key={t.id}
          className="flex flex-col gap-3 rounded-xl border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-ticket-edge bg-ticket font-display text-2xl font-bold tabular-nums">
              {t.number}
            </span>
            <div className="min-w-0">
              <p className="break-words font-semibold leading-tight">
                {t.patientName}
              </p>
              <p className="text-sm text-gray-600">
                {t.patientPhone || "No phone number"}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium">
                  {SOURCE_LABEL[t.source] || t.source}
                </span>
                {typeof t.estimatedWaitMinutes === "number" && (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                    {shortWait(t.estimatedWaitMinutes)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">{renderActions(t)}</div>
        </li>
      ))}
    </ul>
  );
}
