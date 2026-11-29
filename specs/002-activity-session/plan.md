# Implementation Plan: 活動與即時同步

**Branch**: `002-activity-session` | **Date**: 2026-10-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-activity-session/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
只新增 `socket.io-client`（與 001 已使用的 Socket.IO 同一套，research R-12）。以 `diagrams/002-session-*.puml`
三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 依提示詞草稿第 9 節的「002 plan」代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔
> B 確定），由 B 審查後再進行 checklist 與 tasks。依開發路線圖，plan 要建立在 001 的文件之上；001 還沒合併到 main，
> 所以先把 001 分支合併進 002 分支（PR #8 的比較基準同步改為 001 分支）。

## Summary

老師輸入 PIN 後取得只屬於該分頁的老師憑證，選擇 001 建立的題目集、設定 2～10 組，伺服器複製題目集內容建立活動（一個回合、
6 字元活動代碼、階段「準備中」）並保存成本機 JSON 檔。學生以代碼查到組別清單後選組，身分保存在分頁的 sessionStorage，
每次 Socket.IO 連線都重新加入該組的房間；大螢幕以代碼加入。老師以 Socket.IO 送出「開始」「結束」，伺服器在同一活動的
依序佇列中檢查階段規則、保存（含伺服器時間）、再把老師版、各組學生版、大螢幕版的完整快照送到各自的房間。
快照帶版本號與伺服器時間，學生版只含公開資訊與自己的組別。伺服器重新啟動後讀回所有活動，學生與大螢幕自動重新加入、
回到原本的階段與組別，老師重新輸入 PIN。研究用原型已確認 52 個連線在 5 毫秒內全部收到快照、重新啟動後 1.2 秒內全部恢復
（[research.md](./research.md) 的「技術驗證」）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001）

**Primary Dependencies**：同 001（express 5.3、socket.io 4.8、zod 4、pino 10、tsx 4、react 19.3、react-router 8、vite 8、
tailwindcss 4.3）；新增 socket.io-client 4.8.4（`web` 的 dependencies、`server` 的 devDependencies）

**Storage**：`data/activities/<id>.json`（含題目集副本；共同需求基準 v0.7 將 E4-4 `.xlsx` 備援延期，不另存原始檔）；老師憑證與各組
線上人數只在伺服器記憶體；學生身分與老師憑證在前端存於各分頁的 sessionStorage

**Testing**：Vitest（單元、整合、元件）、supertest（HTTP）、真實 Socket.IO 伺服器 + socket.io-client（即時同步、
重新連線、重新啟動）、Playwright（多分頁的跨角色端對端測試）；全部不連網、不需要憑證

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge，以多個視窗或分頁模擬老師、
各組與大螢幕（D10）

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：階段切換後所有頁面 1 秒內更新，包括 10 組共 50 個學生頁面（SC-001、SC-002）；網路恢復後 3 秒內
顯示正確狀態（SC-007）；伺服器重新啟動後 10 秒內學生頁面自動恢復（SC-008）

**Constraints**：階段、時間與身分檢查都在伺服器（憲章原則三）；學生端只收到自己組別的資料（R9、FR-027）；
先保存再廣播（D12）；老師 PIN 不進 repo、不進 log；單一程序、單一連接埠

