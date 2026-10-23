import { randomInt, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createGoogleImport } from './guided-notes/google-auth';
import { createLogger } from './logger';
import { buildServer } from './server';
import { TeacherAuth } from './teacher-auth/teacher-auth';
import { resolveTeacherPin } from './teacher-auth/teacher-pin';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const google = createGoogleImport(config.googleCredentialsPath, logger);
const teacherPin = resolveTeacherPin(config.teacherPin, randomInt);

// buildServer 讀回全部活動之後才回傳，所以開始監聽前活動都已經在記憶體中（FR-022、T076）。
const { httpServer, loadReport } = await buildServer({
  dataDir: config.dataDir,
  webDistDir: join(REPO_ROOT, 'web', 'dist'),
  logger,
  google,
  parseOptions: {
    numberKeywords: config.headerKeywords.number,
    questionKeywords: config.headerKeywords.question,
    answerKeywords: config.headerKeywords.answer,
  },
  teacherAuth: new TeacherAuth(teacherPin.pin),
  clock: () => new Date(),
  newId: randomUUID,
  randomInt,
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
  console.log(
    google.status.enabled
      ? `Google 試算表匯入：已啟用，請把試算表共用給 ${google.status.serviceAccountEmail}`
      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );
  console.log(`已讀回 ${loadReport.loaded} 個活動。`);
  if (loadReport.skippedFiles.length > 0) {
    console.warn(
      `有 ${loadReport.skippedFiles.length} 個活動檔案無法讀取，已略過（檔案仍保留在 ${join(config.dataDir, 'activities')}）：${loadReport.skippedFiles.join('、')}`,
    );
  }
  // PIN 只用 console.log 印在終端機，不經過 pino，不會寫進 log 檔（002 research R-01）；設定的 PIN 從不輸出。
  console.log(
    teacherPin.generated
      ? `老師 PIN（本次啟動產生）：${teacherPin.pin}。要固定 PIN 時，在 .env 設定 TEACHER_PIN。`
      : '老師 PIN：已由 .env 的 TEACHER_PIN 設定。',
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
