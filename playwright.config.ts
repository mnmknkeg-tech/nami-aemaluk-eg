import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E config.
 * - Published merchant sites live exclusively on the independent Merchant
 *   Storefront app (/{slug} on port 5180) — the marketplace no longer serves
 *   /site/* routes. The stub backend on 127.0.0.1:4179 (global setup) serves
 *   the website/product fixtures and captures public orders.
 * - Marketplace smoke tests still target the marketplace dev server on 5174
 *   (see smoke.spec.ts for the per-suite baseURL override).
 */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/responsive-global-setup.ts',
  // Chromium launch + first compile on a cold dev server can exceed 30s here.
  timeout: 120_000,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5180',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: 'npm --workspace=@ray/merchant-storefront run dev',
          url: 'http://localhost:5180/fonts/fonts.css',
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          env: { NEXT_PUBLIC_BACKEND_URL: 'http://127.0.0.1:4179' },
        },
        {
          command: 'npm run dev:marketplace',
          url: 'http://localhost:5174/fonts/fonts.css',
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          env: { NEXT_PUBLIC_BACKEND_URL: 'http://127.0.0.1:4179' },
        },
      ],
});
