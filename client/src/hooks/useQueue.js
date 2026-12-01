import { useEffect, useRef, useState } from "react";
import { useSocket } from "../context/useSocket";

// Watches one doctor's queue live. Pass null to watch nothing.
export function useQueue(doctorId) {
  const { socket } = useSocket();
  const [state, setState] = useState({
    doctorId: null,
    snapshot: null,
    error: "",
  });
  const newest = useRef(0); // sentAt of the newest snapshot we have shown

  useEffect(() => {
    if (!socket || !doctorId) return;
    newest.current = 0;

    const apply = (snapshot) => {
      if (snapshot.sentAt < newest.current) return; // older than what we already show
      newest.current = snapshot.sentAt;
      setState({ doctorId, snapshot, error: "" });
    };

    // Ask the server to put us in the room. Its reply includes the current queue.
    const join = () => {
      socket.emit("queue:join-room", { doctorId }, (reply) => {
        if (reply?.ok) apply(reply.snapshot);
        else
          setState({
            doctorId,
            snapshot: null,
            error: reply?.error || "Could not load the queue",
          });
      });
    };

    const onUpdate = (snapshot) => {
      if (String(snapshot.doctor.id) === String(doctorId)) apply(snapshot);
    };

    socket.on("connect", join); // runs again after every reconnect
    socket.on("queue:updated", onUpdate);
    if (socket.connected) join();

    return () => {
      socket.off("connect", join);
      socket.off("queue:updated", onUpdate);
      if (socket.connected) socket.emit("queue:leave-room", { doctorId });
    };
  }, [socket, doctorId]);

  // If doctorId changed, the stored state belongs to the old doctor, so ignore it
  const current = state.doctorId === doctorId;
  return {
    snapshot: current ? state.snapshot : null,
    error: current ? state.error : "",
  };
}
