# Research：002 活動與即時同步

> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md) 與
> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)，這裡只記錄 002 新增的決定。
> 文中「001 R-05」指 001 research 的 R-05，「約定 3」指全專案共用約定第 3 點；沒有標示子功能的 R-xx 指本文件。
>
> 套件版本於 2026-10-22 以 `npm view <套件> version` 確認。

## 摘要

| # | 主題 | 決定 |
|---|---|---|
| R-01 | 老師 PIN 與老師憑證 | PIN 由 `TEACHER_PIN` 提供，沒設定就在啟動時產生 6 位數；通過後發給分頁一張只存在伺服器記憶體的憑證 |
| R-02 | 學生身分 | 分頁的 sessionStorage 保存「代碼、組別、分頁代碼」；每次連線都重新送出加入，伺服器不保存參與者清單 |
| R-03 | 即時通道 | Socket.IO 房間依角色分開：老師、每一組、大螢幕；用戶端事件一律附回覆（ack），內容以 zod 驗證 |
| R-04 | 同步方式 | 每次狀態改變都送出各角色的完整快照，快照帶版本號與伺服器時間 |
| R-05 | 依角色過濾 | 快照由純函式依角色產生；組別專屬的資料只送到該組的房間；以測試記錄學生收到的全部內容 |
| R-06 | 階段狀態機與同時操作 | 階段規則是純函式；同一活動的操作依序處理；切換紀錄保存發出者 |
| R-07 | 活動代碼 | 6 個字元，從 31 個不易混淆的字元中隨機產生；輸入時先做 NFKC、去除前後空白、轉大寫 |
| R-08 | 活動保存與重新啟動 | 每個活動一個 JSON 檔，先保存再廣播；啟動時讀回全部活動；建立時複製題目集與原始 .xlsx |
| R-09 | 斷線與重新連線 | 用戶端重新連線間隔 0.5～1.5 秒；頁面回到前景或網路恢復時立刻重試；伺服器 ping 間隔 10 秒 |
| R-10 | 前端頁面與共用 hook | React Router 路由加上老師、學生、大螢幕頁面；`useActivityChannel` 包裝即時連線，003～006 共用 |
| R-11 | 測試策略 | 純函式單元測試；真實 Socket.IO 伺服器的整合測試（含 50 個學生連線與重新啟動）；Playwright 多分頁端對端測試 |
| R-12 | 新增的套件 | 只新增 `socket.io-client` 4.8（與 001 已使用的 Socket.IO 同一套） |
| R-13 | 與 001 的銜接 | 老師 PIN 保護整個 `/api/teacher`（含 001 的匯入 API 與頁面）；題目集只透過 `QuestionSetRepository` 讀取 |

## 技術驗證（2026-10-22）

以研究用原型（不進 repo）驗證 R-03、R-04、R-05、R-08、R-09 的做法，Socket.IO 4.8.4，本機 Linux、Node 22.22：

- 老師 1 個、大螢幕 1 個、10 組各 5 個學生連線（共 52 個），依房間送出各角色快照：52 個連線全部收到，
  最慢 5 毫秒（SC-001、SC-002 要求 1 秒）。
- 每個學生連線收到的所有內容中，屬於其他組別的組別專屬資料出現 0 次（SC-005 的檢查方式可行）。
- 伺服器關閉 0.5 秒後在同一個連接埠重新啟動，用戶端以 R-09 的參數自動重新連線並重新加入：52 個連線在
  1.2 秒內全部收到重新啟動前已保存的「已結束」階段（SC-008 要求 10 秒）。

---

## R-01 老師 PIN 與老師憑證

