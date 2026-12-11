import * as React from "react";
import { useCallback } from "react";

export function useAsync(loader, deps = []) {
  const [state, setState] = React.useState({ status: "loading", data: null, error: null });

  const run = React.useCallback(loader, deps);

  const load = useCallback(() => {
    let cancelled = false;
    setState((current) => ({ ...current, status: current.data ? "refreshing" : "loading", error: null }));
    run()
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState((current) => ({ status: "error", data: current.data, error: error.message }));
      });
    return () => {
      cancelled = true;
    };
  }, [run]);

  React.useEffect(() => load(), [load]);

  return {
    ...state,
    loading: state.status === "loading",
    refreshing: state.status === "refreshing",
    refresh: load,
  };
}
