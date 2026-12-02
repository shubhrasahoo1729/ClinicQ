import { useEffect, useState } from "react";
import api from "../api/axios";
import { getErrorMessage } from "../utils/errors";

export function useMyDoctors() {
  const [state, setState] = useState({ doctors: null, error: "" }); // null means "still loading"

  useEffect(() => {
    let ignore = false;

    api
      .get("/doctors/mine")
      .then((res) => {
        if (!ignore) setState({ doctors: res.data.doctors, error: "" });
      })
      .catch((err) => {
        if (!ignore) setState({ doctors: [], error: getErrorMessage(err) });
      });

    return () => {
      ignore = true;
    };
  }, []);

  return state;
}
