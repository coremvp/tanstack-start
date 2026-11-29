export type SubscriptionStatus =
  | "Healthy"
  | "Trial ending"
  | "Past due"
  | "Canceling";

export interface SubscriptionRecord {
  id: string;
  customer: string;
  email: string;
  plan: string;
  monthlyRevenue: number;
  nextBilling: string;
  status: SubscriptionStatus;
}

export type SubscriptionFilter = "all" | SubscriptionStatus;
export type SubscriptionSort = "customer" | "revenue" | "billing";

export function selectSubscriptionRecords(
  records: readonly SubscriptionRecord[],
  {
    query,
    status,
    sort,
    searchText,
    searchLocale,
  }: {
    query: string;
    status: SubscriptionFilter;
    sort: SubscriptionSort;
    searchText?: (record: SubscriptionRecord) => readonly string[];
    searchLocale?: string;
  },
) {
  const normalize = (value: string) =>
    searchLocale ? value.toLocaleLowerCase(searchLocale) : value.toLowerCase();
  const search = normalize(query.trim());
  return records
    .filter(
      (record) =>
        (status === "all" || record.status === status) &&
        [
          record.id,
          record.customer,
          record.email,
          record.plan,
          record.status,
          ...(searchText?.(record) ?? []),
        ].some((value) => normalize(value).includes(search)),
    )
    .sort((a, b) => {
      if (sort === "revenue")
        return (
          b.monthlyRevenue - a.monthlyRevenue ||
          a.customer.localeCompare(b.customer)
        );
      if (sort === "billing")
        return (
          a.nextBilling.localeCompare(b.nextBilling) ||
          a.customer.localeCompare(b.customer)
        );
      return a.customer.localeCompare(b.customer);
    });
}

export function summarizeSubscriptionRecords(
  records: readonly SubscriptionRecord[],
) {
  return {
    revenue: records.reduce(
      (total, record) => total + record.monthlyRevenue,
      0,
    ),
    healthy: records.filter((record) => record.status === "Healthy").length,
    attention: records.filter((record) => record.status !== "Healthy").length,
  };
}

export const subscriptionMoney = (locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
export const subscriptionDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