- **Decision**：
  - **PIN 來源**：環境變數 `TEACHER_PIN`（決策單 2-6 的建議 (a)）。有設定時去除前後空白後必須是 4～32 個字元、
    不含空白，否則啟動失敗並說明原因；沒有設定或是空值時，啟動時以 `crypto.randomInt` 產生 6 位數字。
    產生的 PIN 只在啟動訊息中印一次（`console.log`，不經過 pino），說明這是本次啟動的 PIN、要固定時在 `.env` 設定
    `TEACHER_PIN`。設定的 PIN 從不輸出。
  - **驗證 PIN**：`POST /api/teacher/session`。比對時先把兩邊各做 SHA-256 再用 `crypto.timingSafeEqual`，
    避免比對時間透露 PIN 的長度或內容。錯誤時一律回 `PIN_INCORRECT`，訊息不含正確 PIN 的任何部分（FR-002）。
  - **老師憑證**：PIN 正確時，伺服器產生 32 個隨機位元組的憑證（base64url）與一個老師頁面編號（UUID），存在伺服器
    記憶體的對照表，回傳憑證。前端把憑證存在該分頁的 sessionStorage，之後的 HTTP 請求放在
    `Authorization: Bearer <憑證>`，Socket.IO 連線放在握手的 `auth.teacherToken`（不放在網址，避免出現在 log）。
  - **有效期間**：到伺服器重新啟動為止。重新啟動後對照表是空的，老師分頁收到 `TEACHER_AUTH_REQUIRED`，
    清掉憑證、回到 PIN 畫面（spec 的假設：重新啟動後老師要重新輸入 PIN）。
  - **伺服器端檢查**：`/api/teacher` 之下除了 `POST /session` 以外的所有路由，都先經過老師驗證 middleware
    （FR-003）；Socket.IO 的老師事件檢查 `socket.data.teacher`（握手時驗證憑證後設定）。
  - **log**：pino 的遮蔽規則加上 `pin`、`*.pin`、`teacherToken`、`*.teacherToken`；`req.headers.authorization`
    在 001 R-17 已經遮蔽。
- **Rationale**：憑證只屬於分頁，符合 FR-001「該分頁在關閉前不需要再次輸入」與 spec 假設「老師身分只屬於通過 PIN 的
  那個分頁」；分頁裡存的是憑證而不是 PIN，開發者工具裡也看不到 PIN。憑證放在記憶體，重新啟動自然失效，不需要另外
  管理簽章金鑰。
- **Alternatives considered**：
  - 每個請求都附上 PIN：分頁的 sessionStorage 要保存 PIN 本身，而且每次都要比對。
  - Cookie 工作階段：cookie 由同一個瀏覽器的所有分頁共用，和「身分只屬於分頁」不一致，還要處理跨站請求偽造（CSRF）。
  - JWT：要管理簽章金鑰；效果和記憶體對照表相同，卻多一個相依套件。
  - 錯誤次數限制（例如連錯 5 次暫停 30 秒）：系統只在本機執行、預設只綁定 127.0.0.1（D10、001 R-22），
    猜 PIN 的風險很低，反而可能在 Demo 時把老師鎖在外面；不做。若改用 `HOST=0.0.0.0` 讓其他電腦連線，
    README 提醒設定較長的 `TEACHER_PIN`。

## R-02 學生身分保存在分頁

- **Decision**：
  - 學生選好組別後，前端在該分頁的 sessionStorage 保存 `{ code, activityId, groupId, participantId }`。
    `participantId` 是前端產生的分頁代碼（16 個隨機位元組的十六進位字串，用 `crypto.getRandomValues` 產生，
    因為 `crypto.randomUUID` 只能在 HTTPS 或 localhost 使用）。
  - 每次 Socket.IO 連線成功（包含重新連線與伺服器重新啟動後），前端都送出 `student:join`，帶上代碼、組別與分頁代碼；
    伺服器確認活動與組別存在後，把連線加入該組的房間並回覆學生版快照。第一次加入和恢復身分走同一條路。
  - 活動或組別已不存在（例如 `data/` 被清掉）時，回覆 `ACTIVITY_CODE_NOT_FOUND` 或 `GROUP_NOT_FOUND`，前端清掉身分、
    回到輸入代碼的畫面。
  - 「離開活動」（FR-015）：送出 `student:leave`，伺服器讓連線離開房間並更新線上人數；前端清掉身分。
  - 伺服器不保存參與者清單；分頁代碼只記在連線上（`socket.data`），供 003 寫入事件紀錄時使用。
- **Rationale**：D5 本來就允許任何人用代碼選任何組，伺服器端的參與者清單不會增加安全性；身分完全由分頁保存，
  伺服器重新啟動後學生自動回到原本的組別（FR-022、SC-008），伺服器不必為了恢復身分在每次加入時寫檔。
  sessionStorage 每個分頁各自一份，同一個瀏覽器開多個分頁就能代表不同組（FR-013）。
