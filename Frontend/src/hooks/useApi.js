import { useCallback, useEffect, useState } from "react";
import axios from "axios";

// Small data-fetching hook: GET `url` with `params`, re-fetch when they change.
//   const { data, loading, error, reload } = useApi(url, { year: 2 });
// Pass { skip: true } to wait (for example until an id is known).
export default function useApi(url, params, { skip = false } = {}) {
  const [state, setState] = useState({ data: null, loading: !skip, error: "" });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params || {});

  useEffect(() => {
    if (skip) return undefined;
    const controller = new AbortController();

    const run = async () => {
      setState((previous) => ({ ...previous, loading: true, error: "" }));
      try {
        const res = await axios.get(url, { params: JSON.parse(key), signal: controller.signal });
        setState({ data: res.data, loading: false, error: "" });
      } catch (error) {
        if (axios.isCancel(error)) return;
        setState({ data: null, loading: false, error: error.response?.data?.message || "Could not load data" });
      }
    };
    run();

    return () => controller.abort();
  }, [url, key, skip, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  // Before the first request finishes there is no data and no error yet, so we are still loading.
  const loading = state.loading || (!skip && state.data === null && !state.error);
  return { ...state, loading, reload };
}
