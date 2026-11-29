"use client";

import { useFormatter, useLocale, useTranslations } from 'use-intl';

import type { COBEOptions, Globe, Marker } from "cobe";
import { Move } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CountryFlag } from "@/components/ui/country-flag";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { resolveCountryLocation } from "@/lib/country-locations";
import { cn } from "@/lib/utils";
import { AnalyticsComparison } from "./analytics-comparison";

export interface GeographicAudienceGlobeProps {
  /** One aggregate per country; codes and names resolve through the shared lookup. */
  countries: readonly {
    country: string;
    value: number;
    previousValue: number | null;
  }[];
  total: number | null;
  previousTotal: number | null;
  periodDays: number;
  className?: string;
}

type Location = NonNullable<ReturnType<typeof resolveCountryLocation>>;
type AnchorStyle = CSSProperties & { positionAnchor: string };
type Controls = {
  update: (markers: Marker[]) => void;
  focus: (location: Location) => void;
};

/** Display only: the caller supplies the data, date filtering and comparison. */
export function GeographicAudienceGlobe({
  countries,
  total,
  previousTotal,
  periodDays,
  className,
}: GeographicAudienceGlobeProps) {
  const t = useTranslations("GeographicGlobe");
  const locale = useLocale();
  const format = useFormatter();
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const countryName = (location: Location) =>
    countryNames.of(location.code) ?? location.name;
  const id = useId().replace(/:/g, "");
  const [selectedCountry, setSelectedCountry] = useState<string>();
  const [unavailable, setUnavailable] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const rows = useMemo(
    () =>
      countries
        .map((row) => ({
          ...row,
          location: resolveCountryLocation(row.country),
        }))
        .sort((a, b) => b.value - a.value),
    [countries],
  );
  const mapped = rows.filter((row) => row.location && row.value > 0);
  const active =
    mapped.find((row) => row.country === selectedCountry) ?? mapped[0];
  const markers = useMemo<Marker[]>(
    () =>
      rows.flatMap((row) =>
        row.location && row.value > 0
          ? [
              {
                id: `${id}-${row.location.code}`,
                location: [row.location.latitude, row.location.longitude],
                size:
                  0.018 +
                  Math.sqrt(
                    total !== null && total > 0 ? row.value / total : 0,
                  ) *
                    0.03,
                color:
                  row.country === active?.country
                    ? [0.975, 0.41, 0.075]
                    : [0.65, 0.62, 0.59],
              },
            ]
          : [],
      ),
    [rows, total, active?.country, id],
  );
  const latestMarkers = useRef(markers);
  const previousCountry = useRef(active?.country);
  const pendingFocus = useRef<Location | null>(null);
  const hasLocations = mapped.length > 0;

  useEffect(() => {
    latestMarkers.current = markers;
    controlsRef.current?.update(markers);
    if (active?.location && previousCountry.current !== active.country) {
      pendingFocus.current = active.location;
      controlsRef.current?.focus(active.location);
    }
    previousCountry.current = active?.country;
  }, [markers, active]);

  useEffect(() => {
    const host = hostRef.current,
      canvas = canvasRef.current,
      stage = stageRef.current;
    if (!host || !canvas || !stage || !hasLocations || unavailable) return;
    let disposed = false,
      globe: Globe | undefined,
      frame = 0,
      warmFrames = 60;
    let phi = 5.75,
      theta = 0.35;
    let flight:
      | {
          start: number;
          phi: number;
          theta: number;
          delta: number;
          targetTheta: number;
        }
      | undefined;
    let drag: { x: number; y: number } | undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    function themeOptions(): Pick<
      COBEOptions,
      "dark" | "baseColor" | "glowColor"
    > {
      const dark = document.documentElement.classList.contains("dark");
      canvas!.style.mixBlendMode = dark ? "normal" : "multiply";
      return {
        dark: dark ? 1 : 0,
        baseColor: dark ? [0.45, 0.45, 0.5] : [1, 1, 1],
        glowColor: dark ? [0.12, 0.12, 0.14] : [1, 1, 1],
      };
    }
    // Follow the existing dashboard theme owner without resetting the camera.
    const themeObserver = new MutationObserver(() => {
      globe?.update(themeOptions());
      schedule();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    function draw() {
      globe?.update({ phi, theta });
      for (const pin of host!.querySelectorAll<HTMLButtonElement>(
        "[data-country-pin]",
      )) {
        const visible = Number(getComputedStyle(pin).opacity) > 0.5;
        pin.tabIndex = visible ? 0 : -1;
        pin.style.pointerEvents = visible ? "auto" : "none";
        pin.setAttribute("aria-hidden", String(!visible));
      }
      const label = host!.querySelector<HTMLElement>("[data-country-label]");
      if (!label) return;
      label.style.transform = "none";
      const bounds = label.getBoundingClientRect(),
        region = stage!.getBoundingClientRect();
      const pin = host!.querySelector<HTMLButtonElement>(
        `[data-country-pin="${label.dataset.countryLabel}"]`,
      );
      const x = Math.max(
        region.left + 12 - bounds.left,
        Math.min(0, region.right - 12 - bounds.right),
      );
      let y =
        bounds.top < region.top + 12 && pin
          ? pin.getBoundingClientRect().bottom + 18 - bounds.top
          : 0;
      y = Math.min(y, region.bottom - 12 - bounds.bottom);
      label.style.transform = `translate(${x}px,${y}px)`;
    }
    function tick(now: number) {
      frame = 0;
      if (disposed || document.hidden) return;
      if (flight) {
        const progress = Math.min(1, (now - flight.start) / 620),
          ease = 1 - (1 - progress) ** 3;
        phi = flight.phi + flight.delta * ease;
        theta = flight.theta + (flight.targetTheta - flight.theta) * ease;
        if (progress === 1) flight = undefined;
      }
      draw();
      if (warmFrames > 0) warmFrames--;
      if (flight || warmFrames > 0) schedule();
    }
    function schedule() {
      if (!disposed && !frame) frame = requestAnimationFrame(tick);
    }
    function focus(location: Location) {
      const targetPhi = 1.5 * Math.PI - (location.longitude * Math.PI) / 180;
      const delta = ((targetPhi - phi + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      const targetTheta = (location.latitude * Math.PI) / 180;
      if (reducedMotion.matches) {
        phi += delta;
        theta = targetTheta;
        flight = undefined;
      } else
        flight = { start: performance.now(), phi, theta, delta, targetTheta };
      schedule();
    }
    function pointerDown(event: PointerEvent) {
      if ((event.target as Element).closest("button") || event.button !== 0)
        return;
      flight = undefined;
      drag = { x: event.clientX, y: event.clientY };
      host!.setPointerCapture(event.pointerId);
    }
    function pointerMove(event: PointerEvent) {
      if (!drag) return;
      phi += (event.clientX - drag.x) * 0.006;
      theta = Math.max(
        -1.3,
        Math.min(1.3, theta + (event.clientY - drag.y) * 0.003),
      );
      drag = { x: event.clientX, y: event.clientY };
      schedule();
    }
    function pointerEnd() {
      drag = undefined;
    }
    function visibilityChange() {
      if (!document.hidden) schedule();
    }
    function contextLost(event: Event) {
      if (disposed) return;
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      setUnavailable(true);
    }
    const resize = new ResizeObserver(() => {
      globe?.update({
        width: host.clientWidth,
        height: host.clientHeight,
      });
      schedule();
    });

    // Load WebGL after the page heading; no continuous rotation or idle render loop.
    import("cobe")
      .then(({ default: createGlobe }) => {
        if (disposed) return;
        globe = createGlobe(canvas, {
          devicePixelRatio: pixelRatio,
          width: host.clientWidth,
          height: host.clientHeight,
          phi,
          theta,
          ...themeOptions(),
          diffuse: 1.2,
          mapSamples: 18000,
          mapBrightness: 6,
          mapBaseBrightness: 0,
          markerColor: [0.975, 0.41, 0.075],
          markers: latestMarkers.current,
        });
        controlsRef.current = {
          focus,
          update: (next) => {
            globe?.update({ markers: next });
            schedule();
          },
        };
        if (pendingFocus.current) focus(pendingFocus.current);
        resize.observe(host);
        schedule();
      })
      .catch(() => {
        if (!disposed) setUnavailable(true);
      });
    host.addEventListener("pointerdown", pointerDown);
    host.addEventListener("pointermove", pointerMove);
    host.addEventListener("pointerup", pointerEnd);
    host.addEventListener("pointercancel", pointerEnd);
    host.addEventListener("lostpointercapture", pointerEnd);
    canvas.addEventListener("webglcontextlost", contextLost);
    document.addEventListener("visibilitychange", visibilityChange);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      themeObserver.disconnect();
      controlsRef.current = null;
      globe?.destroy();
      host.removeEventListener("pointerdown", pointerDown);
      host.removeEventListener("pointermove", pointerMove);
      host.removeEventListener("pointerup", pointerEnd);
      host.removeEventListener("pointercancel", pointerEnd);
      host.removeEventListener("lostpointercapture", pointerEnd);
      canvas.removeEventListener("webglcontextlost", contextLost);
      document.removeEventListener("visibilitychange", visibilityChange);
    };
  }, [hasLocations, unavailable]);

  function select(country: string) {
    setSelectedCountry(country);
    const location = resolveCountryLocation(country);
    if (location && country === active?.country) {
      pendingFocus.current = location;
      controlsRef.current?.focus(location);
    }
  }
  const anchorStyle = (code: string): AnchorStyle => ({
    positionAnchor: `--cobe-${id}-${code}`,
    opacity: `var(--cobe-visible-${id}-${code},0)`,
  });
  const unmapped = rows.reduce(
    (sum, row) => sum + (row.location ? 0 : row.value),
    0,
  );

  return (
    <Card
      className={cn("min-w-0 gap-0 overflow-hidden py-0", className)}
      aria-label={t("globe")}
      role="region"
      data-dashboard-section="audience-globe"
      style={{ "--dashboard-card-content-padding": "0" } as CSSProperties}
    >
      <CardHeader className="flex flex-col gap-2 px-4 md:flex-row md:items-center md:justify-between md:gap-6 sm:px-6">
        <CardTitle>
          <h2>{t("audience")}</h2>
        </CardTitle>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            <strong className="font-semibold text-foreground tabular-nums">
              {total === null ? "—" : format.number(total)}
            </strong>{" "}
            {t("visitorUnit", { count: total ?? 0 })}
          </span>
          <span className="inline-flex flex-wrap items-center gap-1 text-xs">
            {total !== null && (
              <AnalyticsComparison
                current={total}
                previous={previousTotal}
                compact
              />
            )}
            <span>
              {previousTotal === null
                ? t("previousUnavailable")
                : t("previousDays", { days: periodDays })}
            </span>
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <div
          ref={stageRef}
          className="relative h-[292px] overflow-hidden bg-[radial-gradient(ellipse_47%_94%_at_50%_48%,color-mix(in_oklab,var(--primary)_12%,var(--card))_0%,color-mix(in_oklab,var(--primary)_6%,var(--card))_36%,color-mix(in_oklab,var(--primary)_2%,var(--card))_67%,var(--card)_100%)] min-[360px]:h-[328px] md:h-[488px]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--muted-foreground)_0.6px,transparent_0.6px)] bg-size-[18px_18px] opacity-20 mask-[radial-gradient(ellipse_65%_80%_at_50%_50%,#000,transparent_80%)]"
          />
          {hasLocations && !unavailable ? (
            <>
              <div
                ref={hostRef}
                className="absolute -top-9 left-1/2 size-[364px] -translate-x-1/2 cursor-grab touch-pan-y active:cursor-grabbing min-[360px]:-top-[41px] min-[360px]:size-[410px] md:-top-[46px] md:size-[580px]"
              >
                <canvas
                  ref={canvasRef}
                  className="block size-full"
                  aria-hidden="true"
                />
                <div className="hidden supports-[position-anchor:--country]:contents">
                  {mapped.map((row) => {
                    const code = row.location!.code,
                      selected = row.country === active?.country;
                    const style = anchorStyle(code);
                    return (
                      <button
                        key={row.country}
                        type="button"
                        data-country-pin={code}
                        style={style}
                        aria-label={t("focusCountry", {
                          country: countryName(row.location!),
                        })}
                        aria-pressed={selected}
                        onClick={() => select(row.country)}
                        className={cn(
                          "absolute top-[anchor(center)] left-[anchor(center)] z-10 grid size-[25px] -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border bg-background p-[3px] shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                          selected &&
                            "border-2 border-primary ring-4 ring-primary/10",
                        )}
                      >
                        <CountryFlag
                          country={code}
                          className="size-[19px]! rounded-full! bg-cover! ring-0"
                        />
                      </button>
                    );
                  })}
                  {active?.location && (
                    <div
                      data-country-label={active.location.code}
                      style={anchorStyle(active.location.code)}
                      aria-live="polite"
                      aria-atomic="true"
                      className="pointer-events-none absolute bottom-[anchor(top)] left-[anchor(center)] z-20 w-max max-w-55 min-w-41 -translate-x-1/2 -translate-y-6 rounded-lg border border-border/80 bg-background/95 px-3 py-2.5 text-left shadow-md md:top-[anchor(center)] md:right-[anchor(left)] md:bottom-auto md:left-auto md:min-w-48 md:-translate-x-[22px] md:-translate-y-1/2 md:px-4 md:py-3"
                    >
                      <p className="text-sm font-semibold">
                        {countryName(active.location)}
                      </p>
                      <p className="mt-0.5 flex items-baseline gap-1.5">
                        <strong className="text-xl font-semibold tracking-tight tabular-nums md:text-[22px]">
                          {format.number(active.value)}
                        </strong>
                        <span className="text-xs text-muted-foreground">
                          {t("visitorUnit", { count: active.value })}
                        </span>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                        <AnalyticsComparison
                          current={active.value}
                          previous={active.previousValue}
                          compact
                        />
                        <span className="text-muted-foreground">
                          {active.previousValue === null
                            ? t("previousUnavailable")
                            : t("previousDays", { days: periodDays })}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <p className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-1.5 text-xs text-muted-foreground md:bottom-4 md:left-6">
                <Move aria-hidden="true" className="size-3.5" />
                {t("drag")}
              </p>
            </>
          ) : (
            <Empty className="h-full border-0">
              <EmptyHeader>
                <EmptyTitle>
                  {unavailable
                    ? t("fallbackTitle")
                    : total === null
                      ? t("unavailableTitle")
                      : t("emptyTitle")}
                </EmptyTitle>
                <EmptyDescription>
                  {unavailable
                    ? t("fallbackDescription")
                    : total === null
                      ? t("unavailableDescription")
                      : total > 0
                        ? t("unmappedDescription")
                        : t("emptyDescription")}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </CardContent>
      {rows.length > 0 && (
        <CardFooter className="block px-3 py-2 sm:px-6">
          <Table
            className="table-fixed text-[13px] md:text-sm"
            aria-label={t("byCountry")}
          >
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 w-[43%] pl-0 text-xs md:w-[52%]">
                  {t("country")}
                </TableHead>
                <TableHead className="h-9 px-0 text-right text-xs">
                  {t("visitors")}
                </TableHead>
                <TableHead className="h-9 px-0 text-right text-xs">
                  {t("share")}
                </TableHead>
                <TableHead className="h-9 pr-0 text-right text-xs">
                  {t("change")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.country} className="hover:bg-transparent">
                  <TableCell className="py-1.5 pl-0 pr-1">
                    <button
                      type="button"
                      disabled={!row.location || row.value <= 0}
                      onClick={() => select(row.country)}
                      aria-pressed={row.country === active?.country}
                      className="relative flex min-h-8 w-full max-w-90 cursor-pointer items-center gap-1.5 rounded-sm px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default md:gap-2.5 md:px-2"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-y-0 left-0 rounded-sm bg-muted-foreground/10",
                          row.country === active?.country && "bg-primary/10",
                        )}
                        style={{
                          width: `${rows[0].value > 0 ? (row.value / rows[0].value) * 100 : 0}%`,
                        }}
                      />
                      <CountryFlag
                        country={row.country}
                        className="relative text-xs md:text-sm"
                      />
                      <span
                        className={cn(
                          "relative whitespace-normal text-muted-foreground",
                          row.country === active?.country &&
                            "font-medium text-foreground",
                        )}
                      >
                        {row.location ? countryName(row.location) : row.country}
                      </span>
                    </button>
                  </TableCell>
                  <TableCell className="px-0 text-right tabular-nums">
                    {format.number(row.value)}
                  </TableCell>
                  <TableCell className="px-0 text-right text-muted-foreground tabular-nums">
                    {format.number(
                      total !== null && total > 0 ? row.value / total : 0,
                      {
                        style: "percent",
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      },
                    )}
                  </TableCell>
                  <TableCell className="pr-0 pl-0 text-right text-xs md:text-[13px]">
                    <AnalyticsComparison
                      current={row.value}
                      previous={row.previousValue}
                      compact
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {unmapped > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("unmapped", { count: unmapped })}
            </p>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