- **與提示詞草稿的差異**：提示詞草稿第 9 節建議「學生加入時由伺服器發參與者代碼」。伺服器發的代碼要能在重新啟動後
  繼續有效，就必須保存到檔案（D12），還要決定什麼時候清除；改成前端保存身分、每次連線重新加入，效果相同且更簡單。
- **Alternatives considered**：伺服器發代碼並保存（理由如上）；localStorage（所有分頁共用，違反 D5）；cookie（同上）。
- **已知限制**：Chrome 的「複製分頁」會連 sessionStorage 一起複製，新分頁會是同一組。這符合「同組可以多人」，
  quickstart 會提醒測試時用「開新分頁」而不是「複製分頁」。

## R-03 即時通道：房間與事件

- **Decision**：
  - 每個頁面一條 Socket.IO 連線，第一次加入時決定角色。房間名稱：老師 `a:<活動編號>:teacher`、
    每一組 `a:<活動編號>:g:<組別編號>`、大螢幕 `a:<活動編號>:screen`。**沒有**「全活動」房間，避免日後把組別專屬
    資料送給所有學生（R-05）。
  - 用戶端送給伺服器的事件：`teacher:watch`、`teacher:change-phase`、`student:join`、`student:leave`、`screen:watch`。
    每個事件都帶回覆函式（ack），回覆格式統一為 `{ ok: true, ... }` 或 `{ ok: false, error: { code, message, hint } }`，
    和 HTTP 的錯誤格式相同（約定 1）。
  - 伺服器送給用戶端的事件：`teacher:snapshot`、`student:snapshot`、`screen:snapshot`（各角色的完整快照）、
    `teacher:presence`（各組線上人數）。依角色分成不同事件名稱，型別各自獨立，測試也容易檢查。
  - 所有事件的內容以 `shared/src/realtime.ts` 的 zod schema 驗證（約定 5）；驗證失敗回覆 `VALIDATION_ERROR`，
    沒有附回覆函式的事件直接忽略。
  - 老師的「開始」「結束」走 Socket.IO（`teacher:change-phase`），和時序圖一致：老師畫面 → 即時通道 → 活動服務；
    學生或大螢幕的連線送出這個事件時，伺服器回覆 `NOT_TEACHER`（時序圖「學生送出切換要求（被拒絕）」）。
    建立活動、活動清單、以代碼查詢組別走 HTTP（R-13、contracts/http-api.md）。
  - 每次連線都重新送出加入事件（R-02），伺服器在連線中斷時自動移出所有房間；不使用 Socket.IO 的
    「連線狀態恢復」功能，因為它在伺服器重新啟動後無效，還是要有重新加入的流程。
- **Rationale**：依角色分房間，伺服器只要決定「什麼內容送到哪個房間」；ack 讓每個操作都有明確的成功或失敗原因，
  畫面可以直接顯示（憲章原則八）。
- **Alternatives considered**：所有指令都走 HTTP、Socket.IO 只負責推送（學生端要多一條 HTTP 呼叫才能加入房間，
  而且和時序圖不同）；每個學生一個房間（同組的學生看到的內容相同，多出的房間沒有用處）。

## R-04 同步方式：完整快照

- **Decision**：
  - 狀態每次改變（建立後第一次加入、階段切換；003 起的作答、006 的倒數等），伺服器都重新產生各角色的完整快照送出，
    不送增量事件。學生版快照每組各產生一次，送到該組的房間。
  - 快照帶 `revision`（活動保存的版本號，每次保存遞增，重新啟動後延續）與 `serverTime`（產生快照時的伺服器時間，
    006 用來計算時間差）。用戶端收到 `revision` 比目前小的快照就忽略；相同版本號仍接受（線上人數改變不遞增版本號）。
  - 線上人數另外用 `teacher:presence` 送給老師房間，不觸發其他角色的快照。
- **Rationale**：100 題、10 組的快照只有數 KB，本機傳送只要幾毫秒（技術驗證）；用戶端只要「整份換掉」，
  不會有合併增量時漏掉或順序錯亂的問題，中途加入、重新整理與重新連線也都是同一個流程（R11）。
  版本號讓用戶端可以忽略過時的快照（例如重新連線時，伺服器回覆的快照和廣播幾乎同時到達）。
