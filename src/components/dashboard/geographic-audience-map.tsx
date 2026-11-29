"use client";

import { useFormatter, useLocale, useTranslations } from 'use-intl';

import { Globe } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { CountryFlag } from "@/components/ui/country-flag";
import { DottedMap, type Marker } from "@/components/ui/dotted-map";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { resolveCountryLocation } from "@/lib/country-locations";
import { cn } from "@/lib/utils";

export interface GeographicAudienceMapProps {
  countries: readonly { country: string; value: number }[];
  total: number;
  metricLabel?: string;
  activeCountry?: string;
  onCountryChange?: (country: string) => void;
  className?: string;
}

type CountryMarker = Marker & {
  code: string;
  country: string;
  name: string;
  value: number;
  share: number;
};

/** Country totals supplied by the caller; coordinates resolve locally from codes or names. */
export function GeographicAudienceMap({
  countries,
  total,
  metricLabel,
  activeCountry,
  onCountryChange,
  className,
}: GeographicAudienceMapProps) {
  const t = useTranslations("GeographicMap");
  const locale = useLocale();
  const format = useFormatter();
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const metricFor = (count: number) =>
    metricLabel ?? t("visitorUnit", { count });
  const shareText = (share: number) =>
    format.number(share, { style: "percent", maximumFractionDigits: 1 });
  const [localCountry, setLocalCountry] = useState<string>();
  const markers: CountryMarker[] = countries
    .flatMap(({ country, value }) => {
      const location = resolveCountryLocation(country);
      if (!location || value <= 0) return [];
      const share = total > 0 ? value / total : 0;
      return [
        {
          code: location.code,
          country,
          name: countryNames.of(location.code) ?? location.name,
          lat: location.latitude,
          lng: location.longitude,
          value,
          share,
          size: 0.35,
        },
      ];
    })
    .sort((a, b) => b.value - a.value);
  const selectedCode = resolveCountryLocation(
    activeCountry ?? localCountry ?? "",
  )?.code;
  const active =
    markers.find((marker) => marker.code === selectedCode) ?? markers[0];
  const unmapped = countries.reduce(
    (sum, row) =>
      sum + (resolveCountryLocation(row.country) ? 0 : Math.max(0, row.value)),
    0,
  );
  function selectCountry(country: string) {
    setLocalCountry(country);
    onCountryChange?.(country);
  }

  return (
    <figure
      className={cn("flex min-w-0 flex-col gap-3", className)}
      aria-label={t("worldMap")}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Globe aria-hidden="true" className="size-3.5" />
          {t("globalAudience")}
        </h3>
        <Badge variant="outline">
          {t("countryCount", { count: markers.length })}
        </Badge>
      </div>
      <div className="relative aspect-[2/1] w-full">
        <DottedMap<CountryMarker>
          markers={markers}
          mapSamples={5000}
          dotRadius={0.23}
          dotColor="color-mix(in oklab, var(--muted-foreground) 65%, transparent)"
          markerColor="var(--primary)"
          role="group"
          aria-label={t("locations")}
          renderMarkerOverlay={({ marker, x, y }) => {
            const selected = marker.code === active?.code;
            const location = resolveCountryLocation(marker.code)!;
            const r = 2.5;
            const fontSize = 1.8;
            const labelHeight = 4.5;
            const labelWidth = marker.name.length * fontSize * 0.56 + 2.8;
            const labelGap = 1.2;
            const neighbours = markers.filter(
              (other) =>
                other.code !== marker.code &&
                Math.abs(other.lng - location.longitude) < 20 &&
                Math.abs(other.lat - location.latitude) < 12,
            );
            const easternNeighbour = neighbours.some(
              (other) => other.lng > location.longitude,
            );
            const markerY =
              y + (easternNeighbour ? -3.2 : neighbours.length > 0 ? 3.2 : 0);
            const labelOnLeft =
              easternNeighbour || x + r + labelGap + labelWidth > 149;
            const labelX = labelOnLeft
              ? Math.max(0.5, x - r - labelGap - labelWidth)
              : x + r + labelGap;
            const flagRadius = r - 0.4;
            return (
              <g
                role="button"
                tabIndex={0}
                aria-label={t("markerLabel", {
                  country: marker.name,
                  count: marker.value,
                  metric: metricFor(marker.value),
                  share: shareText(marker.share),
                })}
                aria-pressed={selected}
                className="group cursor-pointer outline-none"
                onMouseEnter={() => selectCountry(marker.country)}
                onFocus={() => selectCountry(marker.country)}
                onClick={() => selectCountry(marker.country)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectCountry(marker.country);
                  }
                }}
              >
                <title>
                  {t("markerTitle", {
                    country: marker.name,
                    count: marker.value,
                    metric: metricFor(marker.value),
                  })}
                </title>
                {markerY !== y && (
                  <line
                    x1={x}
                    y1={y}
                    x2={x}
                    y2={markerY}
                    stroke="var(--primary)"
                    strokeWidth={0.25}
                    pointerEvents="none"
                  />
                )}
                <circle cx={x} cy={markerY} r={r + 1} fill="transparent" />
                <circle
                  cx={x}
                  cy={markerY}
                  r={r + 0.9}
                  fill="var(--primary)"
                  fillOpacity={selected ? 0.12 : 0}
                  pointerEvents="none"
                />
                <circle
                  cx={x}
                  cy={markerY}
                  r={r}
                  fill="var(--background)"
                  stroke="var(--primary)"
                  strokeWidth={0.45}
                  className="group-focus-visible:stroke-[0.75px]"
                  pointerEvents="none"
                />
                <foreignObject
                  x={x - flagRadius}
                  y={markerY - flagRadius}
                  width={flagRadius * 2}
                  height={flagRadius * 2}
                  aria-hidden="true"
                  className="overflow-visible"
                >
                  <div className="flex size-full items-center justify-center overflow-hidden rounded-full">
                    <CountryFlag
                      country={marker.code}
                      className="h-full! w-full! rounded-full! bg-cover! text-[3px] ring-0"
                    />
                  </div>
                </foreignObject>
                <g aria-hidden="true" className="hidden sm:inline">
                  <rect
                    x={labelX}
                    y={markerY - labelHeight / 2}
                    width={labelWidth}
                    height={labelHeight}
                    rx={labelHeight / 2}
                    fill={
                      selected ? "var(--foreground)" : "var(--muted-foreground)"
                    }
                  />
                  <text
                    x={labelX + labelWidth / 2}
                    y={markerY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={fontSize}
                    fontWeight={500}
                    fill="var(--background)"
                  >
                    {marker.name}
                  </text>
                </g>
              </g>
            );
          }}
        />
        {!active && (
          <Empty className="absolute inset-0 border-0 bg-background/85">
            <EmptyHeader>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
      <figcaption className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <div
          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
          aria-live="polite"
          aria-atomic="true"
        >
          {active && (
            <>
              <CountryFlag country={active.code} />
              <span className="font-medium">{active.name}</span>
              <span className="tabular-nums text-muted-foreground">
                {t("activeSummary", {
                  count: active.value,
                  metric: metricFor(active.value),
                  share: shareText(active.share),
                })}
              </span>
            </>
          )}
        </div>
        {unmapped > 0 && (
          <span className="w-full text-muted-foreground">
            {t("unmapped", { count: unmapped, metric: metricFor(unmapped) })}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
