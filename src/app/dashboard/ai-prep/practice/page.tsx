import type { Metadata } from "next";
import StrikeZone from "@/components/jg/StrikeZone";

export const metadata: Metadata = { title: "Strike Zone" };

export default function Page() {
  return <StrikeZone />;
}
