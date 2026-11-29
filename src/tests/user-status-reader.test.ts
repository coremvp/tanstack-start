import { describe, expect, mock, test } from 'bun:test';

mock.module('@tanstack/react-start/server-only', () => ({}));

describe('user purchase reader flags', () => {
  test('accepts a persisted Polar tier/date and rejects an unpurchased checkout', async () => {
    const { deriveUserPurchaseFlags } = await import(
      '../services/user/service'
    );
    expect(
      deriveUserPurchaseFlags({
        lifetimePurchase: {
          provider: 'polar',
          tierId: 'tier-individual',
          purchasedAt: new Date(),
        },
        subscription: null,
      }).hasPurchase,
    ).toBe(true);
    expect(
      deriveUserPurchaseFlags({
        lifetimePurchase: {
          provider: 'polar',
          tierId: 'tier-individual',
          purchasedAt: null,
        },
        subscription: null,
      }).hasPurchase,
    ).toBe(false);
  });
  test('does not grant access from an auth-only customer row', async () => {
    const { deriveUserPurchaseFlags } = await import(
      '../services/user/service'
    );

    expect(
      deriveUserPurchaseFlags({
        lifetimePurchase: { priceId: 'price_lifetime', purchasedAt: null },
        subscription: null,
      }),
    ).toEqual({
      hasActiveSubscription: false,
      hasLifetimePurchase: false,
      hasPurchase: false,
    });
  });

  test('keeps lifetime purchase separate from active subscription', async () => {
    const { deriveUserPurchaseFlags } = await import(
      '../services/user/service'
    );

    expect(
      deriveUserPurchaseFlags({
        lifetimePurchase: {
          priceId: 'price_lifetime',
          purchasedAt: new Date(),
        },
        subscription: null,
      }),
    ).toEqual({
      hasActiveSubscription: false,
      hasLifetimePurchase: true,
      hasPurchase: true,
    });
  });

  test('keeps active subscription separate from lifetime purchase', async () => {
    const { deriveUserPurchaseFlags } = await import(
      '../services/user/service'
    );

    expect(
      deriveUserPurchaseFlags({
        lifetimePurchase: null,
        subscription: { id: 'sub_123', status: 'active' },
      }),
    ).toEqual({
      hasActiveSubscription: true,
      hasLifetimePurchase: false,
      hasPurchase: true,
    });
  });

  test('does not treat inactive subscription rows as active purchase truth', async () => {
    const { deriveUserPurchaseFlags } = await import(
      '../services/user/service'
    );

    for (const status of ['canceled', 'past_due']) {
      expect(
        deriveUserPurchaseFlags({
          lifetimePurchase: null,
          subscription: { id: `sub_${status}`, status },
        }),
      ).toEqual({
        hasActiveSubscription: false,
        hasLifetimePurchase: false,
        hasPurchase: false,
      });
    }
  });
});
