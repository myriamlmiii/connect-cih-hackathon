"use client";
/** Fetch helper: loads on mount, reloads on presenter refresh events, exposes error + reload. */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "./api";
import { useRefreshKey } from "./refresh";

export function useApi<T>(fetcher: (() => Promise<T>) | null, deps: unknown[] = []) {
  const refreshKey = useRefreshKey();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(!!fetcher);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    const f = fetcherRef.current;
    if (!f) return;
    setLoading(true);
    try {
      setData(await f());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("UNKNOWN", String(e), 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, load, ...deps]);

  return { data, error, loading, reload: load, setData };
}
