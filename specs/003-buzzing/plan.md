# Implementation Plan: 搶答作答與判定

**Branch**: `003-buzzing` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-buzzing/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
以及 [002 plan](../002-activity-session/plan.md) 的即時同步做法（角色房間、完整快照、依序佇列、分頁身分）。不新增套件
（research R-13）。以 `diagrams/003-buzz-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 依提示詞草稿第 10 節的「003 plan」代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔
> B 確定），由 B 審查。003 直接使用 002 的活動服務、快照與廣播器，002 還沒合併到 main，所以先把 002 分支（含 001）合併進
> 003 分支，PR #9 的比較基準同步改為 002 分支。提示詞草稿中「快照加增量事件、參與者代碼」兩點，依 002 實際的決定
> （002 research R-02、R-04）改為完整快照與分頁代碼。

## Summary

學生在「搶答中」看到每題一張作答卡片（題組每個小題一個輸入框），按「送出」時附上分頁產生的提交編號送出 `student:submit`。
伺服器在該活動的依序佇列內（與階段切換共用）辨識重送、給序號、依固定順序判斷接受或拒收，把結果逐行附加到活動的事件紀錄檔
（寫入磁碟後才回覆），被接受時只把新快照送給老師房間與送出的那一組。老師的「題 × 組」矩陣由「事件紀錄 + 排名規則」
即時計算（本次為純速度規則，005 可替換）；學生版快照只有本組被接受的答案，版本號也只隨本組看得到的變化遞增，
不透露別組的任何狀況（R9）。答案正規化、字數與檢查規則放在 `shared/`，畫面與伺服器用同一份。題目敘述由老師的開關控制，
切換紀錄保存在活動檔。量測顯示逐行附加一筆不到 1 毫秒，與已有的提交數無關（[research.md](./research.md) 的「技術驗證」）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001、002）

**Primary Dependencies**：同 002（express 5.3、socket.io 4.8、socket.io-client 4.8、zod 4、pino 10、react 19.3、
react-router 8、vite 8、tailwindcss 4.3）；不新增套件。使用內建的 `Intl.Segmenter`（字數）與 `crypto.getRandomValues`（提交編號）

**Storage**：事件紀錄 `data/activities/<id>.events.jsonl`（逐行附加、每筆 sync）；題目敘述的切換紀錄在活動檔
`data/activities/<id>.json`（`schemaVersion` 2）；判定結果與作答狀態不保存，由事件紀錄計算；學生未送出的輸入只在畫面

**Testing**：Vitest（單元、整合、元件）、真實 Socket.IO 伺服器 + socket.io-client（同時送出、重送、可見性、規模、
重新啟動）、Playwright（同組多分頁、題組、老師矩陣）；全部不連網

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge，學生也可能以手機透過區網 IP 開啟（D10）

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：10 組、50 個學生頁面同時作答時，每筆被接受的提交 1 秒內出現在所有老師頁面與同組學生頁面（SC-003）；
題目敘述切換 1 秒內（FR-002）；每筆提交的保存不超過數毫秒（research 技術驗證）

**Constraints**：驗證、序號、判定與可見性全部在伺服器（憲章原則三）；學生端在結束前收不到別組的任何資料，也收不到本組的
順位、成敗、序號（R9、FR-020）；事件紀錄只增不改（D11）；先保存再廣播與回覆（D12）；單一程序、單一連接埠

**Scale/Scope**：一位老師；每個活動 2～10 組、約 50 個學生頁面、數十題；每個活動數百到上千筆事件；本子功能新增 2 種用戶端
事件、10 個錯誤代碼，修改學生頁與老師控制頁，沒有新的頁面與 HTTP API

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-023 都有基準編號（R1、R3、R4、R6、R7、R9、R10、R11、E1、E4-3、D1、D3、D4、D8、D11、D12）；FR-023 的 clarify 結論已寫進基準 v0.6 的 D3（現行基準 v0.7 草稿沿用，未改變）；提交編號、版本號公式、事件紀錄檔格式是設計細節，不是新需求 | 通過 |
| 二、文件先於程式 | plan 對設計的調整已先改 .puml 並重新產生 PNG（見「本次 plan 對圖表的調整」）；plan 沒有改動需求，spec 不需要修改 | 通過 |
| 三、伺服器為唯一事實來源 | 階段、題號、本組已送出、題組完整、空白、字數都由伺服器判斷，畫面的檢查只是提示；序號由伺服器在佇列內產生，不用用戶端時間；組別取自連線的加入資料；學生版快照由伺服器依組別產生，別組送出時不送任何訊息，版本號也依組別計算（research R-08） | 通過 |
| 四、不得以固定位置處理外部資料 | 本子功能不讀寫 Guided Notes；小題標籤與題目敘述來自 001 依表頭定位的結果 | 不適用（通過） |
| 五、機敏資料保護 | 沒有新的設定或金鑰；學生的答案只寫進本機 `data/`（不進版控），pino log 不記錄答案內容；測試的老師 PIN 沿用 002 的執行時產生 | 通過 |
| 六、測試與雙重驗證 | 答案規則、提交判斷、排名規則（重算 100 次）、快照過濾、事件紀錄檔都有單元測試；Socket.IO 整合測試涵蓋 SC-001～SC-007；Playwright 涵蓋同組多分頁與題組；quickstart 情境 A～I 人工驗證並記錄於 `docs/manual-tests/003-buzzing.md` | 通過 |
| 七、簡單、本機、可擴充 | 不使用資料庫，事件紀錄是逐行附加的文字檔；排名規則可替換（005）、事件紀錄只增不改且所有種類共用序號（006）、答案正規化集中一處（方案三），即 D11 的三個擴充點；判定結果不保存，沒有第二份要維持一致的資料 | 通過 |
| 八、使用者體驗 | 全部繁體中文；每個拒收都有 `message` 與 `hint`，說明原因與下一步；畫面在送出前就提示沒填的小題與字數；老師矩陣的成功組以顏色加文字標示，字級適合投影；斷線時「送出」停用並說明 | 通過 |
| 九、子功能與版本控制 | 分支與 specs 目錄同名 `003-buzzing`；commit 以 `docs(003)`、`feat(003)` 開頭；PR 經組員審查 Approve 後以 merge commit 合併 | 通過 |
| 十、圖表生成 | 三張圖為藍圖，下方列出圖與程式的對照；調整已反映到 .puml 與 PNG；converge 時寫 `diagram-verification.md` | 通過 |
| 附加限制 | quickstart 的指令以 Windows PowerShell 為準；自動測試不連 Google；AI 對話紀錄放 `docs/ai-logs/003/` | 通過 |

**Phase 0 前**：全部通過。

**Phase 1 後重新檢查**：data-model、contracts、quickstart 沒有引入新的違反。學生版快照仍以 strict schema 定義，新增的欄位
（`myAnswers`、`showQuestionText`、`questionTexts`）都只含本組或公開資訊；所有新增的錯誤都有繁體中文 `message` 與 `hint`；
修改 002 的部分（research R-14）不改變 002 的任何對外行為，002 的測試必須照常通過。結果同上。

## 以圖表為藍圖

### 圖與程式的對照

| 圖中元素 | 程式位置 |
|---|---|
| 作答頁（組件圖） | `web/src/pages/student/AnswerSheet.tsx`、`AnswerCard.tsx`、`useSubmitAnswer.ts` |
| 作答矩陣、「顯示題目敘述」開關 | `web/src/pages/teacher/AnswerMatrix.tsx`、`QuestionTextToggle.tsx`（放在 `ActivityControlPage.tsx`） |
| 提交管線 | `server/src/buzzing/buzzing-service.ts`（在 `ActivityService.transact()` 內執行）、`buzzing-handlers.ts` |
| 提交驗證 | `server/src/buzzing/submission-rules.ts`（純函式），答案檢查共用 `shared/src/answers.ts` 的 `checkAnswers` |
| 答案正規化 | `shared/src/answers.ts`（`normalizeAnswer`、`countAnswerCharacters`） |
| 序號產生器 | `server/src/buzzing/buzzing-service.ts`（上一筆事件的 `seq` + 1，在佇列內） |
| 事件紀錄 | `shared/src/buzzing.ts`（schema）；`server/src/storage/jsonl-file.ts`（附加與讀回）；`server/src/activities/json-file-activity-repository.ts`（`appendEvent`、`loadAll`） |
| 判定器、排名規則、純速度規則 | `server/src/buzzing/ranking/ranking-rule.ts`、`speed-rule.ts`、`index.ts`（`rankingRuleFor`） |
| 可見性過濾 | `server/src/buzzing/answer-views.ts`（老師矩陣、本組作答狀態）＋ `server/src/activities/snapshots.ts`（依角色的快照與版本號）＋ `server/src/realtime/broadcaster.ts`（廣播對象） |
| 002 的活動服務、即時通道、活動儲存庫 | `server/src/activities/activity-service.ts`（新增 `transact`）、`server/src/realtime/activity-channel.ts`、`json-file-activity-repository.ts` |
| 類別圖：提交、小題答案、提交結果、事件紀錄 | `shared/src/buzzing.ts`（`SubmissionEvent`、`SubmittedAnswer`、`SubmissionOutcome`、`ActivityEvent`） |
| 類別圖：作答狀態 | `shared/src/realtime.ts`（`MyAnswer`、`TeacherQuestionAnswers`） |
| 類別圖：活動的題目敘述切換紀錄 | `shared/src/activity.ts`（`QuestionTextToggle`、`Activity.questionTextToggles`） |
| 類別圖：判定結果、題目判定 | `server/src/buzzing/ranking/ranking-rule.ts`（`QuestionRanking`） |
| 後續子功能（005 均分上限、006 判錯、004 結果） | 不在本子功能實作；透過 `rankingRuleFor`、`ActivityEvent` 的種類與 `transact()` 銜接（data-model「與其他子功能的關係」） |

類別圖使用中文名稱並附英文別名，程式一律使用英文別名。

### 本次 plan 對圖表的調整

依憲章原則十的補充規定，先修改 .puml 再重新產生 PNG：

1. **判定在產生快照時進行**（組件圖、時序圖）：原本是提交管線呼叫判定器、再把結果交給可見性過濾。判定結果不保存
   （research R-06），改成可見性過濾產生老師版快照時呼叫判定器；提交管線只負責「重送辨識 → 給序號 → 判斷結果 → 附加紀錄」。
2. **在 002 的依序佇列內處理**（組件圖、時序圖）：提交管線經由活動服務的佇列執行，與階段切換共用，所以「結束」與送出
   同時發生時依收到的順序處理（research R-03）。
3. **事件紀錄是逐行附加的檔案**（三張圖）：與活動檔分開保存，寫入磁碟後才回覆（research R-04）。
4. **廣播對象與重送**（組件圖、時序圖）：被接受的提交只送給老師與該組，其他組與大螢幕收不到任何訊息；新增「網路重送」
   一段，同一個提交編號回覆第一次的結果（research R-05、R-08）。送給學生的資料不含序號。
5. **提交結果的種類**（類別圖）：拿掉「不是學生頁面」「題號或組別不正確」，改為「題號不在本回合」並加入「答案數量和小題數不同」。
   老師與大螢幕送出時直接回覆錯誤、不寫紀錄；組別一律取自連線的加入資料，不會不正確（research R-02）。
6. **題目敘述的設定**（類別圖）：活動上的「顯示題目敘述：是／否」改為切換紀錄，目前設定是最後一筆（research R-09）。

## Project Structure

### Documentation (this feature)

```text
specs/003-buzzing/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   └── realtime.md            # student:submit、teacher:set-question-text、快照與廣播、錯誤代碼
├── checklists/
│   ├── requirements.md            # spec 品質檢查（/speckit-specify）
│   └── requirements-quality.md    # 需求品質檢查表（/speckit-checklist，品質關卡 1）
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
```

### Source Code (repository root)

只列出本子功能新增（＋）或修改（～）的檔案；其餘沿用 001、002 的結構。

```text
shared/src/
├── answers.ts                       ＋ normalizeAnswer、countAnswerCharacters、checkAnswers、ANSWER_MAX_LENGTH（research R-07）
├── buzzing.ts                       ＋ SubmittedAnswer、SubmissionOutcome、RejectReason、SubmissionEvent、ActivityEvent、
│                                       SubmitAnswerRequest、SetQuestionTextRequest
├── activity.ts                      ～ schemaVersion 2、QuestionTextToggle、questionTextToggles（讀到 1 版時補上）
├── realtime.ts                      ～ RoundQuestionView.subQuestionLabels、TeacherSnapshot.answers、StudentSnapshot 的
│                                       myAnswers／showQuestionText／questionTexts、新事件
├── api/errors.ts                    ～ 10 個新的錯誤代碼（contracts/realtime.md）
└── index.ts                         ～ 匯出
shared/tests/unit/                   ＋ answers.test.ts、buzzing.test.ts；～ activity.test.ts（1 版升級）、realtime.test.ts

