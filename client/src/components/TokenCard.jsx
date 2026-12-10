import { useQueue } from "../hooks/useQueue";
import { isFinal } from "../utils/tokenStatus";
import { formatWait } from "../utils/waitTime";
import { smallButton } from "../utils/ui";
import Ticket from "./Ticket";
import ServingBoard from "./ServingBoard";

const COPY = {
  called: { title: "It's your turn", text: "Please go to the doctor now." },
  in_consultation: {
    title: "With the doctor",
    text: "Your consultation is in progress.",
  },
  completed: { title: "Visit complete", text: "Take care!" },
  skipped: { title: "Token skipped", text: "You can join the queue again." },
  cancelled: { title: "Token cancelled", text: "" },
  no_show: {
    title: "Marked as not present",
    text: "You can join the queue again.",
  },
  ended: {
    title: "No longer active",
    text: "This token is no longer in the queue.",
  },
};

// Tokens ended by a background job get a specific explanation
const SYSTEM_COPY = {
  "no_show:timeout": {
    title: "Marked as not present",
    text: "You did not reach the doctor in time after being called. You can join the queue again.",
  },
  "no_show:closing": {
    title: "Clinic closed",
    text: "The clinic closed before you arrived, so you were marked as not present.",
  },
  "cancelled:closing": {
    title: "Clinic closed",
    text: "The clinic has closed for today, so your token was cancelled.",
  },
};

const TONE = {
  waiting: "waiting",
  called: "called",
  in_consultation: "active",
};

export default function TokenCard({ token, onCancel, onDismiss }) {
  const ended = isFinal(token.status);
  const { snapshot } = useQueue(ended ? null : token.doctor.id);

  // Prefer live numbers. Fall back to the REST values until the first snapshot arrives.
  const nowServing = snapshot
    ? (snapshot.current?.number ?? null)
    : token.nowServing;
  const mine = snapshot?.waiting.find((t) => t.isMine);
  const patientsAhead = snapshot
    ? mine
      ? mine.patientsAhead
      : 0
    : token.patientsAhead;
  const estimate = snapshot
    ? mine
      ? mine.estimatedWaitMinutes
      : null
    : token.estimatedWaitMinutes;
  const samples = snapshot ? snapshot.estimateSamples : token.estimateSamples;
  const paused = snapshot?.doctor.queueStatus === "paused";

  let copy =
    SYSTEM_COPY[`${token.status}:${token.endReason}`] || COPY[token.status];
  if (token.status === "waiting") {
    copy =
      patientsAhead === 0
        ? {
            title: "You are next",
            text: "Please stay close to the doctor's room.",
          }
        : {
            title: `${patientsAhead} ${patientsAhead === 1 ? "person" : "people"} ahead`,
            text: "",
          };
  }

  const footer = (
    <>
      <p
        role="status"
        className="font-display text-3xl font-bold leading-tight tracking-wide"
      >
        {copy.title}
      </p>
      {copy.text && <p className="mt-1 text-gray-700">{copy.text}</p>}

      {token.status === "waiting" && estimate != null && (
        <div className="mt-3 rounded-xl border border-ticket-edge bg-white/70 px-3 py-2">
          <p className="text-xs text-gray-600">Estimated wait</p>
          <p className="text-lg font-semibold">{formatWait(estimate)}</p>
          {samples < 3 && (
            <p className="mt-0.5 text-xs text-gray-600">
              Gets more accurate as the day goes on.
            </p>
          )}
        </div>
      )}

      {paused && !ended && (
        <p className="mt-2 text-sm text-amber-800">
          The doctor has paused the queue, so your wait may be longer.
        </p>
      )}

      <div className="mt-4 flex gap-2">
        {token.status === "waiting" && (
          <button onClick={() => onCancel(token)} className={smallButton}>
            Cancel token
          </button>
        )}
        {ended && (
          <button onClick={() => onDismiss(token.id)} className={smallButton}>
            Dismiss
          </button>
        )}
      </div>
    </>
  );

  return (
    <Ticket
      number={token.number}
      doctor={token.doctor.name}
      detail={token.doctor.specialization}
      tone={ended ? "ended" : TONE[token.status]}
      aside={
        ended ? null : <ServingBoard number={nowServing} className="w-28" />
      }
      footer={footer}
    />
  );
}
