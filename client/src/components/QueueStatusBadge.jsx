const STYLES = {
  open: "bg-green-100 text-green-900",
  paused: "bg-amber-100 text-amber-900",
  closed: "bg-gray-200 text-gray-800",
};
const DOT = {
  open: "bg-green-600",
  paused: "bg-amber-500",
  closed: "bg-gray-500",
};
const LABELS = {
  open: "Queue open",
  paused: "Queue paused",
  closed: "Queue closed",
};

export default function QueueStatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${STYLES[status]}`}
    >
      <span className={`h-2 w-2 rounded-full ${DOT[status]}`} />
      {LABELS[status]}
    </span>
  );
}
