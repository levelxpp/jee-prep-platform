import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EduNext: JEE test prep", template: "%s · EduNext" },
  description:
    "Timed JEE mock tests with real past papers, JEE Advanced partial marking, detailed analysis, live leaderboards and AI practice.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
