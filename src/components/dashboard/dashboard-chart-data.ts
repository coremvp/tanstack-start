export type ChartPeriod = "30d" | "7d";
export const defaultChartPeriod: ChartPeriod = "30d";
export type ReportingWindow = { start: string; end: string };

export function reportingWindows(
  through: string,
  period: ChartPeriod,
  range?: ReportingWindow,
) {
  const dayMilliseconds = 86_400_000;
  const end = range?.end ?? through;
  const days = range
    ? (Date.parse(range.end) - Date.parse(range.start)) / dayMilliseconds + 1
    : period === "30d"
      ? 30
      : 7;
  if (!Number.isInteger(days) || days < 1 || end > through) {
    throw new RangeError(
      "The reporting range must be within the available observations.",
    );
  }
  const shift = (days: number) =>
    new Date(Date.parse(end + "T00:00:00Z") + days * dayMilliseconds)
      .toISOString()
      .slice(0, 10);
  return {
    days,
    current: { start: shift(1 - days), end },
    previous: { start: shift(1 - days * 2), end: shift(-days) },
  };
}

export function formatChartDate(value: string, locale = "en-US") {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value + "T00:00:00Z"));
}

export const productProfiles = {
  "all-products": { label: "All products", trafficScale: 1 },
  "northstar-crm": { label: "Northstar CRM", trafficScale: 0.5 },
  "northstar-billing": { label: "Northstar Billing", trafficScale: 0.306 },
  "northstar-insights": { label: "Northstar Insights", trafficScale: 0.194 },
} as const;
export type ProductKey = keyof typeof productProfiles;
export type TrafficObservation = {
  date: string;
  desktop: number;
  mobile: number;
  sessions: number;
  signups: number;
};

// Fixed sample data by day. Changing the range filters these dates; nothing is randomly generated.
export const dailyTraffic: TrafficObservation[] = [
  { date: "2026-09-01", desktop: 178, mobile: 200, sessions: 302, signups: 24 },
  { date: "2026-09-02", desktop: 470, mobile: 410, sessions: 681, signups: 71 },
  { date: "2026-09-03", desktop: 103, mobile: 160, sessions: 209, signups: 15 },
  { date: "2026-09-04", desktop: 439, mobile: 380, sessions: 663, signups: 68 },
  { date: "2026-09-05", desktop: 88, mobile: 140, sessions: 175, signups: 12 },
  { date: "2026-09-06", desktop: 294, mobile: 250, sessions: 428, signups: 38 },
  { date: "2026-09-07", desktop: 323, mobile: 370, sessions: 557, signups: 62 },
  { date: "2026-09-08", desktop: 385, mobile: 320, sessions: 546, signups: 49 },
  { date: "2026-09-09", desktop: 438, mobile: 480, sessions: 739, signups: 85 },
  { date: "2026-09-10", desktop: 155, mobile: 200, sessions: 270, signups: 21 },
  { date: "2026-09-11", desktop: 92, mobile: 150, sessions: 197, signups: 18 },
  { date: "2026-09-12", desktop: 492, mobile: 420, sessions: 717, signups: 83 },
  { date: "2026-09-13", desktop: 81, mobile: 130, sessions: 163, signups: 11 },
  { date: "2026-09-14", desktop: 426, mobile: 380, sessions: 652, signups: 66 },
  { date: "2026-09-15", desktop: 307, mobile: 350, sessions: 518, signups: 47 },
  { date: "2026-09-16", desktop: 371, mobile: 310, sessions: 531, signups: 59 },
  { date: "2026-09-17", desktop: 475, mobile: 520, sessions: 802, signups: 89 },
  { date: "2026-09-18", desktop: 107, mobile: 170, sessions: 212, signups: 17 },
  { date: "2026-09-19", desktop: 341, mobile: 290, sessions: 496, signups: 43 },
  { date: "2026-09-20", desktop: 408, mobile: 450, sessions: 689, signups: 73 },
  { date: "2026-09-21", desktop: 169, mobile: 210, sessions: 284, signups: 23 },
  { date: "2026-09-22", desktop: 317, mobile: 270, sessions: 471, signups: 48 },
  { date: "2026-09-23", desktop: 480, mobile: 530, sessions: 827, signups: 97 },
  { date: "2026-09-24", desktop: 132, mobile: 180, sessions: 244, signups: 19 },
  { date: "2026-09-25", desktop: 141, mobile: 190, sessions: 258, signups: 22 },
  { date: "2026-09-26", desktop: 434, mobile: 380, sessions: 647, signups: 69 },
  { date: "2026-09-27", desktop: 448, mobile: 490, sessions: 763, signups: 82 },
  { date: "2026-09-28", desktop: 149, mobile: 200, sessions: 267, signups: 25 },
  { date: "2026-09-29", desktop: 103, mobile: 160, sessions: 210, signups: 14 },
  { date: "2026-09-30", desktop: 446, mobile: 400, sessions: 671, signups: 76 },
];
