import {
  revenuePlans,
  type RevenueEvent,
  type RevenueMovement,
  type RevenueOverviewData,
  type RevenuePlan,
} from "./revenue-overview-model";

export type DashboardOverviewData = RevenueOverviewData;

// Sample daily revenue in dollars, by plan. Each period has its own fixed data;
// the controls only filter it.
const previousReceipts = [
  [106, 410, 297],
  [17, 51, 79],
  [138, 480, 398],
  [85, 359, 298],
  [48, 219, 188],
  [74, 221, 159],
  [15, 49, 79],
  [110, 381, 398],
  [19, 80, 59],
  [92, 311, 398],
  [81, 297, 199],
  [22, 104, 119],
  [116, 398, 597],
  [21, 101, 99],
  [58, 240, 159],
  [179, 590, 597],
  [39, 161, 119],
  [29, 139, 119],
  [31, 126, 99],
  [141, 510, 498],
  [152, 490, 498],
  [24, 109, 79],
  [77, 179, 119],
  [129, 458, 398],
  [99, 390, 298],
  [26, 117, 79],
  [48, 214, 199],
  [98, 369, 298],
  [84, 240, 199],
  [48, 197, 159],
] as const;

const currentReceipts = [
  [58, 166, 199],
  [145, 635, 598],
  [29, 50, 79],
  [116, 579, 398],
  [19, 100, 0],
  [87, 375, 199],
  [116, 474, 298],
  [58, 317, 199],
  [174, 736, 696],
  [29, 120, 199],
  [29, 90, 79],
  [203, 993, 697],
  [19, 80, 0],
  [145, 527, 497],
  [87, 404, 299],
  [116, 547, 398],
  [232, 1153, 697],
  [29, 51, 79],
  [58, 372, 199],
  [174, 701, 597],
  [29, 111, 79],
  [87, 498, 298],
  [261, 1218, 796],
  [29, 70, 79],
  [29, 140, 199],
  [145, 805, 596],
  [203, 987, 697],
  [58, 130, 199],
  [19, 51, 79],
  [116, 672, 497],
] as const;

function settlements(
  rows: readonly (readonly [number, number, number])[],
  firstDate: string,
): RevenueEvent[] {
  return rows.flatMap((amounts, index) => {
    const date = new Date(
      Date.parse(`${firstDate}T00:00:00Z`) + index * 86_400_000,
    )
      .toISOString()
      .slice(0, 10);
    return amounts.flatMap((amount, planIndex) =>
      amount
        ? [
            {
              id: `${date}-${revenuePlans[planIndex]}-settlements`,
              date,
              plan: revenuePlans[planIndex],
              kind: "payment" as const,
              customer: `${revenuePlans[planIndex]} customers`,
              collected: amount * 100,
              mrrDelta: 0,
              customerDelta: 0,
            },
          ]
        : [],
    );
  });
}

type MovementSeed = readonly [
  string,
  RevenuePlan,
  RevenueMovement,
  number,
  number,
  string,
];
const movementSeeds: MovementSeed[] = [
  ["2026-08-03", "Growth", "new", 79, 1, "Fieldwork"],
  ["2026-08-04", "Scale", "new", 199, 1, "Alto Labs"],
  ["2026-08-06", "Starter", "new", 29, 1, "Studio Pine"],
  ["2026-08-08", "Growth", "expansion", 180, 0, "Forma"],
  ["2026-08-09", "Starter", "churn", -29, -1, "Ink House"],
  ["2026-08-11", "Scale", "expansion", 240, 0, "Orbit"],
  ["2026-08-13", "Growth", "new", 79, 1, "Sonder"],
  ["2026-08-15", "Scale", "new", 199, 1, "Common Ground"],
  ["2026-08-17", "Growth", "contraction", -60, 0, "Forma"],
  ["2026-08-18", "Scale", "new", 199, 1, "Chapter"],
  ["2026-08-20", "Growth", "churn", -79, -1, "Hilltop"],
  ["2026-08-21", "Scale", "expansion", 360, 0, "Alto Labs"],
  ["2026-08-23", "Growth", "new", 79, 1, "Morrow"],
  ["2026-08-25", "Starter", "new", 29, 1, "Kindred"],
  ["2026-08-27", "Growth", "expansion", 120, 0, "Fieldwork"],
  ["2026-08-29", "Scale", "new", 199, 1, "Mosaic"],
  ["2026-08-31", "Scale", "contraction", -120, 0, "Orbit"],
  ["2026-09-02", "Growth", "new", 79, 1, "Evergreen Studio"],
  ["2026-09-03", "Starter", "churn", -29, -1, "Studio Pine"],
  ["2026-09-04", "Scale", "new", 199, 1, "Coast Labs"],
  ["2026-09-06", "Growth", "expansion", 180, 0, "Morrow"],
  ["2026-09-07", "Growth", "new", 79, 1, "Arc Studio"],
  ["2026-09-08", "Scale", "contraction", -120, 0, "Chapter"],
  ["2026-09-09", "Scale", "new", 199, 1, "Canvas"],
  ["2026-09-11", "Growth", "churn", -79, -1, "Sonder"],
  ["2026-09-12", "Scale", "expansion", 360, 0, "Mosaic"],
  ["2026-09-14", "Starter", "new", 29, 1, "Paper Plane"],
  ["2026-09-16", "Growth", "new", 79, 1, "Gather"],
  ["2026-09-17", "Scale", "expansion", 480, 0, "Alto Labs"],
  ["2026-09-18", "Starter", "churn", -29, -1, "Kindred"],
  ["2026-09-19", "Starter", "new", 29, 1, "Small Hours"],
  ["2026-09-20", "Scale", "new", 199, 1, "Luma"],
  ["2026-09-22", "Growth", "contraction", -60, 0, "Fieldwork"],
  ["2026-09-23", "Scale", "new", 199, 1, "Northline"],
  ["2026-09-25", "Growth", "churn", -79, -1, "Evergreen Studio"],
  ["2026-09-26", "Scale", "expansion", 240, 0, "Coast Labs"],
  ["2026-09-27", "Growth", "new", 79, 1, "Daybreak"],
  ["2026-09-28", "Starter", "churn", -29, -1, "Paper Plane"],
  ["2026-09-29", "Growth", "expansion", 120, 0, "Gather"],
  ["2026-09-30", "Growth", "new", 79, 1, "Helio"],
];

export const demoOverviewData: DashboardOverviewData = {
  opening: {
    date: "2026-08-01",
    plans: {
      Starter: { mrr: 203000, customers: 70 },
      Growth: { mrr: 750500, customers: 95 },
      Scale: { mrr: 477600, customers: 24 },
    },
  },
  through: "2026-09-30",
  events: [
    ...settlements(previousReceipts, "2026-08-02"),
    ...settlements(currentReceipts, "2026-09-01"),
    ...movementSeeds.map(
      ([date, plan, kind, delta, customers, customer], index) => ({
        id: `sample-movement-${index}`,
        date,
        plan,
        kind,
        customer,
        mrrDelta: delta * 100,
        customerDelta: customers,
        collected: 0,
      }),
    ),
  ],
};
