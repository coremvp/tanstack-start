import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function DemoDashboardPage({
  className,
  children,
  header,
  layout = "split",
  ...props
}: ComponentProps<"div"> & {
  layout?: "focused" | "split";
  header?: ReactNode;
}) {
  return (
    <div
      data-slot="demo-dashboard-page"
      className="flex w-full flex-1 flex-col"
      {...props}
    >
      {header ? (
        <div
          data-slot="dashboard-page-heading"
          className="@container/dashboard-heading bg-canvas"
        >
          <div
            className={cn(
              "mx-auto w-full px-4 pt-5 md:px-6",
              layout === "focused" ? "max-w-4xl" : "max-w-7xl",
            )}
          >
            {header}
          </div>
        </div>
      ) : null}
      <div
        data-slot="dashboard-page-content"
        className={cn(
          "mx-auto flex w-full flex-1 flex-col gap-4 px-4 py-4 md:px-6",
          layout === "focused" ? "max-w-4xl" : "max-w-7xl",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function DemoDashboardPageHeader({
  actions,
  actionsAlign = "end",
  align = "start",
  description,
  eyebrow,
  title,
  titleAccessory,
}: {
  actions?: ReactNode;
  actionsAlign?: "start" | "end";
  align?: "center" | "start";
  description: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  titleAccessory?: ReactNode;
}) {
  return (
    <section
      data-slot="demo-dashboard-page-header"
      className={cn(
        "flex flex-col gap-2",
        actions &&
          "grid gap-3 @2xl/dashboard-heading:grid-cols-[minmax(0,1fr)_auto]",
        actions &&
          (actionsAlign === "start"
            ? "@2xl/dashboard-heading:items-start"
            : "@2xl/dashboard-heading:items-end"),
        align === "center" && "items-center text-center",
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-col gap-2",
          align === "center" && "items-center",
        )}
      >
        {eyebrow}
        <div className="flex flex-col gap-1">
          <div
            className={cn(
              "flex flex-wrap items-center gap-2",
              align === "center" && "justify-center",
            )}
          >
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {titleAccessory}
          </div>
          {description ? (
            <p className="max-w-2xl text-sm leading-5 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </section>
  );
}

export function DemoDashboardSplit({
  aside,
  className,
  main,
}: {
  aside: ReactNode;
  className?: string;
  main: ReactNode;
}) {
  return (
    <div
      data-slot="demo-dashboard-split"
      className={cn(
        "grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-4">{main}</div>
      <aside className="flex min-w-0 flex-col gap-4">{aside}</aside>
    </div>
  );
}
