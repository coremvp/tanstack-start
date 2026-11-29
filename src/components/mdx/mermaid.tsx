"use client";

import { renderMermaidSVG } from "beautiful-mermaid";
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { useEffect, useMemo, useRef } from "react";

export function Mermaid({ chart }: { chart: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  const svg = useMemo(() => {
    try {
      return renderMermaidSVG(chart, {
        bg: "var(--color-fd-background)",
        fg: "var(--color-fd-foreground)",
        muted: "var(--color-fd-foreground)",
        interactive: true,
        transparent: true,
      });
    } catch {
      return null;
    }
  }, [chart]);

  useEffect(() => {
    if (!svg) return;

    const renderedSvg = containerRef.current?.querySelector("svg");
    if (!renderedSvg) return;

    renderedSvg.style.width = "auto";
    renderedSvg.style.maxWidth = "100%";
    renderedSvg.style.maxHeight = "28rem";
    renderedSvg.style.height = "auto";
    renderedSvg.style.display = "block";
  }, [chart, svg]);

  if (!svg) {
    return (
      <CodeBlock title="Mermaid">
        <Pre>{chart}</Pre>
      </CodeBlock>
    );
  }

  return (
    <div
      ref={containerRef}
      className="mermaid not-prose mx-auto flex w-full max-w-xl justify-center overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
