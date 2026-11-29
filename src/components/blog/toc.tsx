"use client";

import { useActiveAnchor } from "fumadocs-core/toc";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TocItem = {
  url: string;
  title: ReactNode;
  depth: number;
};

export function TableOfContents({ toc }: { toc: TocItem[] }) {
  const activeAnchor = useActiveAnchor();
  const activeId = activeAnchor ? `#${activeAnchor}` : "";

  return (
    <nav
      aria-label="On this page"
      className="max-h-[calc(100vh-8rem)] space-y-4 overflow-y-auto pr-4 pl-6"
    >
      <h2 className="text-xs font-bold tracking-wider text-gray-950 uppercase">
        On this page
      </h2>
      <ul className="space-y-2.5">
        {toc.map((item) => {
          const isActive = activeId === item.url;

          return (
            <li
              key={item.url}
              style={{ paddingLeft: `${Math.max(0, (item.depth - 2) * 12)}px` }}
            >
              <a
                href={item.url}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "block rounded-sm py-0.5 text-sm leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500",
                  isActive
                    ? "font-semibold text-gray-950"
                    : "text-gray-500 hover:text-gray-900",
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
