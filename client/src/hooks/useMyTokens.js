import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";
import { getErrorMessage } from "../utils/errors";
import { isFinal } from "../utils/tokenStatus";
import { useSocket } from "../context/useSocket";

export function useMyTokens() {
  const { socket } = useSocket();
  const [tokens, setTokens] = useState(null); // null means "still loading"
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    return api
      .get("/queue/my-token")
      .then((res) => {
        const fresh = res.data.tokens;
        const freshIds = new Set(fresh.map((t) => t.id));

        setTokens((previous) => {
          // A token we were showing that the server no longer lists has ended
          const missing = (previous || [])
            .filter((t) => !freshIds.has(t.id))
            .map((t) => (isFinal(t.status) ? t : { ...t, status: "ended" }));
          return [...fresh, ...missing];
        });
        setError("");
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!socket) return;

    const onUpdated = (t) =>
      setTokens((previous) =>
        previous
          ? previous.map((x) =>
              x.id === t.id
                ? { ...x, status: t.status, endReason: t.endReason }
                : x,
            )
          : previous,
      );
    const onCalled = () => navigator.vibrate?.([200, 100, 200]); // buzz on phones that allow it

    socket.on("connect", refresh); // catch up after a dropped connection
    socket.on("token:updated", onUpdated);
    socket.on("token:called", onCalled);

    return () => {
      socket.off("connect", refresh);
      socket.off("token:updated", onUpdated);
      socket.off("token:called", onCalled);
    };
  }, [socket, refresh]);

  const setStatus = useCallback(
    (id, status) =>
      setTokens((previous) =>
        previous
          ? previous.map((t) => (t.id === id ? { ...t, status } : t))
          : previous,
      ),
    [],
  );

  const dismiss = useCallback(
    (id) =>
      setTokens((previous) =>
        previous ? previous.filter((t) => t.id !== id) : previous,
      ),
    [],
  );

  return { tokens, error, refresh, setStatus, dismiss };
}
