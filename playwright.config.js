// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * One runner, three projects: unit -> api -> ui.
 *
 * BASE_URL  where the bank lives. Default: the local ParaBank-compatible bank, started automatically.
 *           Example for the public demo: BASE_URL=https://parabank.parasoft.com/parabank/
 * TARGET    "local" (default) or "parabank". On "parabank", tests tagged @local-only are skipped,
 *           because upstream ParaBank does not implement those business rules (see docs/defects-and-findings.md).
 */
const PORT = Number(process.env.PORT || 3000);
const LOCAL_URL = `http://localhost:${PORT}/parabank/`;
const BASE_URL = process.env.BASE_URL || LOCAL_URL;
const isLocal = BASE_URL === LOCAL_URL;
const isCI = !!process.env.CI;

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI, // fail CI if someone commits test.only
  retries: isCI ? 1 : 0, // one retry in CI; a retried pass is reported as "flaky", never hidden
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  grepInvert: process.env.TARGET === 'parabank' ? /@local-only/ : undefined,

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],
  outputDir: 'reports/test-results', // screenshots, traces, videos of failed tests

  use: {
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },

  projects: [
    { name: 'unit', testDir: './tests/unit' },
    { name: 'api', testDir: './tests/api' },
    { name: 'ui', testDir: './tests/ui', use: { ...devices['Desktop Chrome'] } },
  ],

  // Start the local bank automatically (only when testing locally).
  webServer: isLocal
    ? {
        command: 'node app/server.js',
        url: `http://localhost:${PORT}/health`,
        reuseExistingServer: !isCI,
        env: { PORT: String(PORT) },
        timeout: 20_000,
      }
    : undefined,
});
