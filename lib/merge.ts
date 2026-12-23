import type { AppData, Job, PayStub, Shift } from "./types";

// Data as a flat list, like { "shift:abc": {...} }, so each item syncs on its own.
export type Records = Record<string, unknown>;

export function toRecords(d: AppData): Records {
  const r: Records = { "state:settings": d.settings };
  d.jobs.forEach((j) => { r[`job:${j.id}`] = j; });
  d.shifts.forEach((s) => { r[`shift:${s.id}`] = s; });
  d.stubs.forEach((s) => { r[`stub:${s.jobId}_${s.periodStart}`] = s; });
  if (d.clockedIn) r["state:clock"] = d.clockedIn;
  return r;
}

export function fromRecords(r: Records, empty: AppData): AppData {
  const all = (kind: string) => Object.keys(r).filter((k) => k.startsWith(`${kind}:`)).map((k) => r[k]);
  const jobs = all("job") as Job[];
  const known = (x: { jobId: string }) => jobs.some((j) => j.id === x.jobId);
  const clock = (r["state:clock"] as AppData["clockedIn"]) ?? null;
  return {
    jobs,
    shifts: (all("shift") as Shift[]).filter(known),
    stubs: (all("stub") as PayStub[]).filter(known),
    clockedIn: clock && known(clock) ? clock : null,
    settings: { ...empty.settings, ...(r["state:settings"] as object) },
  };
}

// Postgres reorders JSON keys, so sort them before comparing.
export function same(a: unknown, b: unknown): boolean {
  const sorted = (v: unknown) =>
    JSON.stringify(v, (_, x) =>
      x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)))
        : x);
  return sorted(a) === sorted(b);
}

// base is what both sides looked like after the last sync. Whoever changed an item
// since then wins. If both did, this device wins, but an edit always beats a delete.
export function merge(base: Records, local: Records, remote: Records): Records {
  const out: Records = {};
  for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const [b, l, r] = [base[key], local[key], remote[key]];
    let pick = l;
    if (same(l, b)) pick = r;
    else if (same(r, b)) pick = l;
    else if (b === undefined) pick = r ?? l;
    else pick = l ?? r;
    if (pick !== undefined) out[key] = pick;
  }
  return out;
}

// First sign-in on a device that already has data. If the same job was typed in on
// both devices, use the account's copy so jobs and shifts don't show up twice.
export function joinJobs(local: AppData, remote: AppData): AppData {
  const ids = new Map<string, string>();
  for (const j of local.jobs) {
    const match = remote.jobs.find((r) => r.id === j.id || r.name.trim().toLowerCase() === j.name.trim().toLowerCase());
    if (match) ids.set(j.id, match.id);
  }
  const id = (x: string) => ids.get(x) ?? x;
  const move = <T extends { jobId: string }>(x: T): T => ({ ...x, jobId: id(x.jobId) });
  return {
    ...local,
    jobs: local.jobs.filter((j) => !ids.has(j.id)),
    shifts: local.shifts.map(move).filter((s) =>
      !remote.shifts.some((r) => r.jobId === s.jobId && r.date === s.date && r.start === s.start && r.end === s.end)),
    stubs: local.stubs.map(move),
    clockedIn: local.clockedIn && move(local.clockedIn),
  };
}
