# 003 搶答作答與判定：/speckit-implement Phase 3（US1 學生作答）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：tasks.md T022～T041：伺服器判斷提交、送出與題目敘述開關的即時事件，學生作答卡片與老師開關。

### 執行指令：Read US1 task list　2026-10-23 07:20:54

```bash
sed -n 86,125p specs/003-buzzing/tasks.md
```

結果：
```
**Checkpoint**：`npm test` 全部通過（001、002 的測試數量不變）；新建立的活動檔是 2 版；事件可以附加與讀回；
還沒有任何作答事件

---

## Phase 3: User Story 1 - 學生作答（Priority: P1）🎯 MVP

**Goal**：「搶答中」時學生頁每題一張作答卡片，送出後同組所有分頁 1 秒內顯示「已送出」與本組的答案；伺服器依固定順序
判斷接受或拒收並寫進事件紀錄；老師可以切換「顯示題目敘述」

**Independent Test**：建立一個用 T2 的活動，開兩個「第 1 組」分頁並開始搶答；在其中一個分頁送出第 3 題，另一個分頁
1 秒內顯示「已送出」與同樣的答案；只填第 2 題的（1）時不能送出（spec US1 的 Independent Test）

### Tests for User Story 1

- [ ] T022 [P] [US1] 寫 `server/tests/unit/buzzing/submission-rules.test.ts`：`decideSubmission({ activity, events, groupId, questionNumber, answers })` 回傳 `{ outcome, answers: SubmittedAnswer[], details }`；準備中 → `SUBMISSION_NOT_OPEN`、已結束 → `SUBMISSION_CLOSED`；題號 5 → `QUESTION_NOT_IN_ROUND`（`details: { questionNumber: 5 }`）；本組這題已有被接受的提交 → `ALREADY_SUBMITTED`（`details.answer` 為被接受的 `MyAnswer`），其他組被接受或本組被拒收的紀錄不算；判斷順序（research R-02）：已結束且本組已送出 → `SUBMISSION_CLOSED`，本組已送出且答案空白 → `ALREADY_SUBMITTED`，數量不符且空白 → `ANSWER_COUNT_MISMATCH`（`{ expected: 2, actual: 1 }`）；單題「 　\n」→ `ANSWER_EMPTY`；題組（1）（2）都空白 → `GROUP_INCOMPLETE`（`missing: ['（1）', '（2）']`），只有（2）空白 → `['（2）']`，同時有空白與超過字數 → `GROUP_INCOMPLETE`；單題 201 字 → `ANSWER_TOO_LONG`（`{ max: 200, tooLong: [{ label: null, length: 201 }] }`），題組兩個小題都超過時兩個都列出，`label` 為小題標籤（沒有標籤時「第 n 小題」，單題才是 `null`）；去掉前後空白後剛好 200 字 → 接受；接受時 `raw` 保留原文、`normalized` 去掉前後空白；函式不修改輸入（輸入以 `Object.freeze` 凍結）
- [ ] T023 [P] [US1] 寫 `server/tests/unit/buzzing/answer-views.test.ts`（本組作答狀態與題目敘述）：`myAnswers(state, groupId)` 只含該組 `accepted` 的提交、依回合題目順序、`answers` 是正規化後的值、`submittedA
…（以下省略 6496 字元）
```

### 執行指令：Read the 003 realtime contract　2026-10-23 07:20:56

```bash
cat specs/003-buzzing/contracts/realtime.md
```

結果：
```
# Contract：003 的即時事件（Socket.IO）

> 作答、題目敘述開關與快照的變化（research R-02～R-09）。沿用 002 的 [contracts/realtime.md](../../002-activity-session/contracts/realtime.md)：
> 連線、房間、回覆格式、用戶端的版本號規則都不變，這裡只寫新增與修改的部分。事件內容的 zod schema 定義在
> `shared/src/buzzing.ts`，快照在 `shared/src/realtime.ts`，欄位見 [data-model.md](../data-model.md)。
> 003 沒有新增 HTTP API。

## 用戶端 → 伺服器

### `student:submit`

學生在作答卡片按「送出」時送出（FR-003～FR-011）。只有以 `student:join` 加入某一組的連線可以送出；
答案算在連線加入的組別與活動，內容裡沒有活動或組別。

- 內容：`{ questionNumber: number, answers: string[], submissionId: string }`
  - `answers` 依小題順序，單題 1 個；1～50 個，各最多 1,000 個 UTF-16 字元。
  - `submissionId` 為 32 個十六進位字元，按「送出」時產生，沒收到回覆而重試時沿用（research R-05）。
- 處理：見 research R-02。schema 與角色檢查在佇列外；其餘在該活動的佇列內，與 `teacher:change-phase` 依收到的順序處理。
- 成功：`{ ok: true, answer: MyAnswer }`（本組這題的作答狀態，與廣播給本組的快照中的內容相同，沒有序號與順位）。
  被接受後，老師房間與本組房間收到新的快照（見下方「廣播」）。
- 失敗：

| `code` | 情況 | `details` | 寫進事件紀錄 |
|---|---|---|---|
| `VALIDATION_ERROR` | 內容不符合 schema | zod 的錯誤摘要 | 否 |
| `NOT_STUDENT` | 老師頁面、大螢幕或還沒加入任何組的連線 | — | 否 |
| `SUBMISSION_NOT_OPEN` | 活動在「準備中」 | — | 是 |
| `SUBMISSION_CLOSED` | 活動「已結束」 | — | 是 |
| `QUESTION_NOT_IN_ROUND` | 題號不在本回合 | `{ questionNumber }` | 是 |
| `ALREADY_SUBMITTED` | 本組這題已經有被接受的提交 | `{ answer: MyAnswer }`（本組被接受的答案） | 是 |
| `ANSWER_COUNT_MISMATCH` | 答案數量和小題數不同 | `{ expected, actual }` | 是 |
| `ANSWER_EMPTY` | 單題的答案只有空白字元 | — | 是 |
| `GROUP_INCOMPLETE` | 題組有小題只有空白字元 | `{ missing: string[] }`（小題標籤，沒有標籤時為「第 n 小題」） | 是 |
| `ANSWER_TOO_LONG` | 正規化後超過 200 字 | `{ max: 200, tooLo
…（以下省略 2546 字元）
```

### 執行指令：Read data-model first half　2026-10-23 07:20:58

```bash
sed -n 1,104p specs/003-buzzing/data-model.md
```

結果：
```
# Data Model：003 搶答作答與判定

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/003-buzz-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間（ISO 8601、UTC），
> 由注入的 `clock` 取得（約定 3）。沿用 002 的 [data-model](../002-activity-session/data-model.md)，這裡只寫新增與修改的部分。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 提交 | 提交 Submission、小題答案 SubAnswer | `SubmissionEvent`、`SubmittedAnswer` | `shared/src/buzzing.ts` | 事件紀錄檔的一行 |
| 事件紀錄 | 事件紀錄 EventLog | `ActivityEvent[]` | `shared/src/buzzing.ts`；讀寫在 `server/src/storage/jsonl-file.ts` 與 `server/src/activities/json-file-activity-repository.ts` | `<DATA_DIR>/activities/<id>.events.jsonl` |
| 序號 | 提交的「序號」 | `SubmissionEvent.seq` | 同上 | 事件紀錄 |
| （提交結果） | 提交結果 SubmissionOutcome | `SubmissionOutcome`、`RejectReason` | `shared/src/buzzing.ts` | 事件紀錄 |
| 作答狀態 | 作答狀態 GroupAnswerState | `MyAnswer`（學生）、`TeacherAnswerEntry`（老師） | `shared/src/realtime.ts`；由 `server/src/buzzing/answer-views.ts` 產生 | 不保存，由事件紀錄產生 |
| 排名規則 | 排名規則 RankingRule、純速度規則 SpeedRule | `RankingRule`、`speedRule` | `server/src/buzzing/ranking/` | 不保存（本次固定為純速度） |
| 判定結果 | 判定結果 JudgeResult、題目判定 QuestionResult | `QuestionRanking[]` | `server/src/buzzing/ranking/ranking-rule.ts` | 不保存，每次重算 |
| 答案正規化規則 | 答案正規化 AnswerNormalizer | `normalizeAnswer`、`countAnswerCharacters`、`checkAnswers` | `shared/src/answers.ts` | — |
| 題目敘述顯示設定 | 活動的「顯示題目敘述」 | `QuestionTextToggle[]`（`Activity.questionTextToggles`） | `shared/src/activity.ts` | 活動檔 |

## SubmittedA
…（以下省略 3511 字元）
```

### 執行指令：Read data-model second half　2026-10-23 07:20:59

```bash
sed -n 120,200p specs/003-buzzing/data-model.md
```

結果：
```
伺服器自己組成的活動或事件不符合 schema 時視為程式錯誤，回覆 `INTERNAL_ERROR`，什麼都不寫。

## RankingRule（排名規則）

'''text
RankingInput   = { events: readonly ActivityEvent[]; questionNumbers: number[]; groups: Group[] }
RankingEntry   = { groupId: string; seq: number; position: number }       // position 從 1 起
QuestionRanking = { questionNumber: number; entries: RankingEntry[]; winner: { groupId: string; seq: number } | null }
RankingRule    = { id: 'speed'; rank(input: RankingInput): QuestionRanking[] }
'''

- 輸出依 `questionNumbers` 的順序，每題一筆；`entries` 是該題被接受的提交依 `seq` 由小到大。
- **純速度規則**：`winner` = `entries[0]`；沒有被接受的提交時 `entries` 為空、`winner` 為 `null`（FR-013）。
- 純函式：不讀時間、不讀檔、不修改輸入；同一個輸入永遠得到同一個輸出（FR-015）。
- 005 加入 `'cap'` 規則（`id` 改為 union），可在 `QuestionRanking` 加入跳過的組與原因。

## 快照的修改（`shared/src/realtime.ts`）

### 回合題目（三種角色共用）

`RoundQuestionView` 加入 `subQuestionLabels: (string | null)[]`：長度等於 `subQuestionCount`，依小題順序，
值為 001 擷取的小題標籤（例如「（1）」），沒有標籤時為 `null`（畫面顯示「第 n 小題」）。小題標籤是公開資訊，不是答案。

### 老師版 `TeacherSnapshot`

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `showQuestionText` | boolean | 目前的開關（老師頁一律顯示題目敘述） |
| `answers` | `TeacherQuestionAnswers[]` | 依回合題目順序，每題一筆 |

`TeacherQuestionAnswers`：`{ questionNumber, winnerGroupId: string | null, entries: TeacherAnswerEntry[] }`；
`TeacherAnswerEntry`：`{ groupId, position, seq, answers: string[]（正規化後）, submittedAt }`，依 `position` 排序。
沒有出現在 `entries` 的組別就是還沒送出（FR-019）。

### 學生版 `StudentSnapshot`（仍是 strict schema）

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `myAnswers` | `MyAnswer[]` | **只有本
…（以下省略 1475 字元）
```

### 執行指令：Read research R-02 to R-05　2026-10-23 07:21:00

```bash
sed -n 28,140p specs/003-buzzing/research.md
```

結果：
```
## 技術驗證（2026-10-23）

以研究用的量測程式（不進 repo）比較 R-04 的兩種保存方式。資料為 T2 擴充成 20 題、10 組，每筆提交約 300 位元組；
本機 Linux、Node 22.22，每種情況執行 60 次：

| 方式 | 中位數 | 最慢 |
|---|---|---|
| 整個活動檔重寫（含 zod 驗證、縮排 JSON、暫存檔 → sync → 改名），已有 200 筆提交（130 KB） | 4.3 ms | 10.0 ms |
| 同上，已有 600 筆提交（337 KB） | 10.1 ms | 19.7 ms |
| 逐行附加一筆並 sync | 0.56 ms | 1.09 ms |

600 筆約是 10 組、20 題、每題每組送出 3 次的量。整檔重寫的成本隨提交數增加；10 組學生同一瞬間送出時要依序處理
（R-03），整檔重寫在後段每筆約 10 毫秒，50 筆就接近 0.5 秒，Windows 的磁碟同步與防毒軟體掃描新檔案通常更慢，
會壓縮 SC-003 的 1 秒；逐行附加與已有的提交數無關。另外確認：

- Node 22 的 `String.prototype.trim()` 會去掉全形空白（U+3000）、換行、Tab、不換行空白與 BOM；零寬空白（U+200B）
  不是空白字元，不會被去掉（R-07）。
- `Intl.Segmenter` 以字素計數：「中央處理器」5、「ＣＰＵ」3、組合字元「é」1、家庭表情符號 1、`\r\n` 1（R-07）。

---

## R-01 模組分工

- **Decision**：
  - 新的領域資料夾 `server/src/buzzing/`（約定 2）：`submission-rules.ts`（判斷一筆提交的結果，純函式）、
    `ranking/`（排名規則介面與純速度規則）、`answer-views.ts`（老師矩陣與學生本組作答狀態，純函式）、
    `buzzing-service.ts`（作答與題目敘述開關的流程）、`buzzing-handlers.ts`（即時事件）、`messages.ts`。
  - 保存、記憶體與廣播仍集中在 002 的 `ActivityService`。新增
    `transact(activityId, decide)`：在該活動的 `KeyedSerialQueue` 內讀出目前狀態，交給 `decide` 決定要「保存新的活動」
    「附加一筆事件」或兩者都不要，再依序保存 → 更新記憶體 → 依指定對象廣播，最後回傳 `decide` 的結果
    （連同處理後的狀態與老師版快照，data-model「記憶體中的活動狀態」）。
    `changePhase` 也改成透過 `transact`，同一套檢查（schema 驗證、只增不改、先保存再廣播）只寫一次。
  - 答案正規化、字數與答案檢查放在 `shared/src/answers.ts`，畫面的提示與伺服器的判斷使用同一份規則（R-07）。
- **Rationale**：003 的規則（驗證、排名、可見性）都是純函式，容易測試；把保存與廣播留在一個地方，事件紀錄「只增不改」
  的檢查只要寫一次，005、006 也走同一條路。
- **Alternatives considered**：003 自己保存與廣播（同一個活動會有兩個寫入者，序號與階段的先後無法保證）；
  把作答直接寫進 `Ac
…（以下省略 3587 字元）
```

### 執行指令：Read shared realtime schemas　2026-10-23 07:21:15

```bash
cat shared/src/realtime.ts
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { QuestionTypeSchema } from './guided-notes';

/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（001 research R-05、002 contracts/realtime.md）。
 * 用戶端送來的內容一律以這裡的 schema 驗證；學生版與大螢幕版快照用 strict schema，多出欄位就失敗（002 research R-05）。
 * 003～006 在快照加入作答、結果、倒數時，修改這裡的 schema。
 */

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

export const TeacherWatchRequestSchema = z.object({ activityId: z.string().min(1).max(64) });
export type TeacherWatchRequest = z.infer<typeof TeacherWatchRequestSchema>;

/** 老師只能要求前進到搶答中或已結束；`'preparing'` 不是合法的目標（FR-020）。 */
export const ChangePhaseRequestSchema = z.object({ activityId: z.string().min(1).max(64), to: z.enum(['running', 'ended']) });
export type ChangePhaseRequest = z.infer<typeof ChangePhaseRequestSchema>;

/** 分頁代碼：16 個隨機位元組的十六進位字串（002 research R-02）。 */
export const ParticipantIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '分頁代碼格式不正確');

/** 代碼由伺服器正規化後再比對，所以這裡只限制長度（002 research R-07）。 */
const CodeInputSchema = z.string().min(1).max(32);

export const StudentJoinRequestSchema = z.object({ code: CodeInputSchema, groupId: z.string().min(1).max(16), participantId: ParticipantIdSchema });
export type StudentJoinRequest = z.infer<typeof StudentJoinRequestSchema>;

