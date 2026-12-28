"use client";

import { money } from "@/lib/calc";
import { MINIMUM_WAGE } from "@/lib/ontario";
import { useData } from "@/lib/store";

export default function MinimumWage() {
  const { settings } = useData();
  if (settings.province !== "ON") return null;
  return (
    <div className="mt-2 text-sm text-mist">
      <p>Ontario minimum wage: <strong className="font-semibold text-cream">{money(MINIMUM_WAGE.general)}</strong> since {MINIMUM_WAGE.since}</p>
      <p>Most students under 18: {money(MINIMUM_WAGE.student)}</p>
    </div>
  );
}
