"use client";
/** A tiny event bus so presenter actions refresh whatever screen is open. */
import { useEffect, useState } from "react";

const EVENT = "khlass:refresh";

export function triggerRefresh() {
  window.dispatchEvent(new Event(EVENT));
}

export function useRefreshKey(): number {
  const [key, setKey] = useState(0);
  useEffect(() => {
    const on = () => setKey((k) => k + 1);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return key;
}
