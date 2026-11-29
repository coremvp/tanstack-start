import { mock } from "bun:test";
import assert from "node:assert/strict";
mock.module("@tanstack/react-start/server-only", () => ({}));
Object.assign(process.env, {
  EMAIL_DELIVERY_MODE: "real",
  RESEND_API_KEY: "re_fixture",
  RESEND_FROM_EMAIL: "sender@example.test",
  NEXT_PUBLIC_APP_URL: "https://app.example.test",
  DEMO_BILLING_PROVIDER_SELECTOR: "true",
  NEXT_PUBLIC_STRIPE_MODE: "test",
  STRIPE_SECRET_KEY: "sk_test_fixture",
  POLAR_ENVIRONMENT: "sandbox",
});
type Row = {
  checkoutSessionId: string;
  email: string;
  deliveryMode: string;
  e2eRunId?: string;
  idempotencyKey: string;
  status: string;
  passwordSetupLink: string | null;
  createdAt: Date;
  updatedAt: Date;
  providerMessageId: string | null;
  lastError?: string;
};
type Pending = Pick<
  Row,
  "checkoutSessionId" | "email" | "deliveryMode" | "idempotencyKey" | "e2eRunId"
>;
type Capture = { passwordSetupLink: string; [key: string]: unknown };
type Body = { text: string; html: string; subject: string; to: string };
const records = new Map<string, Row>();
const captures: Capture[] = [];
let links = 0,
  clock = Date.now(),
  failSent = false;
const copy = <T extends object>(value: T | undefined) =>
  value ? { ...value } : null;
const repository = {
  idempotencyKey: (key: string) => `onboarding-email/${key}`,
  async findOrCreatePending(input: Pending) {
    if (!records.has(input.checkoutSessionId))
      records.set(input.checkoutSessionId, {
        ...input,
        status: "pending",
        passwordSetupLink: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        providerMessageId: null,
      });
    return copy(records.get(input.checkoutSessionId));
  },
  async findByCheckoutSessionId(key: string) {
    return copy(records.get(key));
  },
  async storePasswordSetupLinkIfMissing(key: string, link: string) {
    const row = records.get(key)!;
    row.passwordSetupLink ??= link;
    return copy(row);
  },
  async claimForSending(key: string) {
    const row = records.get(key)!;
    if (
      !row ||
      row.status === "sent" ||
      (row.status === "sending" &&
        Date.now() - row.updatedAt.getTime() < 600000)
    )
      return null;
    row.status = "sending";
    row.updatedAt = new Date(++clock);
    return copy(row);
  },
  async markSent(input: {
    checkoutSessionId: string;
    claimUpdatedAt: Date;
    providerMessageId: string;
  }) {
    const row = records.get(input.checkoutSessionId)!;
    if (failSent) {
      failSent = false;
      throw Error("lost database acknowledgement");
    }
    assert.equal(row.status, "sending");
    assert.equal(+row.updatedAt, +input.claimUpdatedAt);
    row.status = "sent";
    row.providerMessageId = input.providerMessageId;
    return copy(row);
  },
  async markFailed(key: string, error: Error, claim: Date) {
    const row = records.get(key)!;
    if (row.status !== "sending" || +row.updatedAt !== +claim)
      throw Error("stale claim rejected");
    row.status = "failed";
    row.lastError = error.message;
    return copy(row);
  },
};
mock.module(
  "@/lib/db/repositories/onboarding-email-delivery.repository",
  () => ({
    OnboardingEmailDeliveryRepository: repository,
    ONBOARDING_EMAIL_DELIVERY_STATUS: { sent: "sent", sending: "sending" },
  }),
);
mock.module("@/lib/db/repositories/test-email-capture.repository", () => ({
  TestEmailCaptureRepository: {
    store: async (input: Capture) => {
      captures.push(input);
      return { id: "captured" };
    },
  },
}));
mock.module("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    auth: {
      admin: {
        generateLink: async () => {
          links++;
          return {
            data: {
              properties: {
                action_link:
                  "https://auth.example.test/verify?token=synthetic&type=recovery",
              },
            },
          };
        },
      },
    },
  }),
}));
const requests: { key: string; body: Body }[] = [];
let outcome = "success";
let release: (() => void) | undefined;
const fixtureFetch: typeof fetch = (async (
  _url: RequestInfo | URL,
  init?: RequestInit,
) => {
  const headers = init?.headers as Record<string, string>;
  requests.push({
    key: headers["Idempotency-Key"],
    body: JSON.parse(String(init?.body)),
  });
  if (outcome === "network") throw Error("uncertain transport");
  if (outcome === "conflict") return Response.json({}, { status: 409 });
  if (outcome === "hold")
    await new Promise<void>((resolve) => {
      release = resolve;
    });
  return Response.json({ id: "provider-message" });
}) as typeof fetch;
globalThis.fetch = fixtureFetch;
const { sendPurchaseConfirmation } = await import(
  "../../services/billing/purchase-email"
);
const input = (
  key: string,
  guest = false,
  kind: "lifetime" | "subscription" = "lifetime",
) => ({
  checkoutSessionId: key,
  email: "buyer@example.test",
  guest,
  kind,
  e2eRunId: "synthetic-run",
});
for (const guest of [false, true])
  for (const kind of ["lifetime", "subscription"] as const) {
    const key = `${guest}-${kind}`;
    await sendPurchaseConfirmation(input(key, guest, kind));
    assert.equal(records.get(key)!.status, "sent");
    const request = requests.at(-1)!;
    assert.equal(
      Boolean(request.body.text.includes("Set your password")),
      guest,
    );
    assert.ok(request.body.text.includes("/dashboard/billing"));
    assert.ok(
      request.body.text.includes("/docs/customization/premium-example"),
    );
    assert.ok(request.body.text.includes("No real charge"));
    assert.doesNotMatch(
      request.body.html + request.body.text,
      /GitHub|private template|invitation/,
    );
    const count = requests.length;
    await sendPurchaseConfirmation(input(key, guest, kind));
    assert.equal(requests.length, count);
  }
