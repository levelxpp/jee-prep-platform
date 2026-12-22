import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "JEEGPT · OnlyAdvanced", template: "%s · JEEGPT" },
  description:
    "JEE Advanced preparation: real past papers under exam conditions, exact partial marking, deep analysis, live leaderboards and an AI mentor.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
