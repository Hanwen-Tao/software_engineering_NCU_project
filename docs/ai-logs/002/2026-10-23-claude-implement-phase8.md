# 002 implement：Phase 8 收尾（2026-10-23，Claude）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：本檔涵蓋 tasks.md 的 Phase 8：規模測試（T082）、README 與 001 文件（T084）、追溯表（T085）、人工測試表（T086）、機敏資料檢查（T087）與完整驗證指令（T088 的自動部分）。

### 執行指令：Write SC-002 scale test and run it three times　2026-10-23 02:40:17

```bash
cat > server/tests/integration/realtime-scale.test.ts <<'EOF'
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** SC-002：10 組、共 50 個學生頁面，加上老師與大螢幕時，切換後全部頁面仍在 1 秒內更新。 */
const GROUP_COUNT = 10;
const STUDENTS_PER_GROUP = 5;
const SYNC_LIMIT_MS = 1_000;

describe('規模（002 SC-002）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('10 組各 5 個學生、老師與大螢幕共 52 個連線：開始與結束時全部在 1 秒內收到新的快照', async () => {
    const groups = Array.from({ length: GROUP_COUNT }, (_, index) => `第 ${index + 1} 組`);
    const { id: activityId, code } = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups });

    let sequence = 0;
    const students = await Promise.all(
      Array.from({ length: GROUP_COUNT * STUDENTS_PER_GROUP }, async (_, index) => {
        const client = harness.connect();
        await harness.connected(client);
        const participantId = (++sequence).toString(16).padStart(32, '0');
        const ack = await client.emit('student:join', { code, groupId: `g${(index % GROUP_COUNT) + 1}`, participantId });
        expect(ack).toMatchObject({ ok: true });
        return client;
      }),
    );
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    const screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
    expect(harness.io.sockets.sockets.size).toBe(52);
    await harness.waitFor(() => (teacher.received('teacher:presence').at(-1) as { online: Record<string, number> } | undefined)?.online.g10 === STUDENTS_PER_GROUP);

    const phaseOf = (client: RecordedClient, event: string) => (client.received(event).at(-1) as { phase?: string } | undefined)?.phase;
    for (const to of ['running', 'ended'] as const) {
      const startedAt = performance.now();
      expect(await teacher.emit('teacher:change-phase', { activityId, to })).toMatchObject({ ok: true });
      await harness.waitFor(
        () => phaseOf(teacher, 'teacher:snapshot') === to && phaseOf(screen, 'screen:snapshot') === to && students.every((client) => phaseOf(client, 'student:snapshot') === to),
        SYNC_LIMIT_MS * 3,
      );
      expect(performance.now() - startedAt).toBeLessThan(SYNC_LIMIT_MS);
    }
  });
});
EOF
for i in 1 2 3; do npx vitest run --project server server/tests/integration/realtime-scale.test.ts 2>&1 | grep -E "Tests |FAIL|×|Duration"; done
```

結果：
```
Tests  1 passed (1)
   Duration  1.46s (import 54%, tests 29%, transform 16%)
      Tests  1 passed (1)
   Duration  1.35s (import 56%, tests 30%, transform 14%)
      Tests  1 passed (1)
   Duration  1.32s (import 54%, tests 34%, transform 12%)
```

### 執行指令：Inspect README headings and env example　2026-10-23 02:40:28

```bash
grep -n "^#\|PIN\|HOST\|TEACHER" README.md | head -60; cat .env.example
```

結果：
```
1:# Vibe Coding 課堂搶答系統（SpecKit 組）
7:## 文件導覽
27:## 子功能規劃
38:## 開發環境（Windows）
56:### 執行系統
78:| `PORT`、`HOST` | `3000`、`127.0.0.1` | 伺服器位址；要讓同一網路的其他電腦連線時 `HOST` 改成 `0.0.0.0` |
88:## 每個子功能的開發流程
98:## 協作規則
107:## 組員
# 課堂搶答系統的設定範本。
# 使用方式：複製一份並改名為 .env（PowerShell：Copy-Item .env.example .env），再依需要修改。
# .env 不會被提交到 Git（已列在 .gitignore）。這個範本只能放預設值，不得放任何真實的金鑰或密碼。

# 伺服器的連接埠
PORT=3000

# 伺服器綁定的位址。預設只允許本機連線；要讓同一網路的其他電腦連線時才改成 0.0.0.0
HOST=127.0.0.1

# 題目集等資料的存放資料夾，相對路徑以 repo 根目錄為準
DATA_DIR=data

# 記錄等級：fatal、error、warn、info、debug、trace
LOG_LEVEL=info

# Google 服務帳號金鑰檔（JSON）的完整路徑。只匯入 .xlsx 時可以留空。
# 金鑰檔必須放在 repo 以外，例如 C:\Users\<你的帳號>\.secrets\buzzer-sa.json
# 不要把金鑰檔放進這個資料夾，也不要把金鑰內容貼到任何對話、文件或群組。
GOOGLE_APPLICATION_CREDENTIALS=

# 老師 PIN：進入老師頁面時要輸入。留空時，每次啟動會產生新的 6 位數 PIN 並顯示在終端機。
# 要固定 PIN 時填 4～32 個字元（不能有空白）。改用 HOST=0.0.0.0 讓其他電腦連線時，請設定較長的 PIN。
TEACHER_PIN=

# 辨識學習單表頭的關鍵字，多個關鍵字用逗號分隔（FR-007）
# 題號欄
GN_NUMBER_KEYWORDS=題號
# 題目欄（找不到時仍可匯入）
GN_QUESTION_KEYWORDS=題目
# 作答欄
GN_ANSWER_KEYWORDS=作答
```

### 執行指令：Read README middle sections　2026-10-23 02:40:30

```bash
sed -n 27,100p README.md
```

