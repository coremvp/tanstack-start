import {
  reportingWindows as revenueWindows,
  type ChartPeriod,
  type ReportingWindow,
} from "./dashboard-chart-data";
export { revenueWindows };

export const revenuePlans = ["Starter", "Growth", "Scale"] as const;
export type RevenuePlan = (typeof revenuePlans)[number];
export const revenueMovements = [
  "new",
  "expansion",
  "contraction",
  "churn",
] as const;
export type RevenueMovement = (typeof revenueMovements)[number];
export type RevenueMetric = "collected" | "mrr" | "customers";

// Amounts are USD cents. Payments received and MRR changes are tracked separately.
export type RevenueEvent = {
  id: string;
  date: string;
  customer: string;
  plan: RevenuePlan;
  kind: RevenueMovement | "payment";
  collected: number;
  mrrDelta: number;
  customerDelta: number;
};

export type RevenueOverviewData = {
  opening: {
    date: string;
    plans: Record<RevenuePlan, { mrr: number; customers: number }>;
  };
  through: string;
  events: readonly RevenueEvent[];
};

export type RevenueWindow = ReportingWindow;

const dayMilliseconds = 86_400_000;
function shiftDate(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMilliseconds)
    .toISOString()
    .slice(0, 10);
}

function inWindow(date: string, window: RevenueWindow) {
  return date >= window.start && date <= window.end;
}

export function revenueComparison(current: number, previous: number | null) {
  if (previous === null)
    return { change: null, percent: null, direction: "unknown" as const };
  const change = current - previous;
  return {
    change,
    percent:
      previous === 0 ? (current === 0 ? 0 : null) : (change / previous) * 100,
    direction:
      change > 0
        ? ("up" as const)
        : change < 0
          ? ("down" as const)
          : ("flat" as const),
  };
}

export function buildRevenueReport(
  data: RevenueOverviewData,
  period: ChartPeriod,
  range?: RevenueWindow,
) {
  if (
    range &&
    (range.start <= data.opening.date ||
      range.end > data.through ||
      range.start > range.end)
  ) {
    throw new RangeError(
      "The reporting range must be within the available observations.",
    );
  }
  const windows = revenueWindows(data.through, period, range);
  const ordered = [...data.events].sort((a, b) => a.date.localeCompare(b.date));
  const currentEvents = ordered.filter((event) =>
    inWindow(event.date, windows.current),
  );
  const previousAvailable = data.opening.date < windows.previous.start;
  const previousEvents = ordered.filter((event) =>
    inWindow(event.date, windows.previous),
  );
  const receipts = (events: readonly RevenueEvent[]) =>
    events.reduce((sum, event) => sum + event.collected, 0);

  function balance(date: string) {
    const initial = revenuePlans.reduce(
      (sum, plan) => ({
        mrr: sum.mrr + data.opening.plans[plan].mrr,
        customers: sum.customers + data.opening.plans[plan].customers,
      }),
      { mrr: 0, customers: 0 },
    );
    return ordered
      .filter((event) => event.date <= date)
      .reduce(
        (sum, event) => ({
          mrr: sum.mrr + event.mrrDelta,
          customers: sum.customers + event.customerDelta,
        }),
        initial,
      );
  }

  const start = balance(shiftDate(windows.current.start, -1));
  const end = balance(windows.current.end);
  const previousEnd = balance(windows.previous.end);
  const current = {
    collected: receipts(currentEvents),
    mrr: end.mrr,
    customers: end.customers,
  };
  const previous = previousAvailable
    ? {
        collected: receipts(previousEvents),
        mrr: previousEnd.mrr,
        customers: previousEnd.customers,
      }
    : null;

  const points = Array.from({ length: windows.days }, (_, index) => {
    const date = shiftDate(windows.current.start, index);
    const previousDate = shiftDate(date, -windows.days);
    const state = balance(date);
    const previousState = balance(previousDate);
    return {
      date,
      previousDate,
      collected: receipts(currentEvents.filter((event) => event.date === date)),
      mrr: state.mrr,
      customers: state.customers,
      previousCollected: previousAvailable
        ? receipts(
            previousEvents.filter((event) => event.date === previousDate),
          )
        : null,
      previousMrr: previousAvailable ? previousState.mrr : null,
      previousCustomers: previousAvailable ? previousState.customers : null,
    };
  });

  let runningMrr = start.mrr;
  const movements = revenueMovements.map((kind) => {
    const events = currentEvents.filter((event) => event.kind === kind);
    const amount = events.reduce((sum, event) => sum + event.mrrDelta, 0);
    const from = runningMrr;
    runningMrr += amount;
    return {
      kind,
      amount,
      events: events.length,
      range: [Math.min(from, runningMrr), Math.max(from, runningMrr)] as [
        number,
        number,
      ],
    };
  });

  const plans = revenuePlans
    .map((plan) => {
      const collected = receipts(
        currentEvents.filter((event) => event.plan === plan),
      );
      const previousCollected = previousAvailable
        ? receipts(previousEvents.filter((event) => event.plan === plan))
        : null;
      return {
        plan,
        collected,
        previousCollected,
        share: current.collected ? collected / current.collected : 0,
        comparison: revenueComparison(collected, previousCollected),
      };
    })
    .sort((a, b) => b.collected - a.collected);

  return {
    windows,
    current,
    previous,
    points,
    movements,
    plans,
    startMrr: start.mrr,
    endMrr: end.mrr,
    events: currentEvents,
  };
}

export type RevenueReport = ReturnType<typeof buildRevenueReport>;

export function filterRevenueActivity(
  events: readonly RevenueEvent[],
  filters: { movement?: RevenueMovement; plan?: RevenuePlan },
) {
  return [...events]
    .reverse()
    .filter(
      (event) =>
        (!filters.movement || event.kind === filters.movement) &&
        (!filters.plan || event.plan === filters.plan),
    );
}
