import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'test',
  webServer: { command: 'node test/server.mjs', url: 'http://localhost:4781/test/card.html', reuseExistingServer: !process.env.CI },
  use: { baseURL: 'http://localhost:4781', deviceScaleFactor: 2 },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    // Headless Firefox on a Linux runner has no WebGL, so CI runs it headed under Xvfb with HEADED=1.
    { name: 'firefox', use: { ...devices['Desktop Firefox'], headless: !process.env.HEADED } },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
});
