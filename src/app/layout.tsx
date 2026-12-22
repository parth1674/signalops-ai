import type { Metadata } from "next";
import "./globals.css";
import "./dialogs.css";

export const metadata: Metadata = {
  title: "SignalOps AI — Incident Command",
  description: "An agentic incident-response command center with real-time signals, runbook search, and human-approved actions.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
