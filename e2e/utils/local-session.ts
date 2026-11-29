import type { Page } from '@playwright/test';
import { createTestUser, type BillingType } from './create-user';
import { expectSession, signUp } from './auth';

export async function establishLocalBillingSession(page: Page, billingType: BillingType) {
  await signUp(page, createTestUser(billingType));
  await expectSession(page, true);
}
