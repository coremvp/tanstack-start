import {
  reportingWindows,
  type ChartPeriod,
  type ReportingWindow,
} from "@/components/dashboard/dashboard-chart-data";

export type ProjectActivityMetric = "requests" | "visitors" | "builds";
export type ProjectActivityCounts = Record<ProjectActivityMetric, number>;
export type ProjectActivityDataset = {
  from: string;
  through: string;
  observations: readonly (ProjectActivityCounts & { date: string })[];
};

const emptyCounts = (): ProjectActivityCounts => ({
  requests: 0,
  visitors: 0,
  builds: 0,
});
const metrics = ["requests", "visitors", "builds"] as const;
function shiftDay(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function buildProjectActivityReport(
  data: ProjectActivityDataset,
  period: ChartPeriod,
  range?: ReportingWindow,
) {
  if (range && range.start < data.from) {
    throw new RangeError(
      "The reporting range must be within the available observations.",
    );
  }
  const windows = reportingWindows(data.through, period, range);
  const { days } = windows;
  const previousAvailable = data.from <= windows.previous.start;
  const daily = new Map<string, ProjectActivityCounts>();
  for (const row of data.observations) {
    if (row.date < data.from || row.date > data.through) continue;
    const counts = daily.get(row.date) ?? emptyCounts();
    for (const metric of metrics) counts[metric] += row[metric];
    daily.set(row.date, counts);
  }
  const current = emptyCounts();
  const previous = previousAvailable ? emptyCounts() : null;
  const points = Array.from({ length: days }, (_, index) => {
    const date = shiftDay(windows.current.start, index);
    const previousDate = shiftDay(date, -days);
    const counts = daily.get(date) ?? emptyCounts();
    const prior = previousAvailable
      ? (daily.get(previousDate) ?? emptyCounts())
      : null;
    for (const metric of metrics) {
      current[metric] += counts[metric];
      if (previous && prior) previous[metric] += prior[metric];
    }
    return { date, previousDate, ...counts, previous: prior };
  });
  return { windows, current, previous, points };
}
