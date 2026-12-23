import type { Metadata } from "next";
import { Shell } from "@/components/jg/Shell";

export const metadata: Metadata = { title: "Command Center" };

export default function AiPrepLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
