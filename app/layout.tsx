import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "75 HARD // DAILY PROOF",
  description: "A public daily accountability tracker for the 75 Hard challenge."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
