"use client";

import type { AppData } from "@/lib/types";
import Poured from "./Poured";
import { useLive } from "./useLive";

export default function Earned({ data, total, tips, live }: { data: AppData; total: number; tips: number; live: boolean }) {
  const extra = useLive(data);
  return <Poured hero total={live ? total + extra : total} tips={tips} />;
}
