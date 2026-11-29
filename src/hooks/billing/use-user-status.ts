"use client";

import { useQuery } from "@tanstack/react-query";
import type {
  BillingManagementTarget,
  projectBillingSubscription,
} from "@/services/billing/status";

export type UserBillingSubscription = ReturnType<
  typeof projectBillingSubscription
>;

export const USER_STATUS_QUERY_KEY = ["user", "status"] as const;

export interface UserStatusData {
  email: string;
  subscriptions: UserBillingSubscription[];
  managementTargets: BillingManagementTarget[];
  lifetimePurchase?: {
    provider: "stripe" | "polar";
    priceId: string | null;
    tierId: string | null;
    purchasedAt: string | null;
  } | null;
  customer: {
    stripeCustomerId: string | null;
    priceId: string | null;
    purchasedAt: string | null;
  } | null;
  subscription: UserBillingSubscription | null;
}

export interface UserStatusResponse {
  authenticated: boolean;
  hasActiveSubscription: boolean;
  hasLifetimePurchase: boolean;
  hasPurchase: boolean;
  data: UserStatusData | null;
  error?: string;
}

async function fetchUserStatus(): Promise<UserStatusResponse> {
  const response = await fetch("/api/user/status");
  if (!response.ok) {
    throw new Error("Failed to fetch user status");
  }
  return response.json();
}

export function useUserStatus() {
  return useQuery<UserStatusResponse>({
    queryKey: USER_STATUS_QUERY_KEY,
    queryFn: fetchUserStatus,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
  });
}
