import { useSocket } from "../context/useSocket";

export default function ConnectionBadge() {
  const { connected } = useSocket();

  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-green-500" : "bg-amber-500"}`}
      />
      {connected ? "Live" : "Connecting..."}
    </span>
  );
}
