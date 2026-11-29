import type { PlaywrightTestConfig } from '@playwright/test';

export const isHeaded = process.argv.includes('--headed') || process.env.PLAYWRIGHT_HEADED === 'true';
export const sharedConfig: PlaywrightTestConfig = {
  use: {
    baseURL: process.env.TEST_BASE_URL || 'http://localhost:3000',
    headless: process.env.CI ? true : process.env.PLAYWRIGHT_HEADLESS !== 'false',
    viewport: { width: 1280, height: 720 },
    video: 'retain-on-failure', screenshot: 'only-on-failure',
    trace: 'retain-on-failure', javaScriptEnabled: true,
  },
  timeout: 100000,
  reportSlowTests: { threshold: 5000, max: 5 },
  workers: 1,
};
