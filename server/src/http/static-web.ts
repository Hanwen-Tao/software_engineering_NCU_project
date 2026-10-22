import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';

/**
 * 正式執行時由同一個連接埠提供前端（research R-19）。
 * 非 /api、/socket.io 的 GET 請求都回傳 index.html，交給前端路由處理。
 */
export function serveWeb(app: express.Express, distDir: string | null): void {
  const indexFile = distDir === null ? null : join(distDir, 'index.html');

  if (distDir !== null && indexFile !== null && existsSync(indexFile)) {
    app.use(express.static(distDir, { index: false }));
    app.use((req, res, next) => {
      if (!isPageRequest(req)) {
        next();
        return;
      }
      res.sendFile(indexFile);
    });
    return;
  }

  app.use((req, res, next) => {
    if (!isPageRequest(req)) {
      next();
      return;
    }
    res
      .status(404)
      .type('text/plain; charset=utf-8')
      .send('前端還沒有建置。開發時請打開 http://localhost:5173；正式執行請先執行 npm run build，再執行 npm start。');
  });
}

function isPageRequest(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }
  const path = req.path;
  return !(path === '/api' || path.startsWith('/api/') || path.startsWith('/socket.io/'));
}