- **與提示詞草稿的差異**：提示詞草稿建議「先送完整快照，再送之後的增量事件」。002 的狀態很小，一律送完整快照更簡單；
  003 若因老師的「題 × 組」矩陣變大而需要增量事件，可以在 003 的 plan 加入，規則仍是「版本號比目前小就忽略」。
- **Alternatives considered**：增量事件（要處理合併與漏收）；用戶端定期輪詢（1 秒內同步需要很密的輪詢，浪費資源）。

## R-05 依角色過濾

- **Decision**：
  - `server/src/activities/snapshots.ts` 的三個純函式產生快照：`toTeacherSnapshot(activity, presence)`、
    `toStudentSnapshot(activity, groupId)`、`toScreenSnapshot(activity)`。學生版只含公開資訊（活動名稱、代碼、階段、
    組別清單、題號列表）與 `myGroup`（自己的組別）；大螢幕版只含公開資訊；題目敘述只在老師版（D8 的顯示切換由 003 處理）。
  - `shared/src/realtime.ts` 的快照 schema 使用 `z.strictObject`，測試以 schema 解析伺服器實際送出的內容，
    多出任何欄位就失敗，避免無意間把老師版的欄位放進學生版。
  - 組別專屬的資料只出現在送往該組房間的 `student:snapshot` 的 `myGroup`；003 加入作答資料時沿用這個位置。
  - 自動測試記錄每個學生連線收到的全部事件與回覆，檢查其中沒有其他組別的 `myGroup`（SC-005）；003 起在同一個測試
    工具上加入作答資料的檢查。
- **Rationale**：R9 與憲章原則三要求過濾在伺服器端；集中在純函式，單元測試就能逐一檢查每種角色看得到什麼。
- **Alternatives considered**：送同一份資料、由前端隱藏（違反 R9）；在發送前逐欄刪除（容易漏刪，新增欄位時預設會外洩）。

## R-06 階段狀態機與同時操作

- **Decision**：
  - 階段值：`'preparing'`（準備中）、`'running'`（搶答中）、`'ended'`（已結束），以 `z.enum` 定義
    （`erasableSyntaxOnly` 不使用 TypeScript enum）。
  - `server/src/activities/phase-rules.ts` 的 `checkTransition(from, to)` 是純函式：只允許準備中 → 搶答中、
    搶答中 → 已結束；其餘依情況回傳 `PHASE_ALREADY_CURRENT`（已經是目標階段）、`PHASE_SKIPPED`（準備中直接結束）、
    `PHASE_BACKWARD`（倒退，包括已結束 → 搶答中）。訊息依「從哪裡到哪裡」選擇，例如已結束 → 搶答中為
    「活動已結束，不能重新開始」（spec US3 情境 3）。單元測試涵蓋 3 × 3 的全部組合。
  - 同一個活動的所有修改經過 `KeyedSerialQueue`（以活動編號為鍵的 Promise 佇列）依序執行：讀目前狀態 → 檢查規則 →
    保存 → 更新記憶體 → 廣播。兩個老師分頁幾乎同時按「開始」時，第二個要求一定看到「搶答中」而被拒絕
    （spec 邊界情況）。003 的作答也使用同一個佇列，讓序號與保存順序一致。
  - 切換紀錄 `PhaseTransition` 保存 `from`、`to`、`at`（伺服器時間，來自注入的 `clock`，約定 3）與
    `by`：`{ kind: 'teacher', teacherSessionId }`；006 的時間到自動結束會加入 `{ kind: 'system', reason: 'timer' }`。
- **Rationale**：規則集中且可測試；以佇列處理同時操作，不需要鎖檔或資料庫交易。
- **Alternatives considered**：在每個處理函式裡各自檢查（規則分散）；樂觀鎖定加重試（本機單一程序，佇列更簡單）。

## R-07 活動代碼

- **Decision**：6 個字元，從 `ABCDEFGHJKMNPQRSTUVWXYZ23456789`（31 個字元，去掉 0、O、1、I、L）以 `crypto.randomInt`
  逐字選取，約 8.87 億種組合。產生後檢查是否與已保存的活動重複，重複就重新產生，最多 20 次（實際上不會發生），
  仍失敗就回傳 `INTERNAL_ERROR`。使用者輸入時先做 NFKC 正規化（手機輸入法可能打出全形字母）、去除前後空白、轉大寫，
  再比對（spec 邊界情況「代碼前後多了空白或大小寫不同」）。產生器接受注入的亂數函式，測試可以重現重複的情況。
