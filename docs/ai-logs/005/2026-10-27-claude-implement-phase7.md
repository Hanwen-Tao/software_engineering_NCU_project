# 005 公平機制：/speckit-implement Phase 7（e2e、人工測試、追溯表、圖表驗證、完整檢查）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：Phase 7：e2e、README、追溯表、人工測試清單、圖表驗證，以及 typecheck、983 個測試、build、13 個 e2e、check:secrets 與公平機制整合測試連續 5 次。中間對話過長由系統自動摘要後接續。本檔在匯出對話紀錄的指令之前結束。

### 執行指令：Read e2e helpers and local playwright config　2026-10-27 13:49:30

```bash
ls e2e e2e/helpers; cat e2e/helpers/activity.ts; cat playwright.local.config.ts; git status --short | head
```

結果：
```
e2e:
activity-session.spec.ts
buzzing.spec.ts
helpers
import-xlsx.spec.ts
smoke.spec.ts

e2e/helpers:
activity.ts
teacher.ts
import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
export async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

/** 老師在控制頁按「開始」或「結束」並確定，等到按鈕狀態更新。 */
export async function changePhase(page: Page, button: '開始' | '結束'): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await pa
…（以下省略 418 字元）
```

### 執行指令：Read buzzing e2e spec for patterns　2026-10-27 13:49:32

```bash
cat e2e/buzzing.spec.ts | head -120
```

結果：
```
import { type Locator, type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/**
 * 讓幾個頁面在同一個時間點按下按鈕。Playwright 的 click 會先等元素穩定，第一筆被接受後另一頁的按鈕可能已經換成
 * 「已送出」，所以先在每個頁面排好同一個時間點，再由瀏覽器自己按下。
 */
async function clickTogether(buttons: Locator[]): Promise<void> {
  const at = Date.now() + 500;
  await Promise.all(
    buttons.map((button) =>
      button.evaluate((element, time) => {
        setTimeout(() => (element as unknown as { click(): void }).click(), time - Date.now());
      }, at),
    ),
  );
}

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole('table', { name: '作答狀況（題 × 組）' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

test('老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 作答 ${Date.now()}`);
  const [a, b, other] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(a, code, '第 1 組');
  await joinAsStudent(b, code, '第 1 組');
  aw
…（以下省略 3521 字元）
```

### 執行指令：Add e2e fairness spec and run it　2026-10-27 13:49:54

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('e2e/helpers/activity.ts'); s = p.read_text()
o = """/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
"""
n = """/** 建立活動的選項（005 tasks T037）；沒有帶時是預設的 4 組、純速度。 */
export interface CreateActivityOptions {
  /** 組數（2～4）：從最後一組開始刪掉多出的組別。 */
  groupCount?: number;
  rankingRule?: 'speed' | 'cap';
}

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string, options: CreateActivityOptions = {}): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  for (let count = 4; count > (options.groupCount ?? 4); count -= 1) await page.getByRole('button', { name: `刪除第 ${count} 組` }).click();
  if (options.rankingRule === 'cap') await page.getByRole('group', { name: '排名規則' }).getByRole('radio', { name: /^均分上限/u }).check();
"""
assert s.count(o) == 1
p.write_text(s.replace(o, n))
EOF
cat > e2e/fairness.spec.ts <<'EOF'
import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 005 公平機制（tasks T037）：T2、2 組、均分上限，依 spec US2 的範例送出，確認老師矩陣的跳過與遞補（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole('table', { name: '作答狀況（題 × 組）' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/** 填好某一題並送出，等到「已送出」；T2 的第 1、2 題是題組。 */
async function submit(page: Page, questionNumber: number, answer: string): Promise<void> {
  const target = card(page, questionNumber);
  if (questionNumber <= 2) {
    await target.getByLabel(`第 ${questionNumber} 題 （1）`).fill(`${answer}甲`);
    await target.getByLabel(`第 ${questionNumber} 題 （2）`).fill(`${answer}乙`);
  } else {
    await target.getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  }
  await target.getByRole('button', { name: '送出' }).click();
  await expect(target).toContainText('已送出');
}

const RULE_TEXT = '排名規則：均分上限（每組最多成功 2 題）';

test('均分上限：學生與大螢幕顯示規則；依範例送出後老師矩陣顯示跳過與遞補，學生頁看不到', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 均分上限 ${Date.now()}`, { groupCount: 2, rankingRule: 'cap' });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  for (const view of [first, second, screen]) await expect(view.getByText(RULE_TEXT)).toBeVisible();
  // 準備中控制頁可以改規則，均分上限被選取。
  await expect(page.getByRole('group', { name: '排名規則' }).getByRole('radio', { name: /^均分上限/u })).toBeChecked();

  await changePhase(page, '開始');
  // 開始後控制頁只剩唯讀文字。
  await expect(page.getByRole('group', { name: '排名規則' })).toHaveCount(0);
  await expect(page.getByText(RULE_TEXT)).toBeVisible();

  // spec US2 的範例：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 2 組第 2 題、第 1 組第 3 題、第 2 組第 3 題、第 2 組第 4 題。
  const steps: [Page, number, string][] = [
    [first, 1, 'A1'],
    [second, 1, 'B1'],
    [first, 2, 'A2'],
    [second, 2, 'B2'],
    [first, 3, 'A3'],
    [second, 3, 'B3'],
    [second, 4, 'B4'],
  ];
  for (const [student, questionNumber, answer] of steps) await submit(student, questionNumber, answer);

  const row3 = matrixRow(page, 3);
  await expect(row3.getByRole('cell').nth(0)).toContainText('已達上限（跳過）');
  await expect(row3.getByRole('cell').nth(0)).toContainText('第 1 組已達上限 2 題');
  await expect(row3.getByRole('cell').nth(1)).toContainText('最終第 1 位');
  await expect(row3.getByRole('cell').nth(1)).toContainText('遞補：第 1 組已達上限');
  const winners = await Promise.all([1, 2, 3, 4].map((questionNumber) => matrixRow(page, questionNumber).getByRole('cell').last().textContent()));
  expect(winners).toEqual(['第 1 組', '第 1 組', '第 2 組', '第 2 組']);

  // 第 1 組學生頁只看到自己的答案，沒有跳過與遞補的文字（005 FR-013）。
  await expect(card(first, 3)).toContainText('已送出');
  for (const word of ['已達上限', '遞補', '最終第']) {
    await expect(first.getByText(word, { exact: false })).toHaveCount(0);
    await expect(screen.getByText(word, { exact: false })).toHaveCount(0);
  }
});
EOF
(timeout 500 npx playwright test -c playwright.local.config.ts e2e/fairness.spec.ts 2>&1 | tail -25)
```

結果：
```
Running 1 test using 1 worker

  ✓  1 [chromium] › e2e/fairness.spec.ts:32:1 › 均分上限：學生與大螢幕顯示規則；依範例送出後老師矩陣顯示跳過與遞補，學生頁看不到 (6.3s)

  1 passed (35.1s)
