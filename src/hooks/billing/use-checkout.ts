"use client";

import { useMutation } from "@tanstack/react-query";

import type { CheckoutResponse } from "@/services/billing/checkout";

type CheckoutPayload = {
  e2eRunId?: string;
  redirectPath?: string;
} & (
  | { priceId: string }
  | {
      tierId: string;
      billingPeriod?: "monthly" | "yearly";
      provider?: "stripe" | "polar";
    }
);

async function postCheckout(
  payload: CheckoutPayload,
): Promise<CheckoutResponse> {
  const response = await fetch("/api/billing/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as CheckoutResponse;

  return data;
}

export function useCheckoutMutation() {
  return useMutation<CheckoutResponse, Error, CheckoutPayload>({
    mutationKey: ["billing", "checkout"],
    mutationFn: postCheckout,
  });
}
