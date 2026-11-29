---

description: "002 活動與即時同步的實作任務清單"
---

# Tasks: 活動與即時同步

**Input**: Design documents from `/specs/002-activity-session/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、判定邏輯必須有單元測試、跨角色的主要流程必須有端對端測試
（老師加至少兩組學生），所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段，順序同 spec 的優先順序（US1、US2、US3 為 P1，US4 為 P2，US5 為 P3）。
即時通道的共用部分（伺服器的事件處理骨架、前端的 `useActivityChannel`）放在 Foundational，每個 story 再加入自己的事件。

**Gate**：依憲章品質關卡 1（2026-10-22 修訂），`checklists/requirements-quality.md` 由非負責人的組員（A）全部勾選、組員
Approve 之後，本子功能才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件再改程式與測試。
依開發路線圖，implement 從 001 的 G2（Setup、Foundational 合併）之後開始；implement 一次只做一個 Phase，該 Phase 的
測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story（US1～US5）
- 路徑都相對於 repo 根目錄；指令以 Windows PowerShell 為準
- 「約定 N」指 001 plan 的「全專案共用約定」第 N 點；「R-xx」指本子功能的 research.md

---

## Phase 1: Setup（套件、設定與測試資料）

**Purpose**：加入唯一的新套件、老師 PIN 設定，以及端對端測試與人工測試共用的題目集測試資料

- [X] T001 在 `web/package.json` 的 dependencies 與 `server/package.json` 的 devDependencies 加入 `socket.io-client` `4.8.4`（與伺服器的 `socket.io` 同版本，R-12）；執行 `npm install`，提交 `package-lock.json`；`npm audit --omit=dev` 不得新增弱點
- [X] T002 修改 `server/src/config.ts`：`Config` 新增 `teacherPin: string | null`，讀取 `TEACHER_PIN`；空值或沒有設定時為 `null`；有設定時「去除前後空白後必須是 4～32 個字元、不含空白，否則啟動失敗並說明原因」（R-01），錯誤訊息不得包含設定的值；在 `server/tests/unit/config.test.ts` 加入沒有設定、空字串、前後空白、3 個字元、33 個字元、中間有空白的案例
- [X] T003 [P] 修改 `.env.example`：新增 `TEACHER_PIN=`（留空），繁體中文註解說明「留空時每次啟動會產生新的 6 位數 PIN 並顯示在終端機；要固定 PIN 時填 4～32 個字元」；不得含任何真實值
- [X] T004 [P] 修改 `server/src/logger.ts` 的遮蔽規則，加上 `pin`、`*.pin`、`teacherToken`、`*.teacherToken`（R-01）；在 `server/tests/unit/logger.test.ts` 驗證這四種路徑的值不會出現在輸出中
- [X] T005 [P] 建立 `tests/fixtures/question-sets/T2-group.json`：以 001 的匯入服務讀取 `tests/fixtures/guided-notes/T2-group.xlsx` 產生、依 001 data-model 的 `QuestionSet` 格式（`schemaVersion: 1`、固定的 `id` 與 `importedAt`、`source.kind: 'xlsx'`、`source.storedFile` 為 `<id>.source.xlsx`），並建立 `tests/fixtures/question-sets/README.md` 說明用途與重新產生的方法；在 `server/tests/unit/question-sets/question-set-fixture.test.ts` 以 `QuestionSetSchema` 驗證，並確認題目與重新解析 T2 的結果相同（001 的格式改變時會立刻失敗，R-11）
- [X] T006 建立 `scripts/seed-question-set.mjs <資料目錄>`：把 `tests/fixtures/question-sets/T2-group.json` 複製成 `<資料目錄>/question-sets/<id>.json`，`tests/fixtures/guided-notes/T2-group.xlsx` 複製成 `<資料目錄>/question-sets/<id>.source.xlsx`；目錄不存在時建立；已存在同名檔案時覆蓋；完成後印出「已放入題目集：<名稱>」；沒有給資料目錄時印出用法並以代碼 1 結束
- [X] T007 修改 `playwright.config.ts`：在設定檔頂端 `process.env.E2E_TEACHER_PIN ??= <以 crypto.randomInt 產生的 8 位數字>`（測試程序與伺服器共用同一個值，repo 不寫任何 PIN，R-13）；`webServer.command` 改為清空 `.e2e-data` → `node scripts/seed-question-set.mjs .e2e-data` → 建置與啟動；`webServer.env` 加上 `TEACHER_PIN: process.env.E2E_TEACHER_PIN`

**Checkpoint**：`npm run typecheck`、`npm test` 通過；`node scripts/seed-question-set.mjs data` 可以放入 T2 題目集

---

## Phase 2: Foundational（共用型別、老師驗證、即時通道骨架）

**Purpose**：所有 user story 都需要的型別、保存工具、老師 PIN 與憑證、即時通道與測試工具

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

### 共用型別

- [X] T008 [P] 建立 `shared/src/activity.ts`（約定 5，zod schema 與型別）：`Phase` 為 `z.enum(['preparing', 'running', 'ended'])`；`Group`（`id` 為 `g1`～`g10`；`order` 為 1～10；`name`「去除前後空白後 1～20 字」）；`Round`（`id`、`order`、`questionNumbers` 為正整數陣列）；`PhaseTransition`（`from`、`to`、`at` 為 ISO 8601、`by` 為 `{ kind: 'teacher', teacherSessionId }` 的 discriminated union，006 再加入 `system`）；`ActivityQuestionSet`（`id`、`name`、`importedAt`、`source`、`layout`、`questions`，沿用 001 的 `SourceInfo`、`HeaderLayout`、`Question`）；`Activity`（`schemaVersion: 1`；`id` 為 UUID；`code` 為 6 個字元、只用 `ABCDEFGHJKMNPQRSTUVWXYZ23456789`；`name`「去除前後空白後 1～100 字」；`revision` 為正整數；`transitions` 依時間排序；`groups` 2～10 個、依 `order` 排序；`rounds` 至少 1 個；`sourceFile: string | null`），並加上 data-model 的驗證規則：「`phase` 必須等於最後一筆切換紀錄的 `to`（沒有紀錄時為 `'preparing'`）；`rounds[].questionNumbers` 都必須存在於 `questionSet.questions`；組別編號與組名不重複」；`ActivitySummary`（`id`、`name`、`code`、`phase`、`createdAt`、`groupCount`、`questionCount`）
- [X] T009 [P] 修改 `shared/src/realtime.ts`（contracts/realtime.md）：用戶端事件內容 `TeacherWatchRequest { activityId }`、`ChangePhaseRequest { activityId, to: 'running' | 'ended' }`、`StudentJoinRequest { code, groupId, participantId }`（`participantId`「32 個十六進位字元」）、`StudentLeaveRequest {}`、`ScreenWatchRequest { code }`；回覆 `Ack<T>`（`{ ok: true, ... }` 或 `{ ok: false, error: { code, message, hint, details? } }`）；快照的公開資訊（`activityId`、`code`、`name`、`phase`、`groups`、`round: { id, questions: { number, type, subQuestionCount }[] }`、`revision`、`serverTime`）；`TeacherSnapshot`（另有 `createdAt`、`transitions`、`questionSetName`、`round.questions[].description`、`presence`）；`StudentSnapshot`（另有 `myGroup: { id, name }`）與 `ScreenSnapshot` 以 `z.strictObject` 定義（R-05）；`Presence { activityId, online: Record<groupId, number> }`；`StudentIdentity { code, activityId, groupId, participantId }`；以這些型別填入 `ClientToServerEvents`（每個事件都帶回覆函式）與 `ServerToClientEvents`（`teacher:snapshot`、`student:snapshot`、`screen:snapshot`、`teacher:presence`）
- [X] T010 [P] 修改 `shared/src/api/errors.ts`：新增 contracts/http-api.md「新增的錯誤代碼」表的全部代碼與 HTTP 狀態（`TEACHER_AUTH_REQUIRED` 401、`PIN_INCORRECT` 401、`NOT_TEACHER`、`ACTIVITY_NOT_FOUND` 404、`ACTIVITY_CODE_NOT_FOUND` 404、`GROUP_NOT_FOUND` 404、`INVALID_GROUP_COUNT` 422、`INVALID_GROUP_NAME` 422、`INVALID_ACTIVITY_NAME` 422、`PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED`、`PHASE_BACKWARD` 409）；建立 `shared/src/api/teacher-session.ts`（`TeacherSessionRequest { pin }`：去除前後空白後 1～64 字；`TeacherSessionResponse { token }`）與 `shared/src/api/activities.ts`（`CreateActivityRequest { questionSetId, name?, groups }`：`groups`「字串陣列、最多 50 個元素」；`CreateActivityResponse { activity: ActivitySummary }`；`ActivityListResponse { activities }`；`StudentActivityResponse { activityId, code, name, phase, groups }`）；從 `shared/src/index.ts` 匯出 T008～T010 的全部型別
- [X] T011 [P] 寫 `shared/tests/unit/activity.test.ts` 與 `shared/tests/unit/realtime.test.ts`：代碼字元集（含 0、O、1、I、L 時失敗）、組數 1 與 11 失敗、`phase` 與最後一筆切換紀錄不一致時失敗、回合題號不在題目集時失敗；`StudentSnapshot`、`ScreenSnapshot` 多出任何欄位（例如 `description`、`presence`、另一組的 `myGroup`）時解析失敗；`participantId` 長度或字元不對時失敗

### 保存工具

- [X] T012 建立 `server/src/storage/json-file.ts`：`writeFileAtomic(path, data)`（先寫 `<檔名>.tmp`、呼叫 `filehandle.sync()`、再改名覆蓋）、`writeJsonAtomic(path, value)`（2 格縮排、結尾換行）、`readJsonFile(path, schema)`（不存在回傳 `null`；格式錯誤丟出含檔名的錯誤），R-08；把 001 的 `server/src/question-sets/json-file-question-set-repository.ts` 改用這些函式（重構，不改行為，001 的測試必須全部通過）；並寫 `server/tests/unit/storage/json-file.test.ts`（寫入後讀回相同、寫入中途失敗時原檔不變、沒有留下 `.tmp`）

### 老師 PIN 與憑證（FR-001～FR-003）

- [X] T013 [P] 寫 `server/tests/unit/teacher-auth/teacher-pin.test.ts`：有設定時直接使用；沒有設定時以注入的亂數產生 6 位數字（含開頭為 0 的情況，例如 `004219`），並標示為「本次啟動產生」
- [X] T014 [P] 寫 `server/tests/unit/teacher-auth/teacher-auth.test.ts`：正確 PIN 發出憑證（43 個字元的 base64url）與老師頁面編號（UUID）；錯誤 PIN、空字串、長度不同的 PIN 都不發出；前後空白不影響比對；`verify` 對發出的憑證回傳同一個 `sessionId`，對未發出或格式錯誤的憑證回傳 `null`；新的 `TeacherAuth` 實例不承認舊實例發出的憑證（模擬重新啟動）
- [X] T015 建立 `server/src/teacher-auth/teacher-pin.ts`（`resolveTeacherPin(configured, randomInt) → { pin, generated }`）、`server/src/teacher-auth/teacher-auth.ts`（`TeacherAuth`：`verifyPin` 先把兩邊各做 SHA-256 再用 `crypto.timingSafeEqual`；`issue()` 產生 32 個隨機位元組的 base64url 憑證與 UUID 老師頁面編號，存在記憶體的 `Map`；`verify(token)`），以及 `server/src/teacher-auth/messages.ts`（`PIN 不正確`／hint 說明 PIN 在 `.env` 的 `TEACHER_PIN` 或啟動訊息中，不含 PIN 的任何部分；`需要老師 PIN`／`請重新輸入老師 PIN`），R-01
- [X] T016 建立 `server/src/teacher-auth/teacher-auth-middleware.ts`（讀 `Authorization: Bearer <憑證>`，沒有、格式不對或 `verify` 失敗時丟出 `TEACHER_AUTH_REQUIRED`；成功時把 `TeacherSession` 放在 `res.locals.teacher`）與 `server/src/teacher-auth/teacher-session-routes.ts`（`POST /api/teacher/session`：以 `TeacherSessionRequest` 驗證，正確回 `201 { token }`，錯誤回 `401 PIN_INCORRECT`；`GET /api/teacher/session`：通過 middleware 回 `204`）
- [X] T017 修改 `server/src/app.ts`：`AppDeps` 加上 `teacherAuth`；在 `/api/teacher` 先掛 `teacher-session-routes`，再掛 middleware（`POST /session` 以外全部經過），最後才是 001 的匯入與題目集路由（R-13）；修改 `server/tests/helpers/test-app.ts`：建立 `TeacherAuth`（固定測試 PIN）並提供 `teacherToken()` 取得憑證；修改 001 的 `server/tests/integration/import-google-api.test.ts`、`import-xlsx-api.test.ts`、`question-sets-api.test.ts`、`app.test.ts`，每個 `/api/teacher` 請求都附上憑證
- [X] T018 寫 `server/tests/integration/teacher-auth-api.test.ts`：PIN 正確回 201 與憑證、錯誤回 401 `PIN_INCORRECT` 且回應不含正確 PIN；沒有憑證、`Bearer` 後面是亂碼、`Basic` 格式時，`/api/teacher` 之下的**每一個**路由（含 001 的匯入與題目集 API）都回 401 `TEACHER_AUTH_REQUIRED`；`/api/health` 不需要憑證（SC-004 的 HTTP 部分）
- [X] T019 修改 `server/src/index.ts`：以 `resolveTeacherPin(config.teacherPin, crypto.randomInt)` 取得 PIN 並建立 `TeacherAuth`；產生的 PIN 只用 `console.log` 印一次「老師 PIN（本次啟動產生）：xxxxxx。要固定 PIN 時，在 .env 設定 TEACHER_PIN」，不經過 pino；設定的 PIN 從不輸出，只印「老師 PIN：已由 .env 設定」

### 前端：分頁保存與老師驗證

- [X] T020 [P] 建立 `web/src/session/tab-storage.ts`：包裝 `sessionStorage` 的讀、寫、刪，每個操作都用 try/catch，無法使用時當成沒有資料；鍵 `buzzer.teacherToken`（字串）與 `buzzer.student`（`StudentIdentity`，讀取時以 schema 驗證，不符合就刪除並回傳 `null`），R-10；並寫 `web/tests/tab-storage.test.ts`
- [X] T021 修改 `web/src/api/client.ts`：有老師憑證時附上 `Authorization: Bearer`；收到 `TEACHER_AUTH_REQUIRED` 時清掉憑證並通知訂閱者（`onTeacherAuthRequired(listener)`）；新增 `createTeacherSession(pin)`、`checkTeacherSession()`；在 `web/tests/api-client.test.ts` 加入附上憑證、401 時清掉憑證並通知的測試
- [X] T022 [P] 寫 `web/tests/teacher-gate.test.tsx`：沒有憑證時只顯示「輸入老師 PIN」，看不到任何老師功能；PIN 錯誤時顯示「PIN 不正確」並停在輸入畫面；PIN 正確後顯示子頁面並保存憑證；有憑證但 `checkTeacherSession` 回 401 時回到 PIN 畫面；之後任何 API 回 `TEACHER_AUTH_REQUIRED` 時也回到 PIN 畫面
- [X] T023 建立 `web/src/pages/teacher/TeacherGate.tsx`：PIN 輸入（`type="password"`、`autoComplete="off"`）、送出中狀態、錯誤訊息（`ErrorMessage`）；通過後以 `<Outlet />` 顯示老師頁面；訂閱 `onTeacherAuthRequired` 回到 PIN 畫面（FR-001、FR-002）
- [X] T024 修改 `web/src/App.tsx` 的路由（R-10）：`/` 為新的 `web/src/pages/HomePage.tsx`（選擇身分：老師、學生、大螢幕三個大按鈕）；`/teacher` 之下全部包在 `TeacherGate` 與老師用的 `Layout` 裡：`/teacher`（`web/src/pages/teacher/TeacherHomePage.tsx`：活動、匯入學習單、題目集）、001 的 `/teacher/import`、`/teacher/question-sets` 不變；`Layout` 的導覽加上「活動」；`web/tests/app.test.tsx` 改為驗證新的首頁與 `/teacher` 需要 PIN
- [X] T025 建立 `e2e/helpers/teacher.ts`（`enterTeacherPin(page)`：在 PIN 畫面輸入 `process.env.E2E_TEACHER_PIN` 並等待老師首頁）；修改 001 的 `e2e/import-xlsx.spec.ts` 與 `e2e/smoke.spec.ts`：開啟老師頁面後先輸入 PIN；題目集清單不再假設一開始是空的（T007 已放入 T2 題目集）

### 即時通道骨架與測試工具

- [X] T026 修改 `server/src/realtime/socket.ts`：`attachRealtime(httpServer, deps)`，`deps` 含 `teacherAuth`、`logger`；伺服器設定 `pingInterval: 10000`、`pingTimeout: 5000`（R-09）；握手時若有 `auth.teacherToken` 就以 `teacherAuth.verify` 驗證，成功時在 `socket.data.teacher` 記下 `TeacherSession`，失敗時不拒絕連線；建立 `server/src/realtime/activity-channel.ts` 的事件註冊骨架：每個事件先檢查有回覆函式（沒有就忽略）、以 shared schema 驗證內容（失敗回覆 `VALIDATION_ERROR`）、`ApiError` 轉成 `{ ok: false, error }`、其他錯誤回覆 `INTERNAL_ERROR` 並只把細節寫進 log；002 沒有定義的事件不處理
- [X] T027 [P] 建立 `server/tests/helpers/fake-question-set-repository.ts`（記憶體中的 `QuestionSetRepository`，預設放入 `tests/fixtures/question-sets/T2-group.json` 與它的 .xlsx）與 `server/tests/helpers/realtime-harness.ts`：在連接埠 0 啟動完整伺服器（暫存資料目錄、假時鐘、依序產生的編號）、建立 `socket.io-client` 連線（`transports: ['websocket']`）、記錄每個連線收到的全部事件與回覆、提供 `waitFor(條件, 逾時)`、`stop()` 與「用同一個資料目錄重新啟動」（R-11）
- [X] T028 [P] 建立 `web/src/realtime/socket.ts`：`createSocket(auth?)` 建立 `socket.io-client` 連線，設定 `reconnectionDelay: 500`、`reconnectionDelayMax: 1500`、`randomizationFactor: 0.3`；頁面回到前景（`visibilitychange`）或瀏覽器回報網路恢復（`online`）時，若仍未連線就立刻呼叫 `socket.connect()`（R-09）
- [X] T029 寫 `web/tests/use-activity-channel.test.tsx`（以假的 socket）：每次 `connect` 都送出呼叫端提供的加入事件；加入回覆與廣播的快照以「`revision` 比目前小就忽略，否則整份取代」更新；切換到另一個活動時先清掉快照與版本號；連線狀態依 `connect`、`disconnect`、`connect_error` 變成「已連線」「重新連線中」；加入回覆錯誤時提供錯誤給畫面
- [X] T030 建立 `web/src/realtime/useActivityChannel.ts`（T029 的行為；003～006 共用，R-10）

**Checkpoint**：老師頁面需要 PIN、001 的測試與端對端測試在加上 PIN 後全部通過；即時通道可以連線但還沒有活動事件

---

## Phase 3: User Story 1 - 老師建立活動（Priority: P1）🎯 MVP

**Goal**：老師輸入 PIN 後選題目集、設定組別、建立活動並取得活動代碼；活動保存在本機檔案

**Independent Test**：以 `seed-question-set.mjs` 放入 T2 題目集，輸入 PIN 進入老師頁面，選擇題目集、保留預設組別建立活動，
畫面顯示活動代碼、4 個組別與「準備中」，活動出現在活動清單的最前面

### Tests for User Story 1

- [X] T031 [P] [US1] 寫 `server/tests/unit/activities/group-rules.test.ts`：2 組與 10 組通過；1 組、11 組回傳 `INVALID_GROUP_COUNT`（`details: { min: 2, max: 10, actual }`）；空白（含只有全形空白）、21 字回傳 `INVALID_GROUP_NAME`（`reason: 'empty' | 'too-long'`，`groupIndex` 指出是哪一組）；去除前後空白後相同的組名回傳 `reason: 'duplicate'` 與 `duplicateOfIndex`，訊息為「第 3 組的名稱和第 1 組重複。」；名稱以去除前後空白後的值保存
- [X] T032 [P] [US1] 寫 `server/tests/unit/activities/activity-code.test.ts`：產生的代碼為 6 個字元且都在 `ABCDEFGHJKMNPQRSTUVWXYZ23456789` 之中；正規化會做 NFKC、去除前後空白、轉大寫（` k7m2qx `、全形 `Ｋ７Ｍ２ＱＸ` 都變成 `K7M2QX`）；以注入的亂數讓前兩次產生已存在的代碼，第三次才成功；連續 20 次重複時丟出錯誤（R-07）
- [X] T033 [P] [US1] 寫 `server/tests/unit/activities/json-file-activity-repository.test.ts`：保存後 `loadAll` 讀回相同內容；`saveSourceFile` 寫出 `<id>.source.xlsx`；格式錯誤、`phase` 與切換紀錄不一致、檔名與 `id` 不一致的檔案略過並記錄 log，其他活動照常讀回；資料目錄不存在時回傳空陣列
- [X] T034 [P] [US1] 寫 `server/tests/unit/activities/activity-service-create.test.ts`（假的題目集儲存庫與活動儲存庫）：建立後 `phase` 為 `'preparing'`、`revision` 為 1、`transitions` 為空、一個回合依題目集順序包含全部題號（FR-008）、題目集內容被複製（之後修改假儲存庫中的題目集不影響活動）；`name` 省略時使用題目集名稱，提供時去除前後空白；題目集來源是 .xlsx 時複製原始檔並記錄 `sourceFile`，原始檔不存在時 `sourceFile` 為 `null` 並記錄 log；題目集不存在回傳 `QUESTION_SET_NOT_FOUND`；`list()` 依 `createdAt` 由新到舊
- [X] T035 [P] [US1] 寫 `server/tests/integration/activities-api.test.ts`：`POST /api/teacher/activities` 成功回 201 與 `ActivitySummary`；組數、組名、活動名稱、題目集錯誤分別回 422／404 與 contracts 的錯誤格式；`groups` 超過 50 個回 `VALIDATION_ERROR`；`GET /api/teacher/activities` 由新到舊、沒有活動時為空陣列；沒有憑證時兩個路由都回 401；資料目錄出現 `activities/<id>.json` 與 `<id>.source.xlsx`
- [X] T036 [P] [US1] 寫 `web/tests/activity-create-page.test.tsx`：題目集選單列出題目集清單；選擇後活動名稱預設為題目集名稱；預設 4 組「第 1 組」～「第 4 組」；可以新增與刪除組別，少於 2 組時不能再刪、10 組時不能再加；伺服器回傳 `INVALID_GROUP_NAME` 時在對應組別旁顯示訊息；沒有任何題目集時顯示「請先匯入學習單，建立題目集」與前往匯入頁的連結；建立成功後前往控制頁
- [X] T037 [P] [US1] 寫 `web/tests/activities-page.test.tsx`：清單顯示名稱、代碼、階段（中文）、建立時間（台北時間 `YYYY-MM-DD HH:mm`），最新的在前；沒有活動時顯示說明與「建立活動」按鈕

### Implementation for User Story 1

- [X] T038 [P] [US1] 建立 `server/src/activities/group-rules.ts`（`checkGroups(names)`：組數「2～10 組」、組名「去除前後空白後 1～20 字」且不重複，回傳去除空白後的名稱或 `ApiError`）與 `server/src/activities/messages.ts`（本子功能全部的繁體中文訊息與下一步，憲章原則八）
- [X] T039 [P] [US1] 建立 `server/src/activities/activity-code.ts`：`ACTIVITY_CODE_ALPHABET`、`generateActivityCode(exists, randomInt)`（最多 20 次）、`normalizeActivityCode(input)`
- [X] T040 [US1] 建立 `server/src/activities/activity-repository.ts`（介面：`loadAll()`、`save(activity)`、`saveSourceFile(id, data)`）與 `server/src/activities/json-file-activity-repository.ts`（`<DATA_DIR>/activities/`，使用 T012 的保存工具，讀取時以 `ActivitySchema` 驗證）
- [X] T041 [US1] 建立 `server/src/activities/activity-service.ts`：建構參數 `{ repository, questionSets, clock, newId, randomInt, logger, broadcaster }`；`load()`（讀回全部活動放在記憶體，以 `id` 與 `code` 建立索引）、`create(request)`（檢查組別與名稱 → 讀取題目集 → 產生代碼 → 組成活動 → 先保存原始檔再保存活動 → 放入記憶體）、`list()`、`getById(id)`、`getByCode(code)`（先正規化）
- [X] T042 [US1] 建立 `server/src/activities/activity-routes.ts`（`GET`、`POST /api/teacher/activities`），在 `server/src/app.ts` 掛在老師驗證之後；修改 `server/src/index.ts`：組裝 `JsonFileActivityRepository` 與 `ActivityService`，**先 `await activityService.load()` 再開始 `listen`**（R-08）；修改 `server/tests/helpers/test-app.ts` 一併組裝
- [X] T043 [US1] 在 `server/src/activities/snapshots.ts` 建立 `toTeacherSnapshot(activity, presence, serverTime)`（純函式；含題目敘述，`round.questions` 依回合題號從題目集副本產生，`subQuestionCount` 為小題數）；在 `activity-channel.ts` 加入 `teacher:watch`：不是老師回覆 `TEACHER_AUTH_REQUIRED`、找不到活動回覆 `ACTIVITY_NOT_FOUND`；成功時離開原本的房間、加入 `a:<activityId>:teacher`，回覆 `{ ok: true, snapshot }`；並在 `server/tests/unit/activities/snapshots.test.ts` 寫老師版的測試
- [X] T044 [US1] 在 `web/src/api/client.ts` 新增 `listActivities()`、`createActivity(request)`（回應以 shared schema 驗證）；建立 `web/src/components/PhaseBadge.tsx`（準備中、搶答中、已結束三種顏色與文字）
- [X] T045 [US1] 建立 `web/src/pages/teacher/ActivitiesPage.tsx`（`/teacher/activities`，T037）與 `web/src/pages/teacher/ActivityCreatePage.tsx`（`/teacher/activities/new`，T036；畫面上的組數與組名檢查只是提示，以伺服器回覆為準，FR-006）
- [X] T046 [US1] 建立 `web/src/pages/teacher/ActivityControlPage.tsx`（`/teacher/activities/:activityId`）：以 `useActivityChannel` 送出 `teacher:watch`，以至少 72px 的字顯示活動代碼（FR-009、憲章原則八），顯示活動名稱、`PhaseBadge`、組別清單與題號列表；加入路由與導覽

**Checkpoint**：US1 的單元、整合、元件測試通過；在瀏覽器輸入 PIN 建立活動，控制頁顯示代碼、4 組與「準備中」

---

## Phase 4: User Story 2 - 學生加入活動（Priority: P1）

**Goal**：學生輸入代碼、選組加入；身分只屬於分頁；老師看到各組線上頁面數

**Independent Test**：建立活動後，在同一個瀏覽器開 4 個學生分頁分別加入 4 組，每個分頁顯示自己的組別與等待畫面、沒有任何
老師控制項；任一分頁重新整理後仍是原本的組別；老師控制頁的線上人數正確

### Tests for User Story 2

- [X] T047 [P] [US2] 在 `server/tests/unit/activities/snapshots.test.ts` 加入學生版：只含公開資訊與 `myGroup`（自己的組別），不含題目敘述、`presence`、`transitions`；以 `StudentSnapshotSchema`（strict）解析通過
- [X] T048 [P] [US2] 在 `server/tests/integration/activities-api.test.ts` 加入 `GET /api/student/activities/{code}`：小寫、前後空白、全形代碼都找得到；回應只有 `activityId`、`code`、`name`、`phase`、`groups`；不存在回 404 `ACTIVITY_CODE_NOT_FOUND`（「找不到這個活動代碼」／「請向老師確認代碼後重新輸入」）；不需要憑證
- [X] T049 [P] [US2] 建立 `server/tests/integration/realtime-sync.test.ts`（使用 realtime-harness；US3、US5 再加入同步的測試），先寫加入與線上人數：`student:join` 成功回覆 `{ ok: true, activityId, group, snapshot }`，快照的 `myGroup` 是自己的組別；代碼不存在回覆 `ACTIVITY_CODE_NOT_FOUND`、組別不存在回覆 `GROUP_NOT_FOUND`；兩個連線加入第 1 組、一個加入第 2 組時，老師收到 `teacher:presence` 為 `{ g1: 2, g2: 1, ... }`；`student:leave` 與斷線後人數減少；同一條連線改加入另一組時先離開原本的房間，人數正確；`participantId` 格式錯誤回覆 `VALIDATION_ERROR`
- [X] T050 [P] [US2] 寫 `web/tests/student-page.test.tsx`：輸入代碼 → 顯示組別按鈕 → 選組後保存 `StudentIdentity` 並顯示等待畫面（活動名稱、自己的組別、「等待老師開始」），畫面沒有任何老師控制項；代碼不存在時顯示「找不到這個活動代碼」並可以重新輸入；分頁已有身分時直接以該身分加入；加入回覆 `GROUP_NOT_FOUND` 或 `ACTIVITY_CODE_NOT_FOUND` 時清掉身分、回到輸入代碼畫面；按「離開活動」後清掉身分並回到輸入代碼畫面

### Implementation for User Story 2

- [X] T051 [P] [US2] 在 `server/src/activities/snapshots.ts` 加入 `toStudentSnapshot(activity, groupId, serverTime)`
- [X] T052 [P] [US2] 建立 `server/src/activities/student-routes.ts`（`GET /api/student/activities/:code`，伺服器端正規化代碼），在 `server/src/app.ts` 掛在 `/api/student`
- [X] T053 [US2] 建立 `server/src/realtime/presence.ts`：以活動與組別記錄目前在房間內的連線編號集合，提供 `join`、`leave`、`countsFor(activityId)`；重新啟動後從 0 開始（data-model「Presence」）
- [X] T054 [US2] 在 `activity-channel.ts` 加入 `student:join`（正規化代碼 → 找活動與組別 → 離開原本的房間 → 加入 `a:<activityId>:g:<groupId>` → 在 `socket.data` 記下角色、活動、組別與 `participantId` → 回覆學生版快照 → 對老師房間送 `teacher:presence`）、`student:leave`（離開房間、清掉 `socket.data`、更新人數）與斷線時的人數更新；`teacher:watch` 成功後也送一次 `teacher:presence`
- [X] T055 [US2] 在 `web/src/api/client.ts` 新增 `getStudentActivity(code)`；建立 `web/src/pages/student/StudentPage.tsx`（`/student`，在老師 `Layout` 之外）、`JoinForm.tsx`（輸入代碼，`autoCapitalize="characters"`）、`GroupPicker.tsx`（大按鈕列出組別）、`StudentPhaseView.tsx`（準備中：等待畫面；頁面上方顯示自己的組別與「離開活動」）；`participantId` 以 `crypto.getRandomValues` 產生 16 個隨機位元組的十六進位字串（R-02）
- [X] T056 [US2] 在 `ActivityControlPage.tsx` 顯示每一組目前線上的學生頁面數（FR-016），並註明「同一位學生開多個分頁會分別計算」

**Checkpoint**：US2 測試通過；4 個學生分頁分別加入 4 組，老師畫面的人數正確，重新整理後組別不變

---

## Phase 5: User Story 3 - 階段切換與即時同步（Priority: P1）

**Goal**：只有老師可以依序切換「準備中 → 搶答中 → 已結束」，所有頁面 1 秒內同步

**Independent Test**：老師加上 2 組學生（每組 2 個分頁）共 5 個頁面，老師按「開始」再按「結束」，每次 5 個頁面都在 1 秒內
更新；從學生頁面送出切換要求，伺服器拒絕

### Tests for User Story 3

- [X] T057 [P] [US3] 寫 `server/tests/unit/activities/phase-rules.test.ts`：3 × 3 全部組合依 data-model 的表格回傳成功、`PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED`（「要先開始搶答，才能結束」）或 `PHASE_BACKWARD`（已結束 → 搶答中為「活動已結束，不能重新開始」）
- [X] T058 [P] [US3] 寫 `server/tests/unit/activities/keyed-serial-queue.test.ts`：同一個鍵的工作依送入順序一個一個執行、前一個失敗不影響下一個、不同鍵可以同時執行、完成後不留下空的佇列
- [X] T059 [P] [US3] 寫 `server/tests/unit/activities/activity-service-phase.test.ts`：切換成功時 `revision` 加 1、新增 `{ from, to, at: 注入的時鐘時間, by: { kind: 'teacher', teacherSessionId } }`、先保存再呼叫廣播器；活動儲存庫保存失敗時回傳 `INTERNAL_ERROR`、記憶體中的階段與版本號不變、不呼叫廣播器；兩個切換要求同時送入時只有一個成功，另一個為 `PHASE_ALREADY_CURRENT`
- [X] T060 [P] [US3] 在 `server/tests/integration/realtime-sync.test.ts` 加入階段同步：老師 1 個（另開第二個老師連線）、2 組各 2 個學生連線、大螢幕 1 個；老師開始與結束時，所有連線都在 1 秒內收到新的快照（以實際量測判斷，SC-001）；學生收到的題號列表為 T2 的第 1～4 題、題組的 `subQuestionCount` 為 2；兩個老師連線同時送出開始，只有一個回覆成功；回覆的快照和廣播的內容相同
- [X] T061 [P] [US3] 寫 `server/tests/integration/realtime-auth.test.ts`：已加入的學生連線與大螢幕連線送出 `teacher:change-phase` 回覆 `NOT_TEACHER`；沒有憑證或憑證無效、也還沒加入任何角色的連線送出 `teacher:change-phase` 回覆 `TEACHER_AUTH_REQUIRED`；任何不是老師的連線送出 `teacher:watch` 都回覆 `TEACHER_AUTH_REQUIRED`（contracts/realtime.md）；所有連線都沒有收到新的快照，活動檔案的階段不變（SC-004）；內容不符合 schema（例如 `to: 'preparing'`）回覆 `VALIDATION_ERROR`；沒有附回覆函式的事件不改變任何狀態
- [X] T062 [P] [US3] 寫 `server/tests/integration/realtime-filtering.test.ts`：4 組各 2 個學生連線，走完加入、開始、結束；記錄每個學生連線收到的全部事件與回覆，以 strict schema 解析全部通過，其中屬於其他組別的 `myGroup` 出現 0 次、題目敘述出現 0 次（SC-005、FR-027）
- [X] T063 [P] [US3] 寫 `web/tests/activity-control-page.test.tsx`：準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按；按下後先出現確認對話方塊，說明要切換到哪個階段與「切換後不能復原」，取消時不送出；伺服器回覆錯誤時顯示訊息與下一步；並在 `web/tests/student-page.test.tsx` 加入搶答中顯示題號列表（題組標示「2 小題」）、已結束自動顯示「搶答已結束」

### Implementation for User Story 3

- [X] T064 [P] [US3] 建立 `server/src/activities/phase-rules.ts`（`checkTransition(from, to)` 純函式，R-06）
- [X] T065 [P] [US3] 建立 `server/src/activities/keyed-serial-queue.ts`（以活動編號為鍵的 Promise 佇列；003 共用）
- [X] T066 [US3] 建立 `server/src/realtime/broadcaster.ts`：`ActivityBroadcaster.broadcast(activity)` 以三個快照函式產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份（大螢幕版由 US5 補上之前先送公開資訊），分別送到 `a:<id>:teacher`、`a:<id>:g:<groupId>`、`a:<id>:screen`；不送到任何包含所有學生的房間（R-03、R-05）
- [X] T067 [US3] 在 `activity-service.ts` 加入 `changePhase(activityId, to, teacher)`：在 `KeyedSerialQueue` 內「讀目前狀態 → `checkTransition` → 組成新版本（`revision` + 1、加入切換紀錄）→ 保存 → 更新記憶體 → 廣播」，保存失敗時記憶體不變（R-06、R-08）；在 `activity-channel.ts` 加入 `teacher:change-phase`：學生或大螢幕的連線回覆 `NOT_TEACHER`，沒有老師身分回覆 `TEACHER_AUTH_REQUIRED`，成功回覆 `{ ok: true, snapshot }`
- [X] T068 [P] [US3] 建立 `web/src/components/ConfirmDialog.tsx`：以 `<dialog>` 實作，標題、說明、「確定」「取消」兩個按鈕，開啟時焦點在「取消」，按 Esc 等於取消（FR-021；001 的 T076 之後也使用）
- [X] T069 [US3] 在 `ActivityControlPage.tsx` 加入「開始」「結束」按鈕與確認對話方塊（「開始搶答後，學生就可以作答，不能回到準備中。」／「結束後所有作答都不再接受，不能重新開始。」），送出 `teacher:change-phase`，錯誤以 `ErrorMessage` 顯示；顯示每次切換的時間（台北時間）
- [X] T070 [US3] 在 `StudentPhaseView.tsx` 加入搶答中（本回合的全部題號；題組標示小題數；每題保留作答區的位置給 003，目前顯示「作答功能即將開放」）與已結束（「搶答已結束」，結果內容由 004 補上）兩種畫面（FR-018、FR-019）

**Checkpoint**：US3 測試通過；5 個頁面同時開著，老師開始與結束時全部在 1 秒內更新

---

## Phase 6: User Story 4 - 重新整理、中途加入、斷線重連、伺服器重新啟動（Priority: P2）

**Goal**：任何情況下頁面都直接顯示伺服器上目前的階段，學生仍是原本的組別；伺服器重新啟動後活動全部恢復

**Independent Test**：搶答中才加入的分頁直接看到「搶答中」；重新整理後組別與階段正確；中斷再恢復網路後自動回到目前階段；
重新啟動伺服器後活動清單與各活動的階段不變，學生分頁自動回到原本的組別

### Tests for User Story 4

- [X] T071 [P] [US4] 寫 `server/tests/integration/realtime-reconnect.test.ts`：學生連線以 `socket.io.engine.close()` 中斷（R-11），中斷期間老師結束活動；用戶端自動重新連線並重新送出 `student:join` 後，3 秒內收到「已結束」的快照，組別不變（SC-007）；搶答中才加入的連線第一份快照就是「搶答中」（US4 情境 1）；已結束的活動仍可以加入，直接收到「已結束」
- [X] T072 [P] [US4] 寫 `server/tests/integration/restart-recovery.test.ts`：同一個暫存資料目錄建立「準備中」「搶答中」「已結束」三個活動 → 停止伺服器 → 用同一個資料目錄啟動新的伺服器 → 活動的數量、代碼、組別、階段、切換紀錄與 `revision` 完全相同；仍開著的學生與大螢幕連線在 10 秒內自動重新加入並收到重新啟動前的階段與組別（SC-008）；舊的老師憑證收到 `TEACHER_AUTH_REQUIRED`；切換階段的回覆送出前，活動檔案已經是新的階段（FR-022）
- [X] T073 [P] [US4] 寫 `web/tests/connection-banner.test.tsx`：連線狀態為「重新連線中」時顯示「連線中斷，正在重新連線」（`role="status"`），恢復後消失；並在 `web/tests/use-activity-channel.test.tsx` 加入：重新連線後重新送出加入事件，收到快照前保留上一份快照

### Implementation for User Story 4

- [X] T074 [P] [US4] 建立 `web/src/components/ConnectionBanner.tsx`，放在老師控制頁、學生頁與大螢幕頁的最上方（FR-026）
- [X] T075 [US4] 在 `web/src/realtime/useActivityChannel.ts`、`web/src/pages/teacher/ActivityControlPage.tsx` 與 `web/src/pages/student/StudentPage.tsx` 處理身分失效：`teacher:watch`、`teacher:change-phase` 回覆 `TEACHER_AUTH_REQUIRED` 時，前端清掉憑證並通知 `TeacherGate` 回到 PIN 畫面（與 HTTP 的 401 同一條路，T021）；學生頁加入回覆 `ACTIVITY_CODE_NOT_FOUND`、`GROUP_NOT_FOUND` 時清掉身分並說明「這個活動已經不存在，請向老師確認代碼」
- [X] T076 [US4] 確認 `server/src/index.ts` 在 `load()` 完成前不接受 HTTP 與 Socket.IO 連線，讀回的活動數量寫進啟動 log；格式錯誤而略過的活動檔案在終端機另外提示檔名（不印內容）

**Checkpoint**：US4 測試通過；在瀏覽器停止再啟動伺服器，學生頁自動回到原本的組別與階段

---

## Phase 7: User Story 5 - 大螢幕（Priority: P3）

**Goal**：教室投影用的唯讀頁面，輸入代碼後顯示活動名稱、代碼、階段與組別，與其他頁面同步

**Independent Test**：開大螢幕頁輸入代碼，顯示活動名稱、代碼、階段與組別；老師切換階段時大螢幕 1 秒內更新；畫面沒有任何
控制項與答案

### Tests for User Story 5

- [X] T077 [P] [US5] 在 `server/tests/unit/activities/snapshots.test.ts` 加入大螢幕版：只有公開資訊，沒有題目敘述、`myGroup`、`presence`，以 `ScreenSnapshotSchema`（strict）解析通過（FR-028）
- [X] T078 [P] [US5] 在 `server/tests/integration/realtime-sync.test.ts` 加入 `screen:watch`：正確代碼回覆大螢幕版快照、不存在回覆 `ACTIVITY_CODE_NOT_FOUND`；老師切換階段時大螢幕 1 秒內收到；大螢幕連線送出任何老師事件都被拒絕
- [X] T079 [P] [US5] 寫 `web/tests/screen-page.test.tsx`：`/screen` 輸入代碼後前往 `/screen/<代碼>`；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕；代碼不存在時顯示「找不到這個活動代碼」並回到輸入畫面

### Implementation for User Story 5

- [X] T080 [US5] 在 `server/src/activities/snapshots.ts` 加入 `toScreenSnapshot(activity, serverTime)`，`broadcaster.ts` 改用它；在 `activity-channel.ts` 加入 `screen:watch`（正規化代碼 → 離開原本的房間 → 加入 `a:<activityId>:screen` → 回覆快照）
- [X] T081 [US5] 建立 `web/src/pages/screen/ScreenEntryPage.tsx`（`/screen`）與 `web/src/pages/screen/ScreenPage.tsx`（`/screen/:code`，網址帶代碼，重新整理不必再輸入）：深色背景、高對比，階段與代碼至少 64px（憲章原則八），不在老師 `Layout` 之內；首頁的「大螢幕」按鈕連到 `/screen`

**Checkpoint**：五個 user story 都可以獨立操作

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**：跨角色端對端測試、規模測試、文件、追溯與人工驗證

- [X] T082 [P] 寫 `server/tests/integration/realtime-scale.test.ts`：10 組各 5 個學生連線，加上老師與大螢幕共 52 個連線；老師開始與結束時，全部連線都在 1 秒內收到新的快照（SC-002）
- [X] T083 寫 `e2e/activity-session.spec.ts`（同一個瀏覽器環境，每個頁面有自己的 sessionStorage）：老師輸入 PIN、建立活動 → 4 個學生頁分別加入 4 組 → 大螢幕頁輸入代碼 → 老師開始，所有頁面顯示「搶答中」→ 每個學生頁各重新整理 10 次，每次都仍是原本的組別與目前階段（SC-003）→ 新開的學生頁直接看到「搶答中」→ 第二個老師分頁輸入 PIN 後看到相同階段 → 老師結束，所有頁面顯示「已結束」（憲章原則六：老師加至少兩組學生）
- [X] T084 [P] 更新 `README.md`：老師 PIN 的設定方式（`.env` 的 `TEACHER_PIN`，或使用啟動時顯示的 PIN）、啟動訊息的說明、身分選擇首頁的網址；改用 `HOST=0.0.0.0` 讓其他電腦連線時，提醒設定較長的 `TEACHER_PIN`（R-01）；並在 001 的 `specs/001-guided-notes-import/quickstart.md` 第 4、5 節與 `docs/manual-tests/001-guided-notes-import.md` 加上「開啟老師頁面時先輸入老師 PIN」
- [X] T085 [P] 在 `docs/traceability.md` 填入 002 的對應列：R1、R3、R6、R9、R11、D1、D2、D5、D6、D11、D12、E4-3 → FR 編號 → 程式位置 → 測試檔 → 人工測試項目；PR #7 已在 R6、R11、D12 的「子功能」欄寫入多個子功能的分工，填寫時保留那些文字，避免合併衝突
- [X] T086 [P] 建立 `docs/manual-tests/002-activity-session.md`：依 `docs/manual-tests/README.md` 的範本，列出 quickstart 情境 A～H 的步驟與預期結果，包括 SC-006 的兩項計時（學生從打開學生頁到看到等待畫面不超過 30 秒、老師從選擇題目集到取得活動代碼不超過 1 分鐘），結果欄留給非負責人的組員填寫
- [X] T087 檢查 repo 中沒有任何老師 PIN：`npm run check:secrets` 通過；以 `git grep -n "TEACHER_PIN="` 確認只出現在 `.env.example`（值為空）與文件說明；端對端測試的 PIN 只在執行時產生（憲章原則五）
- [X] T088 依 quickstart.md 執行完整驗證：`npm run check:secrets`、`npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`，並在瀏覽器依情境 A～H 操作一次；把指令與結果寫進 PR 說明（憲章原則六）
- [X] T089 converge 時比對 `diagrams/002-session-*.puml` 三張圖與程式，寫成 `specs/002-activity-session/diagram-verification.md`（差異清單、處理方式、結論）；設計有調整時先改 .puml 再重新產生 PNG（憲章原則十）
- [X] T090 每個 implement Phase 與 converge 結束後，把該段 AI 對話匯出到 `docs/ai-logs/002/`（檔名含日期與步驟，例如 `2026-11-02-claude-implement-phase1-2.md`），提交前執行 `npm run check:secrets`（憲章附加限制、品質關卡 5）

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（Phase 1）**：依賴 001 的 Setup 與 Foundational（設定、log、錯誤處理、共用型別）；001 的匯入服務已完成時，T005 用它產生測試資料
- **Foundational（Phase 2）**：依賴 Setup，完成前不能開始任何 user story
- **US1（Phase 3）**：依賴 Foundational
- **US2（Phase 4）**：依賴 US1（需要已建立的活動與 `activity-channel`）
- **US3（Phase 5）**：依賴 US2（廣播要送到各組的房間）
- **US4（Phase 6）**：依賴 US3（重新連線要看到切換後的階段）
- **US5（Phase 7）**：依賴 US1；廣播部分依賴 US3，可以和 US4 平行
- **Polish（Phase 8）**：依賴想要完成的 user story；T083 需要 US1～US5 全部完成

### User Story Dependencies

- **US1（P1）**：Foundational 完成後即可開始
- **US2（P1）**：需要 US1 的活動服務與 `teacher:watch`（老師畫面顯示人數）
- **US3（P1）**：需要 US2 的組別房間；`phase-rules.ts`、`keyed-serial-queue.ts` 可以提早寫
- **US4（P2）**：需要 US3 的廣播；本身主要是測試、提示與錯誤處理
- **US5（P3）**：只新增 `screen:watch` 與兩個頁面

### Within Each User Story

- 測試先寫並確認失敗
- 共用型別 → 規則（純函式）→ 服務 → API 與即時事件 → 畫面
- 該階段的測試全部通過後，再進入下一個階段

### Parallel Opportunities

- Setup 的 T003～T005 可以同時進行
- Foundational 的 T008～T011、T013、T014、T020、T022、T027、T028 可以同時進行
- US1 的測試 T031～T037 可以同時撰寫；實作 T038、T039 可以同時進行
- US3 的 T057、T058、T064、T065 不依賴 US2，可以在 US2 進行時先寫
- US5 可以和 US4 由不同的人平行開發

---

## Parallel Example: User Story 1

```text
同時撰寫測試：
Task: "group-rules.test.ts（T031）"
Task: "activity-code.test.ts（T032）"
Task: "json-file-activity-repository.test.ts（T033）"
Task: "activities-api.test.ts（T035）"