- **Rationale**：符合 FR-009 的長度與不易混淆字元；去掉 L 是因為小寫 l 和 1 容易混淆。
- **Alternatives considered**：純數字 6 位（只有 100 萬種，也容易和老師 PIN 混淆）；遞增編號（可以猜到其他活動的代碼）。

## R-08 活動保存與重新啟動

- **Decision**：
  - 每個活動一個檔案 `<DATA_DIR>/activities/<活動編號>.json`（約定 4），含 `schemaVersion: 1`，以 zod 驗證；
    （原本題目集來源是 .xlsx 時另存 `<活動編號>.source.xlsx`；2026-11-29 依共同需求基準 v0.7 E4-4 延期而移除。）
  - 寫入：先寫 `<檔名>.tmp`、呼叫 `filehandle.sync()`，再改名覆蓋。保存成功之後才更新記憶體與廣播
    （時序圖「先保存再廣播」），所以已經通知各頁面的切換一定已在檔案中（FR-022）。保存失敗時記憶體不變，
    回覆 `INTERNAL_ERROR`，各頁面的階段也不變。
  - 001 的 JSON 檔案儲存庫也是「先寫暫存檔再改名」；002 把這段抽成 `server/src/storage/json-file.ts` 的
    `writeJsonAtomic`、`readJsonFile`，兩個儲存庫共用（001 已實作時順手改用，屬於重構，不改行為）。
  - 啟動時 `ActivityService.load()` 讀回全部活動放在記憶體，再開始接受連線；格式錯誤的檔案略過並記錄 log，
    其他活動照常恢復（與 001 R-14 相同）。
  - 建立活動時複製題目集的名稱、匯入時間、來源資訊、表頭定位與全部題目（spec 假設）。之後題目集被刪除（決策單 2-12）
    也不影響活動，所以 002 不需要「已被活動使用的題目集不能刪」的限制，001 data-model 留給 002 的問題就此確定。
    原始 .xlsx 不存在時（例如手動刪掉）仍建立活動，`sourceFile` 記為 `null` 並記錄 log；是否能下載 .xlsx 由 004 處理。
  - 003～006 加到活動上的資料（作答、事件紀錄、判定、倒數）由各自的 plan 決定放在同一個檔案的新欄位，或同一個目錄的
    `<活動編號>.<用途>.*` 檔案；格式改變時遞增 `schemaVersion` 並寫轉換程式。
- **Rationale**：D12 要求重新啟動後所有活動回到原本的階段；活動數量少，全部放在記憶體最簡單，也讓即時同步不必讀檔。
  `sync()` 讓「已通知就一定已保存」在電腦當機時也成立，每次切換只多幾毫秒。
- **Alternatives considered**：只保存題目集編號、需要時再讀題目集（題目集被刪除或改名時活動會壞掉）；
  每次操作都讀檔（沒有必要）；SQLite（理由同 001 R-14）。

## R-09 斷線與重新連線

- **Decision**：
  - 用戶端 `socket.io-client` 設定 `reconnectionDelay: 500`、`reconnectionDelayMax: 1500`、`randomizationFactor: 0.3`：
    恢復連線後最慢約 2 秒內重試，SC-007 要求 3 秒內顯示正確狀態。
  - 頁面回到前景（`visibilitychange`）或瀏覽器回報網路恢復（`online`）時，若仍未連線就立刻呼叫 `socket.connect()`，
    不等下一次重試。
  - 伺服器設定 `pingInterval: 10000`、`pingTimeout: 5000`：連線無聲中斷時最慢 15 秒判定斷線，線上人數比預設的
    45 秒更快更新；本機流量可以忽略。
  - 連線中斷時頁面上方顯示「連線中斷，正在重新連線」（FR-026）；恢復後重新加入並以快照更新，提示消失。
  - 傳輸方式使用 Socket.IO 預設（先 HTTP 長輪詢再升級成 WebSocket），開發時經過 Vite 代理也能連線（001 R-19）。
