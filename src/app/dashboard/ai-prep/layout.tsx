import type { Metadata } from "next";
import "@tabler/icons-webfont/dist/tabler-icons-outline.min.css";
import "@/components/ult/ultimate.css";
import { UltShell } from "@/components/ult/UltShell";

export const metadata: Metadata = { title: "JEEGPT · Adaptive prep workspace" };

export default function AiPrepLayout({ children }: { children: React.ReactNode }) {
  return <UltShell>{children}</UltShell>;
}