結果：
```
## 子功能規劃

| 編號 | 子功能 | 負責 |
|---|---|---|
| 001 | Guided Notes 匯入 | A |
| 002 | 活動與即時同步 | B |
| 003 | 搶答作答與判定 | B |
| 004 | 結果與匯出 | A |
| 005 | 公平機制 | B |
| 006 | 判錯遞補與倒數計時 | A |

## 開發環境（Windows）

| 工具 | 安裝或確認方式 |
|---|---|
| Git | `git --version` |
| Node.js 22.22 以上與 npm | `node --version` |
| Python 3.11 以上與 uv | `uv --version` |
| specify-cli 1.2.1 | `uv tool install specify-cli==1.2.1`，確認：`specify version` |
| Claude Code | `claude --version` |
| Java 17 以上（PlantUML 用） | 確認：`java -version`；沒有的話 `winget install -e --id EclipseAdoptium.Temurin.21.JRE` |
| plantuml.jar | 從 PlantUML 的 GitHub Releases 下載，改名為 `plantuml.jar` 放在儲存庫根目錄（不進版控） |

產生圖表：

'''powershell
java -jar plantuml.jar "./diagrams/*.puml"
'''

### 執行系統

第一次使用：

'''powershell
npm install
Copy-Item .env.example .env   # 依需要修改；只用 .xlsx 匯入時可以不改
'''

| 用途 | 指令 | 說明 |
|---|---|---|
| 開發 | `npm run dev` | 前端 http://127.0.0.1:5173 （修改後自動重新整理），API 轉給 3000 的伺服器 |
| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （老師匯入頁 `/teacher/import`） |
| 自動測試 | `npm test` | shared、server、web 三個套件，不連線到 Google |
| 型別檢查 | `npm run typecheck` | |
| 端對端測試 | `npm run test:e2e` | 第一次先執行 `npx playwright install chromium`；會自動建置並在 3100 啟動 |
| 機敏資料檢查 | `npm run check:secrets` | 提交前執行，確認沒有金鑰或密碼進入儲存庫 |

`.env` 的設定（範本見 [.env.example](.env.example)）：

| 變數 | 預設 | 說明 |
|---|---|---|
| `PORT`、`HOST` | `3000`、`127.0.0.1` | 伺服器位址；要讓同一網路的其他電腦連線時 `HOST` 改成 `0.0.0.0` |
| `DATA_DIR` | `data` | 題目集等資料的資料夾（相對於 repo 根目錄，不進版控） |
| `LOG_LE
…（以下省略 946 字元）
```

### 執行指令：Find teacher page mentions in 001 docs　2026-10-23 02:40:37

```bash
grep -n "^## \|^### \|/teacher" specs/001-guided-notes-import/quickstart.md | head -30; grep -n "^## \|^### \|/teacher\|老師" docs/manual-tests/001-guided-notes-import.md | head -30
```

結果：
```
7:## 1. 前置需求
18:## 2. 安裝與設定
33:## 3. 自動測試
58:## 4. 啟動系統
66:打開 <http://localhost:5173/teacher/import>。
75:打開 <http://localhost:3000/teacher/import>。終端機會顯示 Google 匯入是否啟用，啟用時顯示服務帳號 email。
77:## 5. 人工驗證情境
81:### 情境 A：.xlsx 匯入 T1～T4（User Story 2、3；SC-001）
92:### 情境 B：錯誤訊息（SC-002、SC-005）
104:### 情境 C：取消與重新啟動（User Story 1 情境 3、4；FR-023）
110:### 情境 D：沒有 Google 憑證（User Story 3 情境 1；FR-006）
115:### 情境 E：Google 試算表匯入（User Story 1；SC-001、SC-004）
125:### 情境 F：來源不被修改（FR-005；SC-006）
130:### 情境 G：`{{答}}` 標記（User Story 4；FR-014）
137:### 情境 H：效能（SC-003）
141:## 6. 完成條件
11:## 準備
17:4. 瀏覽器開啟 http://127.0.0.1:3000/teacher/import 。
19:## 測試項目
47:## 發現的問題
```

### 執行指令：Read 001 quickstart start section and manual test prep　2026-10-23 02:40:39

```bash
sed -n 58,82p specs/001-guided-notes-import/quickstart.md; sed -n 1,30p docs/manual-tests/001-guided-notes-import.md; sed -n 104,110p specs/001-guided-notes-import/quickstart.md
```

結果：
```
## 4. 啟動系統

開發模式（修改程式後自動重新載入）：

'''powershell
npm run dev
'''

打開 <http://localhost:5173/teacher/import>。

正式模式（Demo 與助教測試用，單一連接埠）：

'''powershell
npm run build
npm start
'''

打開 <http://localhost:3000/teacher/import>。終端機會顯示 Google 匯入是否啟用，啟用時顯示服務帳號 email。

## 5. 人工驗證情境

每個情境記下實際結果與截圖。座標與題數以 `tests/fixtures/guided-notes/README.md` 為準。

### 情境 A：.xlsx 匯入 T1～T4（User Story 2、3；SC-001）

# 001 Guided Notes 匯入 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/001-guided-notes-import/quickstart.md) 第 5 節的情境 A～H 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/001/`，檔名用項目編號，例如 `06-no-header.png`。座標與題數以 [tests/fixtures/guided-notes/README.md](../../tests/fixtures/guided-notes/README.md) 為準。

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T1、T2、T3、T4、T5（`tests/fixtures/guided-notes/`），情境 E、G 另需 Google 試算表副本

## 準備

1. `npm install`，再 `npm run build`（建置前端）。
2. 情境 A～D、F、H 的 .xlsx 部分不需要 Google 憑證：沒有 `.env` 也可以直接 `npm start`。
3. 情境 E、G 與第 10 項需要 Google 服務帳號：依[開發手冊](../team/SpecKit開發手冊.md) 3.4 建立，把金鑰檔放在 repo **以外**，
   在 `.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS=金鑰檔的完整路徑` 後重新 `npm start`。金鑰內容不要貼到任何對話或文件。
4. 瀏覽器開啟 http://127.0.0.1:3000/teacher/import 。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R2、Q1～Q6 | 情境 A：上傳 `T1-single.xlsx` | 表頭第 4 列；6 題全部單題，作答格 G5、G7、G9、G11、G13、G15；沒有警告 | | ✅／❌ | |
| 2 | E1、Q6、Q7 | 情境 A：上傳 `T2-group.xlsx` | 4 題（單題 2、題組 2）；第 1 題作答格 H5、H6（標籤格 G5「（1）」、G6「（2）」），第 2 題 H8、H9（標籤格 G8、G9），第 3 題 G11，第 4 題 G13 | | ✅／❌ | |
| 3 | Q1、Q2 | 情境 A：上
…（以下省略 909 字元）
```

### 執行指令：Update README and 001 docs for teacher PIN (T084)　2026-10-23 02:40:55

```bash
python3 - <<'EOF'
p='README.md'
s=open(p).read()
old="""| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （老師匯入頁 `/teacher/import`） |"""
new="""| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （首頁選擇身分：老師、學生、大螢幕） |"""
assert old in s
s=s.replace(old,new)
old="""| `LOG_LEVEL` | `info` | 記錄等級 |"""
new="""| `LOG_LEVEL` | `info` | 記錄等級 |
| `TEACHER_PIN` | （空白） | 老師 PIN；空白時每次啟動產生新的 6 位數 PIN 並顯示在終端機。要固定時填 4～32 個字元（不能有空白） |"""
assert old in s
s=s.replace(old,new)
old="""Google 試算表匯入需要服務帳號："""
new="""### 頁面與老師 PIN

| 網址 | 誰使用 | 說明 |
|---|---|---|
| `/` | 所有人 | 選擇身分：老師、學生、大螢幕 |
| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答 |
| `/student` | 學生 | 輸入活動代碼並選擇組別；身分只存在這個分頁，重新整理後仍是原本的組別 |
| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段與組別，不需要 PIN，沒有任何控制項 |

啟動後終端機會顯示：系統網址、Google 匯入是否啟用、讀回的活動數量（有無法讀取的活動檔案時另外列出檔名，檔案仍保留），
以及老師 PIN：

- 沒有設定 `TEACHER_PIN`：顯示「老師 PIN（本次啟動產生）：xxxxxx」，每次啟動都不同。
- 有設定 `TEACHER_PIN`：只顯示「已由 .env 的 TEACHER_PIN 設定」，不會印出 PIN；PIN 也不會寫進 log。

老師通過 PIN 後的身分只存在該分頁，伺服器重新啟動後要重新輸入 PIN；活動、學生的組別與目前階段都會保留。
要讓學生用自己的電腦或手機連線時，`.env` 設定 `HOST=0.0.0.0`，並**設定較長的 `TEACHER_PIN`**（同一網路的人都能連到老師頁面）；
學生開啟老師電腦的區網位址，例如 `http://192.168.1.23:3000`（Windows 防火牆第一次可能詢問是否允許）。

Google 試算表匯入需要服務帳號："""
assert old in s
s=s.replace(old,new,1)
open(p,'w').write(s)