```

### 執行指令：Make winner assertions retry and run full e2e suite　2026-10-27 13:50:38

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('e2e/fairness.spec.ts'); s = p.read_text()
o = """  const winners = await Promise.all([1, 2, 3, 4].map((questionNumber) => matrixRow(page, questionNumber).getByRole('cell').last().textContent()));
  expect(winners).toEqual(['第 1 組', '第 1 組', '第 2 組', '第 2 組']);
"""
n = """  const winners = ['第 1 組', '第 1 組', '第 2 組', '第 2 組'];
  for (const [index, winner] of winners.entries()) await expect(matrixRow(page, index + 1).getByRole('cell').last()).toHaveText(winner);
"""
assert s.count(o) == 1
p.write_text(s.replace(o, n))
EOF
(timeout 560 npx playwright test -c playwright.local.config.ts 2>&1 | tail -8)
```

結果：
```
npx playwright show-trace test-results/activity-session-老師輸入-PIN--4f96a-制頁顯示代碼、4-組與準備中，活動清單最前面是這個活動-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 ─
  12 passed (54.5s)
```

### 執行指令：Inspect activity-session e2e failure　2026-10-27 13:51:38

```bash
(timeout 300 npx playwright test -c playwright.local.config.ts e2e/activity-session.spec.ts 2>&1 | grep -B5 -A25 "Error" | head -60); sed -n 1,40p e2e/activity-session.spec.ts
```

結果：
```
✓  5 [chromium] › e2e/activity-session.spec.ts:186:1 › 學生輸入不存在的代碼時顯示找不到 (651ms)


  1) [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 

    Error: expect(locator).toBeVisible() failed

    Locator: getByText('準備中')
    Expected: visible
    Error: strict mode violation: getByText('準備中') resolved to 2 elements:
        1) <span class="inline-block rounded-full border-2 font-bold whitespace-nowrap border-amber-700 bg-amber-50 text-amber-950 px-5 py-1 text-2xl">準備中</span> aka getByText('準備中', { exact: true })
        2) <p class="text-slate-700">規則只能在「準備中」更改，按「開始」後就固定。</p> aka getByText('規則只能在「準備中」更改，按「開始」後就固定。')

    Call log:
      - Expect "toBeVisible" getByText('準備中') with timeout 5000ms
      - waiting for getByText('準備中')


      21 |
      22 |   await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    > 23 |   await expect(page.getByText('準備中')).toBeVisible();
         |                                       ^
      24 |   const code = (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
      25 |   expect(code).toHaveLength(6);
      26 |   await expect(page.getByText(`已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`)).toBeVisible();
        at /home/claude/software_engineering_ncu_project/e2e/activity-session.spec.ts:23:39

    Error Context: test-results/activity-session-老師輸入-PIN--4f96a-制頁顯示代碼、4-組與準備中，活動清單最前面是這個活動-chromium/error-context.md

    attachment #2: trace (application/zip
…（以下省略 3593 字元）
```

### 進度清單　2026-10-27 13:52:40

```
继续开发（10/27）

✓ PR #9/#11 CI 检查
✓ 005 Phase 1–2（共用型别、活动档 v3、快照）
✓ 004 clarify（FR-002 只显示成功组答案，已推送）
✓ 006 clarify（FR-012 30 秒～60 分钟、可延长，已推送）
✓ 004、006 clarify 的 AI 对话纪录与 PR #10、#12 说明
✓ 005 US1：老师选规则、学生与大屏显示（已推送）
✓ 005 US2–US4：均分上限判定、老师矩阵、整合测试（已推送，983 个测试通过）
✱ 005 收尾：浏览器 e2e 已写好，正在修一个与旧 e2e 冲突的提示文字；接着 README、追溯表、人工测试清单、图表核对、AI 纪录
○ 更新 PR #11 说明、回报
```

結果：
```
Status updated.
```

### 執行指令：Reword rule note and rerun full e2e suite　2026-10-27 13:52:42

```bash
sed -i "s/  changeNote: '規則只能在「準備中」更改，按「開始」後就固定。',/  changeNote: '按「開始」後規則就固定，不能再更改。',/" web/src/pages/teacher/messages.ts && grep -n "changeNote" web/src/pages/teacher/messages.ts && (timeout 560 npx playwright test -c playwright.local.config.ts 2>&1 | tail -6)
```

結果：
```
78:  changeNote: '按「開始」後規則就固定，不能再更改。',
  ✓  10 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (704ms)
  ✓  11 [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面 (499ms)
  ✓  12 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (504ms)
  ✓  13 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (15ms)

  13 passed (54.5s)
```

### 執行指令：Check tests referencing the note and git status　2026-10-27 13:53:43

```bash
grep -rn "後就固定\|只能在「準備中」更改，按" web/tests | head; git status --short
```

結果：
```
M e2e/helpers/activity.ts
 M web/src/pages/teacher/messages.ts
?? e2e/fairness.spec.ts
```

### 執行指令：Read README pages section and traceability rows　2026-10-27 13:53:46

```bash
grep -n "頁面與老師 PIN" -A16 README.md; grep -n "^| E2\|^| E3\|^| D4\|^| D7\|^| D11\|^| D12\|^| R4\|^| R9\|^| 編號\|^|---" docs/traceability.md | head -20
```

