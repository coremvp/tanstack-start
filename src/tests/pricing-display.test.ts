import { describe, expect, test } from "bun:test";

import {
  getSubscriptionPrice,
  getSubscriptionPriceDisplay,
  getSubscriptionSavingsLabel,
  subscriptionTiers,
} from "../config/pricing.config";

describe("subscription price presentation", () => {
  test("rounds the annual monthly equivalent and discloses the yearly charge", () => {
    const tier = { priceMonthly: "$80", priceYearly: "$880" };
    const display = getSubscriptionPriceDisplay(tier, "yearly");
    expect(display.amount).toBe("$73.33");
    expect(display.interval).toBe("/month");
    expect(display.billingNote).toContain(tier.priceYearly);
    expect(display.billingNote).toContain("yearly");
  });

  test("shows the supplied monthly charge and billing cadence", () => {
    const tier = { priceMonthly: "$80", priceYearly: "$880" };
    const display = getSubscriptionPriceDisplay(tier, "monthly");
    expect(display.amount).toBe(tier.priceMonthly);
    expect(display.interval).toBe("/month");
    expect(display.billingNote).toContain(tier.priceMonthly);
    expect(display.billingNote).toContain("monthly");
  });

  test("reads thousands separators before calculating the monthly equivalent", () => {
    expect(
      getSubscriptionPriceDisplay(
        { priceMonthly: "$300", priceYearly: "$3,300" },
        "yearly",
      ).amount,
    ).toBe("$275.00");
  });

  test("selects the displayed charge for each billing period", () => {
    for (const tier of subscriptionTiers) {
      expect(getSubscriptionPrice(tier, "monthly")).toEqual({
        amount: tier.priceMonthly,
        interval: "/month",
      });
      expect(getSubscriptionPrice(tier, "yearly")).toEqual({
        amount: tier.priceYearly,
        interval: "/year",
      });
    }
  });

  test("derives savings from the least-discounted plan", () => {
    expect(
      getSubscriptionSavingsLabel([
        { priceMonthly: "$20", priceYearly: "$200" },
      ]),
    ).toBe("Save 2 months");
    expect(
      getSubscriptionSavingsLabel([
        { priceMonthly: "$20", priceYearly: "$200" },
        { priceMonthly: "$40", priceYearly: "$440" },
      ]),
    ).toBe("Save 1 month");
  });

  test("does not advertise savings when an annual plan has no discount", () => {
    expect(
      getSubscriptionSavingsLabel([
        { priceMonthly: "$20", priceYearly: "$200" },
        { priceMonthly: "$40", priceYearly: "$480" },
      ]),
    ).toBeNull();
    expect(
      getSubscriptionSavingsLabel([
        { priceMonthly: "$20", priceYearly: "$260" },
      ]),
    ).toBeNull();
    expect(getSubscriptionSavingsLabel([])).toBeNull();
  });
});