- **Rationale**：課堂網路不穩與重新整理很常見；縮短重試間隔對本機伺服器沒有負擔。
- **已知限制**：Chrome 對放在背景超過 5 分鐘的分頁會大幅降低計時器頻率，背景分頁的自動重試可能延後；分頁回到前景時會
  立刻重試。Demo 與 quickstart 依 D10 使用多個並排的視窗，不受影響。

## R-10 前端頁面與共用 hook

- **Decision**：
  - 路由（延續 001 的 `web/src/App.tsx`）：`/` 選擇身分（老師、學生、大螢幕）；`/teacher` 老師首頁；
    `/teacher/activities` 活動清單、`/teacher/activities/new` 建立活動、`/teacher/activities/:activityId` 活動控制；
    001 的 `/teacher/import`、`/teacher/question-sets` 不變。所有 `/teacher` 開頭的頁面包在 `TeacherGate` 裡，
    沒有憑證時先顯示 PIN 畫面（FR-001）。學生 `/student`（輸入代碼 → 選組 → 依階段顯示）；大螢幕 `/screen` 輸入代碼、
    `/screen/:code` 顯示（網址帶代碼，重新整理後不必再輸入）。
  - `web/src/realtime/useActivityChannel.ts`：建立連線、每次連線後送出加入事件、保存最新快照（忽略舊版本）、
    提供連線狀態（連線中、已連線、重新連線中）與錯誤。003～006 的頁面都透過它取得狀態。
  - `web/src/session/tab-storage.ts`：包裝 sessionStorage（讀寫都用 try/catch，無法使用時當成沒有身分）。
  - 共用元件：`ConfirmDialog`（FR-021 的確認；001 的 T076 之後也使用）、`ConnectionBanner`（FR-026）、`PhaseBadge`。
  - 老師控制頁以至少 72px 的字顯示活動代碼，大螢幕頁的階段與代碼以至少 64px 顯示（憲章原則八、FR-009）。
  - 不加入狀態管理套件：每個頁面的狀態就是「目前快照」加上少量表單狀態。
- **Rationale**：003～006 都需要「取得目前快照並在連線中斷時恢復」，集中成一個 hook，可以單獨測試。
- **Alternatives considered**：Redux、Zustand（狀態很少，不需要）；每個頁面自己處理 Socket.IO（重新連線邏輯會重複）。

## R-11 測試策略

- **Decision**：
  - 單元測試（`server/tests/unit/activities/`、`server/tests/unit/teacher-auth/`、`shared/tests/unit/`）：
    階段規則 3 × 3 全部組合；組數與組名檢查（1、2、10、11 組；空白、重複、21 字）；活動代碼（字元集、正規化、
    以注入的亂數模擬重複）；三種快照的內容（學生版只有自己的組別、大螢幕版沒有題目敘述）；PIN 設定的解析與產生；
    憑證的發出與驗證；`KeyedSerialQueue` 的順序。
  - 整合測試（`server/tests/integration/`）：
    - HTTP（supertest）：PIN 正確與錯誤；沒有憑證時 `/api/teacher` 下的每個路由都回 401（含 001 的匯入與題目集 API）；
      建立活動的各種錯誤；活動清單由新到舊；以代碼查詢組別。
    - Socket.IO：在連接埠 0 啟動真實伺服器，以 `socket.io-client` 連線。老師 + 2 組 × 2 個連線：切換後全部在 1 秒內
      收到（SC-001）；重新連線取得目前快照；學生與大螢幕送出 `teacher:change-phase` 被拒絕且階段不變（SC-004）；
      兩個老師連線同時開始只有一個成功；線上人數；學生收到的內容沒有其他組別的資料（SC-005）。
    - 網路中斷以關閉用戶端底層的連線模擬（`socket.io.engine.close()`，中斷原因是 `forced close`，用戶端仍會自動重新連線；
      原型實測約 0.5 秒後重新連線）；不用 `socket.disconnect()`，因為主動斷線不會自動重新連線。
    - 規模：10 組 × 5 個學生連線 + 老師 + 大螢幕，切換後全部在 1 秒內收到（SC-002）。
    - 重新啟動：同一個資料目錄，建立三個不同階段的活動 → 關閉伺服器 → 以新的 app 啟動 → 活動、代碼、組別、階段完全相同，
      仍開著的用戶端自動重新加入並收到重新啟動前的階段（SC-008）；舊的老師憑證失效。
  - 元件測試（`web/tests/`）：`TeacherGate`、建立活動表單的檢查訊息、學生頁依階段切換畫面、`ConnectionBanner`；
    `useActivityChannel` 以假的 socket 測試「忽略舊版本」與「重新連線後重新加入」。
  - 端對端測試（`e2e/activity-session.spec.ts`）：同一個瀏覽器環境開老師 1 頁、學生 4 頁（4 組）、大螢幕 1 頁：
    建立活動 → 加入 → 開始 → 結束，各頁面都更新；學生頁重新整理後組別不變；活動進行中才加入的分頁直接看到「搶答中」；
    兩個老師分頁同步。Playwright 的同一個瀏覽器環境中，每個頁面有自己的 sessionStorage，正好模擬 D5 的多分頁。
  - 端對端測試需要題目集：啟動前由 `scripts/seed-question-set.mjs <資料目錄>` 把
    `tests/fixtures/question-sets/T2-group.json`（依 001 data-model 格式手寫的 T2 題目集）與
    `tests/fixtures/guided-notes/T2-group.xlsx` 複製到 `<資料目錄>/question-sets/`，不依賴 001 的匯入畫面；
    003～006 的端對端測試也使用同一份。另有單元測試以 001 的 `QuestionSet` schema 驗證這份測試資料，
    001 的格式改變時會立刻發現。人工測試在 001 的匯入功能完成前，也可以用同一個指令放入題目集（quickstart）。
  - 1 秒、3 秒等時間門檻在測試中以實際量測判斷，不放寬；伺服器重新啟動的測試使用暫存資料目錄，不碰 `data/`。
