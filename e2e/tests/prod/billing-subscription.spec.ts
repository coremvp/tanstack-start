import { test } from '@playwright/test';

import { runAuthenticatedSubscriptionScenario } from '../../scenarios/authenticated-subscription';
import { establishProdUserSession } from '../../utils/prod';

test.describe('Hosted TanStack Start authenticated subscription billing', () => {
  test.setTimeout(360000);

  test('signs in, subscribes, and sees persisted subscription truth', async ({
    page,
    context,
  }) => {
    await context.clearCookies();
    await runAuthenticatedSubscriptionScenario({
      establishSession: establishProdUserSession,
      page,
    });
  });
});
