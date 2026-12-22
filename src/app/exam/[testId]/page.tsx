import { Suspense } from "react";
import ExamInterface from "@/legacy/ExamInterface";

export default function Page() {
  return (
    <Suspense>
      <ExamInterface />
    </Suspense>
  );
}