同時撰寫獨立模組：
Task: "activities/group-rules.ts 與 messages.ts（T038）"
Task: "activities/activity-code.ts（T039）"
```

## Parallel Example: User Story 3

```text
不依賴 US2，可以提早寫：
Task: "phase-rules.test.ts（T057）"
Task: "keyed-serial-queue.test.ts（T058）"
Task: "activities/phase-rules.ts（T064）"
Task: "activities/keyed-serial-queue.ts（T065）"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 Setup、Phase 2 Foundational（老師 PIN 保護全部老師頁面）
2. Phase 3 US1：建立活動
3. Phase 4 US2 + Phase 5 US3：學生加入與階段同步（三個 P1 完成即可展示「建立 → 加入 → 開始 → 結束」）
4. **STOP and VALIDATE**：依 quickstart 情境 A～E 驗證
5. Phase 6 US4、Phase 7 US5、Phase 8 收尾（G3：11/08 前）

### Incremental Delivery

1. Setup + Foundational → 老師頁面需要 PIN，001 照常可用
2. US1 → 可以建立活動
3. US2 → 學生可以加入
4. US3 → 階段同步（003 可以開始接上作答）
5. US4 → 重新整理、斷線、重新啟動都不會出錯
6. US5 → 大螢幕

### 每個 Phase 完成後

