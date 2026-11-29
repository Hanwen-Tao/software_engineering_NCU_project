import { type Server as HttpServer, createServer } from 'node:http';
import type express from 'express';
import { type ActivityLoadReport, ActivityService } from './activities/activity-service';
import { JsonFileActivityRepository } from './activities/json-file-activity-repository';
import { createApp } from './app';
import { ExportService } from './export/export-service';
import { ExportStore } from './export/export-store';
import { PlanStore } from './export/plan-store';
import { type GoogleExport, createGoogleExport } from './export/sheets-writer';
import type { GoogleImport } from './guided-notes/google-auth';
import type { ParseOptions } from './guided-notes/parser';
import { ImportService } from './import/import-service';
import { PreviewStore } from './import/preview-store';
import type { Logger } from './logger';
import { JsonFileQuestionSetRepository } from './question-sets/json-file-question-set-repository';
import type { QuestionSetRepository } from './question-sets/question-set-repository';
import type { RandomInt } from './random';
import { createBuzzingHandlers } from './buzzing/buzzing-handlers';
import { BuzzingService } from './buzzing/buzzing-service';
import { createFairnessHandlers } from './fairness/fairness-handlers';
import { FairnessService } from './fairness/fairness-service';
import { createJudgingHandlers } from './judging/judging-handlers';
import { JudgingService } from './judging/judging-service';
import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
import { ActivityBroadcaster } from './realtime/broadcaster';
import { PresenceTracker } from './realtime/presence';
import { type RealtimeServer, attachRealtime } from './realtime/socket';
import type { TeacherAuth } from './teacher-auth/teacher-auth';
import { type TimerScheduler, TimerService, createTimerHandlers, realScheduler } from './timer/timer-service';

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
  /** 產生活動代碼使用；正式執行時是 `crypto.randomInt`。 */
  randomInt: RandomInt;
  /** 預設保存在 `<dataDir>/question-sets/`；測試可以換成記憶體版本。 */
  questionSets?: QuestionSetRepository;
  /** 004 匯出到試算表使用的 Google 讀寫；預設依 `google.status` 建立（測試換成假的試算表）。 */
  googleExport?: GoogleExport;
  /** 006 自動結束的計時器；預設是 `setTimeout`，整合測試換成跟著假時鐘走的版本。 */
  timerScheduler?: TimerScheduler;
}

export interface BuiltApp {
  app: express.Express;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  activities: ActivityService;
  exports: ExportService;
  presence: PresenceTracker;
  broadcaster: ActivityBroadcaster;
  /** 啟動時讀回活動的結果。 */
  loadReport: ActivityLoadReport;
}

export interface BuiltServer extends BuiltApp {
  httpServer: HttpServer;
  io: RealtimeServer;
  /** 006 的倒數計時；關閉伺服器時呼叫 `close()` 清除計時器。 */
  timers: TimerService;
}

/**
 * 組裝服務與 Express 應用程式，並讀回保存的活動（002 research R-08：先讀回再接受連線）。
 * 只測 HTTP API 的測試（test-app）直接使用；完整伺服器由 `buildServer` 再加上即時通道。
 */
export async function buildApp(deps: ServerDeps): Promise<BuiltApp> {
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
  const presence = new PresenceTracker();
  // 即時通道在 buildServer 才建立，建立後再 attach；只測 HTTP 時廣播器不送出任何事件。
  const broadcaster = new ActivityBroadcaster(presence, clock);
  const activities = new ActivityService({
    repository: new JsonFileActivityRepository(deps.dataDir, logger),
    questionSets,
    clock,
    newId,
    randomInt: deps.randomInt,
    logger,
    broadcaster,
  });
  const loadReport = await activities.load();
  const exports = new ExportService({
    activities,
    google: deps.googleExport ?? createGoogleExport(deps.google.status),
    store: new ExportStore(deps.dataDir, logger),
    plans: new PlanStore(clock, newId),
    parseOptions: deps.parseOptions,
    clock,
    logger,
  });

  const app = createApp({ webDistDir: deps.webDistDir, logger, importService, questionSets, teacherAuth, activities, exports });
  return { app, importService, questionSets, activities, exports, presence, broadcaster, loadReport };
}

/**
 * 組裝整個伺服器：HTTP API、前端與即時通道（plan「全專案共用約定」第 2 點）。
 * `index.ts` 以真正的設定呼叫；即時通道的整合測試（realtime-harness）以暫存資料目錄與假時鐘呼叫。
 * 還沒有開始監聽，由呼叫端決定連接埠。
 */
export async function buildServer(deps: ServerDeps): Promise<BuiltServer> {
  const built = await buildApp(deps);
  // Socket.IO 會接管 HTTP 伺服器既有的 request 監聽函式，所以要先以 Express 建立伺服器再加上即時通道。
  const httpServer = createServer(built.app);
  const io = attachRealtime(httpServer, { teacherAuth: deps.teacherAuth, logger: deps.logger });
  built.broadcaster.attach(io);
  const timers = new TimerService({ activities: built.activities, clock: deps.clock, logger: deps.logger, scheduler: deps.timerScheduler ?? realScheduler });
  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock, timers });
  const buzzing = new BuzzingService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  const fairness = new FairnessService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  const judging = new JudgingService({ activities: built.activities, clock: deps.clock, logger: deps.logger });
  registerActivityChannel(io, {
    logger: deps.logger,
    handlers: {
      ...activityHandlers.handlers,
      ...createBuzzingHandlers({ buzzing, clock: deps.clock }),
      ...createFairnessHandlers({ fairness }),
      ...createJudgingHandlers({ judging }),
      ...createTimerHandlers({ timers }),
    },
    ...(activityHandlers.onDisconnect === undefined ? {} : { onDisconnect: activityHandlers.onDisconnect }),
  });
  // 開始接受連線前恢復倒數：已過結束時間點的活動直接結束，還沒到的重新排程（006 FR-018）。
  await timers.resume();
  httpServer.on('close', () => timers.close());
  return { ...built, httpServer, io, timers };
}
