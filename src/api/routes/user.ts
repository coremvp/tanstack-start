import { Hono } from "hono";

import {
  fetchAuthenticatedUserStatus,
  fetchUserSubscription,
} from "@/services/user/service";
import { projectBillingSubscription } from "@/services/billing/status";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
  Vary: "Cookie",
};

export const userRoutes = new Hono();

userRoutes.get("/status", async (c) => {
  try {
    const userStatus = await fetchAuthenticatedUserStatus();

    if (!userStatus) {
      return c.json(
        {
          authenticated: false,
          hasActiveSubscription: false,
          hasLifetimePurchase: false,
          hasPurchase: false,
          data: null,
        },
        200,
        noStoreHeaders,
      );
    }

    return c.json(
      {
        authenticated: userStatus.authenticated,
        hasActiveSubscription: userStatus.hasActiveSubscription,
        hasLifetimePurchase: userStatus.hasLifetimePurchase,
        hasPurchase: userStatus.hasPurchase,
        data: userStatus.data,
      },
      200,
      noStoreHeaders,
    );
  } catch (error) {
    console.error("User status API error:", error);
    return c.json(
      {
        authenticated: false,
        hasActiveSubscription: false,
        hasLifetimePurchase: false,
        hasPurchase: false,
        data: null,
        error: "Failed to fetch user status",
      },
      500,
      noStoreHeaders,
    );
  }
});

userRoutes.get("/subscription", async (c) => {
  try {
    const subscription = await fetchUserSubscription();

    if (!subscription) {
      return c.json(
        {
          data: null,
          hasActiveSubscription: false,
        },
        200,
        noStoreHeaders,
      );
    }

    return c.json(
      {
        data: projectBillingSubscription(subscription),
        hasActiveSubscription: true,
      },
      200,
      noStoreHeaders,
    );
  } catch (error) {
    console.error("User subscription API error:", error);
    return c.json(
      {
        data: null,
        error: "Failed to fetch user subscription",
        hasActiveSubscription: false,
      },
      500,
      noStoreHeaders,
    );
  }
});
