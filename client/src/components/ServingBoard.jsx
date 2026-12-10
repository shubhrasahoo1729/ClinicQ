export default function ServingBoard({
  number,
  label = "Now serving",
  className = "",
}) {
  return (
    <div
      role="group"
      aria-label={`${label}: ${number ?? "nobody yet"}`}
      className={`rounded-xl bg-ink px-4 py-3 text-center ${className}`}
    >
      <p className="text-xs font-medium text-gray-300">{label}</p>
      <p className="font-display text-5xl font-bold leading-none tabular-nums text-amber-300">
        {number ?? "-"}
      </p>
    </div>
  );
}
