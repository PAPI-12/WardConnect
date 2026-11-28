import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ActionSA WardConnect | Services at your door",
  description: "Connecting Dobsonville residents with local care, services, events, opportunities and the councillor's office.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-ZA"><body>{children}</body></html>;
}
