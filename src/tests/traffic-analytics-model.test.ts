import { describe, expect, test } from "bun:test";

import { defaultChartPeriod } from "../components/dashboard/dashboard-chart-data";
import {
  buildTrafficReport,
  comparePeriods,
  type TrafficDataset,
  type TrafficSample,
} from "../components/dashboard/traffic-analytics-model";

const sample = (overrides: Partial<TrafficSample>): TrafficSample => ({
  date: "2024-03-03",
  product: "atlas",
  source: "Search",
  page: "/pricing",
  device: "Desktop",
  browser: "Firefox",
  country: "Canada",
  visitors: 23,
  sessions: 39,
  signups: 7,
  ...overrides,
});
const data: TrafficDataset = {
  from: "2024-01-04",
  through: "2024-03-03",
  observations: [
    sample({ date: "2024-03-04", visitors: 901 }),
    sample({ date: "2024-03-03" }),
    sample({
      date: "2024-02-26",
      source: "Direct",
      page: "/",
      device: "Mobile",
      browser: "Safari",
      country: "Japan",
      visitors: 41,
      sessions: 52,
      signups: 3,
    }),
    sample({
      date: "2024-02-29",
      product: "beacon",
      source: "Social",
      page: "/docs",
      visitors: 79,
      sessions: 103,
      signups: 9,
    }),
    sample({ date: "2024-02-03", visitors: 13, sessions: 18, signups: 2 }),
    sample({ date: "2024-02-25", visitors: 17, sessions: 29, signups: 4 }),
    sample({
      date: "2024-02-19",
      source: "Direct",
      page: "/",
      visitors: 31,
      sessions: 44,
      signups: 6,
    }),
    sample({ date: "2024-02-02", visitors: 47, sessions: 66, signups: 5 }),
    sample({
      date: "2024-01-04",
      source: "Social",
      page: "/docs",
      visitors: 19,
      sessions: 28,
      signups: 2,
    }),
    sample({ date: "2024-01-03", visitors: 703 }),
  ],
};