export const StudentLeaveReq
…（以下省略 5510 字元）
```

### 執行指令：Recall the shared answers and buzzing modules　2026-10-23 07:21:18

```bash
cat shared/src/answers.ts && sed -n 1,200p shared/src/buzzing.ts && grep -n "currentShowQuestionText" -A6 shared/src/activity.ts
```

結果：
```
/**
 * 答案正規化、字數與檢查（003 research R-07、D3、D11 的「答案正規化」擴充點）。
 * 畫面的即時提示與伺服器的判斷使用同一份規則；方案三的相似答案歸類只要替換或延伸這個模組。
 */

/** 每個答案（題組為每個小題）的字數上限（D3）。 */
export const ANSWER_MAX_LENGTH = 200;

/**
 * 只去掉前後的空白字元（含全形空白、換行、Tab、不換行空白與 BOM），中間的內容與全形半形都不變（FR-023）。
 * 零寬空白不是空白字元，不會被去掉。
 */
export function normalizeAnswer(raw: string): string {
  return raw.trim();
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** 字數：一個看得到的字（字素）算 1 個字，全形與半形都算 1（D3）。 */
export function countAnswerCharacters(text: string): number {
  let count = 0;
  for (const _ of graphemes.segment(text)) count += 1;
  return count;
}

/** 小題在畫面與訊息中的名稱：有標籤時用標籤（例如「（1）」），沒有時用「第 n 小題」（research R-10）。 */
export function subQuestionDisplayLabel(label: string | null, index: number): string {
  return label ?? `第 ${index + 1} 小題`;
}

export type AnswerProblem =
  | { kind: 'count-mismatch'; expected: number; actual: number }
  | { kind: 'empty'; index: number; label: string | null }
  | { kind: 'too-long'; index: number; label: string | null; length: number };

export interface AnswerCheck {
  /** 每個答案正規化後的值，依送出的順序。 */
  normalized: string[];
  /** 數量不符時只有這一項；否則依小題順序先列出全部空白、再列出全部超過字數的小題。 */
  problems: AnswerProblem[];
}

/** 依小題標籤（單題為 `[null]`）檢查送出的原始答案；字數以正規化後的答案計算。 */
export function checkAnswers(subQuestionLabels: readonly (string | null)[], rawAnswers: readonly string[]): AnswerCheck {
  const normalized = rawAnswers.map(normalizeAnswer);
  if (rawAnswers.length !== subQuestionLabels.length) {
 
…（以下省略 3970 字元）
```

### 執行指令：Look at messages, server wiring, ApiError　2026-10-23 07:21:23

```bash
sed -n 1,40p server/src/activities/messages.ts; grep -n "createActivityHandlers\|registerActivityChannel\|ActivityBroadcaster\|PresenceTracker\|new ActivityService" -n server/src/server.ts; grep -n "class ApiError" -A20 server/src/http/api-error.ts
```

結果：
```
import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, GROUP_NAME_MAX_LENGTH, type Phase } from '@buzzer/shared';

/**
 * 活動相關的訊息（002 contracts/http-api.md、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 * 組別以「第 n 組」指出位置（從 1 開始），和畫面上的順序一致。
 */
export const ACTIVITY_MESSAGES = {
  groupCount: (actual: number) => ({
    message: `組數要在 ${GROUP_COUNT_MIN}～${GROUP_COUNT_MAX} 組之間，目前是 ${actual} 組。`,
    hint: `請新增或刪除組別，讓組數在 ${GROUP_COUNT_MIN}～${GROUP_COUNT_MAX} 組之間。`,
  }),
  groupNameEmpty: (index: number) => ({
    message: `第 ${index + 1} 組的名稱是空白的。`,
    hint: `請輸入組名，例如「第 ${index + 1} 組」。`,
  }),
  groupNameTooLong: (index: number) => ({
    message: `第 ${index + 1} 組的名稱超過 ${GROUP_NAME_MAX_LENGTH} 字。`,
    hint: `請把組名縮短到 ${GROUP_NAME_MAX_LENGTH} 字以內。`,
  }),
  groupNameDuplicate: (index: number, duplicateOfIndex: number) => ({
    message: `第 ${index + 1} 組的名稱和第 ${duplicateOfIndex + 1} 組重複。`,
    hint: '請把每一組的名稱改成不同的文字。',
  }),
  activityNameEmpty: {
    message: '活動名稱是空白的。',
    hint: '請輸入活動名稱，或保留題目集的名稱。',
  },
  activityNameTooLong: {
    message: '活動名稱超過 100 字。',
    hint: '請把活動名稱縮短到 100 字以內。',
  },
  activityNotFound: {
    message: '找不到這個活動。',
    hint: '它可能已被刪除，請回到活動清單重新選擇。',
  },
  activityCodeNotFound: {
    message: '找不到這個活動代碼。',
    hint: '請向老師確認代碼後重新輸入。',
  },
  groupNotFound: {
14:import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
15:import { ActivityBroadcaster } from './realtime/broadcaster';
16:import { PresenceTracker } from './realtime/pre
…（以下省略 1209 字元）
```

### 執行指令：Read server wiring　2026-10-23 07:21:25

```bash
sed -n 30,110p server/src/server.ts
```

結果：
```
/** 產生活動代碼使用；正式執行時是 `crypto.randomInt`。 */
  randomInt: RandomInt;
  /** 預設保存在 `<dataDir>/question-sets/`；測試可以換成記憶體版本。 */
  questionSets?: QuestionSetRepository;
}

export interface BuiltApp {
  app: express.Express;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  activities: ActivityService;
  presence: PresenceTracker;
  broadcaster: ActivityBroadcaster;
  /** 啟動時讀回活動的結果。 */
  loadReport: ActivityLoadReport;
}

export interface BuiltServer extends BuiltApp {
  httpServer: HttpServer;
  io: RealtimeServer;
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
  const loadRep
…（以下省略 956 字元）
```

### 執行指令：Extend shared snapshot schemas for US1　2026-10-23 07:21:36

```bash
python3 - <<'EOF'
p='shared/src/realtime.ts'
s=open(p).read()
# move MyAnswer block before teacher snapshot
my_block = """// ── 作答狀態（003 data-model「快照的修改」）──────────────────────────────

/** 本組某題被接受的提交：只有題號、正規化後的答案與送出時間，沒有序號、順位與成功與否（FR-020）。 */
export const MyAnswerSchema = z.strictObject({
  questionNumber: z.number().int().positive(),
  answers: z.array(z.string()),
  /** 伺服器收到的時間。 */
  submittedAt: z.iso.datetime(),
});
export type MyAnswer = z.infer<typeof MyAnswerSchema>;

"""
assert my_block in s
s=s.replace(my_block,"")
anchor="export const TeacherSnapshotSchema = z.object({"
new_block = my_block + """/**
 * 一題的題目敘述與各小題的敘述（「顯示題目敘述」開啟時才送給學生，FR-002）。
 * 001 沒有擷取到敘述時為 `null`。
 */
export const QuestionTextSchema = z.strictObject({
  number: z.number().int().positive(),
  description: z.string().nullable(),
  subQuestions: z.array(z.string().nullable()),
});
export type QuestionText = z.infer<typeof QuestionTextSchema>;

"""
s=s.replace(anchor,new_block+anchor,1)
old="""  questionSetName: z.string(),
  presence: PresenceSchema,
});
export type TeacherSnapshot"""
new="""  questionSetName: z.string(),
  presence: PresenceSchema,
  /** 學生頁目前是否顯示題目敘述（老師頁一律顯示，003 FR-002）。 */
  showQuestionText: z.boolean(),
});
export type TeacherSnapshot"""
assert old in s; s=s.replace(old,new)
old="""/** 學生版：公開資訊與自己的組別，不含其他組別的任何資料與題目敘述（FR-027、R9）。 */
export const StudentSnapshotSchema = z.strictObject({
  ...publicShape,
  myGroup: z.strictObject({ id: GroupIdSchema, name: z.string() }),
});"""
new="""/**
 * 學生版：公開資訊、自己的組別與本組的作答狀態，不含其他組別的任何資料（FR-027、R9）。
 * 題目敘述只在老師打開開關時才有（003 FR-002）；本組的作答沒有序號、順位與成功與否（003 FR-020）。
 */
export const StudentSnapshotSchema = z.strictObject({
  ...publicShape,
  myGroup: z.strictObject({ id: GroupIdSchema, name: z.string() }),
  /** 只有本組被接受的提交，依回合題目順序。 */
  myAnswers: z.array(MyAnswerSchema),
  showQuestionText: z.boolean(),
  /** 開關關閉時為 `null`；開啟時依回合題目順序每題一筆。 */
  questionTexts: z.array(QuestionTextSchema).nullable(),
});"""
assert old in s; s=s.replace(old,new)
open(p,'w').write(s)
EOF
npm run -s typecheck 2>&1 | grep -c error
```

結果：
```
4
```

### 執行指令：Create the buzzing messages module　2026-10-23 07:21:58

```bash
mkdir -p /home/claude/software_engineering_ncu_project/server/src/buzzing /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing && cat > /home/claude/software_engineering_ncu_project/server/src/buzzing/messages.ts <<'EOF'
import { ANSWER_MAX_LENGTH } from '@buzzer/shared';

/**
 * 作答與題目敘述開關的訊息（003 contracts/realtime.md「新增的錯誤代碼」、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const BUZZING_MESSAGES = {
  notStudent: {
    message: '只有學生頁面可以送出答案。',
    hint: '請從首頁選「學生」，輸入活動代碼並選擇組別。',
  },
  submissionNotOpen: {
    message: '搶答還沒開始。',
    hint: '請等老師按「開始」後再送出。',
  },
  submissionClosed: {
    message: '搶答已結束，不能再送出。',
    hint: '結果會由老師公布。',
  },
  questionNotInRound: {
    message: '這一題不在本次搶答中。',
    hint: '請重新整理頁面，從列出的題目中作答。',
  },
  alreadySubmitted: {
    message: '本組已送出，答案如下。',
    hint: '送出後不能修改，可以繼續作答其他題目。',
  },
  answerCountMismatch: {
    message: '答案的數量和小題數不一致。',
    hint: '請重新整理頁面後再送出。',
  },
  answerEmpty: {
    message: '答案不能空白。',
    hint: '請輸入答案後再送出。',
  },
  /** 列出全部沒填的小題，例如「（2）還沒填。」「（1）、（2）還沒填。」 */
  groupIncomplete: (missing: readonly string[]) => ({
    message: `${missing.join('、')}還沒填。`,
    hint: '全部小題都填好才能一起送出。',
  }),
  /** 每個超過的小題一句；單題（`label` 為 `null`）為「答案目前 230 字，最多 200 字。」 */
  answerTooLong: (tooLong: readonly { label: string | null; length: number }[]) => ({
    message: tooLong.map(({ label, length }) => `${label ?? '答案'}目前 ${length} 字，最多 ${ANSWER_MAX_LENGTH} 字。`).join(''),
    hint: '請縮短答案後再送出。',
  }),
  activityEnded: {
    message: '活動已結束，不能再切換。',
  },
  /** 提交編號已被其他組使用（正常情況不會發生：編號是 16 個隨機位元組）。 */
  submissionIdConflict: {
    message: '這次送出的編號重複。',
    hint: '請重新整理頁面後再送出。',
  },
} as const;
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：Find currentRound usages　2026-10-23 07:22:05

```bash
grep -rn "currentRound" server/src server/tests | grep -v "^server/src/activities/snapshots.ts"
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Check sub-question description type　2026-10-23 07:22:13

```bash
grep -n "export const SubQuestionSchema" -A25 shared/src/guided-notes.ts | grep -n "description" ; grep -n "description" shared/src/guided-notes.ts | head
```

結果：
```
9:44-    description: z.string().nullable(),
44:    description: z.string().nullable(),
62:    description: z.string(),
```

### 執行指令：Dump T2 question descriptions temporarily　2026-10-23 07:22:23

```bash
cat > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/t2dump.test.ts <<'EOF'
import { it } from 'vitest';
import { t2QuestionSet } from '/home/claude/software_engineering_ncu_project/server/tests/helpers/fake-question-set-repository';
it('dump', () => {
  for (const q of t2QuestionSet().questions) console.log(JSON.stringify({ n: q.number, t: q.type, d: q.description, subs: q.subQuestions.map((s) => [s.label, s.description]) }));
});
EOF
cp /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/t2dump.test.ts server/tests/unit/zz-dump.test.ts && npx vitest run --project server server/tests/unit/zz-dump.test.ts 2>&1 | grep '{"n"'; rm server/tests/unit/zz-dump.test.ts
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Dump T2 question descriptions temporarily　2026-10-23 07:22:29

```bash
cat > server/tests/unit/zz-dump.test.ts <<'EOF'
import { it } from 'vitest';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
it('dump', () => {
  for (const q of t2QuestionSet().questions) process.stdout.write(`${JSON.stringify({ n: q.number, t: q.type, d: q.description, subs: q.subQuestions.map((s) => [s.label, s.description]) })}\n`);
});
EOF
npx vitest run --project server server/tests/unit/zz-dump.test.ts 2>&1 | grep '"n"'; rm server/tests/unit/zz-dump.test.ts
```

結果：
```
{"n":1,"t":"group","d":"根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？","subs":[["（1）","根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？"],["（2）","而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？"]]}
{"n":2,"t":"group","d":"為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？","subs":[["（1）","為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？"],["（2）","而他用來實作「上一步／復原」功能，採用了「後進先出」機制的資料結構，中文稱為什麼？"]]}
{"n":3,"t":"single","d":"無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？","subs":[[null,"無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？"]]}
{"n":4,"t":"single","d":"專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？","subs":[[null,"專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？"]]}
```

### 執行指令：Check socket membership type and Question exports　2026-10-23 07:23:22

```bash
grep -n "membership\|Membership" -A3 server/src/realtime/socket.ts | head -30; grep -n "export" shared/src/guided-notes.ts | grep -i "question" | head
```

結果：
```
8:export type Membership =
9-  | { role: 'teacher'; activityId: string }
10-  | { role: 'student'; activityId: string; groupId: string; participantId: string }
11-  | { role: 'screen'; activityId: string };
--
18:  membership: Membership | null;
19-}
20-
21-// 第三個型別參數是伺服器之間的事件，本系統只有一個伺服器，所以沒有。
--
46:    socket.data.membership = null;
47-    next();
48-  });
49-
33:export const QuestionTypeSchema = z.enum(['single', 'group']);
34:export type QuestionType = z.infer<typeof QuestionTypeSchema>;
36:export const SubQuestionSchema = z
54:export type SubQuestion = z.infer<typeof SubQuestionSchema>;
56:export const QuestionSchema = z
73:export type Question = z.infer<typeof QuestionSchema>;
```

## Claude　2026-10-23 07:23:23

Now the server modules: rounds helper, answer views, submission rules.

### 執行指令：Add rounds helper and extend snapshots　2026-10-23 07:23:37

```bash
cat > server/src/activities/rounds.ts <<'EOF'
import type { Activity, Question, Round } from '@buzzer/shared';

/** 目前的回合；本次只有一個（D1）。 */
export function currentRound(activity: Activity): Round {
  const round = activity.rounds[0];
  if (round === undefined) throw new Error(`活動 ${activity.id} 沒有回合`);
  return round;
}

/** 目前回合的題目，依回合的題號順序。 */
export function roundQuestions(activity: Activity): Question[] {
  const byNumber = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return currentRound(activity).questionNumbers.map((number) => {
    const question = byNumber.get(number);
    if (question === undefined) throw new Error(`活動 ${activity.id} 的回合包含不存在的第 ${number} 題`);
    return question;
  });
}

/** 本回合的某一題；題號不在本回合時為 `null`（003 FR-011）。 */
export function roundQuestion(activity: Activity, questionNumber: number): Question | null {
  if (!currentRound(activity).questionNumbers.includes(questionNumber)) return null;
  return activity.questionSet.questions.find((question) => question.number === questionNumber) ?? null;
}

/** 小題標籤，依小題順序；沒有標籤時為 `null`（003 data-model「回合題目」）。 */
export function subQuestionLabels(question: Question): (string | null)[] {
  return question.subQuestions.map((sub) => sub.label);
}
EOF
python3 - <<'EOF'
p='server/src/activities/snapshots.ts'
s=open(p).read()
old=s[s.index("/** 目前的回合；本次只有一個（D1）。 */"):s.index("/**\n * 依角色的版本號")]
s=s.replace(old,"")
old=s[s.index("export function publicView"):s.index("/** 沒有任何學生在線上時的人數")]
new='''export function publicView(activity: Activity, revision: number, serverTime: Date) {
  return {
    activityId: activity.id,
    code: activity.code,
    name: activity.name,
    phase: activity.phase,
    groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    round: {
      id: currentRound(activity).id,
      questions: roundQuestions(activity).map((question) => ({
        number: question.number,
        type: question.type,
        subQuestionCount: question.subQuestions.length,
        subQuestionLabels: subQuestionLabels(question),
      })),
    },
    revision,
    serverTime: serverTime.toISOString(),
  };
}

'''
s=s.replace(old,new)
s=s.replace("import type { Activity, Presence, Round, ScreenSnapshot, StudentSnapshot, TeacherSnapshot } from '@buzzer/shared';\nimport type { ActivityState } from './activity-service';",
"import { type Activity, type Presence, type ScreenSnapshot, type StudentSnapshot, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';\nimport { myAnswers, questionTexts } from '../buzzing/answer-views';\nimport type { ActivityState } from './activity-service';\nimport { currentRound, roundQuestions, subQuestionLabels } from './rounds';")
old='''    questionSetName: activity.questionSet.name,
    presence,
  };
}'''
new='''    questionSetName: activity.questionSet.name,
    presence,
    showQuestionText: currentShowQuestionText(activity),
  };
}'''
assert old in s; s=s.replace(old,new)
old='''/** 學生版：公開資訊與自己的組別，不含其他組別的任何資料與題目敘述（FR-027、R9）。 */
export function toStudentSnapshot(state: ActivityState, groupId: string, serverTime: Date): StudentSnapshot {
  const { activity } = state;
  const group = activity.groups.find((candidate) => candidate.id === groupId);
  if (group === undefined) throw new Error(`活動 ${activity.id} 沒有組別 ${groupId}`);
  return { ...publicView(activity, studentRevision(state, groupId), serverTime), myGroup: { id: group.id, name: group.name } };
}'''
new='''/**
 * 學生版：公開資訊、自己的組別與本組的作答狀態，不含其他組別的任何資料（FR-027、R9）。
 * 作答資料只經過 `myAnswers` 產生，沒有序號與順位（003 FR-020）；題目敘述只在開關打開時才有（003 FR-002）。
 */
export function toStudentSnapshot(state: ActivityState, groupId: string, serverTime: Date): StudentSnapshot {
  const { activity } = state;
  const group = activity.groups.find((candidate) => candidate.id === groupId);
  if (group === undefined) throw new Error(`活動 ${activity.id} 沒有組別 ${groupId}`);
  const showQuestionText = currentShowQuestionText(activity);
  return {
    ...publicView(activity, studentRevision(state, groupId), serverTime),
    myGroup: { id: group.id, name: group.name },
    myAnswers: myAnswers(state, groupId),
    showQuestionText,
    questionTexts: showQuestionText ? questionTexts(activity) : null,
  };
}'''
assert old in s; s=s.replace(old,new)
open(p,'w').write(s)
EOF
sed -n 1,20p server/src/activities/snapshots.ts; grep -n "description" server/src/activities/snapshots.ts
```

結果：
```
import { type Activity, type Presence, type ScreenSnapshot, type StudentSnapshot, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import { myAnswers, questionTexts } from '../buzzing/answer-views';
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交與題目敘述切換時都等於 002 的 `activity.revision`。
 */

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}
68:  const descriptions = new Map(activity.questionSet.questions.map((question) => [question.number, question.description]));
74:        const description = descriptions.get(question.number) ?? '';
75:        return { ...question, description: description === '' ? null : description };
```

### 執行指令：Create answer views and reuse description helper　2026-10-23 07:23:50

```bash
cat > server/src/buzzing/answer-views.ts <<'EOF'
import type { Activity, ActivityEvent, MyAnswer, Question, QuestionText, SubmissionEvent } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { roundQuestions } from '../activities/rounds';

/**
 * 作答狀態的檢視（003 research R-08，純函式）。
 *
 * 可見性規則：學生看得到的作答資料一律經過 `toMyAnswer` 產生，只有題號、正規化後的答案與伺服器收到的時間；
 * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣在 US3 加入。
 */

/** 某組某題被接受的提交；最多一筆（FR-008），沒有時為 `null`。 */
export function acceptedSubmission(events: readonly ActivityEvent[], groupId: string, questionNumber: number): SubmissionEvent | null {
  return (
    events.find(
      (event): event is SubmissionEvent =>
        event.kind === 'submission' && event.outcome.kind === 'accepted' && event.groupId === groupId && event.questionNumber === questionNumber,
    ) ?? null
  );
}

/** 學生看得到的本組作答狀態：不帶序號與順位（FR-020）。 */
export function toMyAnswer(event: SubmissionEvent): MyAnswer {
  return { questionNumber: event.questionNumber, answers: event.answers.map((answer) => answer.normalized), submittedAt: event.receivedAt };
}

/** 本組被接受的提交，依回合題目順序。 */
export function myAnswers(state: ActivityState, groupId: string): MyAnswer[] {
  return roundQuestions(state.activity).flatMap((question) => {
    const accepted = acceptedSubmission(state.events, groupId, question.number);
    return accepted === null ? [] : [toMyAnswer(accepted)];
  });
}

/** 001 的題目敘述是字串，沒有擷取到時為空字串；畫面與快照以 `null` 表示（003 data-model「QuestionText」）。 */
export function questionDescription(question: Question): string | null {
  return question.description === '' ? null : question.description;
}

/** 每題的題目敘述與各小題的敘述，依回合題目順序（「顯示題目敘述」開啟時送給學生，FR-002）。 */
export function questionTexts(activity: Activity): QuestionText[] {
  return roundQuestions(activity).map((question) => ({
    number: question.number,
    description: questionDescription(question),
    subQuestions: question.subQuestions.map((sub) => (sub.description === '' ? null : sub.description)),
  }));
}
EOF
python3 - <<'EOF'
p='server/src/activities/snapshots.ts'
s=open(p).read()
old=s[s.index("  const descriptions = new Map("):s.index("    createdAt: activity.createdAt,")]
new='''  const questions = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return {
    ...view,
    round: {
      id: view.round.id,
      questions: view.round.questions.map((question) => {
        const source = questions.get(question.number);
        return { ...question, description: source === undefined ? null : questionDescription(source) };
      }),
    },
'''
s=s.replace(old,new)
s=s.replace("import { myAnswers, questionTexts } from '../buzzing/answer-views';","import { myAnswers, questionDescription, questionTexts } from '../buzzing/answer-views';")
open(p,'w').write(s)
EOF
sed -n 60,85p server/src/activities/snapshots.ts
```

結果：
```
export function emptyPresence(activity: Activity): Presence {
  return { activityId: activity.id, online: Object.fromEntries(activity.groups.map((group) => [group.id, 0])) };
}

/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱與各組線上人數。 */
export function toTeacherSnapshot(state: ActivityState, presence: Presence, serverTime: Date): TeacherSnapshot {
  const { activity } = state;
  const view = publicView(activity, teacherRevision(state), serverTime);
  const questions = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return {
    ...view,
    round: {
      id: view.round.id,
      questions: view.round.questions.map((question) => {
        const source = questions.get(question.number);
        return { ...question, description: source === undefined ? null : questionDescription(source) };
      }),
    },
    createdAt: activity.createdAt,
    transitions: activity.transitions,
    questionSetName: activity.questionSet.name,
    presence,
    showQuestionText: currentShowQuestionText(activity),
  };
}
```

### 進度清單　2026-10-23 07:23:55

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号（771 个测试通过，已推送）
✱ US1 学生作答（MVP）：✱ 伺服器端判断规则与快照 ○ 送出与题目叙述开关的即时事件 ○ 学生作答卡片、老师开关
○ US2～US6：判定先后、老师矩阵、看不到别组、依阶段收件、重新启动后保留
○ 收尾：人工测试纪录、追踪表、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### 執行指令：Create submission rules and typecheck server　2026-10-23 07:24:13

```bash
cat > server/src/buzzing/submission-rules.ts <<'EOF'
import {
  type Activity,
  type ActivityEvent,
  ANSWER_MAX_LENGTH,
  type MyAnswer,
  type RejectReason,
  type SubmissionOutcome,
  type SubmittedAnswer,
  checkAnswers,
  normalizeAnswer,
  subQuestionDisplayLabel,
} from '@buzzer/shared';
import { roundQuestion, subQuestionLabels } from '../activities/rounds';
import { acceptedSubmission, toMyAnswer } from './answer-views';

/**
 * 判斷一筆提交的結果（003 research R-02 第 3 步，純函式）：不讀時間、不讀檔、不修改輸入。
 * 判斷順序：階段 → 題號在本回合 → 本組已送出 → 答案數量 → 空白 → 字數，第一個不符合的就是拒收原因。
 * 答案的檢查使用 `shared` 的 `checkAnswers`，和畫面的提示是同一份規則（R-07）。
 */

export interface SubmissionInput {
  activity: Activity;
  events: readonly ActivityEvent[];
  /** 取自連線的加入資料。 */
  groupId: string;
  questionNumber: number;
  /** 送出時的原文，依小題順序。 */
  answers: readonly string[];
}

/** 拒收的原因與回覆的 `details`（contracts/realtime.md `student:submit` 的失敗表）。 */
export type Rejection =
  | { reason: 'SUBMISSION_NOT_OPEN' | 'SUBMISSION_CLOSED' | 'ANSWER_EMPTY'; details: null }
  | { reason: 'QUESTION_NOT_IN_ROUND'; details: { questionNumber: number } }
  | { reason: 'ALREADY_SUBMITTED'; details: { answer: MyAnswer } }
  | { reason: 'ANSWER_COUNT_MISMATCH'; details: { expected: number; actual: number } }
  | { reason: 'GROUP_INCOMPLETE'; details: { missing: string[] } }
  | { reason: 'ANSWER_TOO_LONG'; details: { max: number; tooLong: { label: string | null; length: number }[] } };

export interface SubmissionDecision {
  /** 寫進事件紀錄的結果。 */
  outcome: SubmissionOutcome;
  /** 原文與正規化後的答案（FR-016、FR-023），不論接受或拒收都保存。 */
  answers: SubmittedAnswer[];
  /** 拒收時的原因與 `details`；接受時為 `null`。 */
  rejection: Rejection | null;
}

export function decideSubmission(input: SubmissionInput): SubmissionDecision {
  const answers = input.answers.map((raw) => ({ raw, normalized: normalizeAnswer(raw) }));
  const reason = rejectReason(input);
  if (reason === null) return { outcome: { kind: 'accepted' }, answers, rejection: null };
  return { outcome: { kind: 'rejected', reason }, answers, rejection: describeRejection(reason, input) };
}

function rejectReason({ activity, events, groupId, questionNumber, answers }: SubmissionInput): RejectReason | null {
  if (activity.phase === 'preparing') return 'SUBMISSION_NOT_OPEN';
  if (activity.phase === 'ended') return 'SUBMISSION_CLOSED';
  const question = roundQuestion(activity, questionNumber);
  if (question === null) return 'QUESTION_NOT_IN_ROUND';
  if (acceptedSubmission(events, groupId, questionNumber) !== null) return 'ALREADY_SUBMITTED';
  const [problem] = checkAnswers(subQuestionLabels(question), answers).problems;
  if (problem === undefined) return null;
  switch (problem.kind) {
    case 'count-mismatch':
      return 'ANSWER_COUNT_MISMATCH';
    case 'empty':
      return question.type === 'single' ? 'ANSWER_EMPTY' : 'GROUP_INCOMPLETE';
    case 'too-long':
      return 'ANSWER_TOO_LONG';
  }
}

/**
 * 某個拒收原因的 `details`。網路重送時也用它重現第一次的回覆（research R-05）：
 * 題目與小題不會改變，本組被接受的提交也只會有一筆，所以重算的結果和第一次相同。
 */
export function describeRejection(reason: RejectReason, input: SubmissionInput): Rejection {
  const { activity, events, groupId, questionNumber, answers } = input;
  switch (reason) {
    case 'SUBMISSION_NOT_OPEN':
    case 'SUBMISSION_CLOSED':
    case 'ANSWER_EMPTY':
      return { reason, details: null };
    case 'QUESTION_NOT_IN_ROUND':
      return { reason, details: { questionNumber } };
    case 'ALREADY_SUBMITTED': {
      const accepted = acceptedSubmission(events, groupId, questionNumber);
      if (accepted === null) throw new Error(`第 ${questionNumber} 題沒有 ${groupId} 被接受的提交`);
      return { reason, details: { answer: toMyAnswer(accepted) } };
    }
    case 'ANSWER_COUNT_MISMATCH':
    case 'GROUP_INCOMPLETE':
    case 'ANSWER_TOO_LONG': {
      const question = roundQuestion(activity, questionNumber);
      if (question === null) throw new Error(`第 ${questionNumber} 題不在本回合`);
      const { problems } = checkAnswers(subQuestionLabels(question), answers);
      if (reason === 'ANSWER_COUNT_MISMATCH') return { reason, details: { expected: question.subQuestions.length, actual: answers.length } };
      if (reason === 'GROUP_INCOMPLETE') {
        const missing = problems.flatMap((problem) => (problem.kind === 'empty' ? [subQuestionDisplayLabel(problem.label, problem.index)] : []));
        return { reason, details: { missing } };
      }
      // 單題沒有小題標籤，訊息寫「答案目前 n 字」；題組寫小題標籤（沒有標籤時「第 n 小題」）。
      const tooLong = problems.flatMap((problem) =>
        problem.kind === 'too-long'
          ? [{ label: question.type === 'single' ? null : subQuestionDisplayLabel(problem.label, problem.index), length: problem.length }]
          : [],
      );
      return { reason, details: { max: ANSWER_MAX_LENGTH, tooLong } };
    }
  }
}
EOF
npx tsc --noEmit -p server/tsconfig.json 2>&1 | head -20
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Create buzzing service and handlers, wire server　2026-10-23 07:24:57

```bash
cat > server/src/buzzing/buzzing-service.ts <<'EOF'
import { type Activity, type MyAnswer, type SubmissionEvent, type SubmitAnswerRequest, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import type { ActivityService, ActivityState, Decision } from '../activities/activity-service';
import { toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { PresenceTracker } from '../realtime/presence';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { toMyAnswer } from './answer-views';
import { BUZZING_MESSAGES } from './messages';
import { type Rejection, decideSubmission, describeRejection } from './submission-rules';

export interface BuzzingServiceDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  logger: Logger;
}

/** 送出答案的連線：以學生身分加入的活動、組別與分頁代碼（取自連線，不由送出的內容指定）。 */
export interface StudentMember {
  activityId: string;
  groupId: string;
  participantId: string;
}

type SubmitResult = { kind: 'accepted'; answer: MyAnswer; seq: number } | { kind: 'rejected'; rejection: Rejection; seq: number };

/**
 * 作答與題目敘述開關的流程（003 research R-01～R-05、R-09）。保存、記憶體與廣播交給 `ActivityService.transact`，
 * 這裡只決定要寫什麼、送給誰。
 */
export class BuzzingService {
  readonly #deps: BuzzingServiceDeps;

  constructor(deps: BuzzingServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 處理一筆提交（R-02）：重送辨識 → 給序號 → 判斷結果 → 附加事件 → 被接受才廣播給老師與本組。
   * `receivedAt` 由呼叫端在收到事件時取得；這個方法在第一個 `await` 之前就呼叫 `transact`，
   * 所以進入佇列的順序就是伺服器收到的順序（R-03）。被拒收時丟出 `ApiError`。
   */
  async submit(member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Promise<MyAnswer> {
    const { result, state } = await this.#deps.activities.transact(member.activityId, (current) => this.#decideSubmit(current, member, request, receivedAt));
    // log 只記錄活動、組別、題號、序號與結果，不記錄答案內容（憲章原則五）。
    this.#deps.logger.info(
      {
        activityId: member.activityId,
        groupId: member.groupId,
        questionNumber: request.questionNumber,
        seq: result.seq,
        outcome: result.kind === 'accepted' ? 'accepted' : result.rejection.reason,
        events: state.events.length,
      },
      '已處理提交',
    );
    if (result.kind === 'accepted') return result.answer;
    throw rejectionError(result.rejection);
  }

  #decideSubmit(state: ActivityState, member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Decision<SubmitResult> {
    const previous = state.events.find((event): event is SubmissionEvent => event.kind === 'submission' && event.submissionId === request.submissionId);
    if (previous !== undefined) return { change: null, result: replay(state, previous, member) };

    const seq = (state.events.at(-1)?.seq ?? 0) + 1;
    const decision = decideSubmission({
      activity: state.activity,
      events: state.events,
      groupId: member.groupId,
      questionNumber: request.questionNumber,
      answers: request.answers,
    });
    const event: SubmissionEvent = {
      kind: 'submission',
      seq,
      receivedAt: receivedAt.toISOString(),
      submissionId: request.submissionId,
      groupId: member.groupId,
      participantId: member.participantId,
      questionNumber: request.questionNumber,
      answers: decision.answers,
      outcome: decision.outcome,
    };
    if (decision.rejection !== null) {
      // 被拒收的也寫進事件紀錄（FR-016），但沒有人的畫面改變，所以不廣播。
      return { change: { event, broadcast: null }, result: { kind: 'rejected', rejection: decision.rejection, seq } };
    }
    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
  }

  /**
   * 學生頁的「顯示題目敘述」開關（FR-002、R-09）：已結束時不能切換；與目前相同時不寫紀錄、不廣播，
   * 回覆目前的老師版快照；否則加入切換紀錄並廣播給所有人。
   */
  async setQuestionText(activityId: string, show: boolean, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      if (activity.phase === 'ended') throw new ApiError('ACTIVITY_ENDED', BUZZING_MESSAGES.activityEnded.message);
      if (currentShowQuestionText(activity) === show) return { change: null, result: null };
      const next: Activity = {
        ...activity,
        revision: activity.revision + 1,
        questionTextToggles: [
          ...activity.questionTextToggles,
          { show, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: null };
    });
    if (outcome.broadcast !== null) {
      this.#deps.logger.info({ activityId, show, revision: outcome.state.activity.revision }, '題目敘述的顯示已切換');
      return outcome.broadcast.teacher;
    }
    return toTeacherSnapshot(outcome.state, this.#deps.presence.countsFor(outcome.state.activity), this.#deps.clock());
  }
}

/**
 * 網路重送（R-05、FR-010）：回覆與第一次相同的結果，不給新序號、不寫紀錄、不廣播。
 * 提交編號是分頁產生的 16 個隨機位元組，正常情況不會和別組的重複；萬一重複，不回覆別組的答案（R9）。
 */
function replay(state: ActivityState, previous: SubmissionEvent, member: StudentMember): SubmitResult {
  if (previous.groupId !== member.groupId) {
    const text = BUZZING_MESSAGES.submissionIdConflict;
    throw new ApiError('VALIDATION_ERROR', text.message, { hint: text.hint });
  }
  if (previous.outcome.kind === 'accepted') return { kind: 'accepted', answer: toMyAnswer(previous), seq: previous.seq };
  const rejection = describeRejection(previous.outcome.reason, {
    activity: state.activity,
    events: state.events,
    groupId: previous.groupId,
    questionNumber: previous.questionNumber,
    answers: previous.answers.map((answer) => answer.raw),
  });
  return { kind: 'rejected', rejection, seq: previous.seq };
}

/** 拒收的回覆：錯誤代碼、繁體中文訊息、下一步與 `details`（contracts/realtime.md、憲章原則八）。 */
export function rejectionError(rejection: Rejection): ApiError {
  const text = rejectionText(rejection);
  return new ApiError(rejection.reason, text.message, {
    hint: text.hint,
    ...(rejection.details === null ? {} : { details: rejection.details }),
  });
}

function rejectionText(rejection: Rejection): { message: string; hint: string } {
  switch (rejection.reason) {
    case 'SUBMISSION_NOT_OPEN':
      return BUZZING_MESSAGES.submissionNotOpen;
    case 'SUBMISSION_CLOSED':
      return BUZZING_MESSAGES.submissionClosed;
    case 'QUESTION_NOT_IN_ROUND':
      return BUZZING_MESSAGES.questionNotInRound;
    case 'ALREADY_SUBMITTED':
      return BUZZING_MESSAGES.alreadySubmitted;
    case 'ANSWER_COUNT_MISMATCH':
      return BUZZING_MESSAGES.answerCountMismatch;
    case 'ANSWER_EMPTY':
      return BUZZING_MESSAGES.answerEmpty;
    case 'GROUP_INCOMPLETE':
      return BUZZING_MESSAGES.groupIncomplete(rejection.details.missing);
    case 'ANSWER_TOO_LONG':
      return BUZZING_MESSAGES.answerTooLong(rejection.details.tooLong);
  }
}
EOF
cat > server/src/buzzing/buzzing-handlers.ts <<'EOF'
import { SetQuestionTextRequestSchema, SubmitAnswerRequestSchema } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { BuzzingService } from './buzzing-service';
import { BUZZING_MESSAGES } from './messages';

export interface BuzzingHandlerDeps {
  buzzing: BuzzingService;
  clock: () => Date;
}

/** 003 的即時事件（contracts/realtime.md「用戶端 → 伺服器」）：`student:submit` 與 `teacher:set-question-text`。 */
export function createBuzzingHandlers(deps: BuzzingHandlerDeps): ActivityHandlers {
  const { buzzing, clock } = deps;
  return {
    'student:submit': {
      schema: SubmitAnswerRequestSchema,
      handle: (socket, request) => {
        // 只有以學生身分加入某一組的連線可以送出；這種送出不屬於任何一組，不寫進事件紀錄（research R-02 第 2 步）。
        const membership = socket.data.membership;
        if (membership?.role !== 'student') {
          throw new ApiError('NOT_STUDENT', BUZZING_MESSAGES.notStudent.message, { hint: BUZZING_MESSAGES.notStudent.hint });
        }
        // 收到時間在進入佇列前取得；不經過 await 直接呼叫，進入佇列的順序就是收到的順序（research R-03）。
        const receivedAt = clock();
        return buzzing.submit(membership, request, receivedAt).then((answer) => ({ answer }));
      },
    },
    'teacher:set-question-text': {
      schema: SetQuestionTextRequestSchema,
      handle: async (socket, { activityId, show }) => {
        // 角色檢查同 002 的 teacher:change-phase。
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await buzzing.setQuestionText(activityId, show, teacher) };
      },
    },
  };
}
EOF
python3 - <<'EOF'
p='server/src/server.ts'
s=open(p).read()
old="""  registerActivityChannel(io, { logger: deps.logger, ...createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock }) });"""
new="""  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock });
  const buzzing = new BuzzingService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  registerActivityChannel(io, {
    logger: deps.logger,
    handlers: { ...activityHandlers.handlers, ...createBuzzingHandlers({ buzzing, clock: deps.clock }) },
    ...(activityHandlers.onDisconnect === undefined ? {} : { onDisconnect: activityHandlers.onDisconnect }),
  });"""
assert old in s; s=s.replace(old,new)
s=s.replace("import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';","import { createBuzzingHandlers } from './buzzing/buzzing-handlers';\nimport { BuzzingService } from './buzzing/buzzing-service';\nimport { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';")
open(p,'w').write(s)
p='server/src/realtime/activity-channel.ts'
s=open(p).read()
old="""  /** 各 user story 加入的事件處理（US1 `teacher:watch`、US2 `student:*`、US3 `teacher:change-phase`、US5 `screen:watch`）。 */"""
new="""  /**
   * 各子功能的事件處理：002 的 `teacher:watch`、`teacher:change-phase`、`student:join`、`student:leave`、`screen:watch`
   * （`createActivityHandlers`），003 的 `student:submit`、`teacher:set-question-text`（`createBuzzingHandlers`）。
   */"""
assert old in s; s=s.replace(old,new)
old="""    const parsed = entry.schema.safeParse(request);
    if (!parsed.success) {
      respond(toFailure(parsed.error));
      return;
    }"""
new="""    const parsed = entry.schema.safeParse(request);
    if (!parsed.success) {
      // 只記錄事件、連線與活動，不記錄送來的內容（可能含答案，憲章原則五）。
      deps.logger.info({ event, socketId: socket.id, activityId: socket.data.membership?.activityId }, '即時事件的內容格式不正確');
      respond(toFailure(parsed.error));
      return;
    }"""
assert old in s; s=s.replace(old,new)
open(p,'w').write(s)
EOF
grep -n "onDisconnect" server/src/realtime/activity-channel.ts | head -3; npm run -s typecheck 2>&1 | head -20
```

結果：
```
44:  onDisconnect?: (socket: RealtimeSocket) => void;
58:    if (deps.onDisconnect !== undefined) {
59:      const onDisconnect = deps.onDisconnect;
tests/helpers/activity-sample.ts(19,3): error TS2719: Type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 10 more ...; serverTime: string; }' is not assignable to type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 10 more ...; serverTime: string; }'. Two different types with this name exist, but they are unrelated.
  Property 'showQuestionText' is optional in type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 10 more ...; serverTime: string; }' but required in type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 10 more ...; serverTime: string; }'.
tests/student-page.test.tsx(26,3): error TS2322: Type '{ myGroup: { id: string; name: string; }; myAnswers?: { questionNumber: number; answers: string[]; submittedAt: string; 
…（以下省略 1164 字元）
```

### 執行指令：Add new snapshot fields to web fixtures　2026-10-23 07:25:14

```bash
python3 - <<'EOF'
p='web/tests/helpers/activity-sample.ts'
s=open(p).read()
a="    presence: { activityId: ACTIVITY_ID, online: { g1: 0, g2: 0, g3: 0, g4: 0 } },\n    ...overrides,"
assert s.count(a)==1
s=s.replace(a,"    presence: { activityId: ACTIVITY_ID, online: { g1: 0, g2: 0, g3: 0, g4: 0 } },\n    showQuestionText: false,\n    ...overrides,")
open(p,'w').write(s)
p='web/tests/student-page.test.tsx'
s=open(p).read()
a="    myGroup: { id: group.id, name: group.name },\n    ...overrides,"
assert s.count(a)==1
s=s.replace(a,"    myGroup: { id: group.id, name: group.name },\n    myAnswers: [],\n    showQuestionText: false,\n    questionTexts: null,\n    ...overrides,")
open(p,'w').write(s)
EOF
npm run -s typecheck 2>&1 | head -20
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/submission-rules.test.ts`　2026-10-23 07:25:54

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/submission-rules.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/answer-views.test.ts`　2026-10-23 07:26:05

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/answer-views.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the new buzzing unit tests　2026-10-23 07:26:05

```bash
npx vitest run --project server server/tests/unit/buzzing 2>&1 | tail -30
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  2 passed (2)
      Tests  27 passed (27)
   Start at  07:26:08
   Duration  476ms (transform 51%, import 41%, tests 6%, worker 1%)
```

### 執行指令：Check logger factory and how tests capture logs　2026-10-23 07:26:11

```bash
cat server/src/logger.ts | head -40; grep -n "destination\|stream\|write" server/tests/unit/logger.test.ts | head
```

結果：
```
import { type DestinationStream, type LevelWithSilent, type Logger, pino } from 'pino';

export type { Logger };

/**
 * 一律遮蔽的欄位（research R-17、憲章原則五）。pino 的 `*` 只代表一層，所以最上層的金鑰欄位另外列出。
 * 原則上不要把金鑰檔或請求標頭整個寫進 log；這裡是最後一道防線。
 */
export const LOG_REDACT_PATHS = [
  'private_key',
  'client_secret',
  '*.private_key',
  '*.client_secret',
  'credentials',
  'req.headers.authorization',
  'req.headers.cookie',
  // 002：老師 PIN 與老師憑證（002 research R-01）
  'pin',
  '*.pin',
  'teacherToken',
  '*.teacherToken',
];

/** 建立 pino logger，輸出 JSON 到標準輸出；測試可以傳入自己的輸出目標。 */
export function createLogger(level: LevelWithSilent, destination?: DestinationStream): Logger {
  const options = { level, redact: { paths: LOG_REDACT_PATHS, censor: '[已遮蔽]' } };
  return destination === undefined ? pino(options) : pino(options, destination);
}
7:    write(chunk: string) {
57:    const logger = createLogger('warn', { write: (chunk: string) => void lines.push(chunk) });
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/buzzing-service.test.ts`　2026-10-23 07:26:37

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/buzzing-service.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Finish buzzing service tests and run them　2026-10-23 07:26:54

```bash
python3 - <<'EOF'
p='server/tests/unit/buzzing/buzzing-service.test.ts'
s=open(p).read()
start=s.index("    it('第一次被拒收時，重送回覆同樣的錯誤與 details'")
s=s[:start]+'''    it('第一次被拒收時，重送回覆同樣的錯誤與 details，事件紀錄只有一筆', async () => {
      const { submit, repository } = await setup();
      const id = 'c'.repeat(32);
      const first = await caught(submit(2, ['演算法', ''], id));
      const again = await caught(submit(2, ['演算法', '堆疊'], id));
      expect(again.toBody()).toEqual(first.toBody());
      expect(repository.appends).toHaveLength(1);
    });

    it('第一次是「本組已送出」時，重送回覆同一份被接受的答案', async () => {
      const { submit } = await setup();
      await submit(3, ['0']);
      const id = 'd'.repeat(32);
      const first = await caught(submit(3, ['1'], id));
      expect((await caught(submit(3, ['1'], id))).toBody()).toEqual(first.toBody());
    });

    it('別組送來同一個提交編號：回覆 VALIDATION_ERROR，不回覆別組的答案、不寫紀錄', async () => {
      const { submit, repository } = await setup();
      const id = 'e'.repeat(32);
      await submit(3, ['0'], id);
      const error = await caught(submit(3, ['0'], id, { ...MEMBER, groupId: 'g2' }));
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(error.toBody())).not.toContain('"0"');
      expect(repository.appends).toHaveLength(1);
    });
  });

  it('log 只記錄活動、組別、題號、序號與結果，不含答案內容（憲章原則五）', async () => {
    const { submit, lines } = await setup();
    const secretAnswer = '這是不能寫進紀錄的答案';
    await submit(3, [secretAnswer]);
    await caught(submit(1, [secretAnswer, '']));
    await caught(submit(4, [`${secretAnswer}${'字'.repeat(200)}`]));
    const text = lines.join('');
    expect(text).not.toContain(secretAnswer);
    const records = lines.map((line) => JSON.parse(line) as Record<string, unknown>).filter((record) => record.msg === '已處理提交');
    expect(records.map((record) => [record.groupId, record.questionNumber, record.seq, record.outcome])).toEqual([
      ['g1', 3, 1, 'accepted'],
      ['g1', 1, 2, 'GROUP_INCOMPLETE'],
      ['g1', 4, 3, 'ANSWER_TOO_LONG'],
    ]);
  });
});

describe('BuzzingService.setQuestionText（FR-002、research R-09）', () => {
  it('準備中與搶答中：加入切換紀錄、revision + 1、廣播給所有人、回傳老師版快照', async () => {
    for (const phase of ['preparing', 'running'] as const) {
      const { buzzing, activities, broadcaster, repository } = await setup(activityInPhase(phase));
      const before = activities.getById(SAMPLE_ACTIVITY_ID)!;
      const snapshot = await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, true, TEACHER);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.showQuestionText).toBe(true);
      const after = activities.getById(SAMPLE_ACTIVITY_ID)!;
      expect(after.revision).toBe(before.revision + 1);
      expect(after.questionTextToggles).toEqual([{ show: true, at: '2026-11-03T06:08:00.000Z', by: SAMPLE_TEACHER_BY }]);
      expect(repository.saves).toHaveLength(1);
      expect(broadcaster.records.map((record) => record.audience)).toEqual(['everyone']);

      await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, false, TEACHER);
      expect(activities.getById(SAMPLE_ACTIVITY_ID)?.questionTextToggles.map((toggle) => toggle.show)).toEqual([true, false]);
    }
  });

  it('與目前相同時不保存、不廣播，回覆目前的老師版快照', async () => {
    const { buzzing, broadcaster, repository } = await setup();
    const snapshot = await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, false, TEACHER);
    expect(snapshot.showQuestionText).toBe(false);
    expect(snapshot.revision).toBe(2);
    expect(repository.saves).toEqual([]);
    expect(broadcaster.records).toEqual([]);
  });

  it('已結束時回覆 ACTIVITY_ENDED', async () => {
    const { buzzing, repository } = await setup(activityInPhase('ended'));
    const error = await caught(buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, true, TEACHER));
    expect(error.toBody()).toEqual({ error: { code: 'ACTIVITY_ENDED', message: '活動已結束，不能再切換。' } });
    expect(repository.saves).toEqual([]);
  });

  it('不存在的活動回覆 ACTIVITY_NOT_FOUND', async () => {
    const { buzzing } = await setup();
    expect((await caught(buzzing.setQuestionText('00000000-0000-4000-8000-00000000ffff', true, TEACHER))).code).toBe('ACTIVITY_NOT_FOUND');
  });
});
'''
s=s.replace("import { ApiError } from '../../../src/http/api-error';\n","import type { ApiError } from '../../../src/http/api-error';\n")
open(p,'w').write(s)
EOF
npx vitest run --project server server/tests/unit/buzzing 2>&1 | tail -30
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  3 passed (3)
      Tests  42 passed (42)
   Start at  07:26:57
   Duration  668ms (import 43%, transform 38%, tests 17%, worker 2%)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-submit.test.ts`　2026-10-23 07:27:20

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-submit.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-question-text.test.ts`　2026-10-23 07:27:33

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-question-text.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the new integration tests　2026-10-23 07:27:34

```bash
timeout 300 npx vitest run --project server server/tests/integration/buzzing-submit.test.ts server/tests/integration/buzzing-question-text.test.ts 2>&1 | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  07:27:37
   Duration  2.06s (tests 46%, import 34%, transform 20%)
```

### 執行指令：Inspect shared realtime tests　2026-10-23 07:27:42

```bash
grep -n "describe(\|it(" shared/tests/unit/realtime.test.ts | head -40; grep -n "function studentSnapshot\|studentSnapshot = \|const student" -A20 shared/tests/unit/realtime.test.ts | head -40
```

結果：
```
32:describe('即時事件 schema（002 contracts/realtime.md）', () => {
33:  it('學生版快照只允許公開資訊與自己的組別（strict，R-05）', () => {
43:  it('大螢幕版只允許公開資訊（strict，FR-028）', () => {
49:  it('老師版另外有題目敘述、切換紀錄與線上人數', () => {
61:  it('切換階段只接受前進到搶答中或已結束', () => {
66:  it('分頁代碼必須是 32 個小寫十六進位字元', () => {
75:  it('失敗的回覆和 HTTP 錯誤格式相同', () => {
81:describe('002 的 HTTP API schema（contracts/http-api.md）', () => {
82:  it('新增的錯誤代碼與 HTTP 狀態', () => {
98:  it('PIN 去除前後空白後 1～64 字', () => {
104:  it('建立活動：groups 最多 50 個，名稱可省略', () => {
109:  it('學生查詢活動的回應只有公開資訊（strict）', () => {
116:describe('003 的快照擴充與錯誤代碼（003 data-model、contracts/realtime.md）', () => {
117:  it('回合題目的小題標籤數量必須等於小題數', () => {
124:  it('本組的作答狀態沒有序號、順位與成功與否（FR-020）', () => {
132:  it('新增的 10 個錯誤代碼與 HTTP 狀態', () => {
```

### 執行指令：Read shared realtime test fixtures　2026-10-23 07:27:44

```bash
sed -n 1,60p shared/tests/unit/realtime.test.ts; sed -n 116,150p shared/tests/unit/realtime.test.ts
```

結果：
```
import { describe, expect, it } from 'vitest';
import {
  API_ERROR_STATUS,
  AckFailureSchema,
  ChangePhaseRequestSchema,
  MyAnswerSchema,
  CreateActivityRequestSchema,
  RoundQuestionViewSchema,
  ScreenSnapshotSchema,
  StudentActivityResponseSchema,
  StudentIdentitySchema,
  StudentJoinRequestSchema,
  StudentSnapshotSchema,
  TeacherSessionRequestSchema,
  TeacherSnapshotSchema,
} from '../../src';

const publicInfo = {
  activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
  code: 'K7M2QX',
  name: '計算機概論學習單',
  phase: 'preparing',
  groups: [
    { id: 'g1', order: 1, name: '第 1 組' },
    { id: 'g2', order: 2, name: '第 2 組' },
  ],
  round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] }] },
  revision: 1,
  serverTime: '2026-11-03T06:00:00.000Z',
} as const;

describe('即時事件 schema（002 contracts/realtime.md）', () => {
  it('學生版快照只允許公開資訊與自己的組別（strict，R-05）', () => {
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' } };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, presence: { activityId: 'a', online: {} } }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, otherGroups: [] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myGroup: { id: 'g1', name: '第 1 組', answers: [] } }).success).toBe(false);
    const withDescription = { ...snapshot,
…（以下省略 2603 字元）
```

### 執行指令：Add T027 snapshot and schema tests and run them　2026-10-23 07:28:04

```bash
python3 - <<'EOF'
p='shared/tests/unit/realtime.test.ts'
s=open(p).read()
a="    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' } };\n    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);"
b="    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [], showQuestionText: false, questionTexts: null };\n    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);"
assert s.count(a)==1; s=s.replace(a,b)
a="      presence: { activityId: publicInfo.activityId, online: { g1: 2, g2: 0 } },\n    };\n    expect(TeacherSnapshotSchema.safeParse(snapshot).success).toBe(true);"
b="      presence: { activityId: publicInfo.activityId, online: { g1: 2, g2: 0 } },\n      showQuestionText: false,\n    };\n    expect(TeacherSnapshotSchema.safeParse(snapshot).success).toBe(true);"
assert s.count(a)==1; s=s.replace(a,b)
a="  it('新增的 10 個錯誤代碼與 HTTP 狀態', () => {"
b='''  it('學生版有本組的作答狀態與題目敘述；多出答案、序號、順位、成功組或矩陣時失敗（FR-020、R9）', () => {
    const answer = { questionNumber: 1, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' };
    const texts = [{ number: 1, description: '題組', subQuestions: ['第一小題', null] }];
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [answer], showQuestionText: true, questionTexts: texts };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    for (const key of ['answers', 'seq', 'position', 'winnerGroupId', 'entries']) {
      expect(StudentSnapshotSchema.safeParse({ ...snapshot, [key]: [] }).success).toBe(false);
    }
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myAnswers: [{ ...answer, seq: 1 }] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, questionTexts: [{ ...texts[0], answer: 'CPU' }] }).success).toBe(false);
    const { myAnswers: _omitted, ...withoutAnswers } = snapshot;
    expect(StudentSnapshotSchema.safeParse(withoutAnswers).success).toBe(false);
  });

  it('新增的 10 個錯誤代碼與 HTTP 狀態', () => {'''
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='server/tests/unit/activities/snapshots.test.ts'
s=open(p).read()
a="      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'myGroup', 'name', 'phase', 'revision', 'round', 'serverTime']);"
b="      expect(Object.keys(snapshot).sort()).toEqual([\n        'activityId', 'code', 'groups', 'myAnswers', 'myGroup', 'name', 'phase', 'questionTexts', 'revision', 'round', 'serverTime', 'showQuestionText',\n      ]);"
assert s.count(a)==1; s=s.replace(a,b)
# append student fields describe before final
assert s.endswith("  });\n});\n")
s=s[:-len("});\n")]
s+='''
  describe('學生版的作答欄位（003 data-model「快照的修改」）', () => {
    const running = activityInPhase('running');
    const events = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3, answers: [' 0 '] }),
      submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 4, answers: ['IP'] }),
      submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 4, answers: [''], outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }),
    ];
    const shown = { ...running, revision: 3, questionTextToggles: [{ show: true, at: '2026-11-03T06:06:00.000Z', by: SAMPLE_TEACHER_BY }] };

    it('myAnswers 只有本組被接受的提交；以 strict schema 解析通過', () => {
      const snapshot = toStudentSnapshot(stateOf(running, events), 'g1', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.myAnswers).toEqual([{ questionNumber: 3, answers: ['0'], submittedAt: events[0]!.receivedAt }]);
      expect(JSON.stringify(snapshot)).not.toContain('IP');
      expect(toStudentSnapshot(stateOf(running, events), 'g3', SERVER_TIME).myAnswers).toEqual([]);
    });

    it('開關關閉時 questionTexts 為 null；打開時有每題的敘述', () => {
      expect(toStudentSnapshot(stateOf(running), 'g1', SERVER_TIME)).toMatchObject({ showQuestionText: false, questionTexts: null });
      const snapshot = toStudentSnapshot(stateOf(shown), 'g1', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.showQuestionText).toBe(true);
      expect(snapshot.questionTexts?.map((text) => text.number)).toEqual([1, 2, 3, 4]);
      expect(snapshot.questionTexts?.[2]?.description).toBe(t2QuestionSet().questions[2]?.description);
    });

    it('老師版有 showQuestionText', () => {
      expect(toTeacherSnapshot(stateOf(running), emptyPresence(running), SERVER_TIME).showQuestionText).toBe(false);
      expect(toTeacherSnapshot(stateOf(shown), emptyPresence(shown), SERVER_TIME).showQuestionText).toBe(true);
    });

    it('大螢幕版不受開關與作答影響', () => {
      const snapshot = toScreenSnapshot(stateOf(shown, events), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(JSON.stringify(snapshot)).not.toContain('description');
    });
  });
});
'''
open(p,'w').write(s)
EOF
npx vitest run --project shared --project server shared/tests/unit/realtime.test.ts server/tests/unit/activities/snapshots.test.ts 2>&1 | tail -20
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  2 passed (2)
      Tests  32 passed (32)
   Start at  07:28:07
   Duration  467ms (transform 54%, import 35%, tests 9%, worker 1%)
```

### 執行指令：Typecheck and run the full suite　2026-10-23 07:28:10

```bash
npm run -s typecheck 2>&1 | head; timeout 500 npx vitest run 2>&1 | grep -E "✗|FAIL|×|Test Files|Tests " | head -30
```

結果：
```
Test Files  77 passed (77)
      Tests  829 passed (829)
```

### 執行指令：Document id conflict and mark server US1 tasks　2026-10-23 07:28:54

```bash
python3 - <<'EOF'
p='specs/003-buzzing/contracts/realtime.md'
s=open(p).read()
a="""- 重送：`submissionId` 已出現過時，不論內容為何，回覆與第一次相同的結果（接受或同一個錯誤），不給新序號、不寫紀錄、不廣播
  （FR-010）。"""
b="""- 重送：`submissionId` 已出現過時，不論內容為何，回覆與第一次相同的結果（接受或同一個錯誤），不給新序號、不寫紀錄、不廣播
  （FR-010）。編號已被**其他組**使用時（編號是 16 個隨機位元組，正常情況不會發生）回覆 `VALIDATION_ERROR`
  （「這次送出的編號重複。」），不回覆別組的答案、不寫紀錄（R9）。"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
p='specs/003-buzzing/tasks.md'
s=open(p).read()
a="`decideSubmission({ activity, events, groupId, questionNumber, answers })` 回傳 `{ outcome, answers: SubmittedAnswer[], details }`"
b="`decideSubmission({ activity, events, groupId, questionNumber, answers })` 回傳 `{ outcome, answers: SubmittedAnswer[], rejection }`（`rejection` 為 `{ reason, details }`，接受時為 `null`）"
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
EOF
for t in 22 23 24 25 26 27 32 33 34 35 36 37; do sed -i "s/^- \[ \] T0$t /- [X] T0$t /" specs/003-buzzing/tasks.md; done; grep -c "^- \[X\]" specs/003-buzzing/tasks.md
```

結果：
```
33
[This command modified 2 files you've previously read: specs/003-buzzing/tasks.md, specs/003-buzzing/contracts/realtime.md. Call Read before editing.]
```

### 進度清單　2026-10-23 07:28:59

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号（已推送）
✱ US1 学生作答（MVP）：✓ 伺服器端判断规则、送出与题目叙述开关的即时事件（829 个测试通过）✱ 学生作答卡片、老师开关
○ US2～US6：判定先后、老师矩阵、看不到别组、依阶段收件、重新启动后保留
○ 收尾：人工测试纪录、追踪表、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### 執行指令：Commit and push US1 server side　2026-10-23 07:29:05

```bash
npm run -s check:secrets 2>&1 | tail -1 && git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(003): US1 伺服器端（判斷提交、送出與題目敘述開關的即時事件）

- server/src/buzzing/：submission-rules（依固定順序判斷接受或拒收）、
  answer-views（本組作答狀態與題目敘述，學生只看得到 toMyAnswer 的內容）、
  buzzing-service（重送辨識、序號、寫入事件紀錄、被接受才廣播給老師與本組；
  題目敘述開關）、buzzing-handlers（student:submit、teacher:set-question-text）、messages
- 快照：學生版加入 myAnswers、showQuestionText、questionTexts；老師版加入 showQuestionText；
  回合題目整理到 activities/rounds.ts
- 即時通道：內容格式不正確時只記錄事件與連線，不記錄內容
- contracts：提交編號被其他組使用時回覆 VALIDATION_ERROR
- 測試：判斷規則、作答狀態、服務、送出與開關的整合測試（829 個測試通過）

tasks T022～T027、T032～T037。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v moved | grep -v "new location" ; git log --oneline -1
```

結果：
```
已檢查 400 個檔案，沒有發現機敏資料。
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
799c7af feat(003): US1 伺服器端（判斷提交、送出與題目敘述開關的即時事件）
```

### 執行指令：List web sources and read student view　2026-10-23 07:29:12

```bash
ls web/src web/src/pages/student web/src/pages/teacher web/src/realtime web/src/components 2>/dev/null; cat web/src/pages/student/StudentPhaseView.tsx web/src/pages/student/messages.ts
```

結果：
```
web/src:
App.tsx
api
components
format.ts
main.tsx
pages
realtime
session
styles.css

web/src/components:
ConfirmDialog.tsx
ConnectionBanner.tsx
ErrorMessage.tsx
Layout.tsx
Notice.tsx
PhaseBadge.tsx
styles.ts

web/src/pages/student:
GroupPicker.tsx
JoinForm.tsx
StudentPage.tsx
StudentPhaseView.tsx
messages.ts

web/src/pages/teacher:
ActivitiesPage.tsx
ActivityControlPage.tsx
ActivityCreatePage.tsx
ImportPage.tsx
ImportPreview.tsx
PhaseControls.tsx
QuestionSetsPage.tsx
TeacherGate.tsx
TeacherHomePage.tsx
messages.ts

web/src/realtime:
socket.ts
useActivityChannel.ts
import type { RoundQuestionView, StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；003 在每題的作答區加入作答，004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave }: { snapshot: StudentSnapshot; onLeave: () => void }) {
  const questions = snapshot.round.questions;
  const text = {
    preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESSAGES.waitingHint },
    running: { title: STUDENT_MESSAGES.running, hint: STUDENT_MESSAGES.runningHint(questions.length) },
    ended: { title: STUDENT_MESSAGES.ended, hint: STUDENT_MESSAGES.endedHint },
  }[snapshot.phase];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 
…（以下省略 1924 字元）
```

### 執行指令：Read student page and channel hook　2026-10-23 07:29:14

```bash
cat web/src/pages/student/StudentPage.tsx web/src/realtime/useActivityChannel.ts web/src/realtime/socket.ts
```

結果：
```
import type { StudentActivityResponse, StudentIdentity } from '@buzzer/shared';
import { useState } from 'react';
import { getStudentActivity } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { type ChannelError, useActivityChannel } from '../../realtime/useActivityChannel';
import { newRandomId } from '../../session/random-id';
import { clearStudentIdentity, readStudentIdentity, writeStudentIdentity } from '../../session/tab-storage';
import { GroupPicker } from './GroupPicker';
import { JoinForm } from './JoinForm';
import { StudentPhaseView } from './StudentPhaseView';
import { STUDENT_MESSAGES } from './messages';

type Step = { kind: 'enter-code'; error: DisplayError | null } | { kind: 'pick-group'; activity: StudentActivityResponse } | { kind: 'joined'; identity: StudentIdentity };

/**
 * 學生頁面（User Story 2）：輸入代碼 → 選組 → 依階段顯示。身分保存在這個分頁（R-02），
 * 重新整理或重新連線後直接以原本的組別重新加入（FR-025、FR-026）；活動或組別已不存在時清掉身分、回到輸入代碼。
 */
export function StudentPage() {
  const [step, setStep] = useState<Step>(() => {
    const identity = readStudentIdentity();
    return identity === null ? { kind: 'enter-code', error: null } : { kind: 'joined', identity };
  });
  const [busy, setBusy] = useState(false);

  async function lookUp(code: string) {
    setBusy(true);
    try {
  
…（以下省略 8528 字元）
```

### 執行指令：Read fake socket, ErrorMessage, styles, format　2026-10-23 07:29:15

```bash
cat web/tests/helpers/fake-socket.ts web/src/components/ErrorMessage.tsx web/src/components/styles.ts web/src/format.ts; sed -n 1,80p web/tests/use-activity-channel.test.tsx
```

結果：
```
import type { ActivitySocket, ClientSocket } from '../../src/realtime/socket';

type Listener = (...args: unknown[]) => void;

/** 假的即時連線：測試直接觸發 connect、disconnect 與伺服器廣播。 */
export class FakeSocket {
  connected = false;
  closed = false;
  readonly auth: { teacherToken: string } | undefined;
  /** 頁面以 `timeout().emitWithAck()` 送出的事件，依送出順序。 */
  readonly emitted: { event: string; payload: unknown }[] = [];
  /** 決定伺服器如何回覆；預設永遠不回覆。 */
  respond: (event: string, payload: unknown) => Promise<unknown> = () => new Promise(() => undefined);
  readonly #listeners = new Map<string, Set<Listener>>();

  constructor(auth?: { teacherToken: string }) {
    this.auth = auth;
  }

  on(event: string, listener: Listener): this {
    const set = this.#listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.#listeners.set(event, set);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.#listeners.get(event)?.delete(listener);
    return this;
  }

  /** 模擬伺服器送來的事件或連線狀態事件。 */
  fire(event: string, ...args: unknown[]): void {
    if (event === 'connect') this.connected = true;
    if (event === 'disconnect') this.connected = false;
    for (const listener of [...(this.#listeners.get(event) ?? [])]) listener(...args);
  }

  timeout(_ms: number) {
    return {
      emitWithAck: (event: string, payload: unknown) => {
        this.emitted.push({ event, payload });
        return this.respond(event, payload);
      },
    };
  }

  listenerCount(ev
…（以下省略 6336 字元）
```

### 執行指令：Find time formatting and read control page　2026-10-23 07:29:47

```bash
grep -rn "Asia/Taipei\|hour12\|formatTime" web/src | head; cat web/src/pages/teacher/ActivityControlPage.tsx | sed -n 1,200p
```

結果：
```
import { type ActivitySummary, ActivitySummarySchema, type Presence, type TeacherSnapshot } from '@buzzer/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { PhaseControls } from './PhaseControls';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016、FR-020、FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段與切換按鈕、各組線上人數與題號。
 */
export function ActivityControlPage() {
  const { activityId = '' } = useParams();
  const created = readC
…（以下省略 4488 字元）
```

### 執行指令：Read PhaseControls and teacher messages　2026-10-23 07:29:49

```bash
cat web/src/pages/teacher/PhaseControls.tsx; sed -n 1,200p web/src/pages/teacher/messages.ts | grep -n "ACTIVITY_PAGE_MESSAGES\|PHASE" | head; ls web/tests
```

結果：
```
import { PHASE_LABELS, type Phase, type TeacherSnapshot, formatTaipeiMinute } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { dangerButton, primaryButton } from '../../components/styles';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

type Target = 'running' | 'ended';

/** 每個階段的下一個階段；順序固定，已結束之後沒有下一個（FR-020）。 */
const NEXT: Record<Phase, Target | null> = { preparing: 'running', running: 'ended', ended: null };

const bigButton = 'px-8 py-3 text-xl';

/**
 * 階段與切換（FR-020、FR-021）：目前階段、「開始」「結束」兩個按鈕與每次切換的時間。
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `teacher:change-phase`。成功時新的快照由廣播送來
 * （伺服器先廣播再回覆），這裡只處理失敗與沒有回應。
 */
export function PhaseControls({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  const next = NEXT[snapshot.phase];
  const ready = connected && socket !== null && !sending;

  async function change(to: Target) {
    setConfirming(null);
    if (socket === null) return;
    s
…（以下省略 2752 字元）
```

### 執行指令：Find Taipei time helpers and teacher messages　2026-10-23 07:29:51

```bash
grep -rn "export function formatTaipei" -A10 shared/src | head -30; sed -n 25,80p web/src/pages/teacher/messages.ts
```

結果：
```
shared/src/taipei-time.ts:21:export function formatTaipeiMinute(date: Date): string {
shared/src/taipei-time.ts-22-  const parts = taipeiParts(date);
shared/src/taipei-time.ts-23-  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
shared/src/taipei-time.ts-24-}
shared/src/taipei-time.ts-25-
shared/src/taipei-time.ts-26-/** `HH:mm`，例如 14:30。 */
shared/src/taipei-time.ts:27:export function formatTaipeiTime(date: Date): string {
shared/src/taipei-time.ts-28-  const parts = taipeiParts(date);
shared/src/taipei-time.ts-29-  return `${parts.hour}:${parts.minute}`;
shared/src/taipei-time.ts-30-}
export const ACTIVITY_PAGE_MESSAGES = {
  noQuestionSets: '還沒有題目集。請先匯入學習單，建立題目集。',
  created: (code: string) => `已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`,
  connecting: '正在取得活動狀態…',
  codeHint: '學生在首頁選「學生」，輸入這個代碼並選擇組別。',
  presenceNote: '線上人數是開著學生頁面的分頁數；同一位學生開多個分頁會分別計算。',
  /** 切換階段前的確認（FR-021）：說明切換到哪個階段、會發生什麼事與不能復原。 */
  phaseConfirm: {
    running: { title: '要切換到「搶答中」嗎？', body: '開始搶答後，學生就可以作答，不能回到準備中。' },
    ended: { title: '要切換到「已結束」嗎？', body: '結束後所有作答都不再接受，不能重新開始。' },
  },
  irreversible: '切換後不能復原。',
  phaseOffline: '連線恢復後才能切換階段。',
  phaseNoResponse: {
    message: '沒有收到伺服器的回應，不確定階段是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會自動顯示目前的階段，再決定要不要重按。',
  },
};
```

### 執行指令：Read the Taipei time helpers　2026-10-23 07:29:53

```bash
cat shared/src/taipei-time.ts | sed -n 1,20p
```

結果：
```
/**
 * 台北時間的顯示格式（R-22）。課堂在台灣，伺服器與瀏覽器的時區設定可能不同，
 * 所以畫面與預設名稱一律指定 Asia/Taipei，不依賴執行環境的時區。
 */

const TAIPEI_MINUTE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function taipeiParts(date: Date): Record<string, string> {
  return Object.fromEntries(TAIPEI_MINUTE.formatToParts(date).map((part) => [part.type, part.value]));
}

/** `YYYY-MM-DD HH:mm`，例如 2026-10-22 14:00。 */
```

### 執行指令：Locate the Taipei time tests　2026-10-23 07:29:56

```bash
ls shared/tests/unit | grep -i taipei; grep -n "formatTaipeiTime" -B2 -A6 shared/tests/unit/taipei-time.test.ts | head -20
```

結果：
```
taipei-time.test.ts
1-import { describe, expect, it } from 'vitest';
2:import { formatTaipeiMinute, formatTaipeiTime } from '../../src/taipei-time';
3-
4-describe('台北時間', () => {
5-  it('UTC 06:00 是台北 14:00', () => {
6-    const date = new Date('2026-10-22T06:00:00.000Z');
7-    expect(formatTaipeiMinute(date)).toBe('2026-10-22 14:00');
8:    expect(formatTaipeiTime(date)).toBe('14:00');
9-  });
10-
11-  it('跨日：UTC 16:30 已是台北隔天 00:30（不是 24:30）', () => {
12-    const date = new Date('2026-10-22T16:30:00.000Z');
13-    expect(formatTaipeiMinute(date)).toBe('2026-10-23 00:30');
14:    expect(formatTaipeiTime(date)).toBe('00:30');
15-  });
16-
17-  it('秒數直接捨去', () => {
18-    expect(formatTaipeiMinute(new Date('2026-12-31T15:59:59.999Z'))).toBe('2026-12-31 23:59');
19-  });
20-});
```

### 執行指令：Add a seconds formatter for Taipei time　2026-10-23 07:30:01

```bash
python3 - <<'EOF'
p='shared/src/taipei-time.ts'
s=open(p).read()
s=s.replace("""  minute: '2-digit',
  hourCycle: 'h23',
});
""","""  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
""",1)
s+='''
/** `HH:mm:ss`，例如 14:07:01（003 學生頁的送出時間）。 */
export function formatTaipeiSeconds(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}:${parts.second}`;
}
'''
open(p,'w').write(s)
p='shared/tests/unit/taipei-time.test.ts'
s=open(p).read()
s=s.replace("import { formatTaipeiMinute, formatTaipeiTime } from '../../src/taipei-time';","import { formatTaipeiMinute, formatTaipeiSeconds, formatTaipeiTime } from '../../src/taipei-time';")
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  it('HH:mm:ss 含秒數（003 送出時間）', () => {
    expect(formatTaipeiSeconds(new Date('2026-11-03T06:07:01.120Z'))).toBe('14:07:01');
    expect(formatTaipeiSeconds(new Date('2026-12-31T15:59:59.999Z'))).toBe('23:59:59');
  });
});
'''
open(p,'w').write(s)
EOF
grep -n "taipei" shared/src/index.ts; npx vitest run --project shared shared/tests/unit/taipei-time.test.ts 2>&1 | tail -4
```

結果：
```
8:export * from './taipei-time';
      Tests  4 passed (4)
   Start at  07:30:05
   Duration  319ms (transform 52%, import 34%, tests 7%, worker 6%)
```

### 執行指令：Read control page test setup　2026-10-23 07:30:44

```bash
sed -n 1,80p web/tests/activity-control-page.test.tsx; sed -n 1,25p web/src/pages/teacher/messages.ts
```

結果：
```
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeacherSnapshot } from '@buzzer/shared';
import { App } from '../src/App';
import { readTeacherToken } from '../src/session/tab-storage';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

async function openControlPage(respond: FakeSocket['respond']): Promise<FakeSocket> {
  stubTeacherFetch(() => ({ status: 404 }));
  render(
    <MemoryRouter initialEntries={[`/teacher/activities/${ACTIVITY_ID}`]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByText('正在取得活動狀態…');
  // 文字出現時，建立連線的 effect 不一定已經執行（老師身分確認完才顯示這一頁），等到連線建立。
  const socket = await waitFor(() => {
    const created = factory.sockets.at(-1);
    if (created === undefined) throw new Error('應該建立連線');
    return created;
  });
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  retu
…（以下省略 3163 字元）
```

### 執行指令：Read rest of control page tests　2026-10-23 07:30:44

```bash
sed -n 80,200p web/tests/activity-control-page.test.tsx
```

結果：
```
const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot({ presence: { activityId: ACTIVITY_ID, online: { g1: 1, g2: 0, g3: 0, g4: 0 } } }) }));
    const list = await screen.findByRole('list', { name: '各組線上人數' });
    expect(list.textContent).toContain('第 1 組線上 1 個頁面');
    act(() => {
      socket.fire('teacher:presence', { activityId: ACTIVITY_ID, online: { g1: 2, g2: 1, g3: 0, g4: 0 } });
    });
    expect(list.textContent).toContain('第 1 組線上 2 個頁面');
    expect(list.textContent).toContain('第 2 組線上 1 個頁面');
    expect(screen.getByText(/同一位學生開多個分頁會分別計算/)).toBeTruthy();
  });
});

describe('ActivityControlPage 階段切換（FR-020、FR-021、User Story 3）', () => {
  type Respond = FakeSocket['respond'];
  /** teacher:watch 回覆指定的快照，teacher:change-phase 交給 `onChange`。 */
  const server =
    (snapshot: TeacherSnapshot, onChange: Respond = async () => ({ ok: true, snapshot })): Respond =>
    async (event, payload) =>
      event === 'teacher:watch' ? { ok: true, snapshot } : onChange(event, payload);

  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  const changeRequests = (socket: FakeSocket) => socket.emitted.filter((item) => item.event === 'teacher:change-phase');

  it('準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    await screen.findByRole('button', { name: '開始' });
    expect([button('開始').disabled, button('結束').disabled]).toEqual(
…（以下省略 4447 字元）
```

### 執行指令：Add answer card messages for students　2026-10-23 07:30:53

```bash
python3 - <<'EOF'
p='web/src/pages/student/messages.ts'
s=open(p).read()
s=s.replace("""/** 學生頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const STUDENT_MESSAGES = {""","""import { ANSWER_MAX_LENGTH } from '@buzzer/shared';

/** 學生頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const STUDENT_MESSAGES = {""")
s=s.replace("""  runningHint: (count: number) => `本回合共 ${count} 題。`,
  answerComingSoon: '作答功能即將開放',
""","""  runningHint: (count: number) => `本回合共 ${count} 題。每題填好後按「送出」，同組的其他頁面也會看到。`,
""")
s=s.rstrip()
assert s.endswith("};")
s=s[:-2]+"""};

/** 作答卡片的文字（003 FR-003～FR-011；畫面的檢查只是提示，伺服器的判斷是最後一道）。 */
export const ANSWER_MESSAGES = {
  submit: '送出',
  sending: '送出中…',
  noEdit: '送出後不能修改',
  singleLabel: '答案',
  charCount: (count: number) => `已輸入 ${count} / ${ANSWER_MAX_LENGTH} 字`,
  /** 題組有小題還沒填，例如「（2）還沒填」。 */
  missing: (labels: readonly string[]) => `${labels.join('、')}還沒填`,
  /** 超過字數；單題沒有小題標籤，寫「答案目前 201 字」。 */
  tooLong: (label: string | null, count: number) => `${label ?? '答案'}目前 ${count} 字，最多 ${ANSWER_MAX_LENGTH} 字`,
  offline: '連線中斷，恢復後再送出',
  noResponse: '沒有收到回應，請再按一次送出',
  submitted: '已送出',
  submittedAt: (time: string) => `送出時間 ${time}`,
  questionText: '題目敘述',
};
"""
open(p,'w').write(s)
EOF
grep -rn "answerComingSoon\|作答功能即將開放\|本回合共" web/src web/tests e2e | head
```

結果：
```
web/src/pages/screen/messages.ts:12:  questionCount: (count: number) => `本回合共 ${count} 題`,
web/src/pages/student/StudentPhaseView.tsx:49:          <p className="mt-2 rounded border-2 border-dashed border-slate-400 px-3 py-2 text-slate-700">{STUDENT_MESSAGES.answerComingSoon}</p>
web/src/pages/student/messages.ts:11:  runningHint: (count: number) => `本回合共 ${count} 題。每題填好後按「送出」，同組的其他頁面也會看到。`,
web/tests/student-page.test.tsx:201:    expect(screen.getByText('本回合共 4 題。')).toBeTruthy();
web/tests/student-page.test.tsx:204:      '第 1 題題組（2 小題）作答功能即將開放',
web/tests/student-page.test.tsx:205:      '第 2 題題組（2 小題）作答功能即將開放',
web/tests/student-page.test.tsx:206:      '第 3 題作答功能即將開放',
web/tests/student-page.test.tsx:207:      '第 4 題作答功能即將開放',
web/tests/screen-page.test.tsx:95:    expect(screen.getByText('本回合共 2 題')).toBeTruthy();
```

## Claude　2026-10-23 07:30:56

Now the submit hook.

### Write：`/home/claude/software_engineering_ncu_project/web/src/pages/student/useSubmitAnswer.ts`　2026-10-23 07:31:06

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/src/pages/student/useSubmitAnswer.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/web/src/pages/student/AnswerCard.tsx`　2026-10-23 07:31:32

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/src/pages/student/AnswerCard.tsx (file state is current in your context — no need to Read it back)
```

### 執行指令：Use a distinct accepted notice　2026-10-23 07:31:39

```bash
python3 - <<'EOF'
p='web/src/pages/student/messages.ts'
s=open(p).read()
s=s.replace("  submitted: '已送出',\n","  submitted: '已送出',\n  /** 送出成功時告知螢幕閱讀器；畫面上同時改成顯示答案。 */\n  accepted: '已送出，同組的其他頁面也會看到這個答案。',\n")
open(p,'w').write(s)
p='web/src/pages/student/AnswerCard.tsx'
s=open(p).read()
s=s.replace("if (status?.kind === 'accepted') content = { message: ANSWER_MESSAGES.submitted, hint: null, tone: 'info' };","if (status?.kind === 'accepted') content = { message: ANSWER_MESSAGES.accepted, hint: null, tone: 'info' };")
open(p,'w').write(s)
EOF
echo ok
```

結果：
```
ok
```

## Claude　2026-10-23 07:31:43

Now the answer sheet and wiring into the student view.

### 執行指令：Create AnswerSheet and wire into student view　2026-10-23 07:31:55

```bash
cat > web/src/pages/student/AnswerSheet.tsx <<'EOF'
import type { StudentSnapshot } from '@buzzer/shared';
import { useState } from 'react';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerCard } from './AnswerCard';
import { useSubmitAnswer } from './useSubmitAnswer';

/**
 * 搶答中的作答區（003 US1、tasks T040）：依回合題目順序每題一張作答卡片。
 * 還沒送出的輸入以題號為鍵存在這個元件，只留在這個頁面、不送給伺服器（FR-004），快照更新時不會被清掉
 * （例如老師切換題目敘述）；本組已送出的題目改成顯示快照中的答案。
 */
export function AnswerSheet({ snapshot, socket, connected }: { snapshot: StudentSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [drafts, setDrafts] = useState<ReadonlyMap<number, string[]>>(() => new Map());
  const { statusOf, submit } = useSubmitAnswer(socket);

  return (
    <ol className="space-y-4" aria-label="本回合的題目">
      {snapshot.round.questions.map((question) => {
        const draft = drafts.get(question.number) ?? question.subQuestionLabels.map(() => '');
        return (
          <AnswerCard
            key={question.number}
            question={question}
            text={snapshot.questionTexts?.find((text) => text.number === question.number) ?? null}
            submitted={snapshot.myAnswers.find((answer) => answer.questionNumber === question.number) ?? null}
            draft={draft}
            onDraftChange={(next) => setDrafts((current) => new Map(current).set(question.number, next))}
            status={statusOf(question.number)}
            connected={connected}
            onSubmit={() => void submit(question.number, draft)}
          />
        );
      })}
    </ol>
  );
}
EOF
python3 - <<'EOF'
p='web/src/pages/student/StudentPhaseView.tsx'
s=open(p).read()
s=s.replace("""import type { RoundQuestionView, StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';""","""import type { StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerSheet } from './AnswerSheet';
import { STUDENT_MESSAGES } from './messages';""")
s=s.replace("""/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；003 在每題的作答區加入作答，004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave }: { snapshot: StudentSnapshot; onLeave: () => void }) {""","""export interface StudentPhaseViewProps {
  snapshot: StudentSnapshot;
  onLeave: () => void;
  /** 送出答案使用的連線與連線狀態（003）。 */
  socket: ClientSocket | null;
  connected: boolean;
}

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；搶答中每題一張作答卡片（003），004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave, socket, connected }: StudentPhaseViewProps) {""")
start=s.index("      {snapshot.phase === 'running' ? <RoundQuestions questions={questions} /> : null}")
s=s[:start]+"""      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
    </section>
  );
}
"""
open(p,'w').write(s)
p='web/src/pages/student/StudentPage.tsx'
s=open(p).read()
a="      <StudentPhaseView snapshot={channel.snapshot} onLeave={leave} />"
assert a in s
s=s.replace(a,"      <StudentPhaseView snapshot={channel.snapshot} onLeave={leave} socket={channel.socket} connected={channel.status === 'connected'} />")
open(p,'w').write(s)
EOF
tail -25 web/src/pages/student/StudentPhaseView.tsx; npx tsc --noEmit -p web/tsconfig.json 2>&1 | head
```

結果：
```
preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESSAGES.waitingHint },
    running: { title: STUDENT_MESSAGES.running, hint: STUDENT_MESSAGES.runningHint(questions.length) },
    ended: { title: STUDENT_MESSAGES.ended, hint: STUDENT_MESSAGES.endedHint },
  }[snapshot.phase];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-slate-900 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-sm text-slate-700">{snapshot.name}</p>
          <p className="text-2xl font-bold">{snapshot.myGroup.name}</p>
        </div>
        <button type="button" className={secondaryButton} onClick={onLeave}>
          離開活動
        </button>
      </div>
      <div className="space-y-4 text-center">
        <PhaseBadge phase={snapshot.phase} size="large" />
        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
      </div>
      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
    </section>
  );
}
```

### 執行指令：Add the teacher question-text toggle　2026-10-23 07:32:14

```bash
cat > web/src/pages/teacher/QuestionTextToggle.tsx <<'EOF'
import type { TeacherSnapshot } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { QUESTION_TEXT_MESSAGES } from './messages';

/**
 * 學生頁的「顯示題目敘述」開關（003 FR-002、D8、research R-10）：按下立即送出 `teacher:set-question-text`，
 * 不需要確認（可以隨時切回來）。新的狀態由廣播的快照送來；已結束時不顯示。老師頁本身一律顯示題目敘述。
 */
export function QuestionTextToggle({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  if (snapshot.phase === 'ended') return null;

  async function toggle() {
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:set-question-text', { activityId: snapshot.activityId, show: !snapshot.showQuestionText });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(QUESTION_TEXT_MESSAGES.noResponse);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border-2 border-slate-900 p-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-bold">
        <input
          type="checkbox"
          role="switch"
          className="h-6 w-6"
          checked={snapshot.showQuestionText}
          disabled={!connected || socket === null || sending}
          onChange={() => void toggle()}
        />
        {QUESTION_TEXT_MESSAGES.label}
      </label>
      <p className="text-slate-700">{snapshot.showQuestionText ? QUESTION_TEXT_MESSAGES.on : QUESTION_TEXT_MESSAGES.off}</p>
      {error === null ? null : <ErrorMessage error={error} />}
    </div>
  );
}
EOF
python3 - <<'EOF'
p='web/src/pages/teacher/messages.ts'
s=open(p).read()
s=s.rstrip()+'''

/** 學生頁的「顯示題目敘述」開關（003 FR-002）。 */
export const QUESTION_TEXT_MESSAGES = {
  label: '在學生頁顯示題目敘述',
  on: '學生頁目前會顯示每題的題目敘述。',
  off: '學生頁目前只顯示題號；題目請看大螢幕或紙本學習單。',
  noResponse: {
    message: '沒有收到伺服器的回應，不確定開關是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的設定。',
  },
};
'''
open(p,'w').write(s)
p='web/src/pages/teacher/ActivityControlPage.tsx'
s=open(p).read()
a="        controls={<PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />}"
b="""        controls={
          <>
            <PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
            <QuestionTextToggle snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
          </>
        }"""
assert a in s; s=s.replace(a,b)
s=s.replace("import { PhaseControls } from './PhaseControls';","import { PhaseControls } from './PhaseControls';\nimport { QuestionTextToggle } from './QuestionTextToggle';")
open(p,'w').write(s)
EOF
npx tsc --noEmit -p web/tsconfig.json 2>&1 | head
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Adjust toggle text and read student page test　2026-10-23 07:32:25

```bash
sed -i "s/  off: '學生頁目前只顯示題號；題目請看大螢幕或紙本學習單。',/  off: '學生頁目前只顯示題號與小題，不顯示題目敘述。',/" web/src/pages/teacher/messages.ts && grep -n "off:" web/src/pages/teacher/messages.ts; sed -n 180,215p web/tests/student-page.test.tsx; cat web/tests/setup.ts
```

結果：
```
48:  off: '學生頁目前只顯示題號與小題，不顯示題目敘述。',
    expect(screen.getByRole('heading', { name: '搶答已結束' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();
  });

  it('搶答中顯示本回合的全部題號，題組標示小題數，每題保留作答區（FR-018）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();

    const questions: StudentSnapshot['round']['questions'] = [
      { number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
      { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
      { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
      { number: 4, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
    ];
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 2, round: { id: 'r1', questions } }));
    });
    expect(screen.getByText('本回合共 4 題。')).toBeTruthy();
    const items = within(screen.getByRole('list', { name: '本回合的題目' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '第 1 題題組（2 小題）作答功能即將開放',
      '第 2 題題組（2 小題）作答功能即將開放',
      '第 3 題作答功能即將開放',
      '第 4 題作答功能即將開放',
    
…（以下省略 852 字元）
```

### 執行指令：Update the student page list test and add a submit test　2026-10-23 07:32:37

```bash
python3 - <<'EOF'
p='web/tests/student-page.test.tsx'
s=open(p).read()
a="""  it('搶答中顯示本回合的全部題號，題組標示小題數，每題保留作答區（FR-018）', async () => {"""
b="""  it('搶答中顯示本回合的全部題目，每題一張作答卡片，題組標示小題數（FR-018、003 US1）', async () => {"""
assert a in s; s=s.replace(a,b)
a="""    expect(screen.getByText('本回合共 4 題。')).toBeTruthy();
    const items = within(screen.getByRole('list', { name: '本回合的題目' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '第 1 題題組（2 小題）作答功能即將開放',
      '第 2 題題組（2 小題）作答功能即將開放',
      '第 3 題作答功能即將開放',
      '第 4 題作答功能即將開放',
    ]);
  });"""
b="""    expect(screen.getByText(/^本回合共 4 題。/u)).toBeTruthy();
    const list = screen.getByRole('list', { name: '本回合的題目' });
    const headings = within(list).getAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(['第 1 題題組（2 小題）', '第 2 題題組（2 小題）', '第 3 題', '第 4 題']);
    expect(within(list).getAllByRole('button', { name: '送出' })).toHaveLength(4);
    expect(within(list).getAllByRole('textbox')).toHaveLength(6);
  });

  it('搶答中送出答案：送出 student:submit，成功後該題顯示已送出與答案', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const running = studentSnapshot('g1', { phase: 'running', revision: 2 });
    const socket = await connect(async (event) => {
      if (event === 'student:join') return { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot: running };
      return { ok: true, answer: { questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' } };
    });
    fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: ' CPU ' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '送出' }));
    });
    const submit = socket.emitted.find((item) => item.event === 'student:submit');
    expect(submit?.payload).toMatchObject({ questionNumber: 1, answers: [' CPU '], submissionId: expect.stringMatching(/^[0-9a-f]{32}$/u) });
    expect(screen.getByText('送出時間 14:07:01')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });"""
assert a in s; s=s.replace(a,b)
open(p,'w').write(s)
EOF
grep -n "async function connect\|const joinOk\|function joinOk" -A12 web/tests/student-page.test.tsx | head -30
```

結果：
```
44:const joinOk = async (event: string, payload: unknown) => {
45-  if (event === 'student:leave') return { ok: true };
46-  const { groupId } = payload as { groupId: string };
47-  return { ok: true, activityId: ACTIVITY_ID, group: { id: groupId, name: `第 ${groupId.slice(1)} 組` }, snapshot: studentSnapshot(groupId) };
48-};
49-
50-function renderStudent() {
51-  render(
52-    <MemoryRouter initialEntries={['/student']}>
53-      <App />
54-    </MemoryRouter>,
55-  );
56-}
--
58:async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
59-  const socket = factory.sockets.at(-1);
60-  if (socket === undefined) throw new Error('應該建立連線');
61-  socket.respond = respond;
62-  await act(async () => {
63-    socket.fire('connect');
64-  });
65-  return socket;
66-}
67-
68-describe('學生頁面（User Story 2）', () => {
69-  it('輸入代碼 → 組別按鈕 → 選組後保存身分並顯示等待畫面，沒有老師控制項', async () => {
70-    const { requests } = stubFetch(() => ({ status: 200, body: ACTIVITY }));
```

### Write：`/home/claude/software_engineering_ncu_project/web/tests/answer-card.test.tsx`　2026-10-23 07:33:06

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/tests/answer-card.test.tsx (file state is current in your context — no need to Read it back)
```

### 執行指令：Run answer card and student page tests　2026-10-23 07:33:07

```bash
npx vitest run --project web web/tests/answer-card.test.tsx web/tests/student-page.test.tsx 2>&1 | grep -E "✓|×|FAIL|Tests|Error|expected" | head -40
```

結果：
```
× 打開題目敘述時，單題在題號下方顯示敘述，題組在每個小題旁顯示該小題的敘述 18ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/answer-card.test.tsx > AnswerCard（003 FR-003～FR-011、tasks T028） > 打開題目敘述時，單題在題號下方顯示敘述，題組在每個小題旁顯示該小題的敘述
TestingLibraryElementError: Unable to find a label with the text of: 第 2 題 （1） 第一小題的敘述
 ❯ Object.getElementError ../node_modules/@testing-library/dom/dist/config.js:37:19
      Tests  1 failed | 22 passed (23)
```

### 執行指令：Move sub-question text out of the label　2026-10-23 07:33:20

```bash
python3 - <<'EOF'
p='web/src/pages/student/AnswerCard.tsx'
s=open(p).read()
a="""            <label htmlFor={id} className="text-lg font-bold">
              <span className="sr-only">第 {question.number} 題 </span>
              {question.type === 'single' ? ANSWER_MESSAGES.singleLabel : display}
              {subText === null ? null : <span className="ml-2 font-normal">{subText}</span>}
            </label>
            <input
              id={id}
              type="text"
              className={`${textInput} min-h-11 text-lg`}
              value={values[index]}
              autoComplete="off"
              aria-describedby={`${id}-count`}"""
b="""            <label htmlFor={id} className="text-lg font-bold">
              <span className="sr-only">第 {question.number} 題 </span>
              {question.type === 'single' ? ANSWER_MESSAGES.singleLabel : display}
            </label>
            {subText === null ? null : (
              <p id={`${id}-text`} className="text-lg">
                {subText}
              </p>
            )}
            <input
              id={id}
              type="text"
              className={`${textInput} min-h-11 text-lg`}
              value={values[index]}
              autoComplete="off"
              aria-describedby={subText === null ? `${id}-count` : `${id}-text ${id}-count`}"""
assert a in s; s=s.replace(a,b)
open(p,'w').write(s)
p='web/tests/answer-card.test.tsx'
s=open(p).read()
a="    expect(screen.getByLabelText('第 2 題 （1） 第一小題的敘述')).toBeTruthy();"
b="    expect(screen.getByLabelText('第 2 題 （1）').getAttribute('aria-describedby')).toBe('answer-2-0-text answer-2-0-count');\n    expect(screen.getByLabelText('第 2 題 （2）').getAttribute('aria-describedby')).toBe('answer-2-1-count');"
assert a in s; s=s.replace(a,b)
open(p,'w').write(s)
EOF
npx vitest run --project web web/tests/answer-card.test.tsx 2>&1 | grep -E "×|Tests" | head
```

結果：
```
Tests  13 passed (13)
```

## Claude　2026-10-23 07:33:25

Now T029 (answer sheet), T030 (submit hook), T031 (teacher toggle).

### Write：`/home/claude/software_engineering_ncu_project/web/tests/answer-sheet.test.tsx`　2026-10-23 07:33:40

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/tests/answer-sheet.test.tsx (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/web/tests/use-submit-answer.test.tsx`　2026-10-23 07:33:56

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/tests/use-submit-answer.test.tsx (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/web/tests/question-text-toggle.test.tsx`　2026-10-23 07:34:05

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/tests/question-text-toggle.test.tsx (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the new web tests　2026-10-23 07:34:07

```bash
npx vitest run --project web web/tests/answer-sheet.test.tsx web/tests/use-submit-answer.test.tsx web/tests/question-text-toggle.test.tsx web/tests/student-page.test.tsx web/tests/activity-control-page.test.tsx 2>&1 | grep -E "×|FAIL|Tests|Error:" | head -30
```

結果：
```
Tests  42 passed (42)
```

### 進度清單　2026-10-23 07:34:18

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号（已推送）
✱ US1 学生作答（MVP）：✓ 伺服器端（已推送）✓ 学生作答卡片、送出、老师开关（网页测试通过）✱ 全部测试、浏览器端到端测试
○ US2～US6：判定先后、老师矩阵、看不到别组、依阶段收件、重新启动后保留
○ 收尾：人工测试纪录、追踪表、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### 執行指令：Typecheck and run the full suite　2026-10-23 07:34:19

```bash
npm run -s typecheck 2>&1 | head; timeout 500 npx vitest run 2>&1 | grep -E "×|FAIL|Test Files|Tests " | head -20
```

結果：
```
Test Files  81 passed (81)
      Tests  863 passed (863)
```

### 執行指令：Read remaining US2–Polish tasks　2026-10-23 07:35:00

```bash
sed -n 126,215p specs/003-buzzing/tasks.md
```

結果：
```
**Checkpoint**：US1 的單元、整合、元件測試通過；在瀏覽器開兩個第 1 組分頁，送出一題後另一個分頁 1 秒內顯示「已送出」

---

## Phase 4: User Story 2 - 伺服器判定先後與成功組（Priority: P1）

**Goal**：先後只看伺服器序號；每題由序號最小的被接受提交成功（純速度規則，可以替換）；同組同時送出只接受一筆；
網路重送只算一次

**Independent Test**：以固定的事件序列（第 2 組先、第 1 組後送出第 1 題）重播給判定，成功組是第 2 組，重播 100 次結果都相同；
兩組在同一瞬間送出同一題，成功組是伺服器先收到（序號較小）的那一組

### Tests for User Story 2

- [ ] T042 [P] [US2] 寫 `server/tests/unit/buzzing/speed-rule.test.ts`：第 1 題第 2 組 `seq` 41、第 1 組 `seq` 42 → `winner` 為 `{ groupId: 'g2', seq: 41 }`，`entries` 的 `position` 為 1、2；被拒收的提交不影響順位；沒有被接受提交的題目 `entries` 為空、`winner` 為 `null`（FR-013）；輸出依 `questionNumbers` 的順序每題一筆；輸入的事件順序打亂時仍依 `seq` 排序；同一個輸入重算 100 次結果完全相同（FR-015、SC-001 後半）；輸入以 `Object.freeze` 凍結時不出錯（不修改輸入）；`rankingRuleFor(activity)` 回傳 `id` 為 `'speed'` 的規則
- [ ] T043 [P] [US2] 在 `server/tests/unit/buzzing/buzzing-service.test.ts` 加入重送：同一個 `submissionId` 第二次送達時，接受的回傳同一個 `MyAnswer`、拒收的丟出同一個代碼與 `details`，不給新序號、不附加、不廣播（FR-010）；重送時內容不同也回覆第一次的結果；同一組不同 `submissionId`、相同內容的第二筆是 `ALREADY_SUBMITTED`（有新的序號）
- [ ] T044 [P] [US2] 寫 `server/tests/integration/buzzing-order.test.ts`：兩組在同一個事件迴圈內（不等回覆）送出同一題，兩筆在本機幾乎同時到達伺服器，間隔遠小於 SC-001 的 10 毫秒；重複 50 次（每次新的活動），成功組都是事件檔中序號較小的那一組（SC-001，以伺服器的序號客觀判斷先後；harness 使用假時鐘，所以不以 `receivedAt` 判斷先後或間隔）；同組兩個連線同時送出同一題的不同答案，重複 20 次，每次只有一筆被接受、另一筆是 `ALREADY_SUBMITTED` 且 `details.answer` 等於被接受的答案，兩個連線最後收到的 `myAnswers` 相同（SC-004）；同一個 `submissionId` 連續送出兩次，兩個回覆相同、事件檔只有一行（FR-010）

### Implementation for User Story 2

- [ ] T045 [P] [US2] 建立 `server/src/buzzing/ranking/ranking
…（以下省略 5467 字元）
```

### 執行指令：Read US6/Polish tasks and e2e helpers　2026-10-23 07:35:04

```bash
sed -n 215,280p specs/003-buzzing/tasks.md; ls e2e; cat e2e/helpers/activity.ts; cat playwright.local.config.ts
```

結果：
```
**Checkpoint**：US5 測試通過；「結束」與送出同時發生時，結果與伺服器的處理順序一致

---

## Phase 8: User Story 6 - 事件紀錄與重新啟動後保留（Priority: P2）

**Goal**：每一次提交（含被拒收的）都留在只增不改的事件紀錄；伺服器重新啟動後提交、序號與判定結果都不變；
寫到一半當機的最後一行可以自動修復

**Independent Test**：送出幾筆答案（含一筆被拒收的）後讀取事件紀錄，每一筆都在且順序正確；重新啟動伺服器，
老師矩陣與重新啟動前相同，已送出的組不能再送同一題

### Tests for User Story 6

- [ ] T063 [P] [US6] 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入紀錄修復（R-11）：最後一行沒有換行結尾或是寫到一半的 JSON 時，截掉這一行、前面的事件照常讀回、log 記下檔名，之後附加的事件接在完整的最後一行後面；中間有無效的行或不符合 schema 的行時，略過整個活動並列在 `skippedFiles`；只有事件檔、沒有活動檔時忽略並記錄 log
- [ ] T064 [P] [US6] 寫 `server/tests/integration/buzzing-restart.test.ts`：搶答中的活動送出 5 筆被接受與 1 筆被拒收的提交 → 停止伺服器 → 以同一個資料目錄重新啟動：事件數、每筆的序號、老師版快照的 `answers`（成功組與順位）與重新啟動前完全相同；仍開著的學生連線自動重新加入後，`myAnswers` 含本組已送出的題目；已送出的組再送同一題回覆 `ALREADY_SUBMITTED`；下一筆提交的序號是 7；重新啟動前的 `submissionId` 再送一次，回覆與第一次相同（SC-007、FR-017）；事件檔每一行都有 `raw` 與 `normalized`，被拒收的那一行記錄原因（US6 情境 1）
- [ ] T065 [P] [US6] 在 `web/tests/student-page.test.tsx` 加入：重新整理（以含 `myAnswers` 的快照重新掛載）後已送出的題目仍顯示「已送出」與答案、不能再送；連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留

### Implementation for User Story 6

- [ ] T066 [US6] 在 `server/src/activities/json-file-activity-repository.ts` 的 `loadAll` 加入紀錄修復：`readJsonLines` 回傳 `tail: 'incomplete'` 時以 `truncateFile` 截到 `validBytes` 並以 `logger.warn` 記錄檔名（不記錄內容）；回傳 `invalid` 時略過整個活動並把事件檔名加入 `skippedFiles`，`server/src/index.ts` 沿用 002 的啟動訊息在終端機列出略過的檔名

**Checkpoint**：六個 user story 都可以獨立操作

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**：規模測
…（以下省略 4378 字元）
```

### 執行指令：Build and run all e2e tests　2026-10-23 07:35:07

```bash
grep -n "作答功能\|本回合\|題組" e2e/*.ts | head; npm run -s build 2>&1 | tail -3; timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -15
```

結果：
```
e2e/activity-session.spec.ts:99:    const questions = student.getByRole('list', { name: '本回合的題目' }).getByRole('listitem');
e2e/activity-session.spec.ts:101:    await expect(questions.first()).toContainText('題組（2 小題）');
e2e/activity-session.spec.ts:166:  await expect(late.getByRole('list', { name: '本回合的題目' }).getByRole('listitem')).toHaveCount(4);
e2e/import-xlsx.spec.ts:8:test('上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目', async ({ page }) => {
e2e/import-xlsx.spec.ts:19:  await expect(page.getByText(/共 4 題（單題 2 題、題組 2 題）/)).toBeVisible();
dist/assets/index-Bw0AAvvY.js   460.95 kB │ gzip: 141.70 kB

✓ built in 992ms
Running 11 tests using 1 worker

  ✓   1 [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 (981ms)
  ✓   2 [chromium] › e2e/activity-session.spec.ts:39:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少 (2.4s)
  ✓   3 [chromium] › e2e/activity-session.spec.ts:66:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」 (3.6s)
  ✓   4 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.0s)
  ✓   5 [chromium] › e2e/activity-session.spec.ts:186:1 › 學生輸入不存在的代碼時顯示找不到 (372ms)
  ✓   6 [chromium] › e2e/import-xlsx.spec.ts:8:1 › 上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目 (767ms)
  ✓   7 [chromium] › e2e/import-xlsx.spec.ts:37:1 › 取消預覽後回到匯入頁，不建立題目集 (658ms)
  ✓   8 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (491ms)
  ✓   9 [chromium] › e2e/smoke.spec.ts:17
…（以下省略 217 字元）
```

### 執行指令：Read multi-tab e2e pattern　2026-10-23 07:36:04

```bash
sed -n 60,116p e2e/activity-session.spec.ts
```

結果：
```
await students[0]!.getByRole('button', { name: '離開活動' }).click();
  await expect(students[0]!.getByLabel('活動代碼')).toBeVisible();
  await expect(presence.getByRole('listitem').filter({ hasText: '第 1 組' })).toContainText('線上 0 個頁面');
});

test('老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 階段 ${Date.now()}`);
  const otherTeacher = await context.newPage();
  await otherTeacher.goto(page.url());
  await enterTeacherPin(otherTeacher);
  await expect(otherTeacher.getByRole('button', { name: '開始' })).toBeEnabled();

  const students: Page[] = [];
  for (const group of ['第 1 組', '第 1 組', '第 2 組', '第 2 組']) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  // 按 Esc 取消：不切換。
  await page.getByRole('button', { name: '開始' }).click();
  const startDialog = page.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
  await expect(startDialog).toContainText('開始搶答後，學生就可以作答，不能回到準備中。');
  await expect(startDialog).toContainText('切換後不能復原。');
  await expect(startDialog.getByRole('button', { name: '取消' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(startDialog).toBeHidden();
  await expect(page.getByRole('button', { name: '開始' })).toBeEnabled();

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const teacher of [page, otherTeache
…（以下省略 1262 字元）
```

### 執行指令：Add the US1 e2e test and run it　2026-10-23 07:36:15

```bash
cat >> e2e/helpers/activity.ts <<'EOF'

/** 老師在控制頁按「開始」或「結束」並確定，等到按鈕狀態更新。 */
export async function changePhase(page: Page, button: '開始' | '結束'): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(page.getByRole('button', { name: button })).toBeDisabled();
}
EOF
cat > e2e/buzzing.spec.ts <<'EOF'
import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

test('同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 作答 ${Date.now()}`);
  const [a, b, other] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(a, code, '第 1 組');
  await joinAsStudent(b, code, '第 1 組');
  await joinAsStudent(other, code, '第 2 組');
  await changePhase(page, '開始');
  for (const student of [a, b, other]) await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();

  // 題組只填（1）：「送出」停用並提示（2）還沒填（SC-005）。
  const group = card(other, 2);
  await group.getByLabel('第 2 題 （1）').fill('演算法');
  await expect(group.getByRole('button', { name: '送出' })).toBeDisabled();
  await expect(group).toContainText('（2）還沒填');
  await group.getByLabel('第 2 題 （2）').fill('堆疊');
  await group.getByRole('button', { name: '送出' }).click();
  await expect(group).toContainText('已送出');

  // 同組同步：頁面甲送出第 3 題，頁面乙 1 秒內顯示同樣的答案。
  await card(a, 3).getByLabel('第 3 題 答案').fill(' 0 ');
  await card(a, 3).getByRole('button', { name: '送出' }).click();
  const started = Date.now();
  await expect(card(b, 3)).toContainText('已送出', { timeout: 1_000 });
  expect(Date.now() - started).toBeLessThan(1_000);
  await expect(card(b, 3).getByRole('definition').or(card(b, 3).getByText('0', { exact: true }))).toBeVisible();
  await expect(card(b, 3).getByRole('textbox')).toHaveCount(0);
  // 第 2 組的第 3 題不受影響。
  await expect(card(other, 3).getByLabel('第 3 題 答案')).toBeEditable();
});
EOF
timeout 300 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts 2>&1 | tail -15
```

結果：
```
Running 1 test using 1 worker

  ✓  1 [chromium] › e2e/buzzing.spec.ts:10:1 › 同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答 (2.6s)

  1 passed (17.6s)
```

### 執行指令：Mark US1 web tasks, commit, and push　2026-10-23 07:36:46

```bash
python3 - <<'EOF'
p='e2e/buzzing.spec.ts'
s=open(p).read()
a="  await expect(card(b, 3).getByRole('definition').or(card(b, 3).getByText('0', { exact: true }))).toBeVisible();"
b="  await expect(card(b, 3).getByText('0', { exact: true })).toBeVisible();"
assert a in s; s=s.replace(a,b)
open(p,'w').write(s)
EOF
for t in 28 29 30 31 38 39 40 41; do sed -i "s/^- \[ \] T0$t /- [X] T0$t /" specs/003-buzzing/tasks.md; done
timeout 300 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts 2>&1 | tail -3; npm run -s check:secrets | tail -1; git add -A; git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(003): US1 學生作答卡片、送出與老師的題目敘述開關

- 學生頁：搶答中每題一張作答卡片（AnswerCard、AnswerSheet），以 shared 的
  checkAnswers 即時提示沒填的小題與字數並停用「送出」；已送出時顯示送出時間
  （台北時間 HH:mm:ss）與本組答案；送出結果以 role="status" 告知
- useSubmitAnswer：沒收到回覆而重試且答案沒改時沿用提交編號；只在連線中送出，
  斷線時清空 Socket.IO 暫存的事件
- 老師控制頁：「在學生頁顯示題目敘述」開關（QuestionTextToggle），已結束時不顯示
- shared：formatTaipeiSeconds
- 測試：作答卡片、作答區、送出 hook、開關的元件測試；e2e/buzzing.spec.ts
  （同組兩頁 1 秒內同步、題組只填（1）不能送出）

tasks T028～T031、T038～T041。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v "moved\|new location"; git log --oneline -1
```

結果：
```
✓  1 [chromium] › e2e/buzzing.spec.ts:10:1 › 同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答 (2.7s)

  1 passed (17.7s)
已檢查 409 個檔案，沒有發現機敏資料。
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
55f79ab feat(003): US1 學生作答卡片、送出與老師的題目敘述開關
[This command modified 1 file you've previously read: specs/003-buzzing/tasks.md. Call Read before editing.]
```

