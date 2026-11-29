import {
  reportingWindows,
  type ChartPeriod,
  type ReportingWindow,
} from "@/components/dashboard/dashboard-chart-data";

export type ActivityKind = "Upgrade" | "New" | "Recovered" | "Churn";
export interface ActivityEvent {
  id: string;
  customer: string;
  title: string;
  description: string;
  occurredAt: string;
  kind: ActivityKind;
  mrrChange: number;
  recoveredRevenue?: number;
}
export interface ActivityGroup {
  date: string;
  label: string;
  events: ActivityEvent[];
}
export type ActivityFilter = "all" | "revenue" | "recovered";
export type ActivitySort = "newest" | "oldest" | "name";

const DAY = 86_400_000;
const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

// The demo passes its fixed reporting cutoff, so the sample data never claims to be live.
export function selectActivityEvents(
  events: readonly ActivityEvent[],
  {
    period,
    through,
    range,
    query,
    kind,
    sort,
    searchText,
    searchLocale,
  }: {
    period: ChartPeriod;
    through: string;
    range?: ReportingWindow;
    query: string;
    kind: ActivityFilter;
    sort: ActivitySort;
    searchText?: (event: ActivityEvent) => readonly string[];
    searchLocale?: string;
  },
) {
  const { current } = reportingWindows(through, period, range);
  const end = Date.parse(`${current.end}T00:00:00Z`) + DAY;
  const start = Date.parse(`${current.start}T00:00:00Z`);
  const normalize = (value: string) =>
    searchLocale ? value.toLocaleLowerCase(searchLocale) : value.toLowerCase();
  const search = normalize(query.trim());
  const selected = events
    .filter((event) => {
      const time = Date.parse(event.occurredAt);
      return (
        time >= start &&
        time < end &&
        (kind === "all" ||
          (kind === "recovered"
            ? event.kind === "Recovered"
            : event.kind !== "Recovered")) &&
        [
          event.customer,
          event.title,
          event.id,
          event.kind,
          ...(searchText?.(event) ?? []),
        ].some((value) => normalize(value).includes(search))
      );
    })
    .sort(
      (a, b) =>
        (sort === "name"
          ? a.customer.localeCompare(b.customer)
          : (sort === "oldest" ? 1 : -1) *
            (Date.parse(a.occurredAt) - Date.parse(b.occurredAt))) ||
        a.id.localeCompare(b.id),
    );
  const groups: ActivityGroup[] = [];
  for (const event of selected) {
    const date = event.occurredAt.slice(0, 10);
    let group = groups.find((value) => value.date === date);
    if (!group) {
      group = {
        date,
        label: dateLabel.format(new Date(`${date}T00:00:00Z`)),
        events: [],
      };
      groups.push(group);
    }
    group.events.push(event);
  }
  const displayGroups =
    sort === "name" && selected.length
      ? [{ date: "all", label: "Accounts A–Z", events: selected }]
      : groups;
  return {
    events: selected,
    groups: displayGroups,
    start: new Date(start).toISOString().slice(0, 10),
    through: current.end,
    added: selected.reduce(
      (total, event) => total + Math.max(0, event.mrrChange),
      0,
    ),
    removed: selected.reduce(
      (total, event) => total + Math.min(0, event.mrrChange),
      0,
    ),
    net: selected.reduce((total, event) => total + event.mrrChange, 0),
    recovered: selected.reduce(
      (total, event) => total + (event.recoveredRevenue ?? 0),
      0,
    ),
  };
}
