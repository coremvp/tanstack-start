import { defineConfig } from '@playwright/test';
import { isHeaded, sharedConfig } from './playwright.shared';

export default defineConfig({
  ...sharedConfig,
  testDir: './tests',
  outputDir: './tmp/tests/playwright-results',
  use: { ...sharedConfig.use, headless: isHeaded ? false : sharedConfig.use?.headless,
    trace: isHeaded ? 'on' : 'retain-on-failure',
    launchOptions: { slowMo: isHeaded ? 1000 : 0 } },
  reporter: [['list', { printSteps: true }], ['html', { outputFolder: './tmp/tests/playwright-report', open: 'never' }]],
  retries: 1,
  forbidOnly: !isHeaded && !!process.env.CI,
});