結果：
```
97:### 頁面與老師 PIN
98-
99-| 網址 | 誰使用 | 說明 |
100-|---|---|---|
101-| `/` | 所有人 | 選擇身分：老師、學生、大螢幕 |
102-| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答，看各組的作答與順位、切換學生頁的題目敘述 |
103-| `/student` | 學生 | 輸入活動代碼並選擇組別；搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |
104-| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段與組別，不需要 PIN，沒有任何控制項 |
105-
106-啟動後終端機會顯示：系統網址、Google 匯入是否啟用、讀回的活動數量（有無法讀取的活動檔案時另外列出檔名，檔案仍保留），
107-以及老師 PIN：
108-
109-- 沒有設定 `TEACHER_PIN`：顯示「老師 PIN（本次啟動產生）：xxxxxx」，每次啟動都不同。
110-- 有設定 `TEACHER_PIN`：只顯示「已由 .env 的 TEACHER_PIN 設定」，不會印出 PIN；PIN 也不會寫進 log。
111-
112-老師通過 PIN 後的身分只存在該分頁，伺服器重新啟動後要重新輸入 PIN；活動、學生的組別與目前階段都會保留。
113-要讓學生用自己的電腦或手機連線時，`.env` 設定 `HOST=0.0.0.0`，並**設定較長的 `TEACHER_PIN`**（同一網路的人都能連到老師頁面）；
10:|---|---|---|
19:| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
20:|---|---|---|---|---|---|---|---|
24:| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | 003 FR-019 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx` | `server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #8～10 | |
29:| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003 | 002 FR-027；003 FR-020 | `server/src/activities/snapshots.ts`、`server/src/realtime/broadcaster.ts`、`rooms.ts`；`server/src/buzzing/answer-views.ts`（`myAnswers`）、`shared/src/realtime.ts`（`StudentSnapshotSchema` 不允許多餘欄位） | `server/tests/integration/realtime-filtering.test.ts`、`server/tests/un
…（以下省略 2028 字元）
```

### 執行指令：Read 005 quickstart and 003 manual test format　2026-10-27 13:53:49

```bash
cat specs/005-fair-ranking/quickstart.md; sed -n 1,40p docs/manual-tests/003-buzzing.md
```

結果：
```
# Quickstart：驗證 005 公平機制

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/005-fair-ranking.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> 事件與錯誤代碼見 [contracts/realtime.md](./contracts/realtime.md)、[contracts/http-api.md](./contracts/http-api.md)，
> 資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、
   準備 T2 題目集（`node scripts/seed-question-set.mjs data`）、`npm run dev`。
2. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。配 2 組時上限是 ⌈4 ÷ 2⌉ = 2，正好是 spec US2 的範例。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組學生頁 1 個、第 2 組學生頁 1 個、大螢幕 1 個。

## 情境 A：建立活動時選擇規則（US1 情境 1、2；FR-001、FR-003）

1. 老師進入「建立活動」，選 T2 題目集，組別保留 2 組。「排名規則」預設選在「純速度」。
2. 改選「均分上限」：選項旁顯示「每組最多成功 2 題」。把組數加到 3 組：改成「每組最多成功 2 題」（⌈4 ÷ 3⌉ = 2）；
   加到 5 組：改成「每組最多成功 1 題」。改回 2 組。
3. 按「建立活動」：控制頁顯示「排名規則」的選擇，目前是「均分上限」，旁邊是「每組最多成功 2 題」。
4. 第 1、2 組學生加入、大螢幕輸入代碼：兩個學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」。

自動測試：`web/tests/activity-create-page.test.tsx`、`server/tests/integration/activities-api.test.ts`、`fairness-rule.test.ts`。

## 情境 B：準備中更改、開始後鎖住（US1 情境 2～4；FR-002；SC-004）

1. 活動仍在「準備中」。老師在控制頁改選「純速度」：1 秒內兩個學生頁與大螢幕都改成「排名規則：純速度」。
2. 再改回「均分上限」：1 秒內三個頁面都改回「均分上限（每組最多成功 2 題）」。
3. 老師按「開始」：控制頁的規則選擇變成唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有可以點的選項。
4. 「開始後再送更改」與「從學生頁送出更改」都沒有畫面可以操作，由自動測試直接送出事件：回覆「搶答開始後不能更改規則。」與
   「只有老師頁面可以進行這個操作。」，規則不變。
5. 檢查 `data/activities/<活動編號>.json`：`rankingRule` 是 `"cap"`，`rankingRuleChanges` 有兩筆（cap → speed、speed → cap），
   時間都早於「開始」的切換紀錄。

自動測試
…（以下省略 5770 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/docs/manual-tests/005-fair-ranking.md`　2026-10-27 13:54:12

### 執行指令：Read plan diagram mapping and 003 diagram verification format　2026-10-27 13:54:13

```bash
tail -5 docs/manual-tests/003-buzzing.md; sed -n '/圖與程式的對照/,/^## /p' specs/005-fair-ranking/plan.md | head -40; cat specs/003-buzzing/diagram-verification.md 2>/dev/null | head -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/docs/manual-tests/005-fair-ranking.md (file state is current in your context — no need to Read it back)
```

結果：
```
| 20 | SC-008 | 情境 I：找一位沒看過系統的同學加入活動，不做任何說明，碼錶計時 | 從看到作答區到選一題、輸入答案、看到「已送出」不超過 30 秒（不含想答案的時間） | | ✅／❌ | |

## 發現的問題

- （若有，附上 Issue 或 PR 連結）
| 十、圖表生成 | 三張圖為藍圖，下方列出圖與程式的對照；調整已反映到 .puml 與 PNG；converge 時寫 `diagram-verification.md` | 通過 |
| 附加限制 | quickstart 的指令以 Windows PowerShell 為準；自動測試不連 Google；AI 對話紀錄放 `docs/ai-logs/005/` | 通過 |

**Phase 0 前**：全部通過。

**Phase 1 後重新檢查**：data-model、contracts、quickstart 沒有引入新的違反。學生版與大螢幕版快照仍是 strict schema，新增的
`rankingRule` 是公開資訊；新的錯誤代碼有繁體中文 `message` 與 `hint`；修改 002、003 的部分（research R-14）不改變純速度下的任何
結果，002、003 的測試必須照常通過。結果同上。

## 以圖表為藍圖
### 圖與程式的對照

| 圖中元素 | 程式位置 |
|---|---|
| 建立活動的規則選擇（組件圖） | `web/src/pages/teacher/ActivityCreatePage.tsx`、`RankingRuleOptions.tsx` |
| 準備中的規則選擇、唯讀的規則文字 | `web/src/pages/teacher/RankingRuleControl.tsx`（放在 `ActivityControlPage.tsx`） |
| 學生頁、大螢幕的規則文字 | `web/src/pages/student/StudentPhaseView.tsx`、`web/src/pages/screen/ScreenPage.tsx`（文字來自 `describeRankingRule`） |
| 老師矩陣的跳過與遞補 | `web/src/pages/teacher/AnswerMatrix.tsx` |
| 活動服務：建立時寫入規則 | `server/src/activities/activity-service.ts`（`create`） |
| 規則更改（只限準備中，在依序佇列內） | `server/src/fairness/fairness-service.ts`（`setRankingRule`，透過 `transact()`）、`fairness-handlers.ts`、`messages.ts` |
| 判定器（依活動選擇規則） | `server/src/buzzing/ranking/index.ts`（`rankingRuleFor`） |
| 排名規則、純速度規則、均分上限規則 | `server/src/buzzing/ranking/ranking-rule.ts`、`speed-rule.ts`、`cap-rule.ts` |
| 上限計算、說明文字、規則名稱 | `shared/src/fairness.ts`（`capFor`、`describeRankingNote`、`describeNoWinnerReason`、`describeRankingRule`、`
…（以下省略 3443 字元）
```

