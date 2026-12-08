import { useQueue } from "../hooks/useQueue";
import { isFinal } from "../utils/tokenStatus";
import { formatWait } from "../utils/waitTime";
import { cardClass } from "../utils/ui";

const TONE = {
  waiting: "border-blue-200",
  called: "border-green-500 bg-green-50",
  in_consultation: "border-amber-400 bg-amber-50",
  completed: "border-gray-200",
  skipped: "border-gray-200",
  cancelled: "border-gray-200",
  no_show: "border-gray-200",
  ended: "border-gray-200",
};

const MESSAGE = {
  called: "It's your turn! Please go to the doctor now.",
  in_consultation: "Your consultation is in progress.",
  completed: "Your visit is complete. Take care!",
  skipped: "Your token was skipped. You can join the queue again.",
  cancelled: "Your token was cancelled.",
  no_show: "You were marked as not present. You can join the queue again.",
  ended: "This token is no longer active.",
};

// Tokens ended by a background job get a specific explanation
const SYSTEM_MESSAGE = {
  "no_show:timeout":
    "You did not reach the doctor in time after being called, so you were marked as not present. You can join the queue again.",
  "no_show:closing":
    "The clinic closed before you arrived, so you were marked as not present.",
  "cancelled:closing":
    "The clinic has closed for today, so your token was cancelled.",
};

export default function TokenCard({ token, onCancel, onDismiss }) {
  const ended = isFinal(token.status);

  // Watch the live queue only while the token is still in play
  const { snapshot } = useQueue(ended ? null : token.doctor.id);

  // Prefer live numbers. Fall back to the REST values until the first snapshot arrives.
  const nowServing = snapshot
    ? (snapshot.current?.number ?? null)
    : token.nowServing;
  const myIndex = snapshot?.waiting.findIndex(
    (t) => t.isMine || t.number === token.number,
  );
  const mine = myIndex >= 0 ? snapshot.waiting[myIndex] : null;
  const patientsAhead = snapshot
    ? mine
      ? (mine.patientsAhead ?? myIndex)
      : 0
    : token.patientsAhead;
  const estimate = snapshot
    ? mine
      ? mine.estimatedWaitMinutes
      : null
    : token.estimatedWaitMinutes;
  const samples = snapshot ? snapshot.estimateSamples : token.estimateSamples;
  const paused = snapshot?.doctor.queueStatus === "paused";

  let message =
    SYSTEM_MESSAGE[`${token.status}:${token.endReason}`] ||
    MESSAGE[token.status];
  if (token.status === "waiting") {
    message =
      patientsAhead === 0
        ? "You are next. Please stay close."
        : `${patientsAhead} ${patientsAhead === 1 ? "person is" : "people are"} ahead of you.`;
  }

  return (
    <div className={`${cardClass} border-2 ${TONE[token.status]}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-gray-600">
            {token.doctor.name} · {token.doctor.specialization}
          </p>
          <p className="mt-2 text-sm text-gray-500">Your token</p>
          <p className="text-5xl font-bold">{token.number}</p>
        </div>

        {!ended && (
          <div className="text-right text-sm text-gray-600">
            <p>Now serving</p>
            <p className="text-3xl font-semibold text-gray-900">
              {nowServing ?? "-"}
            </p>
            {token.status === "waiting" && (
              <>
                <p className="mt-2">People ahead</p>
                <p className="text-3xl font-semibold text-gray-900">
                  {patientsAhead}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <p role="status" className="mt-3 font-medium">
        {message}
      </p>

      {token.status === "waiting" && estimate != null && (
        <div className="mt-2 rounded bg-blue-50 px-3 py-2 text-sm">
          <p>
            Estimated wait:{" "}
            <span className="font-semibold">{formatWait(estimate)}</span>
          </p>
          {samples < 3 && (
            <p className="text-gray-600">
              This estimate gets more accurate as the day goes on.
            </p>
          )}
        </div>
      )}

      {paused && !ended && (
        <p className="mt-1 text-sm text-amber-700">
          The doctor has paused the queue for a moment, so your wait may be
          longer.
        </p>
      )}

      <div className="mt-3 flex gap-2">
        {token.status === "waiting" && (
          <button
            onClick={() => onCancel(token)}
            className="border rounded px-3 py-2 text-sm"
          >
            Cancel token
          </button>
        )}
        {ended && (
          <button
            onClick={() => onDismiss(token.id)}
            className="border rounded px-3 py-2 text-sm"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
