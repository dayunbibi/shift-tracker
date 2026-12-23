"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Home" },
  { href: "/shifts", label: "Shifts" },
  { href: "/pay", label: "Pay" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 border-t border-neutral-300 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href) || (t.href === "/settings" && path === "/account");
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
              className={`flex h-14 items-center justify-center text-sm ${on ? "font-bold" : "text-neutral-600"}`}>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
