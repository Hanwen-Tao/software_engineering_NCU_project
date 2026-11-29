# Implementation Plan: 公平機制

**Branch**: `005-fair-ranking` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-fair-ranking/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
[002 plan](../002-activity-session/plan.md) 的即時同步做法，以及 [003 plan](../003-buzzing/plan.md) 的依序佇列（`transact()`）、
事件紀錄與可替換的排名規則。不新增套件（research R-13）。以 `diagrams/005-fairness-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔 B 確定），由 B 審查。
> 005 直接使用 003 的排名規則介面、老師矩陣與 `transact()`，003 還沒合併到 main，所以先把 003 分支（含 001、002）合併進
> 005 分支，PR #11 的比較基準同步改為 003 分支。

## Summary

活動加入「排名規則」設定（純速度或均分上限，預設純速度），保存在活動檔（`schemaVersion` 3），只能在建立活動時與「準備中」
更改：更改走老師的即時事件 `teacher:set-ranking-rule`，在活動的依序佇列內與「開始」依收到的順序處理，開始後一律拒絕。
三種頁面都顯示規則名稱與上限（⌈題數 ÷ 組數⌉）。均分上限是 003 排名規則介面的第二個實作：跨所有題目依序號逐筆處理被接受的提交，
已達上限的組被跳過、由後面的組遞補；規則輸出每一筆的原始順位、最終順位、是否成功與結構化的說明，`shared/` 的函式把說明轉成
繁體中文句子，老師矩陣與 004 的結果頁、CSV 共用。判定結果不保存，每次產生老師版快照時由「事件紀錄 + 規則」重算；學生版與
大螢幕版只多了規則名稱與上限，結束前看不到任何跳過與遞補（R9）。003 的提交、序號、事件紀錄都不修改（FR-009）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001～003）

**Primary Dependencies**：同 003（express 5.3、socket.io 4.8、socket.io-client 4.8、zod 4、pino 10、react 19.3、
react-router 8、vite 8、tailwindcss 4.3）；不新增套件

**Storage**：規則與更改紀錄在活動檔 `data/activities/<id>.json`（`schemaVersion` 3，讀到 1、2 版時升級）；
排名結果不保存，由 003 的事件紀錄 `data/activities/<id>.events.jsonl` 與規則重算

**Testing**：Vitest（單元、整合、元件）、性質測試（固定種子的線性同餘亂數，不新增套件）、真實 Socket.IO 伺服器 +
socket.io-client（更改規則、權限、可見性、重新啟動）、Playwright（均分上限的範例）；全部不連網

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge，學生也可能以手機透過區網 IP 開啟（D10）

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：規則更改 1 秒內出現在所有頁面（FR-003）；均分上限的計算是一次排序加一次掃描，數百筆提交在 1 毫秒內完成，
每次產生老師版快照時重算，不影響 003 SC-003 的 1 秒同步

**Constraints**：規則的更改與判定只在伺服器（憲章原則三）；學生端在結束前收不到跳過、最終順位、成敗與說明（FR-013、R9）；
003 的提交流程不修改（FR-009）；同一個輸入永遠得到同一個結果（FR-014）；單一程序、單一連接埠

**Scale/Scope**：一位老師；每個活動 2～10 組、數十題、數百到上千筆事件；本子功能新增 1 種用戶端事件、1 個錯誤代碼、
1 個排名規則，修改建立活動頁、控制頁、學生頁、大螢幕與老師矩陣，沒有新的頁面與 HTTP API

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-015 都有基準編號（E2、E3、D4、D7、D11、D12、R4、R9）；clarify 的讀法（達上限之後一律跳過）寫在 spec 的 Clarifications，與基準 v0.6 的 D7 一致（現行基準 v0.7 草稿的 D7 未改變，E3 的「沒有成功組」句型與程式一致）；規則代碼、更改紀錄、版本號公式是設計細節，不是新需求 | 通過 |
| 二、文件先於程式 | plan 對設計的調整已先改 .puml 並重新產生 PNG（見「本次 plan 對圖表的調整」）；plan 沒有改動需求，spec 不需要修改 | 通過 |
| 三、伺服器為唯一事實來源 | 規則的更改在伺服器的佇列內檢查階段與身分，畫面只是不顯示選項；上限、跳過、遞補、最終順位全由伺服器的規則計算；學生版與大螢幕版快照依角色產生，只有規則名稱與上限 | 通過 |
| 四、不得以固定位置處理外部資料 | 本子功能不讀寫 Guided Notes；題數來自 001 依表頭定位的題目集 | 不適用（通過） |
| 五、機敏資料保護 | 沒有新的設定或金鑰；pino log 只記錄活動編號與規則代碼，不記錄答案；測試的老師 PIN 沿用 002 的執行時產生 | 通過 |
| 六、測試與雙重驗證 | 規則有 spec 全部情境、重算 100 次與 200 組隨機序列的性質測試；整合測試涵蓋 SC-001～SC-004；Playwright 跑 spec 的範例；quickstart 情境 A～H 人工驗證並記錄於 `docs/manual-tests/005-fair-ranking.md` | 通過 |
| 七、簡單、本機、可擴充 | 規則是純函式，判定結果不保存；均分上限以 003 的介面加入，方案三的其他規則照同樣方式加一個代碼與一個實作；說明是結構化資料，文字集中在一個函式 | 通過 |
| 八、使用者體驗 | 規則名稱、上限、錯誤訊息、跳過與遞補說明都是繁體中文，句子與 spec 的例子相同；「已達上限」以文字標示，不只靠顏色；選擇規則時即時顯示上限 | 通過 |
| 九、子功能與版本控制 | 分支與 specs 目錄同名 `005-fair-ranking`；commit 以 `docs(005)`、`feat(005)` 開頭；PR 經組員審查 Approve 後以 merge commit 合併 | 通過 |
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
| 上限計算、說明文字、規則名稱 | `shared/src/fairness.ts`（`capFor`、`describeRankingNote`、`describeNoWinnerReason`、`describeRankingRule`、`RANKING_RULE_LABELS`） |
| 可見性過濾（老師版帶排名欄位，學生版與大螢幕版只有規則） | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）＋ `server/src/activities/snapshots.ts`（`publicView`、版本號） |
| 類別圖：活動的目前規則與規則更改紀錄 | `shared/src/activity.ts`（`rankingRule`、`RankingRuleChange`、`rankingRuleChanges`） |
| 類別圖：提交的排名結果、題目判定、說明、沒有成功組的原因 | `server/src/buzzing/ranking/ranking-rule.ts`（`RankingEntry`、`QuestionRanking`）、`shared/src/fairness.ts`（`RankingNote`、`NoWinnerReason`） |
| 結果頁與 CSV（004） | 不在本子功能實作；004 透過 `rankingRuleFor` 與說明文字函式銜接（research R-11） |

類別圖使用中文名稱並附英文別名，程式一律使用英文別名。

### 本次 plan 對圖表的調整

依憲章原則十的補充規定，先修改 .puml 再重新產生 PNG：

1. **判定在產生老師版快照時進行**（組件圖、時序圖）：與 003 相同，判定結果不保存，由可見性過濾產生老師版快照時呼叫判定器，
   判定器依活動的規則選擇純速度或均分上限。原圖的「判定器 → 學生結果畫面、大螢幕：結束後才送」改成：結束前學生頁與大螢幕
   只收到規則名稱與上限；結束後的結果與 CSV 屬於 004，以灰色標示（research R-07、R-11）。
2. **更改規則經由依序佇列**（組件圖、時序圖）：準備中的更改走即時通道與活動服務的依序佇列（與「開始」共用），保存後廣播給
   所有人；建立活動時由 HTTP 請求帶入（research R-02）。時序圖加入「準備中更改」與「開始後被拒絕」兩段。
3. **說明是結構化資料，句子集中產生**（三張圖）：類別圖的「跳過原因」「遞補說明」合併成「說明」（跳過、遞補兩種），
   題目判定的「沒有成功組的原因」改成獨立的類別；組件圖加入「說明文字」，老師矩陣與 004 共用（research R-04、R-05）。
4. **規則的保存**（類別圖）：活動的「排名規則選擇」改為「目前規則」與「規則更改紀錄」（research R-01）；提交的排名結果加上序號。

## Project Structure

### Documentation (this feature)

```text
specs/005-fair-ranking/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   ├── realtime.md            # teacher:set-ranking-rule、快照、廣播、錯誤代碼
│   └── http-api.md            # 建立活動的 rankingRule
├── checklists/
│   ├── requirements.md            # spec 品質檢查（/speckit-specify）
│   └── requirements-quality.md    # 需求品質檢查表（/speckit-checklist，品質關卡 1）
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
```

### Source Code (repository root)

只列出本子功能新增（＋）或修改（～）的檔案；其餘沿用 001～003 的結構。

```text
shared/src/
├── fairness.ts                      ＋ RankingRuleId、RANKING_RULE_LABELS、capFor、RankingNote、NoWinnerReason、
│                                       describeRankingNote、describeNoWinnerReason、describeRankingRule、SetRankingRuleRequest
├── activity.ts                      ～ schemaVersion 3、rankingRule、RankingRuleChange、rankingRuleChanges（讀到 1、2 版時補上）
├── realtime.ts                      ～ 公開資訊的 rankingRule、TeacherAnswerEntry 的 finalPosition／skipped／note、
│                                       TeacherQuestionAnswers.noWinnerNote、新事件
├── api/activities.ts                ～ CreateActivityRequest.rankingRule（選填）
├── api/errors.ts                    ～ RANKING_RULE_LOCKED
└── index.ts                         ～ 匯出
shared/tests/unit/                   ＋ fairness.test.ts；～ activity.test.ts（升級、更改紀錄的檢查）、realtime.test.ts