**Scale/Scope**：一位老師；同時數個活動；每個活動 2～10 組、約 50 個學生頁面；本子功能新增 9 個畫面（含 PIN 畫面與身分
選擇首頁）、5 個 HTTP API、5 種用戶端事件與 4 種伺服器事件

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-029 都有基準編號（R1、R3、R6、R9、R11、D1、D2、D5、D6、D11、D12、E4-3），基準 v0.6 已含 clarify 後的 D6（2～10 組）與 D12，現行基準為 v0.7 草稿（PR #7，E4-1、E4-2、E4-4 延期）；PIN 憑證、活動代碼字元集、快照版本號等是設計細節，不是新需求 | 通過 |
| 二、文件先於程式 | plan 對設計的調整已先改 .puml 並重新產生 PNG（見下方「本次 plan 對圖表的調整」）；plan 沒有改動需求，spec 不需要修改 | 通過 |
| 三、伺服器為唯一事實來源 | 階段規則、切換時間、老師身分都由伺服器決定；學生版快照由伺服器依角色產生，組別專屬資料只送到該組的房間；學生與大螢幕的連線沒有任何能改變狀態的事件，送出老師事件會被拒絕 | 通過 |
| 四、不得以固定位置處理外部資料 | 本子功能不讀寫 Guided Notes；建立活動時複製 001 依表頭定位的結果，不新增任何儲存格位置 | 不適用（通過） |
| 五、機敏資料保護 | `TEACHER_PIN` 只來自環境變數或 `.env`（不進版控）；沒設定時產生的 PIN 只印在啟動訊息、不經過 log；PIN 與老師憑證加入 pino 遮蔽規則；憑證放在 `Authorization` 與 Socket.IO 握手內容，不放在網址；端對端測試的 PIN 在執行時隨機產生，repo 不寫任何 PIN | 通過 |
| 六、測試與雙重驗證 | 階段規則、組別檢查、活動代碼、快照過濾、PIN 與憑證都有單元測試（正常與邊界）；HTTP 與 Socket.IO 整合測試涵蓋 SC-001～SC-005、SC-007、SC-008；Playwright 端對端測試為老師 + 4 組學生 + 大螢幕；quickstart 情境 A～H 人工驗證並記錄於 `docs/manual-tests/002-activity-session.md` | 通過 |
| 七、簡單、本機、可擴充 | 單一程序，不使用資料庫或訊息佇列；活動的 `rounds` 是陣列（以回合組織題目，D11）；快照產生器與廣播器是 003～006 加入作答、結果、倒數的位置；排名規則、事件紀錄、答案正規化三個擴充點由 003、005 建立 | 通過 |
| 八、使用者體驗 | 全部繁體中文；HTTP 錯誤與 Socket.IO 回覆都有 `message` 與 `hint`；活動代碼在老師畫面以至少 72px、大螢幕的代碼與階段以至少 64px 顯示；連線中斷時有明確提示 | 通過 |
| 九、子功能與版本控制 | 分支與 specs 目錄同名 `002-activity-session`；commit 以 `docs(002)`、`feat(002)` 開頭；PR 經 A 審查 Approve 後以 merge commit 合併 | 通過 |
| 十、圖表生成 | 三張圖為藍圖，下方列出圖與程式的對照；調整已反映到 .puml 與 PNG；converge 時寫 `diagram-verification.md` | 通過 |
| 附加限制 | quickstart 的指令以 Windows PowerShell 為準；自動測試不連 Google；AI 對話紀錄放 `docs/ai-logs/002/` | 通過 |

**Phase 0 前**：全部通過。

**Phase 1 後重新檢查**：data-model、contracts、quickstart 沒有引入新的違反；學生版與大螢幕版快照以 strict schema 定義，
多出欄位時測試失敗；所有新增的錯誤都有繁體中文 `message` 與 `hint`。結果同上。

## 以圖表為藍圖

### 圖與程式的對照

