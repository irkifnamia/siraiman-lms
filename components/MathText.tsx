"use client";
import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/** Text with math: $...$ inline and $$...$$ on its own line (LaTeX, rendered with KaTeX). */
export function MathText({ text, className = "" }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    return String(text ?? "").split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g).map((p) => {
      const block = p.startsWith("$$") && p.endsWith("$$") && p.length > 4;
      const inline = !block && p.startsWith("$") && p.endsWith("$") && p.length > 2;
      if (!block && !inline) return { html: null, text: p };
      const tex = block ? p.slice(2, -2) : p.slice(1, -1);
      return { html: katex.renderToString(tex, { displayMode: block, throwOnError: false }), text: p };
    });
  }, [text]);
  return (
    <span className={`whitespace-pre-wrap ${className}`}>
      {parts.map((p, i) => (p.html ? <span key={i} dangerouslySetInnerHTML={{ __html: p.html }} /> : <span key={i}>{p.text}</span>))}
    </span>
  );
}
