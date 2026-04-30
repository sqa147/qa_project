// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',
  /* Demo runs are headed + slow-mo: one browser at a time. Set
     PLAYWRIGHT_PARALLEL=1 to opt back into parallel mode for CI/regression. */
  fullyParallel: process.env.PLAYWRIGHT_PARALLEL === '1',
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only — required so `trace: 'on-first-retry'` actually fires. */
  retries: process.env.CI ? 2 : 1,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : (process.env.PLAYWRIGHT_PARALLEL === '1' ? undefined : 1),
  /* Slow-mo + visible cursor needs more breathing room than defaults. */
  timeout: 60_000,
  expect: { timeout: 10_000 },
  /* Reporters: HTML for humans, list for terminal scrollback. */
  reporter: [['list'], ['html', { open: 'never' }]],
  /* All test outputs (videos, screenshots, traces) land here. The per-test
     subfolder name is derived from the test title — and every test title
     in this suite starts with its Case ID (TC-XXX-NNN). */
  outputDir: 'test-results/',
  /* Shared settings for all the projects below. */
  use: {
    /* Base URL — read from env, falls back to local dev server. */
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    actionTimeout: 15_000,
    /* Run tests in headed mode (visible browser window). */
    headless: false,
    launchOptions: {
      slowMo: Number(process.env.SLOW_MO || 1000),
    },
    /* ─── Failure diagnostics (per QA spec) ─── */
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },


    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});

