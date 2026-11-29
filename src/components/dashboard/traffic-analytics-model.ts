import {
  reportingWindows,
  type ChartPeriod,
  type ReportingWindow,
} from "./dashboard-chart-data";

export type TrafficMetric = "visitors" | "sessions" | "signups";
export type TrafficCounts = Record<TrafficMetric, number>;
export type TrafficDimension =
  | "source"
  | "page"
  | "device"
  | "browser"
  | "country";
export type TrafficSample = TrafficCounts &
  Record<TrafficDimension, string> & {
    date: string;
    product: string;
  };
export type TrafficDataset = {
  from: string;
  through: string;
  observations: readonly TrafficSample[];
};
export type TrafficFocus = { dimension: "source" | "page"; value: string };

const dayMilliseconds = 86_400_000;
function shiftDay(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMilliseconds)
    .toISOString()
    .slice(0, 10);
}

export function comparePeriods(current: number, previous: number | null) {
  if (previous === null)
    return { change: null, percent: null, direction: "unknown" as const };
  const change = current - previous;
  return {
    change,
    percent: previous ? (change / previous) * 100 : current ? null : 0,
    direction:
      change > 0
        ? ("up" as const)
        : change < 0
          ? ("down" as const)
          : ("flat" as const),
  };
}

const emptyCounts = (): TrafficCounts => ({
  visitors: 0,
  sessions: 0,
  signups: 0,
});
function total(rows: readonly TrafficSample[]) {
  return rows.reduce(
    (sum, row) => ({
      visitors: sum.visitors + row.visitors,
      sessions: sum.sessions + row.sessions,
      signups: sum.signups + row.signups,
    }),
    emptyCounts(),
  );
}

export function buildTrafficReport(
  data: TrafficDataset,
  options: {
    period: ChartPeriod;
    range?: ReportingWindow;
    product?: string;
    focus?: TrafficFocus;
  },
) {
  if (options.range && options.range.start < data.from) {
    throw new RangeError(
      "The reporting range must be within the available observations.",
    );
  }
  const windows = reportingWindows(data.through, options.period, options.range);
  const { days } = windows;
  // Coverage belongs to the dataset, never to the first observation of a filter.
  const previousAvailable = data.from <= windows.previous.start;
  const matches = (row: TrafficSample) =>
    (!options.product || row.product === options.product) &&
    (!options.focus || row[options.focus.dimension] === options.focus.value);
  const selected = data.observations.filter(matches);
  const within = (row: TrafficSample, window: { start: string; end: string }) =>
    row.date >= window.start && row.date <= window.end;
  const currentRows = selected.filter((row) => within(row, windows.current));
  const previousRows = selected.filter((row) => within(row, windows.previous));
  const daily = (rows: readonly TrafficSample[]) => {
    const map = new Map<string, TrafficCounts>();
    for (const row of rows) {
      const counts = map.get(row.date) ?? emptyCounts();
      for (const metric of ["visitors", "sessions", "signups"] as const)
        counts[metric] += row[metric];
      map.set(row.date, counts);
    }
    return map;
  };
  const currentByDate = daily(currentRows);
  const previousByDate = daily(previousRows);
  const points = Array.from({ length: days }, (_, index) => {
    const date = shiftDay(windows.current.start, index);
    const previousDate = shiftDay(date, -days);
    return {
      date,
      previousDate,
      ...(currentByDate.get(date) ?? emptyCounts()),
      previous: previousAvailable
        ? (previousByDate.get(previousDate) ?? emptyCounts())
        : null,
    };
  });
  const current = total(currentRows);
  const previous = previousAvailable ? total(previousRows) : null;

  function breakdown(dimension: TrafficDimension) {
    const labels = new Set(
      [...currentRows, ...previousRows].map((row) => row[dimension]),
    );
    return [...labels]
      .map((label) => {
        const rows = currentRows.filter((row) => row[dimension] === label);
        const prior = previousRows.filter((row) => row[dimension] === label);
        const value = total(rows).visitors;
        const previousValue = previousAvailable ? total(prior).visitors : null;
        const byDate = daily(rows);
        const priorByDate = daily(prior);
        return {
          label,
          value,
          previousValue,
          share: current.visitors ? value / current.visitors : 0,
          comparison: comparePeriods(value, previousValue),
          trend: points.map((point) => ({
            date: point.date,
            visitors: byDate.get(point.date)?.visitors ?? 0,
            previousVisitors: previousAvailable
              ? (priorByDate.get(point.previousDate)?.visitors ?? 0)
              : null,
          })),
        };
      })
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  }
  return {
    windows,
    current,
    previous,
    points,
    signupRate: current.visitors
      ? (current.signups / current.visitors) * 100
      : 0,
    sources: breakdown("source"),
    pages: breakdown("page"),
    devices: breakdown("device"),
    browsers: breakdown("browser"),
    countries: breakdown("country"),
  };
}

export type TrafficReport = ReturnType<typeof buildTrafficReport>;
