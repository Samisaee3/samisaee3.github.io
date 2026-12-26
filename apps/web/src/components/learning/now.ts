"use client";
import { useSyncExternalStore } from "react";

let now: Date | null = null;
const subscribe = (cb: () => void) => {
  const t = setInterval(() => ((now = new Date()), cb()), 60_000);
  return () => clearInterval(t);
};
/** The current time, to the minute; null while the page is still the server's. */
export const useNow = () => useSyncExternalStore(subscribe, () => (now ??= new Date()), () => null);
