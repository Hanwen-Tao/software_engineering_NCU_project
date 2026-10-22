import { randomInt } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

// 端對端測試：先清空 .e2e-data、放入 T2 題目集，再建置前端，以正式模式在 3100 啟動；資料放在 .e2e-data（不進版控）。
// 老師 PIN 在每次執行時隨機產生，測試程序與伺服器共用同一個值，repo 不寫任何 PIN（002 research R-13、憲章原則五）。
// 已經自己啟動了伺服器而要重複使用時，先把 E2E_TEACHER_PIN 設成那台伺服器的 PIN。
process.env.E2E_TEACHER_PIN ??= String(randomInt(10_000_000, 100_000_000));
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
    command: 'node scripts/clean-e2e-data.mjs && node scripts/seed-question-set.mjs .e2e-data && npm run build && npm start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !isCi,
    timeout: 180_000,
    env: {
      DATA_DIR: '.e2e-data',
      PORT: String(port),
      HOST: '127.0.0.1',
      TEACHER_PIN: process.env.E2E_TEACHER_PIN,
    },
  },
});
