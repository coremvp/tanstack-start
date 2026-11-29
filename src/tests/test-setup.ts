// Unit tests use a configured, synthetic catalog without reading local secrets
// or borrowing the customer/provider catalog. Process-isolated catalog tests
// supply their own environment to cover missing settings and live mode.
process.env.NEXT_PUBLIC_STRIPE_MODE = 'test';

for (const name of [
  'INDIVIDUAL_PRODUCT_ID', 'INDIVIDUAL_PRICE_ID', 'TEAM_PRODUCT_ID', 'TEAM_PRICE_ID',
  'STARTER_PRODUCT_ID', 'STARTER_PRICE_ID_MONTHLY', 'STARTER_PRICE_ID_YEARLY',
  'PRO_PRODUCT_ID', 'PRO_PRICE_ID_MONTHLY', 'PRO_PRICE_ID_YEARLY',
  'BUSINESS_PRODUCT_ID', 'BUSINESS_PRICE_ID_MONTHLY', 'BUSINESS_PRICE_ID_YEARLY',
]) {
  const prefix = name.includes('PRODUCT') ? 'prod' : 'price';
  process.env[`NEXT_PUBLIC_STRIPE_${name}`] = `${prefix}_unit${name}`;
}
