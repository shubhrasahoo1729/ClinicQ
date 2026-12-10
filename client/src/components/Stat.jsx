export default function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-gray-100 px-3 py-1.5">
      <span className="text-xs text-gray-600">{label}</span>{" "}
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}
