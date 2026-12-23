"use client";

import { useEffect } from "react";
import { startSync } from "@/lib/sync";

export default function SyncManager() {
  useEffect(() => startSync(), []);
  return null;
}
