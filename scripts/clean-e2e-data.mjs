#!/usr/bin/env node
// 端對端測試啟動伺服器前，先清掉上一次留下的 .e2e-data，讓每次測試都從空的資料開始，結果不受執行順序影響。
// 由 playwright.config.ts 的 webServer 指令在伺服器啟動前呼叫，所以不會刪到執行中伺服器的資料。

import { rmSync } from 'node:fs';

rmSync(new URL('../.e2e-data/', import.meta.url), { recursive: true, force: true });