server/src/
├── storage/jsonl-file.ts            ＋ appendJsonLine（附加 + sync）、readJsonLines（截掉不完整的最後一行）
├── activities/
│   ├── activity-repository.ts       ～ appendEvent；loadAll 回傳活動與事件
│   ├── json-file-activity-repository.ts ～ <id>.events.jsonl 的讀寫與修復（research R-11）
│   ├── activity-service.ts          ～ ActivityState、transact()、changePhase 改用 transact、load 讀回事件
│   └── snapshots.ts                 ～ 依角色的版本號、老師矩陣、本組作答狀態、題目敘述
├── buzzing/
│   ├── submission-rules.ts          ＋ decideSubmission（純函式，判斷順序見 research R-02）
│   ├── answer-views.ts              ＋ teacherAnswers、myAnswers、questionTexts（純函式）
│   ├── ranking/
│   │   ├── ranking-rule.ts          ＋ RankingRule、QuestionRanking 型別
│   │   ├── speed-rule.ts            ＋ 純速度規則
│   │   └── index.ts                 ＋ rankingRuleFor(activity)
│   ├── buzzing-service.ts           ＋ submit、setQuestionText（透過 transact）
│   ├── buzzing-handlers.ts          ＋ student:submit、teacher:set-question-text
│   └── messages.ts                  ＋
├── realtime/
│   ├── broadcaster.ts               ～ broadcast(state, audience)
│   └── activity-channel.ts          ～ 合併 003 的事件處理
└── server.ts                        ～ 組裝 BuzzingService 與事件處理
server/tests/
├── helpers/realtime-harness.ts      ～ 學生加入與送出的輔助函式
├── helpers/event-sample.ts          ＋ 產生事件的輔助函式；～ fake-activity-repository、recording-broadcaster、activity-sample
├── unit/buzzing/                    ＋ submission-rules、answer-views、speed-rule、buzzing-service
├── unit/realtime/broadcaster.test.ts ＋ 廣播對象
├── unit/storage/jsonl-file.test.ts  ＋
├── unit/activities/                 ～ snapshots（版本號、過濾）、json-file-activity-repository（事件紀錄）；
│                                       ＋ activity-service-transact（transact、只增不改）
└── integration/                     ＋ buzzing-submit、buzzing-order、buzzing-visibility、buzzing-scale、
                                        buzzing-restart、buzzing-question-text

