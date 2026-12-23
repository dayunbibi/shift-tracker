"use client";

import { useSyncExternalStore } from "react";
import type { AppData } from "./types";

const KEY = "shift-tracker";

export const emptyData: AppData = {
  jobs: [],
  shifts: [],
  stubs: [],
  clockedIn: null,
  settings: { province: "ON", weeklyLimit: null },
};

let lastRaw: string | null = null;
let lastData = emptyData;
const listeners = new Set<() => void>();

function read() {
  const raw = localStorage.getItem(KEY);
  if (raw !== lastRaw) {
    lastRaw = raw;
    try {
      lastData = raw ? { ...emptyData, ...JSON.parse(raw) } : emptyData;
    } catch {
      lastData = emptyData;
    }
  }
  return lastData;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn); // keeps two open tabs in sync
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

// Saves without telling sync. Sync itself uses this, otherwise it would loop.
export function writeData(data: AppData) {
  localStorage.setItem(KEY, JSON.stringify(data));
  listeners.forEach((fn) => fn());
}

let afterEdit = () => {};
export const onEdit = (fn: () => void) => { afterEdit = fn; };

export function updateData(change: (d: AppData) => AppData) {
  writeData(change(read()));
  afterEdit();
}

export const getData = () => read();

export const useData = () => useSyncExternalStore(subscribe, read, () => emptyData);

const never = () => () => {};
// false on the server and first paint, so we don't flash an empty state
export const useReady = () => useSyncExternalStore(never, () => true, () => false);

function everyMinute(fn: () => void) {
  const id = setInterval(fn, 10000);
  return () => clearInterval(id);
}
export const useNow = () =>
  useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / 60000) * 60000, () => 0);

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Makes sure an imported file is really one of our backups
export function parseBackup(text: string): AppData | null {
  try {
    const d = JSON.parse(text);
    const ok =
      Array.isArray(d.jobs) && Array.isArray(d.shifts) &&
      d.jobs.every((j: Record<string, unknown>) => typeof j.id === "string" && typeof j.name === "string" && typeof j.wage === "number") &&
      d.shifts.every((s: Record<string, unknown>) =>
        typeof s.id === "string" && d.jobs.some((j: { id: string }) => j.id === s.jobId) &&
        /^\d{4}-\d\d-\d\d$/.test(String(s.date)) && /^\d\d:\d\d$/.test(String(s.start)) && /^\d\d:\d\d$/.test(String(s.end)) &&
        typeof s.wage === "number" && typeof s.breakMin === "number" && typeof s.tipOut === "number");
    return ok ? { ...emptyData, ...d } : null;
  } catch {
    return null;
  }
}
