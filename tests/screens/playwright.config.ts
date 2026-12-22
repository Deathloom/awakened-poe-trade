// Deathloom fork (screen tests, 22 Dec 2026): every tab and sub-tab of the Orbhoarder
// window opens in a real browser without errors, in PoE1 and PoE2. Runs in GitHub's
// checks (.github/workflows/screens.yml) against the built renderer and mock-host.mjs.
import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  // one mock host with one record of error reports, so one test at a time
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  // the whole run stops after 20 minutes, under the job's 30
  globalTimeout: 20 * 60_000,
  // a broken page shell fails every screen the same way: stop early
  maxFailures: 10,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
  outputDir: 'results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1600, height: 950 },
    colorScheme: 'dark',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome']
  },
  webServer: {
    command: `node mock-host.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/config`,
    reuseExistingServer: false,
    timeout: 30_000
  }
})