`npm test` 通過 → 在瀏覽器實際操作一次 → `git commit -m "feat(002): <階段內容>"` → 推送（提示詞草稿第 4 節）

---

## Notes

- [P] 任務 = 不同檔案、沒有相依
- [Story] 標籤對應 spec 的 user story，方便追溯
- 先確認測試失敗再實作
- 每個任務或一組相關任務完成後提交
- 發現 spec、plan 或圖表需要修改時，先停下來回寫文件（憲章原則二）
- 003～006 會在 `snapshots.ts`、`broadcaster.ts`、`activity-channel.ts`、`useActivityChannel` 加入自己的內容；本清單只建立這些位置

## Phase 9: Convergence

- [X] T091 在 `server/tests/integration/realtime-sync.test.ts` 把階段同步的量測擴充為連續 3 個活動、每個活動「開始」「結束」兩次切換，老師與 2 組各 2 個學生連線（5 個頁面）加上大螢幕全部在 1 秒內收到新快照 per SC-001 (partial)
- [X] T092 檢視大螢幕「準備中」顯示學生加入網址的 `JoinHint`（`web/src/pages/screen/ScreenPage.tsx`）：保留時在 plan.md 記錄理由（D5、憲章原則八）並在 `web/tests/screen-page.test.tsx` 補上本機位址不顯示、區網位址顯示的測試；不保留時移除 per US5 (unrequested)

## Phase 10: 共同需求基準 v0.7 調整（2026-11-29）

- [X] T093 合併 001 的 v0.7 版本（移除 `.xlsx` 上傳）：`ActivityService.create` 不再複製題目集原始檔，`Activity.sourceFile` 一律為 `null`；移除 `ActivityRepository.saveSourceFile` 與相關測試（T033、T035 的原始檔部分），`scripts/seed-question-set.mjs` 只放題目集 JSON
- [X] T094 spec、plan、data-model、research、quickstart 與 requirements-quality checklist 改為引用 v0.7：大螢幕驗收情境依 E4-3 改寫；倒數（E4-2）註明延期