server/src/
├── buzzing/ranking/
│   ├── ranking-rule.ts              ～ RankingEntry、QuestionRanking 的新欄位；RankingRule.id 改為 RankingRuleId
│   ├── speed-rule.ts                ～ 填上 finalPosition、success、note、noWinnerReason
│   ├── cap-rule.ts                  ＋ 均分上限（research R-03）
│   └── index.ts                     ～ rankingRuleFor 依 activity.rankingRule 選擇
├── buzzing/answer-views.ts          ～ teacherAnswers 帶出最終順位、跳過、說明句子與沒有成功組的原因
├── fairness/
│   ├── fairness-service.ts          ＋ setRankingRule（透過 transact）
│   ├── fairness-handlers.ts         ＋ teacher:set-ranking-rule
│   └── messages.ts                  ＋ RANKING_RULE_LOCKED 的 message、hint
├── activities/
│   ├── activity-service.ts          ～ create 寫入 rankingRule
│   └── snapshots.ts                 ～ publicView.rankingRule、學生版與大螢幕版的版本號
└── server.ts                        ～ 組裝 FairnessService 與事件處理
server/tests/
├── helpers/                         ～ activity-sample（rankingRule 欄位）、realtime-harness（更改規則的輔助函式）；
│                                       ＋ seeded-random.ts（性質測試的線性同餘亂數）
├── unit/buzzing/                    ＋ cap-rule.test.ts；～ speed-rule.test.ts、answer-views.test.ts
├── unit/fairness/                   ＋ fairness-service.test.ts
├── unit/activities/                 ～ snapshots.test.ts、activity-service-create.test.ts、json-file-activity-repository.test.ts（3 版保存）
└── integration/                     ＋ fairness-rule.test.ts、fairness-judging.test.ts；～ activities-api.test.ts、buzzing-scale.test.ts（兩種規則）