describe("traffic reporting", () => {
  test("uses the default 30-day period and adjacent inclusive UTC calendar windows, including leap days", () => {
    const original = structuredClone(data);
    const month = buildTrafficReport(data, { period: defaultChartPeriod });
    const week = buildTrafficReport(data, { period: "7d" });
    expect(defaultChartPeriod).toBe("30d");
    expect(month.windows.current).toEqual({
      start: "2024-02-03",
      end: "2024-03-03",
    });
    expect(month.windows.previous).toEqual({
      start: "2024-01-04",
      end: "2024-02-02",
    });
    expect(week.windows.current).toEqual({
      start: "2024-02-26",
      end: "2024-03-03",
    });
    expect(week.windows.previous).toEqual({
      start: "2024-02-19",
      end: "2024-02-25",
    });
    expect(month.current.visitors).toBe(204);
    expect(month.previous?.visitors).toBe(66);
    expect(week.current.visitors).toBe(143);
    expect(week.previous?.visitors).toBe(48);
    expect(
      week.points.find((point) => point.date === "2024-02-29")?.previousDate,
    ).toBe("2024-02-22");
    expect(data).toEqual(original);
  });

  test("custom historical dates select the same cohort for totals, trends, dimensions and focus", () => {
    const range = { start: "2024-02-26", end: "2024-02-29" };
    const report = buildTrafficReport(data, { period: "30d", range });
    expect(report.windows).toEqual({
      days: 4,
      current: range,
      previous: { start: "2024-02-22", end: "2024-02-25" },
    });
    expect(report.current.visitors).toBe(120);
    expect(report.previous?.visitors).toBe(17);
    expect(report.points.map((point) => point.date)).toEqual([
      "2024-02-26",
      "2024-02-27",
      "2024-02-28",
      "2024-02-29",
    ]);
    for (const rows of [
      report.sources,
      report.pages,
      report.devices,
      report.browsers,
      report.countries,
    ]) {
      expect(rows.reduce((sum, row) => sum + row.value, 0)).toBe(
        report.current.visitors,
      );
      expect(rows.reduce((sum, row) => sum + row.previousValue!, 0)).toBe(
        report.previous!.visitors,
      );
    }
    const focused = buildTrafficReport(data, {
      period: "30d",
      range,
      product: "atlas",
      focus: { dimension: "source", value: "Direct" },
    });
    expect(focused.windows).toEqual(report.windows);
    expect(focused.current.visitors).toBe(41);
    expect(focused.previous?.visitors).toBe(0);
    const partial = buildTrafficReport(
      { ...data, from: "2024-02-24" },
      { period: "30d", range },
    );
    expect(partial.previous).toBeNull();
    expect(partial.points.every((point) => point.previous === null)).toBe(true);
  });

  test("custom dates outside coverage or in reverse order cannot produce a report", () => {
    for (const range of [
      { start: "2024-01-03", end: "2024-02-01" },
      { start: "2024-03-03", end: "2024-03-04" },
      { start: "2024-03-02", end: "2024-03-01" },
    ])
      expect(() => buildTrafficReport(data, { period: "30d", range })).toThrow(
        RangeError,
      );
  });

  test("totals, daily chart values, every dimension and each ranked trend reconcile to selected observations", () => {
    for (const period of ["30d", "7d"] as const) {
      const report = buildTrafficReport(data, { period });
      for (const metric of ["visitors", "sessions", "signups"] as const) {
        expect(
          report.points.reduce((sum, point) => sum + point[metric], 0),
        ).toBe(report.current[metric]);
        expect(
          report.points.reduce(
            (sum, point) => sum + (point.previous?.[metric] ?? 0),
            0,
          ),
        ).toBe(report.previous![metric]);
      }
      for (const rows of [
        report.sources,
        report.pages,
        report.devices,
        report.browsers,
        report.countries,
      ]) {
        expect(rows.reduce((sum, row) => sum + row.value, 0)).toBe(
          report.current.visitors,
        );
        expect(rows.reduce((sum, row) => sum + row.previousValue!, 0)).toBe(
          report.previous!.visitors,
        );
        expect(rows.reduce((sum, row) => sum + row.share, 0)).toBeCloseTo(
          1,
          10,
        );
        for (const row of rows) {
          expect(
            row.trend.reduce((sum, point) => sum + point.visitors, 0),
          ).toBe(row.value);
          expect(
            row.trend.reduce((sum, point) => sum + point.previousVisitors!, 0),
          ).toBe(row.previousValue!);
        }
      }
    }
  });

  test("product and source/page focus filter the same cohorts and preserve the common date anchor", () => {
    const overall = buildTrafficReport(data, { period: "7d" });
    const product = buildTrafficReport(data, {
      period: "7d",
      product: "atlas",
    });
    expect(product.current).toEqual({
      visitors: 64,
      sessions: 91,
      signups: 10,
    });
    expect(product.signupRate).toBeCloseTo((10 / 64) * 100);
    expect(product.pages.some((page) => page.label === "/docs")).toBe(false);
    const focused = buildTrafficReport(data, {
      period: "7d",
      product: "atlas",
      focus: { dimension: "source", value: "Direct" },
    });
    expect(focused.current).toEqual({ visitors: 41, sessions: 52, signups: 3 });
    expect(focused.previous).toEqual({
      visitors: 31,
      sessions: 44,
      signups: 6,
    });
    expect(focused.windows).toEqual(overall.windows);
    const page = buildTrafficReport(data, {
      period: "7d",
      product: "atlas",
      focus: { dimension: "page", value: "/pricing" },
    });
    expect(page.current).toEqual({ visitors: 23, sessions: 39, signups: 7 });
    expect(page.previous).toEqual({ visitors: 17, sessions: 29, signups: 4 });
    expect(page.points.at(-1)?.previous).toEqual({
      visitors: 17,
      sessions: 29,
      signups: 4,
    });
  });

  test("fills observed-period gaps with zero and retains pages that declined to zero", () => {
    const report = buildTrafficReport(
      {
        ...data,
        observations: [
          sample({ date: "2024-02-25", page: "/retired", visitors: 37 }),
        ],
      },
      { period: "7d" },
    );
    expect(report.current.visitors).toBe(0);
    expect(report.pages[0]).toMatchObject({
      label: "/retired",
      value: 0,
      previousValue: 37,
      share: 0,
      comparison: { percent: -100 },
    });
    expect(report.points.every((point) => point.visitors === 0)).toBe(true);
    const empty = buildTrafficReport(
      { ...data, observations: [] },
      { period: "7d", product: "unknown" },
    );
    expect(empty.current).toEqual({ visitors: 0, sessions: 0, signups: 0 });
    expect(empty.previous).toEqual({ visitors: 0, sessions: 0, signups: 0 });
    expect(empty.signupRate).toBe(0);
    expect(empty.pages).toEqual([]);
  });

  test("missing coverage cannot report a percentage gain against a fabricated zero period", () => {
    const report = buildTrafficReport(
      { ...data, from: "2024-02-20" },
      { period: "7d", product: "atlas" },
    );
    expect(report.previous).toBeNull();
    expect(report.points.every((point) => point.previous === null)).toBe(true);
    expect(
      report.pages.every(
        (page) =>
          page.previousValue === null &&
          page.comparison.direction === "unknown" &&
          page.trend.every((point) => point.previousVisitors === null),
      ),
    ).toBe(true);
  });

  test("comparison distinguishes unavailable data, new traffic, flat zero and declines", () => {
    expect(comparePeriods(37, null)).toEqual({
      change: null,
      percent: null,
      direction: "unknown",
    });
    expect(comparePeriods(37, 0)).toEqual({
      change: 37,
      percent: null,
      direction: "up",
    });
    expect(comparePeriods(0, 0)).toEqual({
      change: 0,
      percent: 0,
      direction: "flat",
    });
    expect(comparePeriods(36, 48)).toEqual({
      change: -12,
      percent: -25,
      direction: "down",
    });
  });
});
