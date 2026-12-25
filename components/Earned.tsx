"use client";

import { useSyncExternalStore } from "react";
import { money } from "@/lib/calc";
import { liveEarnings } from "@/lib/earnings";
import type { AppData } from "@/lib/types";

function everySecond(fn: () => void) {
  const id = setInterval(fn, 1000);
  return () => clearInterval(id);
}
// Once a minute for people who asked their phone for less motion
const step = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 60000 : 1000);
const tick = () => Math.floor(Date.now() / step()) * step();

// The big number. It's its own component so only this part redraws every second.
export default function Earned({ data, total, live }: { data: AppData; total: number; live: boolean }) {
  const now = useSyncExternalStore(everySecond, tick, () => 0);
  const extra = live ? liveEarnings(data, now) : 0;
  return (
    <>
      <p className="text-[clamp(2.25rem,13vw,3.25rem)] font-bold leading-tight tracking-tight tabular-nums">{money(total + extra)}</p>
      {live && <p className="text-sm font-semibold tabular-nums">+{money(extra)} so far this shift</p>}
    </>
  );
}
