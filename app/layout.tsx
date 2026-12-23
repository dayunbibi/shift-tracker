import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import RegisterSW from "@/components/RegisterSW";
import SyncManager from "@/components/SyncManager";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shift Tracker",
  description: "See what you really make per hour, tips included.",
  appleWebApp: { capable: true, title: "Shift Tracker" },
};

export const viewport: Viewport = { themeColor: "#f6f6f4", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <main className="mx-auto max-w-md px-4 pb-28 pt-5">{children}</main>
        <Nav />
        <RegisterSW />
        <SyncManager />
      </body>
    </html>
  );
}
