import { Suspense } from "react";
import GuestEntry from "@/legacy/GuestEntry";

export default function Page() {
  return (
    <Suspense>
      <GuestEntry />
    </Suspense>
  );
}