| 圖中元素 | 程式位置 |
|---|---|
| 老師 PIN 輸入（組件圖、時序圖） | `web/src/pages/teacher/TeacherGate.tsx` |
| 建立活動 | `web/src/pages/teacher/ActivityCreatePage.tsx` |
| 活動清單與控制 | `web/src/pages/teacher/ActivitiesPage.tsx`、`ActivityControlPage.tsx` |
| 輸入代碼與選組；依階段顯示 | `web/src/pages/student/StudentPage.tsx`（`JoinForm`、`GroupPicker`、`StudentPhaseView`） |
| 大螢幕：輸入代碼；活動資訊與階段 | `web/src/pages/screen/ScreenEntryPage.tsx`、`ScreenPage.tsx` |
| 老師 API | `server/src/activities/activity-routes.ts`、`server/src/teacher-auth/teacher-session-routes.ts` |
| 學生 API | `server/src/activities/student-routes.ts` |
| 老師身分驗證（PIN、老師憑證） | `server/src/teacher-auth/`（`teacher-pin.ts`、`teacher-auth.ts`、`teacher-auth-middleware.ts`） |
| 活動服務 | `server/src/activities/activity-service.ts`（依序佇列 `keyed-serial-queue.ts`） |
| 階段規則 | `server/src/activities/phase-rules.ts` |
| 活動代碼產生器 | `server/src/activities/activity-code.ts` |
| 狀態快照產生器 | `server/src/activities/snapshots.ts` |
| 即時通道 Socket.IO | `server/src/realtime/socket.ts`、`activity-channel.ts`、`broadcaster.ts`、`presence.ts`；前端 `web/src/realtime/` |
| 活動儲存庫 | `server/src/activities/activity-repository.ts`；實作 `json-file-activity-repository.ts`（共用 `server/src/storage/json-file.ts`） |
| 時鐘 | 注入的 `clock`（約定 3），由 `server/src/index.ts` 組裝 |
| 題目集儲存庫（001） | `server/src/question-sets/question-set-repository.ts`（只使用介面） |
| 匯入與題目集的頁面和 API（001） | 掛在 `/api/teacher` 與 `/teacher` 之下，自動經過老師驗證 |
| 本機資料 | `data/activities/` |
| 類別圖：活動、回合、題目集副本、階段、階段切換紀錄、組別 | `shared/src/activity.ts` |
| 類別圖：狀態快照與三種角色版本、參與者 | `shared/src/realtime.ts`；老師憑證 `server/src/teacher-auth/teacher-auth.ts`；學生身分 `web/src/session/tab-storage.ts` |
| 後續子功能（003 作答、004 結果、006 倒數） | 不在本子功能實作；透過活動服務、依序佇列、快照產生器與廣播器銜接（data-model「與其他子功能的關係」） |

類別圖使用中文名稱並附英文別名，程式一律使用英文別名。

### 本次 plan 對圖表的調整

依憲章原則十的補充規定，先修改 .puml 再重新產生 PNG：

1. **老師憑證**（三張圖）：PIN 通過後發給該分頁老師憑證，之後的老師操作附上憑證，由伺服器確認；伺服器重新啟動後憑證失效、
   老師重新輸入 PIN（時序圖新增最後兩步；類別圖的「老師」改為老師憑證；research R-01）。
2. **HTTP 與即時通道分工**（組件圖、時序圖）：新增「老師 API」「學生 API」組件。建立活動、活動清單、以代碼查組別走 HTTP；
   加入與開始、結束走即時通道。001 的匯入頁面與 API 同樣需要老師憑證（research R-03、R-13）。
3. **學生身分存在分頁**（時序圖、類別圖）：學生先以代碼查組別，選組後分頁保存「代碼、組別、分頁代碼」，每次重新連線都再次加入
   （research R-02）。
4. **題目集副本**（類別圖）：活動複製題目集的來源、表頭定位、題目與原始 .xlsx，回合題目依題號引用副本；作答格資訊從
   「回合題目」移到「題目集副本」（research R-08）。
5. **版本與發出者**（類別圖、組件圖）：活動與快照加上版本號、快照加上伺服器時間；階段切換紀錄加上發出者；活動服務註明
   「同一活動的操作依序處理：檢查 → 保存 → 更新 → 廣播」（research R-04、R-06）。

## Project Structure

### Documentation (this feature)

```text
specs/002-activity-session/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   ├── http-api.md            # 老師驗證、活動、以代碼查組別
│   └── realtime.md            # Socket.IO 事件、房間、回覆格式
├── checklists/
│   └── requirements.md
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
```

### Source Code (repository root)

只列出本子功能新增（＋）或修改（～）的檔案；其餘沿用 001 plan 的結構。