web/src/
├── session/random-id.ts             ～ 由 participant-id.ts 改名，分頁代碼與提交編號共用
├── pages/student/
│   ├── StudentPhaseView.tsx         ～ 「搶答中」改為作答區
│   ├── AnswerSheet.tsx              ＋ 全部題目的卡片、題目敘述、保留未送出的輸入
│   ├── AnswerCard.tsx               ＋ 輸入框、字數、送出、已送出、本組已送出
│   ├── useSubmitAnswer.ts           ＋ 提交編號、逾時、錯誤訊息
│   └── messages.ts                  ～
├── pages/teacher/
│   ├── ActivityControlPage.tsx      ～ 加入矩陣與開關
│   ├── AnswerMatrix.tsx             ＋
│   ├── QuestionTextToggle.tsx       ＋
│   └── messages.ts                  ～
└── realtime/useActivityChannel.ts   （確認）學生的 key 已含組別，換組時清掉快照與版本號；只補測試
web/tests/                           ＋ answer-card、answer-sheet、answer-matrix、question-text-toggle、use-submit-answer、random-id；
                                        ～ student-page、activity-control-page、use-activity-channel

e2e/buzzing.spec.ts                  ＋ 同組兩個分頁、T2 題組、老師矩陣、其他組不變、結束後拒收
e2e/helpers/activity.ts              ＋ 從 002 的 activity-session.spec.ts 移出的建立活動與學生加入步驟

