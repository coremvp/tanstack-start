import {
  dailyTraffic,
  productProfiles,
  type ProductKey,
  type TrafficObservation,
} from "./dashboard-chart-data";
import type { TrafficDataset, TrafficSample } from "./traffic-analytics-model";

export const pageTitles: Record<string, string> = {
  "/pricing": "Pricing",
  "/docs/nextjs": "Next.js documentation",
  "/blog/ship-saas-faster": "Ship your first product",
  "/": "Home",
  "/templates": "Explore the foundation",
};

// Fixed sample data for the comparison period.
const previous: TrafficObservation[] = [
  [211, 169, 294, 23],
  [96, 115, 163, 13],
  [338, 207, 426, 31],
  [281, 226, 397, 28],
  [172, 144, 249, 18],
  [405, 273, 533, 44],
  [124, 89, 162, 10],
  [246, 203, 352, 27],
  [370, 291, 526, 46],
  [198, 157, 275, 22],
  [143, 97, 184, 14],
  [427, 312, 582, 51],
  [261, 178, 348, 29],
  [104, 81, 148, 11],
  [352, 260, 493, 39],
  [231, 166, 310, 24],
  [468, 351, 648, 62],
  [315, 242, 436, 34],
  [157, 120, 221, 16],
  [388, 264, 506, 43],
  [217, 161, 302, 24],
  [132, 94, 177, 12],
  [296, 214, 408, 35],
  [412, 288, 554, 47],
  [179, 137, 252, 19],
  [342, 225, 449, 37],
  [229, 182, 328, 28],
  [107, 76, 144, 9],
  [362, 254, 477, 42],
  [253, 197, 354, 26],
].map(([desktop, mobile, sessions, signups], index) => ({
  date: new Date(Date.UTC(2026, 7, index + 2)).toISOString().slice(0, 10),
  desktop,
  mobile,
  sessions,
  signups,
}));

function allocate(total: number, weights: readonly number[]) {
  const weight = weights.reduce((sum, value) => sum + value, 0);
  if (!weight) return weights.map(() => 0);
  const shares = weights.map((value) => (total * value) / weight);
  const values = shares.map(Math.floor);
  const remainder = total - values.reduce((sum, value) => sum + value, 0);
  const order = shares
    .map((value, index) => ({ index, fraction: value - values[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let index = 0; index < remainder; index++) values[order[index].index]++;
  return values;
}

const products = Object.keys(productProfiles).filter(
  (key) => key !== "all-products",
) as Exclude<ProductKey, "all-products">[];
const sources = ["Direct", "Google", "GitHub", "Product Hunt", "ChatGPT"];
const pages = Object.keys(pageTitles);
const countries = [
  "United States",
  "United Kingdom",
  "Philippines",
  "Canada",
  "Germany",
];

// Each bucket is a group of visitors with one source and entry page. Visitor and
// signup splits add up to the daily totals. Sessions are the bucket's visitors
// plus its share of 40% of the day's sessions. Filters only select buckets.
const observations: TrafficSample[] = [...previous, ...dailyTraffic].flatMap(
  (row, day) => {
    const recent = row.date >= "2026-09-01";
    const sourceWeights = recent ? [20, 40, 23, 10, 7] : [45, 27, 13, 12, 3];
    const pageWeights = recent ? [32, 30, 19, 8, 11] : [20, 24, 12, 32, 12];
    const countryBounds = recent
      ? [40, 58, 74, 88, 100]
      : [34, 54, 68, 85, 100];
    const cells = products.flatMap((product, productIndex) =>
      sources.flatMap((source, sourceIndex) =>
        pages.flatMap((page, pageIndex) =>
          ["Desktop", "Mobile"].map((device, deviceIndex) => {
            const sourceVariation =
              1 + ((day * (sourceIndex + 2) + productIndex * 7) % 11) / 12;
            const pageVariation =
              1 + ((day * (pageIndex + 3) + sourceIndex * 3) % 13) / 15;
            const browser = deviceIndex
              ? (sourceIndex + pageIndex + day) % 3
                ? "Safari"
                : "Chrome"
              : ["Chrome", "Chrome", "Edge", "Firefox"][
                  (day + pageIndex + productIndex) % 4
                ];
            const countryBucket =
              (day * 17 +
                sourceIndex * 43 +
                pageIndex * 29 +
                productIndex * 13 +
                deviceIndex * 7) %
              100;
            return {
              date: row.date,
              product,
              source,
              page,
              device,
              browser,
              country:
                countries[
                  countryBounds.findIndex((bound) => countryBucket < bound)
                ],
              weight:
                productProfiles[product].trafficScale *
                sourceWeights[sourceIndex] *
                pageWeights[pageIndex] *
                sourceVariation *
                pageVariation *
                (deviceIndex ? row.mobile : row.desktop),
            };
          }),
        ),
      ),
    );
    const weights = cells.map((cell) => cell.weight);
    const visitors = allocate(row.desktop + row.mobile, weights);
    const extraSessions = allocate(Math.round(row.sessions * 0.4), visitors);
    const signups = allocate(row.signups, visitors);
    return cells.flatMap((cell, index) => {
      if (!visitors[index]) return [];
      // Remove the fixture-only allocation weight before handing observations to readers.
      const { weight: allocationWeight, ...dimensions } = cell;
      void allocationWeight;
      return [
        {
          ...dimensions,
          visitors: visitors[index],
          sessions: visitors[index] + extraSessions[index],
          signups: signups[index],
        },
      ];
    });
  },
);

export const demoTrafficData: TrafficDataset = {
  from: "2026-08-02",
  through: "2026-09-30",
  observations,
};
