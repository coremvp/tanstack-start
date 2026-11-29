import type { ReactNode } from "react";

import { PlusGrid, PlusGridItem, PlusGridRow } from "@/components/plus-grid";

export function LandingTechnicalField() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30"
    >
      <div className="h-full px-6 lg:px-8">
        <div className="mx-auto h-full max-w-2xl lg:max-w-7xl">
          <PlusGrid showSideDots className="isolate h-full">
            <div className="h-full" />
          </PlusGrid>
        </div>
      </div>
    </div>
  );
}

/**
 * Owns only the landing page's technical boundary and intersection marks.
 *
 * Each child section owns its content inset inside the shared rails. The bento
 * and editorial sections leave breathing room between their content and rails.
 */
export function LandingTechnicalSection({
  children,
  showTopBoundary = false,
}: {
  children: ReactNode;
  showTopBoundary?: boolean;
}) {
  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-40"
      >
        <div className="h-full px-6 lg:px-8">
          <div className="mx-auto h-full max-w-2xl lg:max-w-7xl">
            <PlusGrid className="h-full">
              <PlusGridRow
                className="h-full"
                lineStyle="dashed"
                showTopBoundary={showTopBoundary}
              >
                <PlusGridItem
                  className="h-full"
                  insetBoundaryNodes
                  nodeTone="accent"
                  showStartNodes
                  showTopNodes={false}
                >
                  <div className="h-full" />
                </PlusGridItem>
              </PlusGridRow>
            </PlusGrid>
          </div>
        </div>
      </div>
      <div className="[&>div]:border-t-0 [&>section]:border-t-0">
        {children}
      </div>
    </div>
  );
}