```text
package.json                         ～ 不變（新增套件在各 workspace）
playwright.config.ts                 ～ 執行時產生 E2E_TEACHER_PIN；webServer 先放入測試題目集
.env.example                         ～ TEACHER_PIN
README.md                            ～ 老師 PIN 的設定方式與啟動訊息
scripts/seed-question-set.mjs        ＋ 把 T2 題目集放進指定的資料目錄（端對端測試與人工測試）

shared/src/
├── activity.ts                      ＋ Phase、Group、Round、PhaseTransition、ActivityQuestionSet、Activity、ActivitySummary
├── realtime.ts                      ～ 事件介面、三種快照、回覆格式、Presence、StudentIdentity
├── api/errors.ts                    ～ 新增錯誤代碼（contracts/http-api.md）
├── api/teacher-session.ts           ＋ PIN 驗證的請求與回應
├── api/activities.ts                ＋ 建立活動、活動清單、以代碼查組別
└── index.ts                         ～ 匯出
shared/tests/unit/                   ＋ activity.test.ts、realtime.test.ts（strict schema）

server/src/
├── config.ts                        ～ TEACHER_PIN（約定 7）
├── logger.ts                        ～ 遮蔽 pin、teacherToken
├── storage/json-file.ts             ＋ writeJsonAtomic（暫存檔 → sync → 改名）、readJsonFile；001 的儲存庫改用
├── teacher-auth/
│   ├── teacher-pin.ts               ＋ 解析設定的 PIN 或產生 6 位數
│   ├── teacher-auth.ts              ＋ verifyPin（SHA-256 + timingSafeEqual）、issueToken、verifyToken
│   ├── teacher-auth-middleware.ts   ＋ /api/teacher 的驗證（POST /session 除外）
│   ├── teacher-session-routes.ts    ＋ POST、GET /api/teacher/session
│   └── messages.ts                  ＋
├── activities/
│   ├── activity-code.ts             ＋ 產生、正規化（R-07）
│   ├── phase-rules.ts               ＋ checkTransition（純函式）
│   ├── group-rules.ts               ＋ 組數 2～10、組名 1～20 字不重複（純函式）
│   ├── keyed-serial-queue.ts        ＋ 以活動編號為鍵的依序佇列（003 共用）
│   ├── activity-repository.ts       ＋ 介面：loadAll、save、saveSourceFile
│   ├── json-file-activity-repository.ts ＋
│   ├── activity-service.ts          ＋ load、create、list、getByCode、changePhase
│   ├── snapshots.ts                 ＋ toTeacherSnapshot、toStudentSnapshot、toScreenSnapshot（純函式）
│   ├── activity-routes.ts           ＋ GET、POST /api/teacher/activities
│   ├── student-routes.ts            ＋ GET /api/student/activities/{code}
│   └── messages.ts                  ＋
├── realtime/
│   ├── socket.ts                    ～ attachRealtime(httpServer, deps)：握手驗證老師憑證、ping 設定
│   ├── activity-channel.ts          ＋ teacher:watch、teacher:change-phase、student:join、student:leave、screen:watch
│   ├── broadcaster.ts               ＋ ActivityBroadcaster.broadcast(activity)
│   └── presence.ts                  ＋ 各組線上人數
├── app.ts                           ～ createApp(deps) 掛上老師驗證與 002 的路由
└── index.ts                         ～ 讀回活動後才開始接受連線；印出產生的 PIN
server/tests/
├── helpers/
│   ├── realtime-harness.ts          ＋ 在連接埠 0 啟動伺服器、建立連線、記錄每個連線收到的內容
│   └── fake-question-set-repository.ts ＋
├── unit/activities/、unit/teacher-auth/、unit/storage/ ＋
└── integration/                     ＋ teacher-auth-api、activities-api、realtime-sync、realtime-auth、
                                        realtime-filtering、realtime-reconnect、realtime-scale、restart-recovery

web/src/
├── App.tsx                          ～ 路由（research R-10）
├── api/client.ts                    ～ 附上 Authorization；TEACHER_AUTH_REQUIRED 時回到 PIN 畫面
├── session/tab-storage.ts           ＋ sessionStorage 包裝
├── realtime/
│   ├── socket.ts                    ＋ 建立 socket.io-client 連線（重新連線參數、前景與網路恢復時立刻重試）
│   └── useActivityChannel.ts        ＋ 加入、快照（忽略舊版本）、連線狀態（003～006 共用）
├── components/                      ＋ ConfirmDialog、ConnectionBanner、PhaseBadge
└── pages/
    ├── HomePage.tsx                 ＋ 選擇身分：老師、學生、大螢幕
    ├── teacher/                     ＋ TeacherGate、TeacherHomePage、ActivitiesPage、ActivityCreatePage、ActivityControlPage
    ├── student/                     ＋ StudentPage、JoinForm、GroupPicker、StudentPhaseView
    └── screen/                      ＋ ScreenEntryPage、ScreenPage
web/tests/                           ＋ TeacherGate、建立活動表單、學生頁階段切換、ConnectionBanner、useActivityChannel

e2e/activity-session.spec.ts         ＋ 老師 + 4 組學生 + 大螢幕的跨角色流程
tests/fixtures/question-sets/
├── T2-group.json                    ＋ 依 001 data-model 格式的 T2 題目集（有 schema 驗證的單元測試）
└── README.md                        ＋ 說明用途

docs/
├── traceability.md                  ～ 002 的列：需求 → spec → 程式 → 測試
└── manual-tests/002-activity-session.md ＋
```

