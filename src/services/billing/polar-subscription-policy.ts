import type {
  PolarRecurringOffer,
  PolarSubscription,
} from "@/lib/db/models/polar-subscriptions";

export type PolarFundingCandidate = {
  from: Date;
  through: Date;
  orderId: string;
  itemId: string;
  orderCreatedAt: Date;
  offer: PolarRecurringOffer;
};

export function isPolarSubscriptionEligible(
  row: Pick<
    PolarSubscription,
    | "status"
    | "fundedFrom"
    | "fundedThrough"
    | "trialStart"
    | "trialEnd"
    | "trialVerified"
    | "endsAt"
    | "endedAt"
  >,
  now = new Date(),
) {
  const time = now.getTime();
  if (
    (row.endsAt && row.endsAt.getTime() <= time) ||
    (row.endedAt && row.endedAt.getTime() <= time)
  )
    return false;
  if (row.status === "trialing")
    return Boolean(
      row.trialVerified &&
        row.trialStart &&
        row.trialEnd &&
        row.trialStart.getTime() <= time &&
        time < row.trialEnd.getTime(),
    );
  return (
    row.status === "active" &&
    Boolean(
      row.fundedFrom &&
        row.fundedThrough &&
        row.fundedFrom.getTime() <= time &&
        time < row.fundedThrough.getTime(),
    )
  );
}

export function decidePolarFunding(
  current: Pick<
    PolarSubscription,
    "fundedFrom" | "fundedThrough" | "fundingOrderId" | "fundingItemId"
  >,
  candidate: PolarFundingCandidate,
  now = new Date(),
): "replace" | "duplicate" | "stale" | "quarantine" {
  const from = candidate.from.getTime();
  const through = candidate.through.getTime();
  if (
    !Number.isFinite(from) ||
    !Number.isFinite(through) ||
    from >= through ||
    from > now.getTime()
  )
    return "quarantine";
  if (!current.fundedFrom || !current.fundedThrough) return "replace";
  if (
    candidate.orderId === current.fundingOrderId &&
    candidate.itemId === current.fundingItemId
  )
    return "duplicate";
  if (from < current.fundedFrom.getTime()) return "stale";
  if (
    from === current.fundedFrom.getTime() ||
    from > current.fundedThrough.getTime()
  )
    return "quarantine";
  // A later replacement may credit unused annual time and buy only one month.
  return "replace";
}
