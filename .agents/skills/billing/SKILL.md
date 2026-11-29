---
name: billing
description: Implement Stripe or Polar billing and paid access using canonical provider-aware readers and durable account-owned billing state; use for paywalls, exports and entitlement changes.
---

# Billing and paid access

Start with src/services/user/service.ts and src/services/billing/status.ts for
access, src/api/routes/billing.ts for checkout/portal intent, and
src/api/routes/webhooks.ts for signed ingress. Read the relevant provider owner:
src/services/billing/service.ts and webhook.ts for Stripe;
src/services/billing/polar.ts, polar-subscriptions.ts,
polar-subscription-policy.ts and polar-subscription-evidence.ts for Polar.
src/services/billing/portal.ts resolves owned management targets. Persistence
belongs to BillingRepository, PolarRepository and PolarSubscriptionRepository.
Check the installed provider SDK/API version before changing provider behavior.

Use fetchAuthenticatedUserStatus and its server-derived hasPurchase,
hasLifetimePurchase and hasActiveSubscription flags. readBillingRelationships
supplies the owned subscription inventory, eligible compatibility projection
and management targets. Do not reconstruct access from Stripe customer fields,
a nullable priceId, the first stored subscription or status alone.

An established lifetime grant or any eligible subscription can grant access.
Stripe retains its active/trialing policy; Polar additionally verifies current
funded or trial timing and known termination caps through its policy owner.
Polar access and management inventory use the current POLAR_ENVIRONMENT;
sandbox purchases do not grant production access. Keep that environment boundary
separate from PAYMENT_PROVIDER, which selects new checkout.
Follow those canonical readers rather than copying the funding algorithm.
Auth-only records, checkout redirects, query parameters and browser flags do
not establish payment. These are user-account readers, not organization
entitlements or seat enforcement.

Before adding a paid capability, establish its actual account/object owner and
entitlement policy with the accepted product contract. Recheck durable purchase
truth server-side for the protected operation; UI capabilities are only hints.

Webhook ingress must preserve raw body/signature verification, durable event
idempotency and existing catalog/customer/subscription writers. Keep immutable
buyer ownership, Polar lifecycle/funding fences and the canonical protected
reader consistent. A privileged provider credential cannot replace ownership.
Changing PAYMENT_PROVIDER selects new checkout; retained relationships keep
their provider. Use authenticated managementTargets with the portal owner,
including when content access is denied.

Use existing src/tests billing/webhook/user-reader regressions and focused local
E2E. ./coremvp seed lifetime creates catalog data, not a customer purchase.
Helper-seeded purchase rows prove reader policy only; saved events prove replay.
Real checkout with the selected provider's listener is separate provider proof.
Follow src/content/docs/features/payments.mdx for Stripe or
src/content/docs/features/polar.mdx for Polar.
Local billing lanes select PAYMENT_PROVIDER; hosted billing lanes remain
Stripe-specific. See the [hosted deployment status](../../../src/content/docs/deployment/index.mdx#hosted-deployment-status). Do not call paid providers or mutate production without
explicit authorization.