### 執行指令：Read the three 005 diagrams　2026-10-27 13:54:17

```bash
cat diagrams/005-fairness-component.puml diagrams/005-fairness-class.puml diagrams/005-fairness-sequence.puml
```

結果：
```
@startuml 005-fairness-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 005 公平機制：組件圖（邏輯組件）

actor "老師" as Teacher

package "老師畫面" {
  [建立活動\n（排名規則：純速度／均分上限，即時顯示上限）] as CreatePage
  [控制頁的規則選擇\n（準備中可改；之後唯讀）] as RuleControl
  [作答矩陣（003）\n（已達上限、最終順位、遞補說明）] as MatrixPage
}

package "學生、大螢幕畫面（002、003）" #EEF5FF {
  [學生頁] as StudentPage
  [大螢幕] as ScreenPage
}

package "共用（shared）" {
  [上限計算\n（⌈題數 ÷ 組數⌉）] as CapCalc
  [說明文字\n（規則名稱、跳過、遞補、沒有成功組）] as NoteText
}

package "伺服器" {
  [規則更改\n（只限準備中、只限老師）] as RuleService
  [判定器（003）\n（依活動的規則選擇）] as Judge
  interface "排名規則（003）" as RankingRule
  [純速度規則（003）] as SpeedRule
  [均分上限規則] as CapRule
}

package "002、003 子功能" #EEF5FF {
  [活動服務\n（依序佇列：檢查 → 保存 → 廣播）] as ActivityService
  [即時通道] as Channel
  [事件紀錄（003）\n（只增不改）] as EventLog
  [可見性過濾\n（老師版、各組版、大螢幕版）] as Visibility
}

database "本機資料\n（活動：目前規則與更改紀錄；事件紀錄）" as LocalData

package "後續子功能（本子功能只提供資料與文字）" #EEEEEE {
  [結果頁與 CSV（004）] as Results
}

Teacher --> CreatePage
Teacher --> RuleControl
Teacher --> MatrixPage

CreatePage --> ActivityService : 建立活動（HTTP，附規則；省略時為純速度）
CreatePage ..> CapCalc
RuleControl --> Channel : 更改規則
Channel --> RuleService : 只接受老師連線
RuleService --> ActivityService : 在該活動的佇列內處理\n（與「開始」共用；不在準備中就拒絕）
ActivityService --> LocalData : 保存活動（規則、更改紀錄）
EventLog --> LocalData
ActivityService --> Visibility : 保存成功後廣播（規則更改：所有人）
Visibility --> Judge : 老師版的順位與成功組
Judge --> ActivityService : 讀取本次規則
Judge --> RankingRule : 依規則計算
SpeedRule ..|> 
…（以下省略 4371 字元）
```

### 執行指令：Update 005 component diagram and regenerate PNG　2026-10-27 13:54:37

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('diagrams/005-fairness-component.puml'); s = p.read_text()
pairs = [
("""  [作答矩陣（003）\\n（已達上限、最終順位、遞補說明）] as MatrixPage""",
 """  [作答矩陣（003）\\n（已達上限、最終順位、遞補說明、\\n沒有成功組的原因）] as MatrixPage"""),
("""CreatePage ..> CapCalc
""", """CreatePage ..> CapCalc
RuleControl ..> CapCalc : 選項說明的上限
"""),
("""Channel --> ScreenPage : 只有規則名稱與上限
""", """Channel --> ScreenPage : 只有規則名稱與上限
StudentPage ..> NoteText : 「排名規則：…」
ScreenPage ..> NoteText : 「排名規則：…」
"""),
]
for o, n in pairs:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-component.puml 2>&1 | grep -v JAVA_TOOL; git status --short diagrams
```

結果：
```
M diagrams/005-fairness-component.png
 M diagrams/005-fairness-component.puml
```

### 工具：Read　2026-10-27 13:54:41

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-component.png"
}
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/diagram-verification.md`　2026-10-27 13:55:01

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/diagram-verification.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Fill R4, R9, E2, E3 rows in traceability　2026-10-27 13:55:18

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('docs/traceability.md'); s = p.read_text()
def rep(o, n):
    global s
    assert s.count(o) == 1, o[:60]
    s = s.replace(o, n)

# R4
rep("""`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #8～10 | |""",
    """`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts`；005：`answer-views.test.ts` › 均分上限下的老師矩陣、`answer-matrix.test.tsx` › 均分上限說明、`fairness-judging.test.ts`、`e2e/fairness.spec.ts` | `003-buzzing.md` #8～10；`005-fair-ranking.md` #7～10 | |""")
# R4 spec/program columns: append 005
rep("""| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | 003 FR-019 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx` |""",
    """| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後）；005（跳過與遞補說明） | 003 FR-019；005 FR-010、FR-011 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx`（005 加上已達上限、最終順位、說明與沒有成功組的原因） |""")
# R9
rep("""| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003 | 002 FR-027；003 FR-020 |""",
    """| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003；005（跳過與成敗） | 002 FR-027；003 FR-020；005 FR-013 |""")
rep("""`buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照 | `002-activity-session.md` #17；`003-buzzing.md` #12、#13 | |""",
    """`buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照；`server/tests/integration/fairness-judging.test.ts` › 學生與大螢幕收到的全部內容 | `002-activity-session.md` #17；`003-buzzing.md` #12、#13；`005-fair-ranking.md` #12、#13 | |""")
# E2
rep("""| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | | | | | |""",
    """| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | 005 FR-010～FR-012（CSV 本身在 004） | 005：`server/src/buzzing/ranking/ranking-rule.ts`（`RankingEntry` 的原始順位、最終順位、是否成功、說明）、`shared/src/fairness.ts`（說明句子）；CSV 由 004 實作 | 005：`cap-rule.test.ts`、`shared/tests/unit/fairness.test.ts` | 004 補上（005 quickstart 情境 G） | |""")
