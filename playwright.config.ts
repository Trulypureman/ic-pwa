import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests. They open the app on a phone-sized screen and use it like a customer would.
 *
 * The app is served from APP_DIR (default: `dist`, the Vite build) on a fake https address,
 * so the PDF engine, offline code and downloads behave like on the real GitHub Pages site.
 * Run `npm run build` first, or set APP_DIR=. to test files directly.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'https://app.test/',
    acceptDownloads: true,
    trace: 'off',
  },
});
