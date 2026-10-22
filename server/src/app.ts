import express from 'express';
import { serveWeb } from './http/static-web';

export interface AppDeps {
  /** 建置後的前端（web/dist）；null 表示不提供前端，例如只測 API 時。 */
  webDistDir: string | null;
}

/**
 * 組裝 Express 應用程式。所有相依物件都由參數傳入，測試可以替換（plan「全專案共用約定」第 2 點）。
 * 002 起各領域的路由在這裡掛上 /api/teacher、/api/student、/api/screen。
 */
export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: '找不到這個 API。',
        hint: '請確認網址是否正確。',
      },
    });
  });

  serveWeb(app, deps.webDistDir);
  return app;
}