# E3
rep("""| E3 | 更公平的搶答順位機制 | 005 | | | | | |""",
    """| E3 | 更公平的搶答順位機制 | 005 | 005 FR-001～FR-004、FR-009～FR-015 | `shared/src/fairness.ts`、`shared/src/activity.ts`（`rankingRule`、`rankingRuleChanges`）、`server/src/fairness/`（`FairnessService`、`teacher:set-ranking-rule`）、`server/src/activities/activity-service.ts`（建立時的規則）、`server/src/buzzing/ranking/`（`capRule`、`rankingRuleFor`）、`web/src/pages/teacher/RankingRuleOptions.tsx`、`RankingRuleControl.tsx`、`AnswerMatrix.tsx`；學生頁與大螢幕的規則文字 | `server/tests/unit/fairness/fairness-service.test.ts`、`server/tests/integration/fairness-rule.test.ts`、`activities-api.test.ts` › 排名規則、`cap-rule.test.ts`、`fairness-judging.test.ts`、`web/tests/ranking-rule-control.test.tsx`、`activity-create-page.test.tsx` › 排名規則、`e2e/fairness.spec.ts` | `005-fair-ranking.md` #1～6、#11、#16 | |""")
p.write_text(s)
EOF
grep -n "^| D4\|^| D7\|^| D11\|^| D12" docs/traceability.md | cut -c1-200
```

結果：
```
Traceback (most recent call last):
  File "<stdin>", line 17, in <module>
  File "<stdin>", line 5, in rep
AssertionError: `buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交
70:| D4 | 伺服器遞增序號判定先後 | 003 | 003 FR-008、FR-010、FR-012 | `server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-s
73:| D7 | 均分上限 | 005 | | | | | |
77:| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | 002 FR-008；003 FR-014～FR-016、FR-023 | `shared/src/activity.ts`（`RoundSchema`
78:| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022；003 FR-016、FR-017 | `ser
```

### 執行指令：Fill R4, R9, E2, E3 rows (fixed match) and show D rows　2026-10-27 13:55:36

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('docs/traceability.md'); s = p.read_text()
def rep(o, n):
    global s
    assert s.count(o) == 1, o[:60]
    s = s.replace(o, n)
rep("""`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #8～10 | |""",
    """`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts`；005：`answer-views.test.ts` › 均分上限下的老師矩陣、`answer-matrix.test.tsx` › 均分上限說明、`fairness-judging.test.ts`、`e2e/fairness.spec.ts` | `003-buzzing.md` #8～10；`005-fair-ranking.md` #7～10 | |""")
rep("""| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | 003 FR-019 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx` |""",
    """| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後）；005（跳過與遞補說明） | 003 FR-019；005 FR-010、FR-011 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx`（005 加上已達上限、最終順位、說明與沒有成功組的原因） |""")
rep("""| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003 | 002 FR-027；003 FR-020 |""",
    """| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003；005（跳過與成敗） | 002 FR-027；003 FR-020；005 FR-013 |""")
rep("""buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照 | `002-activity-session.md` #17；`003-buzzing.md` #12、#13 | |""",
    """buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照；`server/tests/integration/fairness-judging.test.ts` › 學生與大螢幕收到的全部內容 | `002-activity-session.md` #17；`003-buzzing.md` #12、#13；`005-fair-ranking.md` #12、#13 | |""")
rep("""| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | | | | | |""",
    """| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | 005 FR-010～FR-012（CSV 本身在 004） | 005：`server/src/buzzing/ranking/ranking-rule.ts`（`RankingEntry` 的原始順位、最終順位、是否成功、說明）、`shared/src/fairness.ts`（說明句子）；CSV 由 004 實作 | 005：`cap-rule.test.ts`、`shared/tests/unit/fairness.test.ts` | 004 補上（005 quickstart 情境 G） | |""")
rep("""| E3 | 更公平的搶答順位機制 | 005 | | | | | |""",
    """| E3 | 更公平的搶答順位機制 | 005 | 005 FR-001～FR-004、FR-009～FR-015 | `shared/src/fairness.ts`、`shared/src/activity.ts`（`rankingRule`、`rankingRuleChanges`）、`server/src/fairness/`（`FairnessService`、`teacher:set-ranking-rule`）、`server/src/activities/activity-service.ts`（建立時的規則）、`server/src/buzzing/ranking/`（`capRule`、`rankingRuleFor`）、`web/src/pages/teacher/RankingRuleOptions.tsx`、`RankingRuleControl.tsx`、`AnswerMatrix.tsx`；學生頁與大螢幕的規則文字 | `server/tests/unit/fairness/fairness-service.test.ts`、`server/tests/integration/fairness-rule.test.ts`、`activities-api.test.ts` › 排名規則、`cap-rule.test.ts`、`fairness-judging.test.ts`、`web/tests/ranking-rule-control.test.tsx`、`activity-create-page.test.tsx` › 排名規則、`e2e/fairness.spec.ts` | `005-fair-ranking.md` #1～6、#11、#16 | |""")