p='specs/001-guided-notes-import/quickstart.md'
s=open(p).read()
old="""打開 <http://localhost:5173/teacher/import>。
"""
new="""打開 <http://localhost:5173/teacher/import>。002 加入老師 PIN 後，開啟老師頁面時要先輸入老師 PIN（`.env` 的 `TEACHER_PIN`，
沒有設定時使用終端機顯示的 PIN）。
"""
assert old in s
s=s.replace(old,new)
old="""打開 <http://localhost:3000/teacher/import>。終端機會顯示 Google 匯入是否啟用，啟用時顯示服務帳號 email。
"""
new="""打開 <http://localhost:3000/teacher/import>，先輸入老師 PIN。終端機會顯示 Google 匯入是否啟用（啟用時顯示服務帳號 email）
與老師 PIN（有設定 `TEACHER_PIN` 時不顯示 PIN 本身）。
"""
assert old in s
s=s.replace(old,new)
old="""## 5. 人工驗證情境

每個情境記下實際結果與截圖。"""
new="""## 5. 人工驗證情境

開啟任何老師頁面時先輸入老師 PIN；系統重新啟動後（例如情境 C）要重新輸入。每個情境記下實際結果與截圖。"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)

p='docs/manual-tests/001-guided-notes-import.md'
s=open(p).read()
old="""4. 瀏覽器開啟 http://127.0.0.1:3000/teacher/import 。"""
new="""4. 瀏覽器開啟 http://127.0.0.1:3000/teacher/import ，先輸入老師 PIN（`.env` 的 `TEACHER_PIN`；沒有設定時使用終端機顯示的 PIN）。
   系統重新啟動後要重新輸入。"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
EOF
git diff --stat
```

結果：
```
README.md                                    | 22 +++++++++++++++++++++-
 docs/manual-tests/001-guided-notes-import.md |  3 ++-
 specs/001-guided-notes-import/quickstart.md  |  8 +++++---
 3 files changed, 28 insertions(+), 5 deletions(-)
```

### 執行指令：Read traceability doc　2026-10-23 02:40:59

```bash
wc -l docs/traceability.md && sed -n 1,200p docs/traceability.md
```

結果：
```
77 docs/traceability.md
# 需求追溯表

> 每條需求從[共同需求基準](./共同需求基準.md)追到 spec、程式、測試、人工測試與 Demo 影片。
> 「子功能」欄已依[開發手冊](./team/SpecKit開發手冊.md)第 5 節與[提示詞草稿](./team/SpecKit提示詞草稿.md)第 2、9～13 節預先分配；其餘欄位由各子功能的負責人在合併前填寫（路線圖第 3.1 節第 10 步），影片時間點在交付階段補上。
> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004`。

## 填寫方式

| 欄位 | 填什麼 | 例子 |
|---|---|---|
| spec 條目 | 子功能編號 + spec.md 裡的需求編號 | `001 FR-007、FR-008` |
| 程式模組 | 主要實作的檔案或模組 | `server/src/import/parser.ts` |
| 自動測試 | 測試檔與測試名稱 | `server/test/parser.test.ts › T3 表頭在第 2 列` |
| 人工測試 | `docs/manual-tests/` 的紀錄與項目編號 | `001-guided-notes-import.md #3` |
| 影片時間點 | Demo 影片裡展示這條需求的時間 | `老師篇 01:25` |

## 核心需求（R）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| R1 | 老師與學生兩種使用者 | 002 | | | | | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T5）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-xlsx.spec.ts` | `001-guided-notes-import.md` #1～5、#13、#15～20 | |
| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | | | | | |
| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | | | | | |
| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
| R6 | 學生在搶答開始後作答 | 002 | | | | | |
| R7 | 學生以組為單位送出 | 003 | | | | | |
| R8 | 學生在結束後檢視結果 | 004 | | | | | |
| R9 | 結束前看不到其他組（伺服器端） | 003 | | |
…（以下省略 4856 字元）
```

### 執行指令：Read traceability tail and list 002 FRs　2026-10-23 02:41:01

```bash
sed -n 70,77p docs/traceability.md; grep -n "^- \*\*FR-0" specs/002-activity-session/spec.md | cut -c1-110
```

結果：
```
| D4 | 伺服器遞增序號判定先後 | 003 | | | | | |
| D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | | | | | |
| D6 | 組數與組名由老師設定 | 002 | | | | | |
| D7 | 均分上限 | 005 | | | | | |
| D8 | 學生端預設只顯示題號 | 001（保存題目敘述）；003 | 001 FR-015 | `server/src/guided-notes/parser/scan.ts`（`description`） | `parser-scan.test.ts` › 題目敘述去除前後空白 | `001-guided-notes-import.md` #2 | |
| D9 | 憑證放在儲存庫以外 | 001 | 001 FR-006 | `server/src/guided-notes/google-auth.ts`、`server/src/logger.ts`（遮蔽）、`scripts/check-secrets.mjs` | `server/tests/unit/guided-notes/google-auth.test.ts`、`logger.test.ts`、`import-google-api.test.ts` › 所有回應都不含 private_key | `001-guided-notes-import.md` #14 | |
| D10 | 本機執行、一個指令啟動 | 001 | 001 plan.md（research R-19） | `server/src/index.ts`、`server/src/http/static-web.ts` | `server/tests/integration/app.test.ts` › 有 web/dist 時、`e2e/smoke.spec.ts` | `001-guided-notes-import.md` #13 | |
| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | | | | | |
161:- **FR-001**（R1）：系統 MUST 在老師開啟任何老師頁面（活動的建立與控制，以及 0
163:- **FR-002**（R1）：PIN 錯誤時，系統 MUST 拒絕並顯示「PIN 不正確」，MUST NOT 透露正
164:- **FR-003**（R1）：所有老師專屬的操作（建立活動、切換階段、匯入題目、管理�
166:- **FR-004**（R1）：學生頁面與大螢幕頁面 MUST NOT 顯示任何老師控制項。
170:- **FR-005**（R3、D6）：老師 MUST 能選擇一個已建立的題目集建立活動；活動名稱預
172:- **FR-006**（D6）：組數與各組名稱 MUST 由老師在建立活動時設定，預設 4 組，名�
175:- **FR-007**（D6）：組名去除前後空白後 MUST 為 1～20 字且彼此不重複；違反時 MUST 
176:- **FR-008**（D1、D11）：活動 MUST 以「回合」組織題目。本子功能建立活動時，系�
178:- **FR-009**（D5）：活動建立後，系統 MUST 產生一組活動代碼：6 個字元、不分大小
180:- **FR-010**（D2）：新建立的活動 MUST 處於「準備中」。
181:- **FR-011**（R3）：老師頁面 MUST 列出已建立的活動（名稱
…（以下省略 989 字元）
```

### 執行指令：Compare PR #7 traceability changes　2026-10-23 02:41:05

```bash
gh api repos/asdf243/software_engineering_NCU_project/pulls/7 --jq '.head.ref, .state, .merged' && git fetch -q origin $(gh api repos/asdf243/software_engineering_NCU_project/pulls/7 --jq .head.ref) 2>&1 | tail -1; git diff HEAD FETCH_HEAD -- docs/traceability.md | head -60
```

結果：
```
claude/project-thread-4ums9v
open
false
diff --git a/docs/traceability.md b/docs/traceability.md
index 7776edc..2e90d88 100644
--- a/docs/traceability.md
+++ b/docs/traceability.md
@@ -19,45 +19,45 @@
 | 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
 |---|---|---|---|---|---|---|---|
 | R1 | 老師與學生兩種使用者 | 002 | | | | | |
-| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T5）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-xlsx.spec.ts` | `001-guided-notes-import.md` #1～5、#13、#15～20 | |
+| R2 | 匯入 Guided Notes，題數一致 | 001 | | | | | |
 | R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | | | | | |
 | R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | | | | | |
 | R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
-| R6 | 學生在搶答開始後作答 | 002 | | | | | |
+| R6 | 學生在搶答開始後作答 | 002（等待畫面）；003（題目與輸入框） | | | | | |
 | R7 | 學生以組為單位送出 | 003 | | | | | |
 | R8 | 學生在結束後檢視結果 | 004 | | | | | |
 | R9 | 結束前看不到其他組（伺服器端） | 003 | | | | | |
 | R10 | 最快的組為成功答案 | 003 | | | | | |
-| R11 | 所有使用者的活動階段同步 | 002 | | | | | |
+| R11 | 所有使用者的活動階段同步 | 002；003（重新整理後的作答狀態） | | | | | |
 
 ## 額外需求（E）
 
 | 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
 |---|---|---|---|---|---|---|---|
-| E1 | 題組：一起填完、一起送出 | 001（匯入）；003（送出） | 001 FR-012 | `server/src/guided-notes/parser
…（以下省略 3832 字元）
```

### 執行指令：See rest of PR #7 traceability diff　2026-10-23 02:41:11

```bash
git diff HEAD FETCH_HEAD -- docs/traceability.md | sed -n 60,120p
```

結果：
```
+| Q10 | 匯入錯誤訊息 | 001 | | | | | |
 | Q11 | 匯出前重新定位比對 | 004 | | | | | |
-| Q12 | 只寫作答格，備份後可還原 | 004 | | | | | |
+| Q12 | 只寫作答格、以文字寫入，備份後可還原 | 004 | | | | | |
 | Q13 | 沒有成功組的題目不寫 | 004 | | | | | |
 
 ## 設計決策（D）
@@ -71,7 +71,8 @@
 | D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | | | | | |
 | D6 | 組數與組名由老師設定 | 002 | | | | | |
 | D7 | 均分上限 | 005 | | | | | |
-| D8 | 學生端預設只顯示題號 | 001（保存題目敘述）；003 | 001 FR-015 | `server/src/guided-notes/parser/scan.ts`（`description`） | `parser-scan.test.ts` › 題目敘述去除前後空白 | `001-guided-notes-import.md` #2 | |
-| D9 | 憑證放在儲存庫以外 | 001 | 001 FR-006 | `server/src/guided-notes/google-auth.ts`、`server/src/logger.ts`（遮蔽）、`scripts/check-secrets.mjs` | `server/tests/unit/guided-notes/google-auth.test.ts`、`logger.test.ts`、`import-google-api.test.ts` › 所有回應都不含 private_key | `001-guided-notes-import.md` #14 | |
-| D10 | 本機執行、一個指令啟動 | 001 | 001 plan.md（research R-19） | `server/src/index.ts`、`server/src/http/static-web.ts` | `server/tests/integration/app.test.ts` › 有 web/dist 時、`e2e/smoke.spec.ts` | `001-guided-notes-import.md` #13 | |
+| D8 | 學生端預設只顯示題號 | 003 | | | | | |
+| D9 | 憑證放在儲存庫以外 | 001 | | | | | |
+| D10 | 本機執行、一個指令啟動 | 001 | | | | | |
 | D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | | | | | |
+| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | | | | | |
```

### 執行指令：Read manual test template and 002 quickstart start　2026-10-23 02:41:24

```bash
cat docs/manual-tests/README.md; sed -n 30,60p docs/manual-tests/001-guided-notes-import.md; sed -n 1,40p specs/002-activity-session/quickstart.md
```

結果：
```
# 人工測試紀錄

課程要求「系統除 AI 自動驗證外，亦須人工進行驗證」。每個子功能合併前，由**非負責人**的組員實際操作一遍，依下列範本建立 `00N-<子功能>.md`，截圖放在 `docs/manual-tests/img/00N/`。

## 範本

'''markdown
# 00N <子功能名稱> 人工測試

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T1／T2／…

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R2 | | | | ✅／❌ | |

## 發現的問題
- （若有，附上 Issue 或 PR 連結）
'''
| 7 | Q10 | 情境 B：上傳 `T5-errors-duplicate.xlsx` | 「題號重複：第 3 題出現在 B9、B11」；「建立題目集」不能按 | | ✅／❌ | |
| 8 | E4-4 | 情境 B：選一個 .txt 或 .png 檔（檔案選擇視窗改成「所有檔案」）後按「上傳並讀取」 | 「這不是 .xlsx 檔。」，並說明可從 Google 試算表下載 .xlsx | | ✅／❌ | |
| 9 | E4-4 | 情境 B：選一個超過 5 MB 的檔案 | 選檔後立刻顯示「檔案太大」與上限 5 MB，「上傳並讀取」不能按 | | ✅／❌ | |
| 10 | Q10 | 情境 B（需要 Google 憑證）：網址欄貼上 `https://example.com` 後按「讀取」 | 「這不是 Google 試算表的網址。」，附正確網址範例 | | ✅／❌ | |
| 11 | SC-005 | 情境 B：回顧第 6～10 項 | 每則訊息都說明發生什麼事與下一步怎麼做 | | ✅／❌ | |
| 12 | Q9 | 情境 C：上傳 T1，看到預覽後按「取消」 | 回到匯入頁並顯示「已取消匯入，沒有建立題目集。」；題目集清單沒有新增 | | ✅／❌ | |
| 13 | R2 | 情境 C：上傳 T2 並建立題目集；終端機按 Ctrl+C 停止，再 `npm start` | 題目集清單仍有 T2；`data/question-sets/` 有對應的 `.json` 與 `.source.xlsx` | | ✅／❌ | |
| 14 | D9 | 情境 D：`.env` 沒有 `GOOGLE_APPLICATION_CREDENTIALS`（或註解掉）後重新啟動 | 匯入頁說明 Google 匯入目前無法使用、原因與設定方式，.xlsx 上傳放在最上方且可用；終端機顯示「Google 試算表匯入：停用」；畫面與終端機都沒有金鑰內容 | | ✅／❌ | |
| 15 | R2、SC-004 | 情境 E：碼錶計時，貼上 T1 副本的網址 → 讀取 → 看預覽 → 建立題目集 | 結果與第 1 項相同，全程 2 分鐘內完成 | | ✅／❌ | |
| 16 | E4-4 | 情境 E：依序以 Google 匯入 T2～T4 的副本 | 結果與第 2～4 項完全相同（FR-004） | | ✅／❌ | |
| 17 | R2 | 情境 E：有兩個工作表的試算表，網址帶第二個工作表的 `gid` | 預選第二個工作表；改選第一個工作表後預覽隨之更新 | | ✅／❌ | |
| 18 | Q10、D9 | 情境 E：貼上**沒有**共用給服務帳號的試算表網址 |
…（以下省略 2230 字元）
```

### 執行指令：Read quickstart F and tail sections　2026-10-23 02:41:43

```bash
sed -n 72,82p specs/002-activity-session/quickstart.md; sed -n 100,130p specs/002-activity-session/quickstart.md
```

結果：
```
## 情境 F：重新整理、中途加入、斷線重連（US4 情境 1～4；FR-025、FR-026；SC-003、SC-007）

1. 活動在「搶答中」時開一個新學生頁面加入：直接看到「搶答中」與題號列表。
2. 第 3 組的頁面重新整理 10 次：每次都回到第 3 組與目前階段（SC-003）。
3. 第 1 組的頁面開開發者工具 → Network → 把 Throttling 設成 Offline：頁面上方出現「連線中斷，正在重新連線」。
   這時老師按「結束」。把 Offline 改回 No throttling：3 秒內頁面自動顯示「已結束」，仍是第 1 組，不需要任何操作（SC-007）。
   所有頁面都連到同一台電腦，關掉 Wi-Fi 不會中斷連線；有些 Chrome 版本的 Offline 也不會切斷已建立的 WebSocket，
   這時提示不會出現，改用情境 G（停止伺服器）驗證中斷提示與自動恢復，並在人工測試紀錄註明。

自動測試：`server/tests/integration/realtime-reconnect.test.ts`、`e2e/activity-session.spec.ts`。
自動測試：`server/tests/integration/realtime-sync.test.ts`、`e2e/activity-session.spec.ts`。

## 自動測試指令

'''powershell
npm run typecheck
npm test                                   # 單元、整合、元件測試
npx vitest run server/tests/integration/restart-recovery.test.ts   # 只跑一個檔案
npm run test:e2e                           # 端對端測試（自動放入 T2 題目集、隨機產生老師 PIN）
npm run check:secrets                      # 提交前檢查機敏資料
'''

## 驗收對照

| 成功標準 | 驗證方式 |
|---|---|
| SC-001 5 個頁面 1 秒內更新 | 情境 D、`realtime-sync.test.ts` |
| SC-002 10 組 50 個學生頁面 1 秒內更新 | `realtime-scale.test.ts` |
| SC-003 多分頁重新整理 10 次都正確 | 情境 F、`e2e/activity-session.spec.ts` |
| SC-004 非老師的切換 100% 被拒絕 | `realtime-auth.test.ts`、`teacher-auth-api.test.ts` |
| SC-005 學生收到其他組別的資料 0 次 | 情境 E、`realtime-filtering.test.ts` |
| SC-006 學生 30 秒內看到等待畫面、老師 1 分鐘內取得代碼 | 情境 B、C 計時 |
| SC-007 網路恢復後 3 秒內正確 | 情境 F、`realtime-reconnect.test.ts` |
| SC-008 重新啟動前後相同，10 秒內恢復 | 情境 G、`restart-recovery.test.ts` |
```

### 執行指令：Fix quickstart PIN text; create 002 manual test sheet (T086)　2026-10-23 02:42:09

```bash
sed -i 's|   - 不設定：每次啟動時終端機會顯示「老師 PIN：xxxxxx」，這個 PIN 只在這次啟動有效。|   - 不設定：每次啟動時終端機會顯示「老師 PIN（本次啟動產生）：xxxxxx」，這個 PIN 只在這次啟動有效。|' specs/002-activity-session/quickstart.md && grep -n "本次啟動產生" specs/002-activity-session/quickstart.md && cat > docs/manual-tests/002-activity-session.md <<'EOF'
# 002 活動與即時同步 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/002-activity-session/quickstart.md) 的情境 A～H 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/002/`，檔名用項目編號，例如 `13-start-sync.png`。
> 依 D10 用多個**並排的視窗**模擬老師、各組與大螢幕；同一個瀏覽器要代表不同組時，用「開新分頁」再輸入網址，不要用「複製分頁」。

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T2 題目集（`tests/fixtures/guided-notes/T2-group.xlsx` 匯入，或 `node scripts/seed-question-set.mjs data`）

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 擇一：`.env` 設定 `TEACHER_PIN=<4～32 個字元>`；或不設定，使用 `npm start` 後終端機顯示的「老師 PIN（本次啟動產生）」。
   PIN 不要寫進這份紀錄或截圖。
3. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。終端機應顯示系統網址、Google 匯入狀態、讀回的活動數量與老師 PIN 的說明。
4. 計時項目（第 6、8 項）用手機碼錶，記下實際秒數。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R1（FR-001） | 情境 A：開 `/teacher`，再直接開 `/teacher/import` | 兩者都只看到「輸入老師 PIN」，看不到任何老師功能 | | ✅／❌ | |
| 2 | R1（FR-002） | 情境 A：輸入錯誤的 PIN | 顯示「PIN 不正確」，不出現正確 PIN 的任何部分，仍停在輸入畫面 | | ✅／❌ | |
| 3 | R1（FR-001） | 情境 A：輸入正確的 PIN → 重新整理 → 另開新分頁開 `/teacher` | 進入老師首頁；重新整理不必再輸入；新分頁要重新輸入 | | ✅／❌ | |
| 4 | R3、D6（FR-005、FR-006） | 情境 B：「活動」→「建立活動」 | 題目集可以選擇；活動名稱預設為題目集名稱；預設 4 組「第 1 組」～「第 4 組」 | | ✅／❌ | |
| 5 | D6（FR-007） | 情境 B：第 3 組改成「第 1 組」後建立；改成空白後建立；刪到 1 組；增加到 11 組 | 分別說明第 3 組和第 1 組重複、哪一組空白、組數要在 2～10 組之間；都沒有建立活動 | | ✅／❌ | |
| 6 | D5（FR-009、FR-010）、SC-006 | 情境 B：碼錶計時，從選擇題目集到控制頁顯示活動代碼 | 1 分鐘內完成；代碼 6 個字元、大字、沒有 0、O、1、I、L；4 組線上人數都是 0；階段「準備中」 | | ✅／❌ | |
| 7 | R3（FR-011） | 情境 B：回到活動清單 | 新活動排在最前面，顯示名稱、代碼、階段與台北時間的建立時間 | | ✅／❌ | |
| 8 | D5（FR-012、FR-017）、R1（FR-004）、SC-006 | 情境 C：碼錶計時，4 個學生頁輸入代碼（試小寫與前後空白）分別選第 1～4 組 | 每頁 30 秒內看到活動名稱、自己的組別與「等待老師開始」；沒有任何老師按鈕 | | ✅／❌ | |
| 9 | D5、D6（FR-016） | 情境 C：看老師控制頁；再開第 5 個學生頁加入第 1 組 | 每組線上 1 個頁面；第 1 組變成 2 | | ✅／❌ | |
| 10 | D5（FR-014） | 情境 C：學生頁輸入不存在的代碼 | 「找不到這個活動代碼」，可以重新輸入 | | ✅／❌ | |
| 11 | D5（FR-015） | 情境 C：第 2 組的頁面按「離開活動」 | 回到輸入代碼畫面；老師畫面第 2 組的線上人數減 1 | | ✅／❌ | |
| 12 | D2（FR-021） | 情境 D：老師按「開始」，在對話方塊按 Esc；再按一次「開始」後按「取消」 | 對話方塊說明要切換到「搶答中」與「切換後不能復原」，焦點在「取消」；兩次都沒有切換 | | ✅／❌ | |
| 13 | R3、R11、D2（FR-020、FR-023、FR-024）、SC-001 | 情境 D：另開第二個老師分頁；老師按「開始」→「確定」 | 5 個頁面加上第二個老師分頁都在 1 秒內顯示「搶答中」；學生頁出現第 1～4 題，第 1、2 題標示「題組（2 小題）」；「階段紀錄」出現台北時間 | | ✅／❌ | |
| 14 | D2（FR-020） | 情境 D：看第二個老師分頁 | 「開始」不能按，只有「結束」可以按 | | ✅／❌ | |
| 15 | R3、R11（FR-019、FR-024） | 情境 D：老師按「結束」→「確定」 | 所有頁面 1 秒內顯示「已結束」；學生頁自動顯示「搶答已結束」；老師頁兩個按鈕都不能按 | | ✅／❌ | |
| 16 | D2（FR-020） | 情境 D：新建一個活動 | 「準備中」時「結束」不能按 | | ✅／❌ | |
| 17 | R9（FR-027）、SC-005 | 情境 E：第 1 組的頁面開開發者工具 → Network → WS，選 `/socket.io` 看 Messages，老師開始一個新活動 | `student:snapshot` 的 `myGroup` 只有第 1 組，沒有題目敘述 | | ✅／❌ | |
| 18 | R11（FR-025） | 情境 F：活動在「搶答中」時開新的學生頁加入 | 直接看到「搶答中」與題號列表 | | ✅／❌ | |
| 19 | R11（FR-025）、SC-003 | 情境 F：第 3 組的頁面重新整理 10 次 | 每次都回到第 3 組與目前階段 | | ✅／❌ | |
| 20 | R11（FR-026）、SC-007 | 情境 F：第 1 組頁面設成 Offline → 老師按「結束」→ 改回 No throttling | 出現「連線中斷，正在重新連線」；恢復後 3 秒內顯示「已結束」，仍是第 1 組。提示沒有出現時改看第 21 項，並在實際結果註明 | | ✅／❌ | |
| 21 | D12（FR-022）、SC-008 | 情境 G：準備「準備中」「搶答中」（第 2 組學生頁開著）、「已結束」三個活動與大螢幕 → 終端機按 Ctrl+C → 再 `npm start` | 停止時各頁出現「連線中斷，正在重新連線」；重新啟動後 10 秒內學生頁回到「搶答中」與第 2 組、大螢幕恢復；老師頁回到「輸入老師 PIN」，輸入後三個活動的代碼、組別、階段都和之前相同 | | ✅／❌ | |
| 22 | D12（FR-022） | 情境 G：打開 `data/activities/` | 每個活動一個 `.json`；來源是 .xlsx 的活動另有 `.source.xlsx` | | ✅／❌ | |
| 23 | E4-3（FR-029）、R1（FR-004） | 情境 H：首頁選「大螢幕」，輸入代碼 | 網址變成 `/screen/<代碼>`；深色背景大字顯示活動名稱、代碼、階段與組別清單；沒有任何按鈕與答案 | | ✅／❌ | |
| 24 | R11（FR-024）、E4-3（FR-028） | 情境 H：老師切換階段；之後重新整理大螢幕 | 大螢幕 1 秒內更新；重新整理不必再輸入代碼 | | ✅／❌ | |

## 發現的問題

- （若有，附上 Issue 或 PR 連結）
EOF
```

結果：
```
12:   - 不設定：每次啟動時終端機會顯示「老師 PIN（本次啟動產生）：xxxxxx」，這個 PIN 只在這次啟動有效。
[This command modified 1 file you've previously read: specs/002-activity-session/quickstart.md. Call Read before editing.]
```

### 執行指令：Clarify manual test item 17　2026-10-23 02:42:15

```bash
python3 - <<'EOF'
p='docs/manual-tests/002-activity-session.md'
s=open(p).read()
old="情境 E：第 1 組的頁面開開發者工具 → Network → WS，選 `/socket.io` 看 Messages，老師開始一個新活動"
new="情境 E：以第 16 項的活動，第 1 組學生頁開開發者工具 → Network → WS，選 `/socket.io` 看 Messages，再請老師按「開始」"
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：List test and source files for traceability　2026-10-23 02:42:37

```bash
ls server/tests/unit/teacher-auth/ server/tests/unit/activities/ server/tests/integration/ web/tests/ | tr '\n' ' '; ls server/src/realtime server/src/activities
```

結果：
```
server/tests/integration/: activities-api.test.ts app.test.ts guided-notes-fixtures.test.ts import-google-api.test.ts import-xlsx-api.test.ts question-sets-api.test.ts realtime-auth.test.ts realtime-channel.test.ts realtime-filtering.test.ts realtime-reconnect.test.ts realtime-scale.test.ts realtime-sync.test.ts realtime-teacher.test.ts restart-recovery.test.ts teacher-auth-api.test.ts  server/tests/unit/activities/: activity-code.test.ts activity-service-create.test.ts activity-service-phase.test.ts group-rules.test.ts json-file-activity-repository.test.ts keyed-serial-queue.test.ts phase-rules.test.ts snapshots.test.ts  server/tests/unit/teacher-auth/: teacher-auth.test.ts teacher-pin.test.ts  web/tests/: ImportPage.test.tsx ImportPreview.test.tsx QuestionSetsPage.test.tsx activities-page.test.tsx activity-control-page.test.tsx activity-create-page.test.tsx api-client.test.ts app.test.tsx connection-banner.test.tsx helpers realtime-socket.test.ts screen-page.test.tsx setup.ts student-page.test.tsx tab-storage.test.ts teacher-gate.test.tsx use-activity-channel.test.tsx server/src/activities:
activity-code.ts
activity-repository.ts
activity-routes.ts
activity-service.ts
group-rules.ts
json-file-activity-repository.ts
keyed-serial-queue.ts
messages.ts
phase-rules.ts
snapshots.ts
student-routes.ts

server/src/realtime:
activity-channel.ts
broadcaster.ts
presence.ts
rooms.ts
socket.ts
```

### 執行指令：Fill 002 rows in traceability table (T085)　2026-10-23 02:42:57

```bash
python3 - <<'EOF'
p='docs/traceability.md'
s=open(p).read()
M='`002-activity-session.md`'
rows={
"| R1 | 老師與學生兩種使用者 | 002 | | | | | |":
f"| R1 | 老師與學生兩種使用者 | 002 | 002 FR-001～FR-004 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx` | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts` | {M} #1～3、#8、#23 | |",
"| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | | | | | |":
f"| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | 002 FR-005、FR-011、FR-020、FR-022、FR-023 | `server/src/activities/activity-service.ts`（`create`、`changePhase`）、`phase-rules.ts`、`web/src/pages/teacher/ActivityCreatePage.tsx`、`PhaseControls.tsx` | `server/tests/unit/activities/phase-rules.test.ts`、`activity-service-phase.test.ts`、`server/tests/integration/activities-api.test.ts`、`realtime-sync.test.ts` › 階段切換、`e2e/activity-session.spec.ts` | {M} #4、#7、#13、#15 | |",
"| R6 | 學生在搶答開始後作答 | 002 | | | | | |":
f"| R6 | 學生在搶答開始後作答 | 002（等待畫面）；003（題目與輸入框） | 002 FR-017、FR-018 | `web/src/pages/student/StudentPhaseView.tsx`、`server/src/activities/snapshots.ts`（`toStudentSnapshot`） | `web/tests/student-page.test.tsx`、`server/tests/integration/realtime-sync.test.ts` › 題號列表 | {M} #8、#13 | |",
"| R9 | 結束前看不到其他組（伺服器端） | 003 | | | | | |":
f"| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003 | 002 FR-027 | `server/src/activities/snapshots.ts`、`server/src/realtime/broadcaster.ts`、`rooms.ts` | `server/tests/integration/realtime-filtering.test.ts`、`server/tests/unit/activities/snapshots.test.ts` › 學生版 | {M} #17 | |",
"| R11 | 所有使用者的活動階段同步 | 002 | | | | | |":
f"| R11 | 所有使用者的活動階段同步 | 002；003（重新整理後的作答狀態） | 002 FR-019、FR-024～FR-026 | `server/src/realtime/broadcaster.ts`、`activity-channel.ts`、`web/src/realtime/useActivityChannel.ts`、`web/src/components/ConnectionBanner.tsx` | `server/tests/integration/realtime-sync.test.ts`、`realtime-scale.test.ts`、`realtime-reconnect.test.ts`、`web/tests/use-activity-channel.test.tsx`、`e2e/activity-session.spec.ts` › 完整流程 | {M} #13、#15、#18～20、#24 | |",
"| E4-3 | 大螢幕結果頁 | 004；006（倒數） | | | | | |":
f"| E4-3 | 大螢幕結果頁 | 002（大螢幕頁）；004；006（倒數） | 002 FR-028、FR-029 | `web/src/pages/screen/`、`server/src/activities/snapshots.ts`（`toScreenSnapshot`）、`server/src/realtime/activity-channel.ts`（`screen:watch`） | `server/tests/unit/activities/snapshots.test.ts` › 大螢幕版、`realtime-sync.test.ts` › screen:watch、`web/tests/screen-page.test.tsx`、`e2e/activity-session.spec.ts` › 完整流程 | {M} #23、#24 | |",
"| D1 | 整份開放，每題各自判定 | 002（回合）；003（判定） | | | | | |":
f"| D1 | 整份開放，每題各自判定 | 002（回合）；003（判定） | 002 FR-008、FR-018 | `server/src/activities/activity-service.ts`（建立第 1 回合）、`snapshots.ts`（`currentRound`） | `server/tests/unit/activities/activity-service-create.test.ts`、`snapshots.test.ts` | {M} #13 | |",
"| D2 | 三個階段與切換規則 | 002 | | | | | |":
f"| D2 | 三個階段與切換規則 | 002 | 002 FR-010、FR-020、FR-021 | `server/src/activities/phase-rules.ts`、`keyed-serial-queue.ts`、`web/src/components/ConfirmDialog.tsx`、`web/src/pages/teacher/PhaseControls.tsx` | `server/tests/unit/activities/phase-rules.test.ts`、`keyed-serial-queue.test.ts`、`server/tests/integration/realtime-auth.test.ts`、`web/tests/activity-control-page.test.tsx` › 階段切換 | {M} #12～16 | |",
"| D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | | | | | |":
f"| D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | 002 FR-009、FR-012～FR-016 | `server/src/activities/activity-code.ts`、`student-routes.ts`、`web/src/pages/student/`、`web/src/session/tab-storage.ts` | `server/tests/unit/activities/activity-code.test.ts`、`server/tests/integration/activities-api.test.ts`、`realtime-sync.test.ts` › 學生加入、`web/tests/student-page.test.tsx`、`tab-storage.test.ts` | {M} #6、#8～11 | |",
"| D6 | 組數與組名由老師設定 | 002 | | | | | |":
f"| D6 | 組數與組名由老師設定 | 002 | 002 FR-006、FR-007、FR-016 | `server/src/activities/group-rules.ts`、`server/src/realtime/presence.ts`、`web/src/pages/teacher/ActivityCreatePage.tsx` | `server/tests/unit/activities/group-rules.test.ts`、`server/tests/integration/activities-api.test.ts`、`web/tests/activity-create-page.test.tsx` | {M} #4、#5、#9 | |",
"| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | | | | | |":
f"| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | 002 FR-008 | `shared/src/activity.ts`（`RoundSchema`）、`server/src/activities/activity-service.ts` | `server/tests/unit/activities/activity-service-create.test.ts` | — | |\n"
f"| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022 | `server/src/activities/json-file-activity-repository.ts`、`server/src/storage/json-file.ts`、`activity-service.ts`（`load`）、`server/src/index.ts`（啟動訊息） | `server/tests/unit/activities/json-file-activity-repository.test.ts`、`server/tests/integration/restart-recovery.test.ts` | {M} #21、#22 | |",
}
for old,new in rows.items():
    assert old in s, old
    s=s.replace(old,new)
open(p,'w').write(s)
EOF
grep -c "002-activity-session.md" docs/traceability.md
```

結果：
```
11
```

### 執行指令：Check D12 exists in baseline　2026-10-23 02:43:02

```bash
grep -n "D12" docs/共同需求基準.md | head -3; git diff --stat
```

結果：
```
README.md                                    | 22 +++++++++++++++++++++-
 docs/manual-tests/001-guided-notes-import.md |  3 ++-
 docs/traceability.md                         | 23 ++++++++++++-----------
 specs/001-guided-notes-import/quickstart.md  |  8 +++++---
 specs/002-activity-session/quickstart.md     |  2 +-
 5 files changed, 41 insertions(+), 17 deletions(-)
```

### 執行指令：Verify no teacher PIN committed (T087)　2026-10-23 02:43:06

```bash
git add -A && git grep -n "TEACHER_PIN=" | cut -c1-160; npm run check:secrets 2>&1 | tail -1; grep -rn "TEACHER_PIN" playwright.config.ts e2e scripts 2>/dev/null | cut -c1-160
```

結果：
```
.env.example:24:TEACHER_PIN=
docs/ai-logs/002/2026-10-22-claude-checklist-tasks-analyze.md:609:   - 在 `.env` 加上一行 `TEACHER_PIN=<自己決定的 PIN，4～32 個字元>`（`.env` �
docs/ai-logs/002/2026-10-22-claude-checklist-tasks-analyze.md:816:- [ ] T003 [P] 修改 `.env.example`：新增 `TEACHER_PIN=`（留空），繁�
docs/manual-tests/002-activity-session.md:15:2. 老師 PIN 擇一：`.env` 設定 `TEACHER_PIN=<4～32 個字元>`；或不設定，使用 `npm start` 後終端
specs/002-activity-session/quickstart.md:11:   - 在 `.env` 加上一行 `TEACHER_PIN=<自己決定的 PIN，4～32 個字元>`（`.env` 不會被提交）。
specs/002-activity-session/tasks.md:38:- [X] T003 [P] 修改 `.env.example`：新增 `TEACHER_PIN=`（留空），繁體中文註解說明「留空時每次啟�
specs/002-activity-session/tasks.md:241:- [ ] T087 檢查 repo 中沒有任何老師 PIN：`npm run check:secrets` 通過；以 `git grep -n "TEACHER_PIN="` 確
已檢查 351 個檔案，沒有發現機敏資料。
playwright.config.ts:6:// 已經自己啟動了伺服器而要重複使用時，先把 E2E_TEACHER_PIN 設成那台伺服器的 PIN。
playwright.config.ts:7:process.env.E2E_TEACHER_PIN ??= String(randomInt(10_000_000, 100_000_000));
playwright.config.ts:34:      TEACHER_PIN: process.env.E2E_TEACHER_PIN,
e2e/helpers/teacher.ts:5:  const pin = process.env.E2E_TEACHER_PIN;
e2e/helpers/teacher.ts:7:    throw new Error('沒有 E2E_TEACHER_PIN：請用 npm run test:e2e 執行（playwright.config.ts 會產生 PIN）');
```

### 執行指令：Run typecheck, tests, build for T088　2026-10-23 02:43:11

```bash
npm run typecheck 2>&1 | grep -E "rror TS"; npx vitest run 2>&1 | grep -E "Test Files|Tests "; npm run build 2>&1 | tail -4
```

結果：
```
Test Files  65 passed (65)
      Tests  707 passed (707)
dist/assets/index-CYEiBjNk.css   17.65 kB │ gzip:   4.44 kB
dist/assets/index-Dm_eHw21.js   451.06 kB │ gzip: 138.81 kB

✓ built in 1.06s
```

### 執行指令：Run e2e suite for T088　2026-10-23 02:44:08

```bash
timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -3
```

結果：
```
✓  11 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (15ms)

  11 passed (40.2s)
```

### 進度清單　2026-10-23 02:44:58

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✓ Phase 5 US3 阶段切换与即时同步（147b0d1）
✓ Phase 6 US4 重新整理与断线重连（9a11a21）
✓ Phase 7 US5 大屏幕（6cc1b2f）
✱ Phase 8 收尾：规模测试、README、追溯表、人工测试表已完成；707 个测试 + 11 个 e2e + build 通过；正在提交并汇出 AI log
○ 更新 PR #8 说明，之后做 converge 与图表比对
```

結果：
```
Status updated.
```

### 執行指令：Mark polish tasks, commit, push　2026-10-23 02:45:04

```bash
sed -i -E 's/^- \[ \] (T082 |T08[4-7] )/- [X] \1/' specs/002-activity-session/tasks.md && grep -n "^- \[ \]" specs/002-activity-session/tasks.md | cut -c1-80 && git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(002): Phase 8 收尾：規模測試、README、追溯表與人工測試表（T082、T084～T087）

- realtime-scale：10 組各 5 個學生、老師與大螢幕共 52 個連線，開始與結束都在 1 秒內收到（SC-002）
- README：頁面網址、老師 PIN 的設定與啟動訊息、HOST=0.0.0.0 時設定較長的 TEACHER_PIN
- 001 的 quickstart 與人工測試：開啟老師頁面時先輸入老師 PIN
- docs/traceability.md：填入 R1、R3、R6、R9、R11、E4-3、D1、D2、D5、D6、D11、D12 的 002 對應
  （R6、R11、D12 的「子功能」欄沿用 PR #7 的分工文字）
- docs/manual-tests/002-activity-session.md：情境 A～H 共 24 項，含 SC-006 的兩項計時
- 002 quickstart 的 PIN 啟動訊息與實際輸出一致

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 002-activity-session 2>&1 | grep -v "moved\|new location\|software_engineering_NCU"; git log --oneline -1
```

結果：
```
242:- [ ] T088 依 quickstart.md 執行完整驗證：`npm run check:secrets`、
243:- [ ] T089 converge 時比對 `diagrams/002-session-*.puml` 三張圖與程�
244:- [ ] T090 每個 implement Phase 與 converge 結束後，把該段 AI 對�
5c22fbe docs(002): Phase 8 收尾：規模測試、README、追溯表與人工測試表（T082、T084～T087）
```

