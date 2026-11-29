import type { ActivityEvent } from "@/components/dashboard/activity-feed-model";
import type { SubscriptionRecord } from "@/components/dashboard/subscription-records-model";

export const demoOperationsThrough = "2026-09-30";
export const demoSubscriptionRecords: readonly SubscriptionRecord[] = [
  {
    id: "SUB-7421",
    customer: "Relay Studio",
    email: "billing@relay.example",
    plan: "Growth",
    monthlyRevenue: 79,
    nextBilling: "2026-10-18",
    status: "Healthy",
  },
  {
    id: "SUB-7417",
    customer: "Fieldnote AI",
    email: "team@fieldnote.example",
    plan: "Scale",
    monthlyRevenue: 240,
    nextBilling: "2026-10-02",
    status: "Trial ending",
  },
  {
    id: "SUB-7409",
    customer: "Beacon Ops",
    email: "finance@beacon.example",
    plan: "Starter",
    monthlyRevenue: 29,
    nextBilling: "2026-10-16",
    status: "Healthy",
  },
  {
    id: "SUB-7398",
    customer: "Ledger Lane",
    email: "ops@ledgerlane.example",
    plan: "Growth",
    monthlyRevenue: 79,
    nextBilling: "2026-09-28",
    status: "Past due",
  },
  {
    id: "SUB-7386",
    customer: "Nimble Forms",
    email: "hello@nimbleforms.example",
    plan: "Scale",
    monthlyRevenue: 240,
    nextBilling: "2026-10-13",
    status: "Canceling",
  },
];

export const demoActivityEvents: readonly ActivityEvent[] = [
  {
    id: "EVT-1042",
    customer: "Relay Studio",
    title: "Upgraded to Growth",
    description:
      "Moved from Starter to Growth. The monthly plan difference adds $50 in recurring revenue.",
    occurredAt: "2026-09-30T10:42:00Z",
    kind: "Upgrade",
    mrrChange: 50,
  },
  {
    id: "EVT-1041",
    customer: "Beacon Ops",
    title: "Started a subscription",
    description: "Started the Starter plan after a trial.",
    occurredAt: "2026-09-30T09:18:00Z",
    kind: "New",
    mrrChange: 29,
  },
  {
    id: "EVT-1040",
    customer: "Northstar Labs",
    title: "Payment recovered",
    description:
      "A previously unsuccessful payment was recovered. Recovery is shown separately from new recurring revenue.",
    occurredAt: "2026-09-29T16:06:00Z",
    kind: "Recovered",
    mrrChange: 0,
    recoveredRevenue: 79,
  },
  {
    id: "EVT-1039",
    customer: "Nimble Forms",
    title: "Subscription ended",
    description:
      "The Starter subscription ended at the close of its billing period.",
    occurredAt: "2026-09-29T11:31:00Z",
    kind: "Churn",
    mrrChange: -29,
  },
  {
    id: "EVT-1038",
    customer: "Fieldnote AI",
    title: "Upgraded to Scale",
    description: "Moved from Growth to Scale for the next billing period.",
    occurredAt: "2026-09-26T14:20:00Z",
    kind: "Upgrade",
    mrrChange: 161,
  },
  {
    id: "EVT-1037",
    customer: "Ledger Lane",
    title: "Payment recovered",
    description: "Recovered the outstanding Growth plan payment.",
    occurredAt: "2026-09-24T08:54:00Z",
    kind: "Recovered",
    mrrChange: 0,
    recoveredRevenue: 79,
  },
  {
    id: "EVT-1036",
    customer: "Papertrail",
    title: "Started a subscription",
    description: "Started the Growth plan.",
    occurredAt: "2026-09-21T15:09:00Z",
    kind: "New",
    mrrChange: 79,
  },
  {
    id: "EVT-1035",
    customer: "Sunday Studio",
    title: "Subscription ended",
    description:
      "The Growth subscription ended at the close of its billing period.",
    occurredAt: "2026-09-18T12:36:00Z",
    kind: "Churn",
    mrrChange: -79,
  },
  {
    id: "EVT-1034",
    customer: "Forma",
    title: "Started a subscription",
    description: "Started the Starter plan.",
    occurredAt: "2026-09-12T10:03:00Z",
    kind: "New",
    mrrChange: 29,
  },
  {
    id: "EVT-1033",
    customer: "Relay Studio",
    title: "Payment recovered",
    description: "Recovered an outstanding Starter plan payment.",
    occurredAt: "2026-09-08T17:32:00Z",
    kind: "Recovered",
    mrrChange: 0,
    recoveredRevenue: 29,
  },
  {
    id: "EVT-1032",
    customer: "Tiny Atlas",
    title: "Upgraded to Growth",
    description: "Moved from Starter to Growth.",
    occurredAt: "2026-09-03T11:16:00Z",
    kind: "Upgrade",
    mrrChange: 50,
  },
];

// Demo text is translated when rendered. IDs, enums and search inputs keep the
// original values above.
export const demoActivityCopyKeys: Readonly<
  Record<string, { title: string; description: string }>
> = {
  "EVT-1042": {
    title: "titles.upgradedToGrowth",
    description: "descriptions.starterToGrowthRevenue",
  },
  "EVT-1041": {
    title: "titles.startedPaidPlan",
    description: "descriptions.starterAfterTrial",
  },
  "EVT-1040": {
    title: "titles.paymentRecovered",
    description: "descriptions.separatePaymentRecovery",
  },
  "EVT-1039": {
    title: "titles.subscriptionEnded",
    description: "descriptions.starterEnded",
  },
  "EVT-1038": {
    title: "titles.upgradedToScale",
    description: "descriptions.growthToScale",
  },
  "EVT-1037": {
    title: "titles.paymentRecovered",
    description: "descriptions.growthPaymentRecovered",
  },
  "EVT-1036": {
    title: "titles.startedPaidPlan",
    description: "descriptions.growthStarted",
  },
  "EVT-1035": {
    title: "titles.subscriptionEnded",
    description: "descriptions.growthEnded",
  },
  "EVT-1034": {
    title: "titles.startedPaidPlan",
    description: "descriptions.starterStarted",
  },
  "EVT-1033": {
    title: "titles.paymentRecovered",
    description: "descriptions.starterPaymentRecovered",
  },
  "EVT-1032": {
    title: "titles.upgradedToGrowth",
    description: "descriptions.starterToGrowth",
  },
};