p.write_text(s)
EOF
sed -n 70p docs/traceability.md; sed -n 77,78p docs/traceability.md
```

結果：
```
| D4 | 伺服器遞增序號判定先後 | 003 | 003 FR-008、FR-010、FR-012 | `server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-service.ts`（提交編號去重） | `server/tests/unit/activities/activity-service-transact.test.ts`、`buzzing-order.test.ts` | `003-buzzing.md` #9、#11 | |
| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | 002 FR-008；003 FR-014～FR-016、FR-023 | `shared/src/activity.ts`（`RoundSchema`）、`server/src/activities/activity-service.ts`；`server/src/buzzing/ranking/`（`RankingRule`、`rankingRuleFor`）、`shared/src/buzzing.ts`（事件紀錄）、`shared/src/answers.ts`（答案正規化） | `server/tests/unit/activities/activity-service-create.test.ts`；`speed-rule.test.ts`、`answer-views.test.ts` › 成功組與 rankingRuleFor 相同 | —；`003-buzzing.md` #19 | |
| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022；003 FR-016、FR-017 | `server/src/activities/json-file-activity-repository.ts`、`server/src/storage/json-file.ts`、`activity-service.ts`（`load`）、`server/src/index.ts`（啟動訊息）；`server/src/storage/jsonl-file.ts`、`json-file-activity-repository.ts`（事件紀錄與修復） | `server/tests/unit/activities/json-file-activity-repository.test.ts`、`server/tests/integration/restart-recovery.test.ts`；`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts` | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19 | |
```

### 執行指令：Fill D4/D7/D11/D12 rows and update README pages table　2026-10-27 13:55:54

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('docs/traceability.md'); s = p.read_text()
def rep(o, n):
    global s
    assert s.count(o) == 1, o[:60]
    s = s.replace(o, n)
rep("""| D4 | 伺服器遞增序號判定先後 | 003 | 003 FR-008、FR-010、FR-012 | `server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-service.ts`（提交編號去重） | `server/tests/unit/activities/activity-service-transact.test.ts`、`buzzing-order.test.ts` | `003-buzzing.md` #9、#11 | |""",
    """| D4 | 伺服器遞增序號判定先後 | 003；005（均分上限依序號逐筆處理） | 003 FR-008、FR-010、FR-012；005 FR-006、FR-009 | `server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-service.ts`（提交編號去重）；`server/src/buzzing/ranking/cap-rule.ts`（跨題目依序號） | `server/tests/unit/activities/activity-service-transact.test.ts`、`buzzing-order.test.ts`；`cap-rule.test.ts` › 情境 6、`fairness-rule.test.ts` › 「開始」與「更改」的先後 | `003-buzzing.md` #9、#11；`005-fair-ranking.md` #11 | |""")
rep("""| D7 | 均分上限 | 005 | | | | | |""",
    """| D7 | 均分上限 | 005 | 005 FR-005～FR-008 | `shared/src/fairness.ts`（`capFor`、`describeRankingNote`、`describeNoWinnerReason`）、`server/src/buzzing/ranking/cap-rule.ts`、`index.ts`（`rankingRuleFor`） | `server/tests/unit/buzzing/cap-rule.test.ts`（spec US2 情境 1～6、Clarifications、200 個種子的性質測試）、`shared/tests/unit/fairness.test.ts`、`answer-views.test.ts` › 均分上限下的老師矩陣、`buzzing-scale.test.ts` › cap | `005-fair-ranking.md` #2、#7～9 | |""")
rep("""| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | 002 FR-008；003 FR-014～FR-016、FR-023 |""",
    """| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘）；005（第二個排名規則） | 002 FR-008；003 FR-014～FR-016、FR-023；005 FR-009、FR-014 |""")
rep("""`speed-rule.test.ts`、`answer-views.test.ts` › 成功組與 rankingRuleFor 相同 | —；`003-buzzing.md` #19 | |""",
    """`speed-rule.test.ts`、`answer-views.test.ts` › 成功組與 rankingRuleFor 相同；`cap-rule.test.ts` › rankingRuleFor 依活動保存的規則選擇、重算 100 次相同 | —；`003-buzzing.md` #19；`005-fair-ranking.md` #11 | |""")
rep("""| 002 FR-022；003 FR-016、FR-017 | `server/src/activities/json-file-activity-repository.ts`""",
    """| 002 FR-022；003 FR-016、FR-017；005 FR-004 | `server/src/activities/json-file-activity-repository.ts`""")
rep("""`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts` | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19 | |""",
    """`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts`；`shared/tests/unit/activity.test.ts`（2 版升級）、`json-file-activity-repository.test.ts` › 2 版活動檔、`fairness-rule.test.ts` › 重新啟動、`fairness-judging.test.ts` › 重新啟動 | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19；`005-fair-ranking.md` #14、#15 | |""")
p.write_text(s)
EOF
grep -n "activity-service.ts\`（\`load\`）" docs/traceability.md | head -2; python3 - <<'EOF'
from pathlib import Path
p = Path('/home/claude/software_engineering_ncu_project/README.md'); s = p.read_text()
o = "| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答，看各組的作答與順位、切換學生頁的題目敘述 |"
n = "| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動（選擇排名規則：純速度或均分上限，開始前可以更改）、開始與結束搶答，看各組的作答與順位（均分上限時另有跳過與遞補說明）、切換學生頁的題目敘述 |"
assert s.count(o) == 1; s = s.replace(o, n)
o = "| `/student` | 學生 | 輸入活動代碼並選擇組別；搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |"
n = "| `/student` | 學生 | 輸入活動代碼並選擇組別；畫面顯示本次的排名規則；搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |"
assert s.count(o) == 1; s = s.replace(o, n)
o = "| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段與組別，不需要 PIN，沒有任何控制項 |"
n = "| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段、組別與排名規則，不需要 PIN，沒有任何控制項 |"
assert s.count(o) == 1; s = s.replace(o, n)
p.write_text(s)
EOF
cd /home/claude/software_engineering_ncu_project && git diff --stat
```

結果：
```
78:| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022；003 FR-016、FR-017；005 FR-004 | `server/src/activities/json-file-activity-repository.ts`、`server/src/storage/json-file.ts`、`activity-service.ts`（`load`）、`server/src/index.ts`（啟動訊息）；`server/src/storage/jsonl-file.ts`、`json-file-activity-repository.ts`（事件紀錄與修復） | `server/tests/unit/activities/json-file-activity-repository.test.ts`、`server/tests/integration/restart-recovery.test.ts`；`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts`；`shared/tests/unit/activity.test.ts`（2 版升級）、`json-file-activity-repository.test.ts` › 2 版活動檔、`fairness-rule.test.ts` › 重新啟動、`fairness-judging.test.ts` › 重新啟動 | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19；`005-fair-ranking.md` #14、#15 | |
 README.md                            |   6 +++---
 diagrams/005-fairness-component.png  | Bin 136723 -> 141019 bytes
 diagrams/005-fairness-component.puml |   5 ++++-
 docs/traceability.md                 |  16 ++++++++--------
 e2e/helpers/activity.ts              |  11 ++++++++++-
 web/src/pages/teacher/messages.ts    |   2 +-
 6 files changed, 26 insertions(+), 14 deletions(-)
```

### 執行指令：Check README for status lines to update　2026-10-27 13:55:58

```bash
grep -n "003\|005\|狀態\|測試數" README.md | head -20
```

