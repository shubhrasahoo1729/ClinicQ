import { useSocket } from "../context/useSocket";

export default function ConnectionBadge() {
  const { connected } = useSocket();

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium shadow-sm ring-1 ring-gray-200">
      <span
        className={`h-2 w-2 rounded-full ${connected ? "bg-green-600" : "animate-pulse bg-amber-500"}`}
      />
      {connected ? "Live" : "Connecting..."}
    </span>
  );
}
