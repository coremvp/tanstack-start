import { clsx } from "clsx";

import { useId } from "react";

export function PlusGrid({
  className = "",
  children,
  showSideDots = false,
}: {
  className?: string;
  children: React.ReactNode;
  showSideDots?: boolean;
}) {
  return (
    <div className={clsx("relative", className)}>
      {showSideDots && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          <div className="absolute inset-y-0 inset-x-0 border-x border-black/5" />
          <div className="absolute inset-y-0 right-full w-[calc((100vw-100%)/2)] bg-[radial-gradient(circle,rgba(17,24,39,0.12)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]" />
          <div className="absolute inset-y-0 left-full w-[calc((100vw-100%)/2)] bg-[radial-gradient(circle,rgba(17,24,39,0.12)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]" />
        </div>
      )}
      {children}
    </div>
  );
}

export function PlusGridRow({
  className = "",
  children,
  lineStyle = "double",
  showBottomBoundary = true,
  showTopBoundary = true,
}: {
  className?: string;
  children: React.ReactNode;
  lineStyle?: "dashed" | "double" | "none";
  showBottomBoundary?: boolean;
  showTopBoundary?: boolean;
}) {
  return (
    <div
      className={clsx(
        className,
        lineStyle !== "none" && "group/row relative isolate",
        lineStyle === "double" &&
          "pt-[calc(--spacing(2)+1px)] last:pb-[calc(--spacing(2)+1px)]",
      )}
    >
      {lineStyle !== "none" && (
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2"
        >
          {lineStyle === "dashed" ? (
            <>
              {showTopBoundary && (
                <div className="absolute inset-x-0 top-0 border-t border-dashed border-black/10" />
              )}
              {showBottomBoundary && (
                <div className="absolute inset-x-0 bottom-0 hidden border-b border-dashed border-black/10 group-last/row:block" />
              )}
            </>
          ) : (
            <>
              {showTopBoundary && (
                <>
                  <div className="absolute inset-x-0 top-0 border-t border-black/5 dark:border-white/5" />
                  <div className="absolute inset-x-0 top-2 border-t border-black/5 dark:border-white/5" />
                </>
              )}
              {showBottomBoundary && (
                <>
                  <div className="absolute inset-x-0 bottom-0 hidden border-b border-black/5 dark:border-white/5 group-last/row:block" />
                  <div className="absolute inset-x-0 bottom-2 hidden border-b border-black/5 dark:border-white/5 group-last/row:block" />
                </>
              )}
            </>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export function PlusGridItem({
  className = "",
  children,
  insetBoundaryNodes = false,
  nodeTone = "muted",
  showBottomNodes = true,
  showNodes = true,
  showStartNodes = false,
  showTopNodes = true,
}: {
  className?: string;
  children: React.ReactNode;
  insetBoundaryNodes?: boolean;
  nodeTone?: "accent" | "muted";
  showBottomNodes?: boolean;
  showNodes?: boolean;
  showStartNodes?: boolean;
  showTopNodes?: boolean;
}) {
  return (
    <div className={clsx(className, "group/item relative")}>
      {showNodes && (
        <>
          {showTopNodes && (
            <>
              <PlusGridIcon
                placement="top left"
                tone={nodeTone}
                className={clsx(
                  showStartNodes ? undefined : "hidden group-first/item:block",
                  insetBoundaryNodes && "translate-x-px translate-y-px",
                )}
              />
              <PlusGridIcon
                placement="top right"
                tone={nodeTone}
                className={
                  insetBoundaryNodes
                    ? "-translate-x-px translate-y-px"
                    : undefined
                }
              />
            </>
          )}
          {showBottomNodes && (
            <>
              <PlusGridIcon
                placement="bottom left"
                tone={nodeTone}
                className={clsx(
                  showStartNodes
                    ? undefined
                    : "hidden group-first/item:group-last/row:block",
                  insetBoundaryNodes && "translate-x-px -translate-y-px",
                )}
              />
              <PlusGridIcon
                placement="bottom right"
                tone={nodeTone}
                className={clsx(
                  "hidden group-last/row:block",
                  insetBoundaryNodes && "-translate-x-px -translate-y-px",
                )}
              />
            </>
          )}
        </>
      )}
      {children}
    </div>
  );
}

export function PlusGridPattern({ className = "" }: { className?: string }) {
  const patternId = `plus-grid-pattern-${useId().replace(/:/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className={clsx(
        "pointer-events-none absolute inset-0 size-full text-orange-500/20",
        className,
      )}
    >
      <defs>
        <pattern
          id={patternId}
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M14 9V19M9 14H19"
            fill="none"
            stroke="currentColor"
            strokeLinecap="square"
            strokeWidth="1.2"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

export function PlusGridIcon({
  className = "",
  placement,
  tone = "muted",
}: {
  className?: string;
  placement: `${"top" | "bottom"} ${"right" | "left"}`;
  tone?: "accent" | "muted";
}) {
  const [yAxis, xAxis] = placement.split(" ");

  const yClass = yAxis === "top" ? "-top-2" : "-bottom-2";
  const xClass = xAxis === "left" ? "-left-2" : "-right-2";

  return (
    <svg
      viewBox="0 0 15 15"
      aria-hidden="true"
      className={clsx(
        className,
        "absolute z-100 size-[15px]",
        tone === "accent"
          ? "fill-orange-600"
          : "fill-black/20 dark:fill-white/20",
        yClass,
        xClass,
      )}
    >
      <path d="M8 0H7V7H0V8H7V15H8V8H15V7H8V0Z" />
    </svg>
  );
}