結果：
```
3:NCU SE6005 2026 軟體工程期末專題。本儲存庫存放 SpecKit 小組的系統與文件，以 **SpecKit + Claude Code** 進行規格驅動開發，並依課程要求導入 Diagram First（PlantUML）。
5:> 目前狀態：憲章已建立（PR #4）；001 Guided Notes 匯入已完成實作（PR #6，Google 試算表與 .xlsx 匯入、預覽、題目集清單），002～006 的 spec 與 plan 進行中。
33:| 003 | 搶答作答與判定 | B |
35:| 005 | 公平機制 | B |
134:- commit 訊息標明子功能編號，例如 `docs(001): …`、`feat(001): …`、`fix(003): …`
```

> （2026-10-27 13:57:09：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 執行指令：Check working tree and run typecheck　2026-10-27 13:57:11

```bash
git status --short && git branch --show-current && npm run -s typecheck 2>&1 | tail -5 && echo TYPECHECK_DONE
```

結果：
```
M README.md
 M diagrams/005-fairness-component.png
 M diagrams/005-fairness-component.puml
 M docs/traceability.md
 M e2e/helpers/activity.ts
 M web/src/pages/teacher/messages.ts
?? docs/manual-tests/005-fair-ranking.md
?? e2e/fairness.spec.ts
?? specs/005-fair-ranking/diagram-verification.md
005-fair-ranking
TYPECHECK_DONE
```

### 執行指令：Run full vitest suite, build, and secrets check　2026-10-27 13:57:30

```bash
npx vitest run 2>&1 | tail -8 && npm run -s build 2>&1 | tail -4 && npm run -s check:secrets 2>&1 | tail -3
```

結果：
```
Tests  983 passed (983)
   Start at  13:57:32
   Duration  38.90s (tests 41%, import 28%, environment 25%, setup 4%, transform 2%, worker 1%)

Environment  |web| jsdom was created 23 times · 25.27s total, 52% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

dist/assets/index-DPnX9xK-.css   18.92 kB │ gzip:   4.68 kB
dist/assets/index-CGjjM0zo.js   470.51 kB │ gzip: 144.30 kB

✓ built in 912ms
已檢查 463 個檔案，沒有發現機敏資料。
```

### 進度清單　2026-10-27 13:58:32

```
继续开发（10/27）

✓ 检查 PR #9 CI（通过）
✓ 004 结果画面：写入你的决定（只显示成功组答案）
✓ 006 计时：写入你的决定（30 秒～60 分钟、可延长）
✓ 005 均分上限：规则选择、判定、老师矩阵（983 个测试通过）
✱ 005 收尾：浏览器 e2e、README、追溯表、人工测试清单、图表核对已完成；正在跑完整检查（类型、测试、build、机敏资料都已通过），接着连跑 5 次公平测试、提交、AI 纪录
○ 更新 PR #11 说明、回报
```

結果：
```
Status updated.
```

### 執行指令：Run fairness integration tests five times in a row　2026-10-27 13:58:32

```bash
for i in 1 2 3 4 5; do npx vitest run --project server server/tests/integration/fairness-rule.test.ts server/tests/integration/fairness-judging.test.ts 2>&1 | grep -E "Tests +[0-9]" ; done
```

結果：
```
Tests  9 passed (9)
      Tests  9 passed (9)
      Tests  9 passed (9)
      Tests  9 passed (9)
      Tests  9 passed (9)
```

## Claude　2026-10-27 13:58:52

Now mark T037–T042 in tasks.md.

### 執行指令：Find polish task lines in tasks.md　2026-10-27 13:58:53

```bash
grep -n "T03[7-9]\|T04[0-9]" specs/005-fair-ranking/tasks.md | head -30
```

結果：
```
176:- [ ] T037 [P] 修改 `e2e/helpers/activity.ts` 的 `createActivity(page, name, options?)`：選項 `groupCount`（刪掉多出的組別）與 `rankingRule`（`'speed' | 'cap'`），沒有帶時行為不變；寫 `e2e/fairness.spec.ts`：老師以 T2、2 組、均分上限建立活動；第 1、2 組學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」；開始後依範例送出（每一步等「已送出」）；老師矩陣第 3 題第 1 組顯示「已達上限（跳過）」與「第 1 組已達上限 2 題」、第 2 組顯示「最終第 1 位」與「遞補：第 1 組已達上限」，成功組欄依序是第 1 組、第 1 組、第 2 組、第 2 組；第 1 組學生頁沒有「已達上限」的文字；控制頁的規則只剩唯讀文字
177:- [ ] T038 [P] 修改 `README.md` 的「頁面與老師 PIN」：`/teacher` 一列加入「建立活動時選擇排名規則（純速度或均分上限）」，`/student` 與大螢幕說明會顯示規則
178:- [ ] T039 [P] 修改 `docs/traceability.md`：E2、E3、D4、D7、D11、D12、R4、R9 的列加入 005 的 FR、程式位置、自動測試與人工測試編號（E3、D7 的子功能欄已有 005，補上其他欄位）
179:- [ ] T040 [P] 建立 `docs/manual-tests/005-fair-ranking.md`：依 quickstart 情境 A～H 列出步驟、預期結果、實際結果與截圖欄位（格式同 `docs/manual-tests/003-buzzing.md`）；情境 G 註明在 004 驗收
180:- [ ] T041 寫 `specs/005-fair-ranking/diagram-verification.md`（憲章原則十）：逐一比對三張圖與實作（plan「圖與程式的對照」），列出差異與處理方式
181:- [ ] T042 執行 `npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`、`npm run check:secrets` 全部通過；001～003 的測試數量與 T001 相同（只多了新的測試）；`fairness-rule.test.ts` 與 `fairness-judging.test.ts` 連續執行 5 次都通過
182:- [ ] T043 匯出各 Phase 的 AI 對話紀錄到 `docs/ai-logs/005/`（檔名 `2026-MM-DD-claude-implement-<階段>.md`），提交前以 `npm run check:secrets` 檢查，並確認沒有代理連接埠、PEM 標記、個人資料
216:- Polish 的 T037～T040 可以同時進行
266:`npm test` 通過 → 在瀏覽器實際操作一次 → `git commit -m "feat(005): <階段內容>"` → 推送 → 匯出該段 AI 對話（T043）
```

### 執行指令：Check T001 baseline and e2e coverage　2026-10-27 13:58:57

```bash
sed -n 1,40p specs/005-fair-ranking/tasks.md | grep -n "T001" ; grep -rn "基準\|T001" specs/005-fair-ranking/tasks.md | head -5; grep -n "rankingRule\|readonly\|唯讀\|已達上限" e2e/fairness.spec.ts | head -20
```

