import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: they open the real web build in a browser and use it as a participant
 * would, so they catch what unit tests can't (routes, sheets, the whole flow working together).
 *
 * They test the built app in `dist/`, so build it first: `npm run build:web && npm run e2e`.
 * Each test opens a fresh page, so it starts with an empty demo participant (the mock
 * EmPOWER keeps everything in memory).
 */
const PORT = 8099; // not Expo's dev-server port (8081), so both can run at once

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Traces cost a lot of time; turn them on (`--trace on`) to debug a failing test.
    trace: 'off',
  },
  // A phone-sized Chromium browser: the app is used on phones.
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    // Expo's own server for exported builds. It doesn't send unknown paths to the app, so
    // tests start at "/" and move around inside the app.
    command: `npx expo serve --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
