"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// Markdown with $inline$ and $$display$$ LaTeX. Raw HTML is not rendered, so question text
// written by admins cannot inject scripts.
export function MathText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`math-text ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
