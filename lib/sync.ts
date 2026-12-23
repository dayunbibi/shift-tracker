"use client";

import type { User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { fromRecords, joinJobs, merge, same, toRecords, type Records } from "./merge";
import { emptyData, getData, onEdit, writeData } from "./store";
import { supabase } from "./supabase";

const META = "shift-tracker-sync";
type Meta = { userId: string; base: Records };
type State = { user: User | null; status: "idle" | "syncing" | "synced" | "error" };

const start: State = { user: null, status: "idle" };
let state = start;
const listeners = new Set<() => void>();
function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
}
export const useAccount = () =>
  useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state, () => start);

function readMeta(): Meta | null {
  try {
    return JSON.parse(localStorage.getItem(META) ?? "null");
  } catch {
    return null;
  }
}
const writeMeta = (m: Meta) => localStorage.setItem(META, JSON.stringify(m));

async function pull() {
  const out: Records = {};
  const size = 1000; // Supabase returns at most 1000 rows at a time
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase!.from("records").select("kind, id, data").order("kind").order("id").range(from, from + size - 1);
    if (error) throw error;
    data.forEach((r) => { out[`${r.kind}:${r.id}`] = r.data; });
    if (data.length < size) return out;
  }
}

function split(key: string) {
  const i = key.indexOf(":");
  return { kind: key.slice(0, i), id: key.slice(i + 1) };
}

async function push(userId: string, remote: Records, merged: Records) {
  const changed = Object.keys(merged).filter((k) => !same(merged[k], remote[k]));
  const removed = Object.keys(remote).filter((k) => !(k in merged));
  for (let i = 0; i < changed.length; i += 500) {
    const rows = changed.slice(i, i + 500).map((k) => ({ user_id: userId, ...split(k), data: merged[k], updated_at: new Date().toISOString() }));
    const { error } = await supabase!.from("records").upsert(rows);
    if (error) throw error;
  }
  for (const kind of ["shift", "stub", "job", "state"]) {
    const ids = removed.map(split).filter((x) => x.kind === kind).map((x) => x.id);
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase!.from("records").delete().eq("user_id", userId).eq("kind", kind).in("id", ids.slice(i, i + 100));
      if (error) throw error;
    }
  }
}

async function runSync() {
  const userId = state.user?.id;
  if (!userId) return;
  const remote = await pull();
  if (state.user?.id !== userId) return; // signed out while we waited

  let meta = readMeta();
  if (meta && meta.userId !== userId) {
    // someone else's shifts are still on this device, don't mix them in
    writeData(emptyData);
    meta = null;
  }
  const base = meta?.base ?? {};
  const local = meta ? getData() : joinJobs(getData(), fromRecords(remote, emptyData));
  const merged = merge(base, toRecords(local), remote);
  writeData(fromRecords(merged, emptyData));
  writeMeta({ userId, base: remote });
  await push(userId, remote, merged);
  if (state.user?.id === userId) writeMeta({ userId, base: merged });
}

let running: Promise<boolean> | null = null;
let again = false;

// Returns false if it couldn't reach the server. Changes stay here and go up next time.
export function sync(): Promise<boolean> {
  if (!supabase || !state.user) return Promise.resolve(false);
  if (running) {
    again = true;
    return running;
  }
  setState({ status: "syncing" });
  running = (async () => {
    try {
      do {
        again = false;
        await runSync();
      } while (again);
      setState({ status: state.user ? "synced" : "idle" });
      return true;
    } catch {
      setState({ status: "error" });
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

export function startSync() {
  if (!supabase) return () => {};
  let timer: ReturnType<typeof setTimeout>;
  onEdit(() => {
    clearTimeout(timer);
    timer = setTimeout(sync, 1000);
  });
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const isNew = session?.user.id !== state.user?.id;
    setState({ user: session?.user ?? null, status: session ? state.status : "idle" });
    // Supabase asks us not to call it from inside this callback
    if (session && isNew) setTimeout(sync, 0);
  });
  const wake = () => { if (document.visibilityState === "visible") sync(); };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  return () => {
    clearTimeout(timer);
    onEdit(() => {});
    data.subscription.unsubscribe();
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
  };
}

function clearDevice() {
  setState({ user: null, status: "idle" });
  writeData(emptyData);
  localStorage.removeItem(META);
}

// Clears this device too, so the next person using it can't see your pay.
export async function signOut(force = false) {
  if (!force && !(await sync())) return false;
  await supabase!.auth.signOut({ scope: "local" });
  clearDevice();
  return true;
}

export async function deleteAccount() {
  const { error } = await supabase!.rpc("delete_my_account");
  if (error) return false;
  await supabase!.auth.signOut({ scope: "local" });
  clearDevice();
  return true;
}