web/src/pages/
├── teacher/
│   ├── ActivityCreatePage.tsx       ～ 排名規則的選擇與即時上限
│   ├── RankingRuleOptions.tsx       ＋ 兩個單選與說明（建立活動頁與控制頁共用）
│   ├── RankingRuleControl.tsx       ＋ 準備中送出 teacher:set-ranking-rule；之後顯示唯讀文字
│   ├── ActivityControlPage.tsx      ～ 放入 RankingRuleControl
│   ├── AnswerMatrix.tsx             ～ 已達上限（跳過）、最終順位、遞補說明、沒有成功組的原因
│   └── messages.ts                  ～
├── student/StudentPhaseView.tsx     ～ 顯示「排名規則：…」
└── screen/ScreenPage.tsx            ～ 顯示「排名規則：…」
web/tests/                           ＋ ranking-rule-control.test.tsx；
                                        ～ activity-create-page、activity-control-page、answer-matrix、student-page、screen-page

e2e/fairness.spec.ts                 ＋ 均分上限的範例（T2、2 組）
e2e/helpers/activity.ts              ～ 建立活動時可選規則

docs/
├── traceability.md                  ～ 005 的列（E2、E3、D4、D7、D11、D12、R4、R9）
└── manual-tests/005-fair-ranking.md ＋
```

**Structure Decision**：延續「每個領域一個資料夾」（約定 2）：規則的設定與更改放在新的 `server/src/fairness/`；
均分上限與純速度同樣是排名規則，放在 003 的 `server/src/buzzing/ranking/`，判定流程不需要知道有幾種規則。
規則代碼、上限與說明句子是畫面與伺服器共用的規則，放在 `shared/src/fairness.ts`。保存、佇列與廣播仍由
`server/src/activities/` 的 `ActivityService` 負責，005 透過 `transact()` 使用。

## 實作順序建議（供 /speckit-tasks 參考）

| 階段 | 內容 | 說明 |
|---|---|---|
| 1. Setup | 確認 003 已合併進分支、`npm test` 全部通過 | 沒有新套件 |
| 2. 共用基礎 | `shared/src/fairness.ts`；活動 3 版與升級；錯誤代碼；排名型別擴充、純速度填上新欄位（003 測試照常通過）；快照的 `rankingRule` 與版本號；測試輔助 | 先完成才能開始各 user story |
| 3. US1 選擇規則（P1） | 建立活動的請求與畫面；`fairness-service`、`teacher:set-ranking-rule`、控制頁；學生頁與大螢幕顯示；`fairness-rule` 整合測試 | 可單獨展示「選規則 → 三頁顯示 → 開始後鎖住」 |
| 4. US2 均分上限（P1） | `cap-rule.ts`、spec 情境 1～6、性質測試；`rankingRuleFor` 依活動選擇 | 規則的正確性全部在這裡驗證 |
| 5. US3 結果說明（P1） | 說明句子；`teacherAnswers` 的新欄位；`AnswerMatrix`；`fairness-judging` 整合測試（範例、學生看不到） | 結果頁與 CSV 在 004（research R-11） |
| 6. US4 可重現（P2） | 重算 100 次、重新啟動、1、2 版活動檔升級 | 大部分在 2、4 已完成，這裡補齊測試 |
| 7. 收尾 | 端對端測試、需求追溯表、人工測試紀錄、diagram-verification | |

依憲章品質關卡 1，`checklists/` 由非負責人的組員全部勾選、組員 Approve 之後，005 才可以合併；implement 可以在勾選前開始。

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| （無） | 沒有需要例外處理的違反 | — |