**Structure Decision**：延續 001 的三個 workspace 與「每個領域一個資料夾」（約定 2）。老師驗證是全部老師功能共用的關卡，
獨立成 `teacher-auth/`；活動的規則、服務、快照、路由放在 `activities/`；Socket.IO 的連線、房間與廣播放在 `realtime/`，
003～006 只要在 `activities/`（或自己的領域資料夾）加入規則，並在保存後呼叫廣播器。前端的即時連線集中在 `web/src/realtime/`。

## 實作補充（converge 後記錄）

`/speckit-converge`（2026-10-23）發現實作中有一項 spec 沒有寫到的畫面內容，檢視後保留並在此記錄理由（tasks.md T092）：

- **大螢幕在「準備中」顯示學生的加入方式**（`web/src/pages/screen/ScreenPage.tsx` 的 `JoinHint`、`join-address.ts`）：
  學生要先開啟網站才能輸入代碼（D5），投影在教室前方時一併說明「開啟這個網址，選『學生』，輸入活動代碼並選擇組別」，
  老師不必另外寫在黑板上（憲章原則八）。大螢幕以區網位址開啟時顯示該網址；以本機位址（localhost、127.x.x.x、::1、
  0.0.0.0）開啟時學生連不到，改成「開啟老師提供的網址」。只在「準備中」顯示，內容是公開資訊，不含任何答案（FR-028），
  也不是控制項（FR-004）。測試：`web/tests/screen-page.test.tsx`（本機位址）、`web/tests/screen-join-address.test.tsx`
  （區網位址與判斷規則）。

## 實作順序建議（供 /speckit-tasks 參考）

| 階段 | 內容 | 對應關卡 |
|---|---|---|
| 1. Setup | 加入 `socket.io-client`；`TEACHER_PIN` 設定與 `.env.example`；`seed-question-set.mjs` 與 T2 題目集測試資料；Playwright 設定 | 001 的 G2 之後 |
| 2. 共用基礎 | `shared/` 的活動與即時事件 schema、錯誤代碼；`storage/json-file.ts`；老師 PIN 與憑證、middleware、`TeacherGate`；`api/client.ts` 附上憑證；`realtime-harness` 測試工具 | G2 後 |
| 3. US1 建立活動（P1） | 組別規則、活動代碼、活動儲存庫、活動服務的建立與清單、老師 API、活動清單與建立頁面 | |
| 4. US2 學生加入（P1） | 以代碼查組別、`student:join`／`leave`、學生版快照、線上人數、`useActivityChannel`、學生頁（等待畫面） | |
| 5. US3 階段切換與同步（P1） | 階段規則、依序佇列、`teacher:watch`／`change-phase`、廣播器、活動控制頁與確認對話方塊、學生頁的題號列表與結束畫面 | |
| 6. US4 重新整理、重連、重新啟動（P2） | 重新連線參數與連線提示、啟動時讀回活動、重新啟動的整合測試、老師憑證失效的處理 | |
| 7. US5 大螢幕（P3） | `screen:watch`、大螢幕頁 | |
| 8. 收尾 | 端對端測試、規模測試（SC-002）、需求追溯表、人工測試紀錄、diagram-verification | G3（11/08） |

依憲章品質關卡 1（2026-10-22 修訂），`checklists/` 由非負責人的組員（A）全部勾選、組員 Approve 之後，002 才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件，再改程式與測試。

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| （無） | 沒有需要例外處理的違反 | — |
