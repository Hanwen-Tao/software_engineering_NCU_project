import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createApp } from './app';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createGoogleImport } from './guided-notes/google-auth';
import { ImportService } from './import/import-service';
import { PreviewStore } from './import/preview-store';
import { createLogger } from './logger';
import { JsonFileQuestionSetRepository } from './question-sets/json-file-question-set-repository';
import { attachRealtime } from './realtime/socket';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const webDistDir = join(REPO_ROOT, 'web', 'dist');
const clock = () => new Date();

const google = createGoogleImport(config.googleCredentialsPath, logger);
const questionSets = new JsonFileQuestionSetRepository(config.dataDir, logger);
const importService = new ImportService({
  previews: new PreviewStore(clock),
  questionSets,
  google,
  parseOptions: {
    numberKeywords: config.headerKeywords.number,
    questionKeywords: config.headerKeywords.question,
    answerKeywords: config.headerKeywords.answer,
  },
  clock,
  newId: randomUUID,
  logger,
});

const httpServer = createServer(createApp({ webDistDir, logger, importService, questionSets }));
attachRealtime(httpServer, (message) => {
  logger.info(message);
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
  console.log(
    google.status.enabled
      ? `Google 試算表匯入：已啟用，請把試算表共用給 ${google.status.serviceAccountEmail}`
      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );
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
