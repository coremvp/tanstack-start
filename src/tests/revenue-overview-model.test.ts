import { describe, expect, test } from "bun:test";
import {
  buildRevenueReport,
  filterRevenueActivity,
  revenueComparison,
  revenueWindows,
  type RevenueEvent,
  type RevenueOverviewData,
} from "../components/dashboard/revenue-overview-model";

const event = (
  id: string,
  date: string,
  values: Partial<RevenueEvent> = {},
): RevenueEvent => ({
  id,
  date,
  customer: id,
  plan: "Starter",
  kind: "payment",
  collected: 0,
  mrrDelta: 0,
  customerDelta: 0,
  ...values,
});
const data: RevenueOverviewData = {
  opening: {
    date: "2025-12-31",
    plans: {
      Starter: { mrr: 5000, customers: 4 },
      Growth: { mrr: 9000, customers: 2 },
      Scale: { mrr: 7000, customers: 1 },
    },
  },
  through: "2026-01-14",
  events: [
    event("future", "2026-01-15", { collected: 99000, mrrDelta: 9999 }),
    event("cancel", "2026-01-14", {
      kind: "churn",
      plan: "Growth",
      mrrDelta: -1100,
      customerDelta: -1,
    }),
    event("prior-new", "2026-01-07", {
      kind: "new",
      plan: "Growth",
      collected: 1100,
      mrrDelta: 1100,
      customerDelta: 1,
    }),
    event("current-starter", "2026-01-08", { collected: 5100 }),
    event("expand", "2026-01-08", {
      kind: "expansion",
      plan: "Growth",
      mrrDelta: 2700,
    }),
    event("prior-starter", "2026-01-02", { collected: 5000 }),
    event("contract", "2026-01-09", {
      kind: "contraction",
      plan: "Scale",
      mrrDelta: -1900,
    }),
    event("current-new", "2026-01-10", {
      kind: "new",
      collected: 800,
      mrrDelta: 800,
      customerDelta: 1,
    }),
    event("prior-growth", "2026-01-07", { plan: "Growth", collected: 9100 }),
    event("current-scale", "2026-01-14", { plan: "Scale", collected: 6300 }),
  ],
};

