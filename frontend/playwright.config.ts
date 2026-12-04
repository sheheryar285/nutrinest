/**
 * End-to-end tests: a real browser against the real stack
 * (Vite on :5173 -> FastAPI on :8001 -> PostgreSQL).
 *
 * Start the backend and frontend first (see README), then:  npm run test:e2e
 * The journey test registers a fresh customer each run, so the seeded demo
 * accounts are not changed; it does add one Cash on Delivery order to the dev DB.
 */
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})
