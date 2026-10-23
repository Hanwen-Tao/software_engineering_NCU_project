#!/usr/bin/env node
// 把 T2 題目集（tests/fixtures/question-sets/T2-group.json）與原始的 T2-group.xlsx 放進 <資料目錄>/question-sets/，
// 讓 002 起的端對端測試與人工測試不必先經過 001 的匯入畫面（002 research R-11）。
// 用法：node scripts/seed-question-set.mjs <資料目錄>。相對路徑以 repo 根目錄為準，和伺服器的 DATA_DIR 相同（001 research R-16）。

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const target = process.argv[2];
if (target === undefined || target.trim() === '') {
  console.error('用法：node scripts/seed-question-set.mjs <資料目錄>，例如 node scripts/seed-question-set.mjs data');
  process.exit(1);
}

const fixture = join(repoRoot, 'tests', 'fixtures', 'question-sets', 'T2-group.json');
const sourceXlsx = join(repoRoot, 'tests', 'fixtures', 'guided-notes', 'T2-group.xlsx');
const set = JSON.parse(readFileSync(fixture, 'utf8'));

const dir = join(resolve(repoRoot, target), 'question-sets');
mkdirSync(dir, { recursive: true });
copyFileSync(fixture, join(dir, `${set.id}.json`));
copyFileSync(sourceXlsx, join(dir, set.source.storedFile));
console.log(`已放入題目集：${set.name}（${dir}）`);
