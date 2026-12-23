import type { Metadata } from "next";
import "@tabler/icons-webfont/dist/tabler-icons-outline.min.css";
import "./ultimate.css";
import { UltShell } from "./UltShell";

export const metadata: Metadata = { title: "Hyper-Personalized Training · JEEGPT" };

export default function UltimateLayout({ children }: { children: React.ReactNode }) {
  return <UltShell>{children}</UltShell>;
}
