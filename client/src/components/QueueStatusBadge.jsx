const STYLES = {
  open: "bg-green-100 text-green-800",
  paused: "bg-amber-100 text-amber-800",
  closed: "bg-gray-200 text-gray-700",
};
const LABELS = {
  open: "Queue open",
  paused: "Queue paused",
  closed: "Queue closed",
};

export default function QueueStatusBadge({ status }) {
  return (
    <span className={`px-2 py-1 rounded text-sm font-medium ${STYLES[status]}`}>
      {LABELS[status]}
    </span>
  );
}
