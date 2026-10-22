import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { attachRealtime } from './realtime/socket';

// Phase 2 會改由 config.ts 讀取 .env 與全部設定（research R-16）；骨架先只讀連接埠與綁定位址。
const port = Number(process.env.PORT ?? '3000');
const host = process.env.HOST ?? '127.0.0.1';
const webDistDir = fileURLToPath(new URL('../../web/dist/', import.meta.url));

const httpServer = createServer(createApp({ webDistDir }));
attachRealtime(httpServer, (message) => {
  console.log(message);
});

httpServer.listen(port, host, () => {
  console.log(`課堂搶答系統已啟動：http://${host}:${port}`);
});
