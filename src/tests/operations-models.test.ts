import { describe, expect, test } from "bun:test";
import {
  selectActivityEvents,
  type ActivityEvent,
} from "@/components/dashboard/activity-feed-model";
import {
  selectSubscriptionRecords,
  summarizeSubscriptionRecords,
  type SubscriptionRecord,
} from "@/components/dashboard/subscription-records-model";

const record = (
  id: string,
  customer: string,
  revenue: number,
  status: SubscriptionRecord["status"],
  billing: string,
): SubscriptionRecord => ({
  id,
  customer,
  email: `${id}@example.com`,
  plan: "Standard",
  monthlyRevenue: revenue,
  nextBilling: billing,
  status,
});
const event = (
  id: string,
  occurredAt: string,
  mrrChange: number,
  kind: ActivityEvent["kind"] = "New",
  recoveredRevenue?: number,
): ActivityEvent => ({
  id,
  customer: id,
  title: "Plan changed",
  description: "Test event",
  occurredAt,
  kind,
  mrrChange,
  recoveredRevenue,
});

describe("subscription selection and summaries", () => {
  const records = [
    record("a", "Alpha", 31, "Healthy", "2026-10-12"),
    record("b", "Beta", 73, "Past due", "2026-09-28"),
    record("c", "Alpine", 112, "Trial ending", "2026-10-02"),
  ];
  test("search and status intersect, with summaries of the same eligible records", () => {
    const selected = selectSubscriptionRecords(records, {
      query: " AL ",
      status: "Trial ending",
      sort: "customer",
    });
    expect(selected.map((item) => item.id)).toEqual(["c"]);
    expect(summarizeSubscriptionRecords(selected)).toEqual({
      revenue: 112,
      healthy: 0,
      attention: 1,
    });
    expect(
      selectSubscriptionRecords(records, {
        query: "Al",
        status: "Past due",
        sort: "customer",
      }),
    ).toEqual([]);
    expect(summarizeSubscriptionRecords([])).toEqual({
      revenue: 0,
      healthy: 0,
      attention: 0,
    });
  });
  test("sort follows the selected field without mutating source observations", () => {
    expect(
      selectSubscriptionRecords(records, {
        query: "",
        status: "all",
        sort: "billing",
      }).map((item) => item.id),
    ).toEqual(["b", "c", "a"]);
    expect(
      selectSubscriptionRecords(records, {
        query: "",
        status: "all",
        sort: "revenue",
      }).map((item) => item.id),
    ).toEqual(["c", "b", "a"]);
    expect(records.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});

describe("activity reporting selection", () => {
  const events = [
    event("before", "2026-08-31T23:59:59Z", 900),
    event("early", "2026-09-01T00:00:00Z", 31),
    event("mid", "2026-09-23T23:59:59Z", -12, "Churn"),
    event("late", "2026-09-24T00:00:00Z", 73),
    event("recovery", "2026-09-30T23:59:59Z", 0, "Recovered", 112),
    event("after", "2026-10-01T00:00:00Z", 900),
  ];
  const options = {
    period: "30d" as const,
    through: "2026-09-30",
    query: "",
    kind: "all" as const,
    sort: "newest" as const,
  };
  test("the period includes complete UTC days and updates every derived summary", () => {
    const monthly = selectActivityEvents(events, options);
    expect(monthly.events.map((item) => item.id)).toEqual([
      "recovery",
      "late",
      "mid",
      "early",
    ]);
    expect(monthly.added).toBe(104);
    expect(monthly.removed).toBe(-12);
    expect(monthly.net).toBe(92);
    expect(monthly.recovered).toBe(112);
    const weekly = selectActivityEvents(events, { ...options, period: "7d" });
    expect(weekly.events.map((item) => item.id)).toEqual(["recovery", "late"]);
    expect(weekly.net).toBe(73);
    expect(weekly.removed).toBe(0);
    expect(weekly.recovered).toBe(112);
    expect(weekly.groups.flatMap((group) => group.events)).toEqual(
      weekly.events,
    );
  });
  test("custom dates include complete UTC endpoints and bound every activity summary", () => {
    const selected = selectActivityEvents(events, {
      ...options,
      range: { start: "2026-09-23", end: "2026-09-24" },
    });
    expect(selected.events.map((item) => item.id)).toEqual(["late", "mid"]);
    expect(selected.start).toBe("2026-09-23");
    expect(selected.through).toBe("2026-09-24");
    expect(selected.added).toBe(73);
    expect(selected.removed).toBe(-12);
    expect(selected.net).toBe(61);
    expect(selected.recovered).toBe(0);
    expect(selected.groups.flatMap((group) => group.events)).toEqual(
      selected.events,
    );
  });

  test("recovered payments stay separate from MRR and filters affect the same result", () => {
    const recovery = selectActivityEvents(events, {
      ...options,
      kind: "recovered",
    });
    expect(recovery.net).toBe(0);
    expect(recovery.recovered).toBe(112);
    expect(recovery.events.map((item) => item.id)).toEqual(["recovery"]);
    const missing = selectActivityEvents(events, {
      ...options,
      query: "unknown",
    });
    expect(missing.events).toEqual([]);
    expect(missing.groups).toEqual([]);
    expect(missing.net).toBe(0);
  });
  test("chronological and name ordering do not fabricate or drop events", () => {
    const oldest = selectActivityEvents(events, { ...options, sort: "oldest" });
    expect(oldest.events.map((item) => item.id)).toEqual([
      "early",
      "mid",
      "late",
      "recovery",
    ]);
    const named = selectActivityEvents(events, { ...options, sort: "name" });
    expect(named.events.map((item) => item.id)).toEqual([
      "early",
      "late",
      "mid",
      "recovery",
    ]);
    expect(named.groups.flatMap((group) => group.events)).toEqual(named.events);
    expect(events[0].id).toBe("before");
  });
});

describe("localized search presentation", () => {
  test("French subscription labels remain searchable with canonical status filters and revenue", () => {
    const records = [record("due", "Example", 73, "Past due", "2026-09-28")];
    const options = {
      query: "EN RETARD",
      status: "Past due" as const,
      sort: "customer" as const,
      searchLocale: "fr",
      searchText: () => ["En retard"],
    };
    const selected = selectSubscriptionRecords(records, options);
    expect(selected).toEqual(records);
    expect(summarizeSubscriptionRecords(selected).revenue).toBe(73);
    expect(
      selectSubscriptionRecords(records, { ...options, status: "Healthy" }),
    ).toEqual([]);
    expect(records[0].status).toBe("Past due");
  });

  test("French event text intersects the reporting period and event filter without changing sums", () => {
    const events = [
      event("recovered", "2026-09-30T10:00:00Z", 0, "Recovered", 112),
      event("old", "2026-08-01T10:00:00Z", 0, "Recovered", 999),
    ];
    const options = {
      period: "30d" as const,
      through: "2026-09-30",
      query: "RÉCUPÉRÉ",
      kind: "recovered" as const,
      sort: "newest" as const,
      searchLocale: "fr",
      searchText: () => ["Paiement récupéré"],
    };
    const selected = selectActivityEvents(events, options);
    expect(selected.events.map(({ id }) => id)).toEqual(["recovered"]);
    expect(selected.recovered).toBe(112);
    expect(selected.net).toBe(0);
    expect(
      selectActivityEvents(events, { ...options, kind: "revenue" }).events,
    ).toEqual([]);
    expect(events[0].kind).toBe("Recovered");
  });
});
