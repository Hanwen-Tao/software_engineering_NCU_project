import express from 'express';
import { activityRoutes } from './activities/activity-routes';
import type { ActivityService } from './activities/activity-service';
import { studentRoutes } from './activities/student-routes';
import { ApiError } from './http/api-error';
import { exportRoutes } from './export/export-routes';
import type { ExportService } from './export/export-service';
import { createErrorHandler } from './http/error-handler';
import { HTTP_MESSAGES } from './http/messages';
import { requestLog } from './http/request-log';
import { serveWeb } from './http/static-web';
import { importRoutes } from './import/import-routes';
import type { ImportService } from './import/import-service';
import type { Logger } from './logger';
import type { QuestionSetRepository } from './question-sets/question-set-repository';
import { questionSetRoutes } from './question-sets/question-set-routes';
import { resultsRoutes } from './results/results-routes';
import type { TeacherAuth } from './teacher-auth/teacher-auth';
import { teacherSessionRoutes } from './teacher-auth/teacher-session-routes';

export interface AppDeps {
  /** 建置後的前端（web/dist）；null 表示不提供前端，例如只測 API 時。 */
  webDistDir: string | null;
  logger: Logger;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  teacherAuth: TeacherAuth;
  activities: ActivityService;
  exports: ExportService;
}

/**
 * 組裝 Express 應用程式。所有相依物件都由參數傳入，測試可以替換（plan「全專案共用約定」第 2 點）。
 * 002 起各領域的路由在這裡掛上 /api/teacher、/api/student、/api/screen。
 */
export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLog(deps.logger));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 老師 PIN 驗證必須最先掛上：`POST /session` 以外，後面的老師路由都要憑證（002 research R-13）。
  app.use(
    '/api/teacher',
    teacherSessionRoutes(deps.teacherAuth),
    importRoutes(deps.importService),
    questionSetRoutes(deps.importService, deps.questionSets),
    activityRoutes(deps.activities),
    resultsRoutes(deps.activities),
    exportRoutes(deps.exports),
  );

  app.use('/api/student', studentRoutes(deps.activities));

  app.use('/api', () => {
    throw new ApiError('NOT_FOUND', HTTP_MESSAGES.notFound.message, { hint: HTTP_MESSAGES.notFound.hint });
  });

  serveWeb(app, deps.webDistDir);
  app.use(createErrorHandler(deps.logger));
  return app;
}
