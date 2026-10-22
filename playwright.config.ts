import { defineConfig, devices } from '@playwright/test';

// 端對端測試：先清空 .e2e-data，再建置前端，以正式模式在 3100 啟動；資料放在 .e2e-data（不進版控）。
const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: 1,
  reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/clean-e2e-data.mjs && npm run build && npm start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !isCi,
    timeout: 180_000,
    env: {
      DATA_DIR: '.e2e-data',
      PORT: String(port),
      HOST: '127.0.0.1',
    },
  },
});
