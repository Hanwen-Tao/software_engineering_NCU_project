#!/usr/bin/env node
// 提交前檢查機敏資料（憲章原則五、research R-21）。用法：npm run check:secrets
//
// 檢查範圍是 Git 會追蹤的檔案：已提交、已暫存，以及還沒加入但沒有被 .gitignore 排除的新檔。
// 權杖類樣式要求前綴後面接著真正的金鑰字元，避免文件或 AI 對話紀錄裡出現的檢查指令本身被誤判。
// PEM 私鑰的本體在標記的下一行，逐行檢查看不到，所以標記本身就算命中；文件需要提到時請改寫成文字說明。
// private_key 欄位要求值是 PEM 私鑰，測試用的假金鑰檔（值不是私鑰）不會被誤判。
// 找到時只印出檔名、行號與樣式名稱，不印出內容，避免金鑰再被複製到終端機或 CI 紀錄。

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PATTERNS = [
  { name: '私鑰（PEM）', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: '服務帳號金鑰檔的 private_key 欄位', regex: /"private_key"\s*:\s*"-----BEGIN/ },
  { name: 'GitHub 權杖（ghp_）', regex: /ghp_[A-Za-z0-9]{36}/ },
  { name: 'GitHub 權杖（github_pat_）', regex: /github_pat_[A-Za-z0-9_]{22,}/ },
  { name: 'Anthropic API 金鑰', regex: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'Google API 金鑰', regex: /AIza[0-9A-Za-z_-]{35}/ },
];

const BINARY_PROBE_BYTES = 8000;

function listFiles() {
  try {
    const output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return output.split('\0').filter((file) => file !== '' && !file.split('/').includes('node_modules'));
  } catch {
    console.error('無法列出檔案：請在 Git 儲存庫的根目錄執行，並確認已安裝 Git。');
    process.exit(2);
  }
}

function readTextFile(file) {
  let buffer;
  try {
    buffer = readFileSync(file);
  } catch {
    // 已從磁碟刪除但還在索引中的檔案，沒有內容可以檢查。
    return null;
  }
  if (buffer.subarray(0, BINARY_PROBE_BYTES).includes(0)) {
    return null;
  }
  return buffer.toString('utf8');
}

const findings = [];
const files = listFiles();
for (const file of files) {
  const text = readTextFile(file);
  if (text === null) {
    continue;
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of PATTERNS) {
      if (pattern.regex.test(line)) {
        findings.push({ file, line: index + 1, pattern: pattern.name });
      }
    }
  });
}

if (findings.length > 0) {
  console.error(`發現 ${findings.length} 處疑似機敏資料，請移除後再提交：`);
  for (const finding of findings) {
    console.error(`  ${finding.file}:${finding.line}  ${finding.pattern}`);
  }
  console.error('如果金鑰已經提交或推送過，除了刪除檔案，還要到發行單位撤銷並重新產生金鑰。');
  process.exit(1);
}

console.log(`已檢查 ${files.length} 個檔案，沒有發現機敏資料。`);
