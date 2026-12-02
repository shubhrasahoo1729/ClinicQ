import { useCallback, useRef, useState } from "react";
import { getErrorMessage } from "../utils/errors";

// Runs one request at a time. A second click while one is running is ignored.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false); // a ref updates instantly, unlike state, so a fast double-click is caught

  const run = useCallback(async (request) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    setError("");

    try {
      return await request();
    } catch (err) {
      setError(getErrorMessage(err));
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  return { run, busy, error };
}
