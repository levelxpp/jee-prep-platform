"use client";

import { MathText } from "@/components/MathText";
import type { Option } from "@/lib/types";

export function OptionView({ option }: { option: Option }) {
  return (
    <div className="min-w-0 flex-1">
      {option.text && <MathText text={option.text} />}
      {option.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={option.image_url} alt={`Option ${option.label}`} className="question-figure mt-1 max-h-48" />
      )}
    </div>
  );
}