describe("revenue report", () => {
  test("a selected date range filters receipts, balances, plans and activity with an equal preceding comparison", () => {
    const range = { start: "2026-01-08", end: "2026-01-10" };
    const report = buildRevenueReport(data, "30d", range);
    expect(report.windows).toEqual({
      days: 3,
      current: range,
      previous: { start: "2026-01-05", end: "2026-01-07" },
    });
    expect(report.current.collected).toBe(5900);
    expect(report.previous?.collected).toBe(10200);
    expect(report.current.mrr).toBe(23700);
    expect(report.points.map((point) => point.date)).toEqual([
      "2026-01-08",
      "2026-01-09",
      "2026-01-10",
    ]);
    expect(report.points.reduce((sum, point) => sum + point.collected, 0)).toBe(
      report.current.collected,
    );
    expect(report.plans.reduce((sum, plan) => sum + plan.collected, 0)).toBe(
      report.current.collected,
    );
    expect(
      report.startMrr +
        report.movements.reduce((sum, movement) => sum + movement.amount, 0),
    ).toBe(report.endMrr);
    expect(
      report.events.every(
        (event) => event.date >= range.start && event.date <= range.end,
      ),
    ).toBe(true);
    expect(report.events.map((event) => event.id)).not.toContain(
      "current-scale",
    );
  });

  test("custom ranges cannot report dates outside available observations or reversed endpoints", () => {
    for (const range of [
      { start: data.opening.date, end: data.through },
      { start: "2026-01-08", end: "2026-01-15" },
      { start: "2026-01-10", end: "2026-01-08" },
    ])
      expect(() => buildRevenueReport(data, "30d", range)).toThrow(RangeError);
  });

  test("uses adjacent equal UTC windows across month and year boundaries", () => {
    expect(revenueWindows("2026-01-04", "7d")).toEqual({
      days: 7,
      current: { start: "2025-12-29", end: "2026-01-04" },
      previous: { start: "2025-12-22", end: "2025-12-28" },
    });
    expect(revenueWindows("2024-03-03", "30d")).toEqual({
      days: 30,
      current: { start: "2024-02-03", end: "2024-03-03" },
      previous: { start: "2024-01-04", end: "2024-02-02" },
    });
  });

  test("receipts, plan shares, activity and plotted daily receipts use one window", () => {
    const original = structuredClone(data);
    const report = buildRevenueReport(data, "7d");
    expect(report.current.collected).toBe(12200);
    expect(report.previous?.collected).toBe(15200);
    expect(report.points.reduce((sum, row) => sum + row.collected, 0)).toBe(
      report.current.collected,
    );
    expect(report.plans.reduce((sum, plan) => sum + plan.collected, 0)).toBe(
      report.current.collected,
    );
    expect(report.plans.reduce((sum, plan) => sum + plan.share, 0)).toBeCloseTo(
      1,
    );
    expect(report.events.map((row) => row.id)).not.toContain("future");
    expect(report.events.map((row) => row.id)).not.toContain("prior-new");
    expect(report.points[0].previousDate).toBe("2026-01-01");
    expect(report.points.at(-1)?.previousDate).toBe("2026-01-07");
    expect(data).toEqual(original);
  });

  test("MRR and customer stocks carry prior state, while the bridge reconciles only current movements", () => {
    const report = buildRevenueReport(data, "7d");
    expect(report.startMrr).toBe(22100);
    expect(report.current.mrr).toBe(22600);
    expect(report.previous?.mrr).toBe(22100);
    expect(report.current.customers).toBe(8);
    expect(report.previous?.customers).toBe(8);
    expect(
      report.startMrr +
        report.movements.reduce((sum, movement) => sum + movement.amount, 0),
    ).toBe(report.endMrr);
    expect(report.points.at(-1)?.mrr).toBe(report.endMrr);
    expect(
      report.movements.find((movement) => movement.kind === "churn")?.amount,
    ).toBe(-1100);
  });

  test("previous coverage is unavailable rather than reported as zero or growth", () => {
    const report = buildRevenueReport(
      {
        ...data,
        opening: { ...data.opening, date: "2026-01-05" },
        events: data.events.filter((row) => row.date > "2026-01-05"),
      },
      "7d",
    );
    expect(report.previous).toBeNull();
    expect(
      report.points.every(
        (point) =>
          point.previousCollected === null &&
          point.previousMrr === null &&
          point.previousCustomers === null,
      ),
    ).toBe(true);
    expect(report.plans.every((plan) => plan.previousCollected === null)).toBe(
      true,
    );
    expect(revenueComparison(report.current.collected, null).direction).toBe(
      "unknown",
    );
  });

  test("zero receipts have zero shares, without inventing revenue", () => {
    const report = buildRevenueReport({ ...data, events: [] }, "7d");
    expect(report.current.collected).toBe(0);
    expect(report.plans.every((plan) => plan.share === 0)).toBe(true);
    expect(report.current.mrr).toBe(21000);
    expect(report.startMrr).toBe(report.endMrr);
  });

  test("movement and plan filters intersect, retain dates, and allow empty results", () => {
    const report = buildRevenueReport(data, "7d");
    expect(
      filterRevenueActivity(report.events, {
        movement: "churn",
        plan: "Growth",
      }).map((row) => row.id),
    ).toEqual(["cancel"]);
    expect(
      filterRevenueActivity(report.events, {
        movement: "churn",
        plan: "Scale",
      }),
    ).toEqual([]);
    const growth = filterRevenueActivity(report.events, { plan: "Growth" });
    expect(growth.map((row) => row.id)).toEqual(["cancel", "expand"]);
    expect(
      growth.every(
        (row) =>
          row.date >= report.windows.current.start &&
          row.date <= report.windows.current.end,
      ),
    ).toBe(true);
  });
});

describe("revenue comparison", () => {
  test("keeps absolute and percentage changes consistent, including zero and absent baselines", () => {
    expect(revenueComparison(12500, 10000)).toEqual({
      change: 2500,
      percent: 25,
      direction: "up",
    });
    expect(revenueComparison(7500, 10000)).toEqual({
      change: -2500,
      percent: -25,
      direction: "down",
    });
    expect(revenueComparison(0, 0)).toEqual({
      change: 0,
      percent: 0,
      direction: "flat",
    });
    expect(revenueComparison(100, 0)).toEqual({
      change: 100,
      percent: null,
      direction: "up",
    });
    expect(revenueComparison(100, null)).toEqual({
      change: null,
      percent: null,
      direction: "unknown",
    });
  });
});