- **Rationale**：符合憲章原則六（正常與邊界案例、跨角色端對端測試），全部不需要網路與憑證。
- **Alternatives considered**：用假的 Socket.IO 伺服器做整合測試（測不到房間與重新連線的真實行為）。

## R-12 新增的套件

- **Decision**：只新增 `socket.io-client` 4.8.4：放在 `web` 的 dependencies（畫面連線），以及 `server` 的
  devDependencies（整合測試）。版本與伺服器的 `socket.io` 4.8.4 相同。
- **Rationale**：Socket.IO 官方用戶端，001 選用 Socket.IO 時已預期要使用（001 R-05），不是新的框架。
- **Alternatives considered**：瀏覽器原生 WebSocket（要自己實作 Socket.IO 的通訊協定，不可行）。

## R-13 與 001 的銜接

- **Decision**：
  - 老師驗證 middleware 掛在 `/api/teacher` 前綴，001 的匯入與題目集 API 自動受到保護（001 R-04 預留的位置）；
    001 的頁面因為在 `/teacher` 之下，也一起包進 `TeacherGate`。
  - 001 的 `web/src/api/client.ts` 加上：有憑證時附上 `Authorization`；收到 `TEACHER_AUTH_REQUIRED` 時清掉憑證、
    回到 PIN 畫面。
  - 端對端測試的老師 PIN 在 `playwright.config.ts` 執行時隨機產生（`process.env.E2E_TEACHER_PIN ??= …`，
    測試執行程序繼承同一個值），再經 `webServer.env` 傳給伺服器；repo 中不寫任何 PIN（憲章原則五）。
    001 的端對端測試在進入匯入頁面前先輸入 PIN，而且不能假設題目集清單一開始是空的（多了 R-11 放入的 T2 題目集）。
  - 活動服務只透過 `QuestionSetRepository` 的 `list()`、`get(id)`、`getSourceFile(id)` 讀取題目集；
    單元與整合測試使用記憶體中的假儲存庫，不需要等 001 的匯入功能完成。
  - `server/src/config.ts`（001 T022）加上 `TEACHER_PIN`，同時修改 `.env.example` 與 README（約定 7）。
  - 依開發路線圖，002 的實作從 G2（001 的 Setup、Foundational 合併）開始；這時 001 的 user story 可能仍在進行，
    所以 002 的 tasks 只依賴 001 Foundational 已有的設定、log、錯誤處理與共用型別。
- **Rationale**：PIN 只在一個地方檢查，就能保護全部老師功能（FR-003）；以介面銜接，兩個子功能可以平行開發。
- **Alternatives considered**：在每個老師路由各自檢查（容易漏掉）。
