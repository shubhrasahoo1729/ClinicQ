import { useEffect, useState } from "react";
import api from "../api/axios";

// Free hosting puts the server to sleep when idle. This wakes it the moment a login page opens,
// and tells the visitor why it might take a minute.
export function useServerStatus() {
  const [state, setState] = useState({ ready: false, slow: false });

  useEffect(() => {
    let ignore = false;

    const slowTimer = setTimeout(() => {
      if (!ignore) setState((s) => (s.ready ? s : { ...s, slow: true }));
    }, 3000);

    api
      .get("/health", { timeout: 90000 })
      .then(() => {
        if (!ignore) setState({ ready: true, slow: false });
      })
      .catch(() => {});

    return () => {
      ignore = true;
      clearTimeout(slowTimer);
    };
  }, []);

  return state;
}
