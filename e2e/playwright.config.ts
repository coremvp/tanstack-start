import { defineConfig } from '@playwright/test';
import { isHeaded, sharedConfig } from '../playwright.shared';

export default defineConfig({
  ...sharedConfig,
  testDir: './tests',
  outputDir: '../tmp/tests/e2e-results',
  reporter: [['list', { printSteps: true }], ['html', { outputFolder: '../tmp/tests/e2e-report', open: 'never' }]],
  retries: isHeaded ? 0 : 1,
  forbidOnly: !!process.env.CI,
});
