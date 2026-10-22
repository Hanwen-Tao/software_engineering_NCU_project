import { createServer } from 'node:http';
import { join } from 'node:path';
import { createApp } from './app';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createLogger } from './logger';
import { attachRealtime } from './realtime/socket';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const webDistDir = join(REPO_ROOT, 'web', 'dist');

const httpServer = createServer(createApp({ webDistDir, logger }));
attachRealtime(httpServer, (message) => {
  logger.info(message);
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir, googleImport: config.googleCredentialsPath !== null }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
});

/** 設定有誤時只印出說明並結束，不印出堆疊。 */
function loadConfigOrExit(): Config {
  try {
    return loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(`設定錯誤：${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