const beforeLinks = links;
outcome = "network";
await assert.rejects(sendPurchaseConfirmation(input("retry", true)));
const first = requests.at(-1)!;
assert.equal(records.get("retry")!.status, "failed");
outcome = "success";
await sendPurchaseConfirmation(input("retry", true));
assert.deepEqual(requests.at(-1), first);
assert.equal(links, beforeLinks + 1);
failSent = true;
await assert.rejects(sendPurchaseConfirmation(input("lost-ack")));
const lost = requests.at(-1)!;
await sendPurchaseConfirmation(input("lost-ack"));
assert.deepEqual(requests.at(-1), lost);
outcome = "conflict";
await assert.rejects(sendPurchaseConfirmation(input("conflict")));
assert.equal(records.get("conflict")!.status, "failed");
outcome = "success";
await repository.findOrCreatePending({
  ...input("expired"),
  deliveryMode: "real",
  idempotencyKey: "onboarding-email/expired",
});
records.get("expired")!.createdAt = new Date(Date.now() - 86400000);
const count = requests.length;
await assert.rejects(
  sendPurchaseConfirmation(input("expired")),
  /window expired/,
);
assert.equal(requests.length, count);
assert.equal(records.get("expired")!.status, "failed");
outcome = "hold";
const sending = sendPurchaseConfirmation(input("concurrent"));
while (!release) await new Promise((resolve) => setTimeout(resolve, 0));
await assert.rejects(
  sendPurchaseConfirmation(input("concurrent")),
  /already sending/,
);
release();
await sending;
assert.equal(records.get("concurrent")!.status, "sent");
outcome = "success";
await assert.rejects(
  sendPurchaseConfirmation({
    ...input("concurrent"),
    email: "wrong@example.test",
  }),
  /binding conflict/,
);
for (const mode of ["mock", "test_capture"]) {
  process.env.EMAIL_DELIVERY_MODE = mode;
  assert.deepEqual(
    await sendPurchaseConfirmation(input(`suppressed-${mode}`)),
    { status: "suppressed" },
  );
  assert.equal(records.has(`suppressed-${mode}`), false);
}
process.env.TEST_EMAIL_CAPTURE_TOKEN = "fixture-token";
await sendPurchaseConfirmation(input("guest-capture", true));
assert.equal(captures.length, 1);
assert.ok(
  captures[0].passwordSetupLink.startsWith("https://auth.example.test/"),
);
assert.equal(records.get("guest-capture")!.deliveryMode, "test_capture");
process.env.EMAIL_DELIVERY_MODE = "real";
await sendPurchaseConfirmation(input("suppressed-real"));
process.env.DEMO_BILLING_PROVIDER_SELECTOR = "false";
await sendPurchaseConfirmation(input("ordinary"));
const { siteConfig } = await import("@/config/site.config");
assert.ok(requests.at(-1)!.body.subject.includes(siteConfig.name));
assert.doesNotMatch(requests.at(-1)!.body.text, /No real charge|demo purchase/);
console.log(
  "Purchase delivery, stable retries, response loss, expiry, guest capture, suppression and truthful payloads passed (controlled storage/provider).",
);
