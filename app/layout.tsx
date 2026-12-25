import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import RegisterSW from "@/components/RegisterSW";
import SyncManager from "@/components/SyncManager";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/league-gothic/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shift Tracker",
  description: "See how much you've earned so far, tips included.",
  appleWebApp: { capable: true, title: "Shift Tracker", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0e3a2f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <main className="mx-auto max-w-md px-5 pb-28 pt-[calc(1.25rem+env(safe-area-inset-top))]">{children}</main>
        <Nav />
        <RegisterSW />
        <SyncManager />
      </body>
    </html>
  );
}
