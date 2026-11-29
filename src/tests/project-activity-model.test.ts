import { describe, expect, test } from "bun:test";
import {
  buildProjectActivityReport,
  type ProjectActivityDataset,
} from "@/components/projects/project-activity-model";

const data: ProjectActivityDataset = {
  from: "2026-08-02",
  through: "2026-09-30",
  observations: [
    { date: "2026-08-02", requests: 13, visitors: 3, builds: 1 },
    { date: "2026-08-31", requests: 17, visitors: 4, builds: 2 },
    { date: "2026-09-01", requests: 23, visitors: 5, builds: 3 },
    { date: "2026-09-17", requests: 29, visitors: 6, builds: 4 },
    { date: "2026-09-23", requests: 31, visitors: 7, builds: 5 },
    { date: "2026-09-24", requests: 37, visitors: 8, builds: 6 },
    { date: "2026-09-30", requests: 41, visitors: 9, builds: 7 },
    { date: "2026-09-30", requests: 43, visitors: 10, builds: 8 },
    { date: "2026-10-01", requests: 999, visitors: 999, builds: 999 },
  ],
};
describe("Project activity period comparisons", () => {
  test("30 days uses adjacent equal windows and one source for totals and daily points", () => {
    const report = buildProjectActivityReport(data, "30d");
    expect(report.windows).toEqual({
      days: 30,
      current: { start: "2026-09-01", end: "2026-09-30" },
      previous: { start: "2026-08-02", end: "2026-08-31" },
    });
    expect(report.current).toEqual({ requests: 204, visitors: 45, builds: 33 });
    expect(report.previous).toEqual({ requests: 30, visitors: 7, builds: 3 });
    expect(report.points[0].previous).toEqual({
      requests: 13,
      visitors: 3,
      builds: 1,
    });
    expect(report.points[1].requests).toBe(0);
    expect(report.points.at(-1)?.requests).toBe(84);
    if (!report.previous) {
      throw new Error("Expected complete previous-period coverage.");
    }
    for (const metric of ["requests", "visitors", "builds"] as const) {
      expect(report.points.reduce((sum, point) => sum + point[metric], 0)).toBe(
        report.current[metric],
      );
      expect(
        report.points.reduce(
          (sum, point) => sum + (point.previous?.[metric] ?? 0),
          0,
        ),
      ).toBe(report.previous[metric]);
    }
  });
  test("7 days changes every metric and compares the immediately preceding week", () => {
    const report = buildProjectActivityReport(data, "7d");
    expect(report.windows.current.start).toBe("2026-09-24");
    expect(report.windows.previous).toEqual({
      start: "2026-09-17",
      end: "2026-09-23",
    });
    expect(report.current).toEqual({ requests: 121, visitors: 27, builds: 21 });
    expect(report.previous).toEqual({ requests: 60, visitors: 13, builds: 9 });
    expect(report.points).toHaveLength(7);
  });
  test("custom historical dates select equal windows for every project metric", () => {
    const range = { start: "2026-09-01", end: "2026-09-17" };
    const report = buildProjectActivityReport(data, "30d", range);
    expect(report.windows).toEqual({
      days: 17,
      current: range,
      previous: { start: "2026-08-15", end: "2026-08-31" },
    });
    expect(report.current).toEqual({ requests: 52, visitors: 11, builds: 7 });
    expect(report.previous).toEqual({ requests: 17, visitors: 4, builds: 2 });
    for (const metric of ["requests", "visitors", "builds"] as const) {
      expect(report.points.reduce((sum, point) => sum + point[metric], 0)).toBe(
        report.current[metric],
      );
      expect(
        report.points.reduce(
          (sum, point) => sum + (point.previous?.[metric] ?? 0),
          0,
        ),
      ).toBe(report.previous![metric]);
    }
    expect(() =>
      buildProjectActivityReport(data, "30d", {
        start: "2026-08-01",
        end: "2026-08-02",
      }),
    ).toThrow(RangeError);
  });

  test("insufficient prior coverage is unavailable, not a false zero comparison", () => {
    const report = buildProjectActivityReport(
      { ...data, from: "2026-09-01" },
      "30d",
    );
    expect(report.previous).toBeNull();
    expect(report.points.every((point) => point.previous === null)).toBe(true);
    expect(report.current.requests).toBe(204);
  });
});
