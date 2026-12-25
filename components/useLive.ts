"use client";

import { useSyncExternalStore } from "react";
import { liveEarnings } from "@/lib/earnings";
import type { AppData } from "@/lib/types";

function everySecond(fn: () => void) {
  const id = setInterval(fn, 1000);
  return () => clearInterval(id);
}
// Once a minute for people who asked their phone for less motion
const step = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 60000 : 1000);
const tick = () => Math.floor(Date.now() / step()) * step();

// Money made so far in the running shift. Only use it in small components,
// they redraw every second.
export function useLive(data: AppData) {
  return liveEarnings(data, useSyncExternalStore(everySecond, tick, () => 0));
}