結果：
```
39:- [X] T001 確認 `005-fair-ranking` 分支已合併 003（含 001、002）：`npm run typecheck`、`npm test`、`npm run build` 全部通過，把測試數量記在本 Phase 的 AI 對話紀錄中（plan「實作順序建議」第 1 階段）
35:## Phase 1: Setup（基準確認）
37:**Purpose**：確認 003 已合併進分支，記錄測試數量作為「001～003 的測試照常通過」的基準。不新增套件（R-13）
39:- [X] T001 確認 `005-fair-ranking` 分支已合併 003（含 001、002）：`npm run typecheck`、`npm test`、`npm run build` 全部通過，把測試數量記在本 Phase 的 AI 對話紀錄中（plan「實作順序建議」第 1 階段）
181:- [ ] T042 執行 `npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`、`npm run check:secrets` 全部通過；001～003 的測試數量與 T001 相同（只多了新的測試）；`fairness-rule.test.ts` 與 `fairness-judging.test.ts` 連續執行 5 次都通過
33:  const code = await createActivity(page, `E2E 均分上限 ${Date.now()}`, { groupCount: 2, rankingRule: 'cap' });
43:  // 開始後控制頁只剩唯讀文字。
60:  await expect(row3.getByRole('cell').nth(0)).toContainText('已達上限（跳過）');
61:  await expect(row3.getByRole('cell').nth(0)).toContainText('第 1 組已達上限 2 題');
63:  await expect(row3.getByRole('cell').nth(1)).toContainText('遞補：第 1 組已達上限');
69:  for (const word of ['已達上限', '遞補', '最終第']) {
```

### 執行指令：Confirm no pre-existing tests were removed　2026-10-27 13:59:03

```bash
git branch -a | grep -i 003 ; B=$(git merge-base HEAD origin/003-buzzing 2>/dev/null || true); echo base=$B; git diff $B -- '*.test.ts' '*.test.tsx' '*.spec.ts' | grep -E "^-\s*(it|test)(\.each)?\(" | head
```

結果：
```
003-buzzing
  remotes/origin/003-buzzing
base=d184ba4f1cd1164f7a413e69a814e3d337bc091b
-  it('兩輪各 10 筆同時送出：每筆都在 1 秒內出現在兩個老師連線與同組 5 個連線', { timeout: 30_000 }, async () => {
-    it('1 版的活動檔讀回為 2 版，題目敘述的切換紀錄為空', async () => {
-  it('rankingRuleFor(activity) 本次一律回傳純速度規則', () => {
-  it('1 版的活動（沒有切換紀錄）解析為 2 版、切換紀錄為空', () => {
```

### 執行指令：Check replaced test cases have counterparts　2026-10-27 13:59:07

```bash
git diff d184ba4 -- '*.test.ts' '*.test.tsx' '*.spec.ts' | grep -E "^\+\s*(it|test)(\.each)?\(|^\+\s*it\(\`" | grep -E "兩輪|1 版|rankingRuleFor|切換紀錄" 
```

結果：
```
+    it(`${rankingRule}：兩輪各 10 筆同時送出，每筆都在 1 秒內出現在兩個老師連線與同組 5 個連線`, { timeout: 30_000 }, async () => {
+    it('1 版的活動檔讀回為 3 版，題目敘述的切換紀錄為空、規則是純速度', async () => {
+  it('rankingRuleFor 依活動保存的規則選擇', () => {
+  it('rankingRuleFor(activity)：活動的規則是純速度時回傳純速度規則', () => {
+  it('1 版的活動（沒有切換紀錄）解析為 3 版、切換紀錄為空', () => {
+  it('1 版與 2 版的活動解析為 3 版純速度，更改紀錄為空', () => {
```

### 執行指令：Mark polish tasks T037-T042 as done　2026-10-27 13:59:10

```bash
sed -i -E 's/^- \[ \] (T03[7-9]|T04[0-2]) /- [X] \1 /' specs/005-fair-ranking/tasks.md && grep -c "^- \[X\]" specs/005-fair-ranking/tasks.md && grep -n "^- \[ \]" specs/005-fair-ranking/tasks.md
```

結果：
```
42
182:- [ ] T043 匯出各 Phase 的 AI 對話紀錄到 `docs/ai-logs/005/`（檔名 `2026-MM-DD-claude-implement-<階段>.md`），提交前以 `npm run check:secrets` 檢查，並確認沒有代理連接埠、PEM 標記、個人資料
```

### 執行指令：Commit and push 005 polish work　2026-10-27 13:59:19

```bash
git add README.md diagrams/005-fairness-component.png diagrams/005-fairness-component.puml docs/traceability.md e2e/helpers/activity.ts web/src/pages/teacher/messages.ts docs/manual-tests/005-fair-ranking.md e2e/fairness.spec.ts specs/005-fair-ranking/diagram-verification.md specs/005-fair-ranking/tasks.md && git status --short && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(005): e2e、人工測試、追溯表、圖表驗證（Phase 7）

- e2e/fairness.spec.ts：T2、2 組、均分上限的範例，確認老師矩陣的跳過與遞補，
  學生頁與大螢幕沒有「已達上限」「遞補」「最終第」；createActivity 可指定組數與規則
- 老師頁規則說明改為「按「開始」後規則就固定，不能再更改。」，避免與「準備中」的狀態文字混淆
- docs/manual-tests/005-fair-ranking.md：情境 A～H 共 16 項
- docs/traceability.md：R4、R9、E2、E3、D4、D7、D11、D12 補上 005 的資訊
- specs/005-fair-ranking/diagram-verification.md：8 項差異，組件圖改 3 處並重新產生 PNG
- README 頁面表加入排名規則
- tasks.md T037～T042 完成：typecheck、983 個單元／整合測試、build、13 個 e2e、check:secrets 通過，
  公平機制的兩個整合測試連續 5 次通過

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1 && git push -q origin 005-fair-ranking 2>&1 | grep -v "moved" | head -3
```

結果：
```
M  README.md
M  diagrams/005-fairness-component.png
M  diagrams/005-fairness-component.puml
A  docs/manual-tests/005-fair-ranking.md
M  docs/traceability.md
A  e2e/fairness.spec.ts
M  e2e/helpers/activity.ts
A  specs/005-fair-ranking/diagram-verification.md
M  specs/005-fair-ranking/tasks.md
M  web/src/pages/teacher/messages.ts
b7a9f5d docs(005): e2e、人工測試、追溯表、圖表驗證（Phase 7）
remote:   https://github.com/asdf243/software_engineering_NCU_project.git
```

