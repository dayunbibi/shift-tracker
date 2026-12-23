"use client";

import { useEffect } from "react";

export default function RegisterSW() {
  useEffect(() => {
    // skipped in dev, otherwise you keep seeing old code
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