docs/
├── traceability.md                  ～ 003 的列；R1 加「003（只有學生能送出）」、E4-3 加「003（不送答案）」
└── manual-tests/003-buzzing.md      ＋
```

**Structure Decision**：延續「每個領域一個資料夾」（約定 2）：作答的規則、排名、檢視與流程放在 `server/src/buzzing/`；
保存、記憶體與廣播仍由 `server/src/activities/` 的 `ActivityService` 負責，003 透過 `transact()` 使用，005、006 照同樣方式加入。
畫面與伺服器共用的答案規則放在 `shared/`。

## 實作順序建議（供 /speckit-tasks 參考）

| 階段 | 內容 | 說明 |
|---|---|---|
| 1. Setup | 確認 002 已合併進分支、`npm test` 全部通過；T2 題目集測試資料沿用 | 沒有新套件 |
| 2. 共用基礎 | `shared/` 的答案規則、事件與請求 schema、錯誤代碼、快照擴充；`jsonl-file.ts`；`ActivityState` 與 `transact()`（`changePhase` 改用它，002 測試照常通過）；事件紀錄的保存與讀回；廣播對象；依角色的版本號 | 先完成才能開始各 user story |
| 3. US1 學生作答（P1） | `submission-rules`、`buzzing-service.submit`、`student:submit`、學生版的本組作答狀態、作答卡片與作答區、同組同步 | 題目敘述開關放在 US1 的最後 |
| 4. US2 先後判定（P1） | 純速度規則、`rankingRuleFor`、重送辨識、同時送出的整合測試 | |
| 5. US3 老師矩陣（P1） | `answer-views.teacherAnswers`、老師版快照、`AnswerMatrix` | 三個 P1 完成即可展示「送出 → 判定 → 老師看到」 |
| 6. US4 可見性（P1） | 廣播只送老師與該組、學生版不含順位與序號、`buzzing-visibility` 測試 | 規則在 2、3 已實作，這裡以測試確認並補齊 |
| 7. US5 依階段收件（P2） | 準備中與已結束的拒收、結束與送出同時發生的測試、畫面在已結束時鎖住 | |
| 8. US6 事件紀錄與重新啟動（P2） | 紀錄修復、重新啟動測試、重新整理後顯示已送出 | |
| 9. 收尾 | 規模測試（SC-003）、端對端測試、需求追溯表、人工測試紀錄、diagram-verification | |

依憲章品質關卡 1，`checklists/` 由非負責人的組員全部勾選、組員 Approve 之後，003 才可以合併；implement 可以在勾選前開始。

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| （無） | 沒有需要例外處理的違反 | — |
