const TONES = {
  waiting: "border-ticket-edge bg-ticket shadow-ticket",
  called: "border-green-500 bg-green-50 shadow-ticket animate-call-pulse",
  active: "border-brand-300 bg-brand-50 shadow-ticket",
  ended: "border-gray-300 bg-gray-100",
};

// notchClass must match whatever sits behind the ticket, so the notches look cut out
export default function Ticket({
  number,
  doctor,
  detail,
  tone = "waiting",
  notchClass = "bg-canvas",
  aside = null,
  footer = null,
}) {
  return (
    <article
      className={`relative rounded-2xl border-2 ${TONES[tone]}`}
      aria-label={`Token ${number}`}
    >
      <div className="px-5 pb-4 pt-5">
        <p className="font-semibold leading-snug">{doctor}</p>
        <p className="text-sm text-gray-600">{detail}</p>
      </div>

      <div className="relative">
        <div className="border-t-2 border-dashed border-ink/15" />
        <span
          aria-hidden="true"
          className={`absolute -left-3.5 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full ${notchClass}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -right-3.5 top-1/2 h-7 w-7 -translate-y-1/2 rounded-full ${notchClass}`}
        />
      </div>

      <div className="flex items-end justify-between gap-4 px-5 pt-4">
        <div>
          <p className="text-sm text-gray-600">Your token</p>
          <p className="font-display text-8xl font-extrabold leading-[0.85] tabular-nums">
            {number}
          </p>
        </div>
        {aside}
      </div>

      <div className="px-5 pb-5 pt-4">{footer}</div>
    </article>
  );
}
