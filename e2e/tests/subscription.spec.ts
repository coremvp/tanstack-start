import { test, authCaptureOptions } from "../../tests/auth/fixtures";

import { demoBillingProvider } from "../utils/demo-billing";

import {
  runAuthenticatedPolarSubscriptionScenario,
  runAuthenticatedSubscriptionScenario,
} from "../scenarios/authenticated-subscription";
import { establishLocalBillingSession } from "../utils/local-session";

test.use(authCaptureOptions);

test.describe("TanStack Start Template - Subscription Purchase (Recurring)", () => {
  test.setTimeout(180000);

  if ((demoBillingProvider || process.env.PAYMENT_PROVIDER) === "polar") {
    for (const billingPeriod of ["monthly", "yearly"] as const)
      test(`complete Polar ${billingPeriod} subscription checkout flow`, async ({
        page,
      }) => {
        await runAuthenticatedPolarSubscriptionScenario({
          page,
          billingPeriod,
          establishSession: (scenarioPage) =>
            establishLocalBillingSession(scenarioPage, "subscription"),
        });
      });
  } else {
    for (const billingPeriod of ["monthly", "yearly"] as const)
      test(`complete signup and ${billingPeriod} subscription checkout flow`, async ({
        page,
      }) => {
        await runAuthenticatedSubscriptionScenario({
          establishSession: (scenarioPage) =>
            establishLocalBillingSession(scenarioPage, "subscription"),
          page,
          billingPeriod,
        });
      });
  }
});
