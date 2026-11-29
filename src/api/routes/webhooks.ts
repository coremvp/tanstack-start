import { Hono } from 'hono';
import type Stripe from 'stripe';
import { bodyLimit } from 'hono/body-limit';
import { webhooks } from '@polar-sh/sdk/2026-10';

import { handleStripeWebhookEvent } from '@/services/billing/webhook';
import { stripe } from '@/utils/stripe/config';
import { handlePolarWebhook } from '@/services/billing/polar';

export const webhookRoutes = new Hono();

webhookRoutes.post('/polar', bodyLimit({ maxSize: 256 * 1024 }), async (c) => {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) return c.json({ ok: false }, 503);
  const body = await c.req.raw.text();
  let event: unknown;
  try {
    event = await webhooks.validateEvent(
      body,
      {
        'webhook-id': c.req.header('webhook-id') ?? '',
        'webhook-timestamp': c.req.header('webhook-timestamp') ?? '',
        'webhook-signature': c.req.header('webhook-signature') ?? '',
      },
      secret,
    );
  } catch (error) {
    if (error instanceof webhooks.PolarWebhookUnknownTypeError)
      return c.json({ ok: true, ignored: true });
    return c.json({ ok: false }, 403);
  }
  try {
    const result = await handlePolarWebhook(
      event,
      c.req.header('webhook-id') ?? '',
    );
    return Response.json(result.body, { status: result.status });
  } catch {
    return c.json({ ok: false, message: 'Webhook processing failed' }, 500);
  }
});

webhookRoutes.post('/stripe', async (c) => {
  const body = await c.req.raw.text();
  const signature = c.req.raw.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  let event: Stripe.Event;

  try {
    if (!signature || !webhookSecret) {
      return c.text('Webhook secret not found.', 400);
    }
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    return c.text(`Webhook Error: ${errorMessage}`, 400);
  }

  try {
    const result = await handleStripeWebhookEvent(event);
    return Response.json(result.body, { status: result.status });
  } catch {
    return c.json({ ok: false, message: 'Webhook processing failed' }, 500);
  }
});
