import { type Server as HttpServer, createServer } from 'node:http';
import { createApp } from './app';
import type { GoogleImport } from './guided-notes/google-auth';
import type { ParseOptions } from './guided-notes/parser';
import { ImportService } from './import/import-service';
import { PreviewStore } from './import/preview-store';
import type { Logger } from './logger';
import { JsonFileQuestionSetRepository } from './question-sets/json-file-question-set-repository';
import type { QuestionSetRepository } from './question-sets/question-set-repository';
import { registerActivityChannel } from './realtime/activity-channel';
import { type RealtimeServer, attachRealtime } from './realtime/socket';
import type { TeacherAuth } from './teacher-auth/teacher-auth';

export interface ServerDeps {
  dataDir: string;
  /** 建置後的前端（web/dist）；null 表示不提供前端。 */
  webDistDir: string | null;
  logger: Logger;
  google: GoogleImport;
  parseOptions: Partial<ParseOptions>;
  teacherAuth: TeacherAuth;
  clock: () => Date;
  newId: () => string;
  /** 預設保存在 `<dataDir>/question-sets/`；測試可以換成記憶體版本。 */
  questionSets?: QuestionSetRepository;
}

export interface BuiltServer {
  httpServer: HttpServer;
  io: RealtimeServer;
}

/**
 * 組裝整個伺服器：HTTP API、前端與即時通道（plan「全專案共用約定」第 2 點）。
 * `index.ts` 以真正的設定呼叫；即時通道的整合測試（realtime-harness）以暫存資料目錄與假時鐘呼叫。
 * 還沒有開始監聽，由呼叫端決定連接埠。
 */
export async function buildServer(deps: ServerDeps): Promise<BuiltServer> {
  const { logger, clock, newId, teacherAuth } = deps;
  const questionSets = deps.questionSets ?? new JsonFileQuestionSetRepository(deps.dataDir, logger);
  const importService = new ImportService({
    previews: new PreviewStore(clock),
    questionSets,
    google: deps.google,
    parseOptions: deps.parseOptions,
    clock,
    newId,
    logger,
  });

  // Socket.IO 會接管 HTTP 伺服器既有的 request 監聽函式，所以要先以 Express 建立伺服器再加上即時通道。
  const httpServer = createServer(createApp({ webDistDir: deps.webDistDir, logger, importService, questionSets, teacherAuth }));
  const io = attachRealtime(httpServer, { teacherAuth, logger });
  registerActivityChannel(io, { logger, handlers: {} });
  return { httpServer, io };
}
