import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Hono } from 'hono';

mock.module('@tanstack/react-start/server-only', () => ({}));
let processed = 0;
mock.module('@/services/billing/polar', () => ({ handlePolarWebhook: async () => { processed++; return { body: { ok: true }, status: 200 }; } }));
mock.module('@/services/billing/webhook', () => ({ handleStripeWebhookEvent: async () => { throw Error('Unexpected Stripe event'); } }));
mock.module('@/utils/stripe/config', () => ({ stripe: { webhooks: { constructEvent: () => { throw Error('Unexpected Stripe event'); } } } }));
const { webhookRoutes } = await import('@/api/routes/webhooks');
const app = new Hono().route('/api/webhooks', webhookRoutes);
const secret = 'synthetic-polar-signature-key';
process.env.POLAR_WEBHOOK_SECRET = secret;
function headers(body: string) {
  const id = 'event-signature-test';
  const timestamp = Math.floor(Date.now()/1000).toString();
  return { 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': 'v1,'+createHmac('sha256',secret).update(`${id}.${timestamp}.${body}`).digest('base64') };
}
const unknown = '{"type":"unsupported.event", "spacing":"kept\\nexact"}';
for (const supplied of [{}, { ...headers(unknown), 'webhook-signature': 'v1,invalid' }]) {
  const response = await app.request('/api/webhooks/polar', { method: 'POST', body: unknown, headers: supplied });
  assert.equal(response.status,403);
}
let response = await app.request('/api/webhooks/polar', { method: 'POST', body: unknown, headers: headers(unknown) });
assert.equal(response.status,200); assert.deepEqual(await response.json(),{ok:true,ignored:true}); assert.equal(processed,0);
response = await app.request('/api/webhooks/polar', { method: 'POST', body: unknown+' ', headers: headers(unknown) });
assert.equal(response.status,403); assert.equal(processed,0);
const known = '{"type":"order.paid", "data":{}}';
response = await app.request('/api/webhooks/polar', { method:'POST', body:known, headers:headers(known) });
assert.equal(response.status,200); assert.equal(processed,1);
const oversized = 'x'.repeat(256*1024+1);
for (const supplied of [headers(oversized), { ...headers(oversized), 'content-length': String(oversized.length) }]) {
  response = await app.request('/api/webhooks/polar', { method:'POST', body:oversized, headers:supplied });
  assert.equal(response.status,413); assert.equal(processed,1);
}
console.log('Actual Polar SDK signature ordering, raw-body tamper denial and 256KB ingress bound passed; downstream service mocked.');
