"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useData } from "@/lib/store";

const tabs = [
  { href: "/", label: "Home" },
  { href: "/shifts", label: "Shifts" },
  { href: "/pay", label: "Pay" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const path = usePathname();
  const working = useData().clockedIn !== null && path === "/"; // joins the cream panel above it
  if (path === "/shifts/edit") return null; // the form has its own save button there
  return (
    <nav aria-label="Main" className={`fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)] ${working ? "on-cream border-mist bg-cream text-pine" : "border-line bg-pine"}`}>
      <div className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href) || (t.href === "/settings" && path === "/account");
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
              className={`-mt-px flex h-15 items-center justify-center border-t-4 text-base font-semibold -outline-offset-3 ${on ? "border-current" : `border-transparent ${working ? "text-line" : "text-mist"}`}`}>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
