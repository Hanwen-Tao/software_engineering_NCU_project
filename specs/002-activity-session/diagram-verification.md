# 002 活動與即時同步：圖表一致性驗證

> 依憲章原則十與 tasks.md T089，在 implement Phase 1～8 完成後（2026-10-23，commit `5c22fbe` 之後）逐一比對
> `diagrams/002-session-component.puml`、`002-session-class.puml`、`002-session-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；畫面只經由老師 API、學生 API 與即時通道存取伺服器 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/realtime.ts` 的 schema 中存在；關係與欄位一致 |
| 時序圖 | 依 `teacher-auth-middleware.ts`、`activity-routes.ts`、`activity-channel.ts`、`activity-service.ts`、`broadcaster.ts` 與畫面的呼叫順序逐步對照 |

另外以指令確認學生與大螢幕收到的內容只有公開資訊（憲章原則三、FR-027、FR-028）：`realtime-filtering.test.ts`
以 strict schema 解析 4 組各 2 個學生連線收到的全部事件與回覆，其他組別的 `myGroup` 與題目敘述都出現 0 次；
`snapshots.test.ts` 確認大螢幕版只有 8 個公開欄位。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 時序圖 | 建立活動時，圖上是活動服務呼叫老師身分驗證；程式由老師 API 的 `requireTeacher` middleware 先確認憑證，通過後才呼叫 `ActivityService.create` | 合理：`/api/teacher` 之下所有路由共用同一個檢查（research R-01），活動服務不必知道 HTTP 憑證 | 改圖：「建立活動（老師 API，附老師憑證）」先到老師身分驗證，「憑證有效才交給活動服務」 |
| 2 | 時序圖 | 切換階段時，圖上是活動服務呼叫老師身分驗證；程式在連線握手時由 `attachRealtime` 驗證憑證（`socket.data.teacher`），`teacher:change-phase` 先檢查連線的角色與老師身分，再呼叫 `ActivityService.changePhase` | 合理：同一條連線只驗證一次；學生與大螢幕的要求在即時通道就被拒絕（SC-004） | 改圖：改成「即時通道確認是老師連線（連線時已由老師身分驗證確認憑證）→ 切換階段（依序處理）」 |
| 3 | 時序圖 | 學生送出切換要求時，圖上由活動服務拒絕；程式在即時通道回覆 `NOT_TEACHER`，不會呼叫活動服務 | 合理：見第 2 項；`realtime-auth.test.ts` 確認所有連線都沒有收到快照、活動檔案不變 | 改圖：「確認角色：學生連線 → 拒絕（只有老師頁面可以進行這個操作），不交給活動服務」 |
| 4 | 時序圖 | 伺服器重新啟動後，舊的老師憑證：圖上由老師身分驗證直接回覆老師畫面；程式是握手時驗證失敗（老師身分為空），`teacher:watch` 回覆 `TEACHER_AUTH_REQUIRED`，畫面清掉憑證回到 PIN 畫面 | 合理：與 HTTP 的 401 同一條路（T075） | 改圖：「憑證已失效 → 需要老師 PIN：回到『輸入老師 PIN』」 |
| 5 | 組件圖 | 程式有 `PresenceTracker`（`server/src/realtime/presence.ts`）統計各組開著的學生頁面數，老師版快照與 `teacher:presence` 都使用；圖上沒有 | 合理：FR-016 要求顯示各組線上人數，需要一個伺服器端的組件 | 改圖：伺服器加入「線上人數統計」，即時通道在學生加入、離開、斷線時更新，老師版快照取用 |
| 6 | 組件圖 | 學生加入：圖上是「輸入代碼與選組」送出加入；程式在選組後把身分存在分頁，由「依階段顯示」的頁面（`StudentPage` 的 `JoinedView` 透過 `useActivityChannel`）在每次連線成功時送出 `student:join` | 合理：重新整理與重新連線都要再加入一次（FR-025），由顯示階段的頁面負責最簡單 | 改圖：「輸入代碼與選組 → 分頁保存身分後顯示 → 依階段顯示送出加入（重新整理、重新連線時再送一次）」 |
| 7 | 組件圖 | 大螢幕：圖上是「輸入代碼」送出加入；程式的 `/screen` 只前往 `/screen/<代碼>`，由 `ScreenPage` 以網址的代碼送出 `screen:watch` | 合理：research R-10 規定網址帶代碼，重新整理不必再輸入 | 改圖：「輸入代碼 → 前往 /screen/<代碼> → 活動資訊與階段送出加入」 |
| 8 | 類別圖 | 老師版快照另有建立時間、切換紀錄、題目敘述與題目集名稱（控制頁顯示階段紀錄與題目摘要）；圖上只有各組線上人數 | 合理：與 contracts/realtime.md 的 `TeacherSnapshot` 一致 | 改圖：老師版快照加上這四個屬性 |
| 9 | 類別圖 | 「活動」有「開始(老師)」「結束(老師)」兩個操作；程式的 `Activity` 是資料（zod schema），切換由 `ActivityService.changePhase` 配合 `checkTransition` 與 `KeyedSerialQueue` 完成 | 合理：類別圖表達領域概念；保存與廣播需要服務協調（research R-06） | 不改圖，記錄在此 |
| 10 | 類別圖 | 「參與者」三個子類別在程式中不是保存的資料，而是連線上的角色（`socket.data.membership`：teacher／student／screen）加上老師憑證（`TeacherAuth` 的記憶體對照表）與學生分頁的 sessionStorage | 合理：research R-02 決定伺服器不保存參與者清單 | 不改圖，記錄在此 |
| 11 | 類別圖 | 「題目集副本」的「原始 .xlsx 副本」在程式中是活動的 `sourceFile` 欄位（檔名），副本檔案是 `<活動編號>.source.xlsx` | 合理：data-model 的欄位位置；概念上屬於建立時保存的題目集副本 | 不改圖 |
| 12 | 組件圖 | 「狀態快照產生器」在程式中分成兩部分：`snapshots.ts`（三個純函式）與 `broadcaster.ts`（`ActivityBroadcaster`，保存成功後產生並送到各房間） | 合理：純函式容易測試；廣播器在即時通道建立後才 `attach` | 不改圖，圖上的一個組件涵蓋兩者 |
| 13 | 時序圖 | 程式在保存前另以 `ActivitySchema` 驗證新的活動內容（US4 的 restart-recovery 測試發現：不符合 schema 的內容保存後，重新啟動會讀不回來） | 合理：與建立活動相同，先驗證再保存，失敗時回覆 `INTERNAL_ERROR`、記憶體與檔案都不變 | 不改圖：屬於「保存階段與伺服器時間」的內部細節 |

## 已確認一致的部分

- 組件圖：老師畫面經由老師 API（`/api/teacher`，`requireTeacher`）與即時通道存取伺服器；學生畫面經由學生 API
  （`GET /api/student/activities/:code`）與即時通道；大螢幕只經由即時通道。001 的匯入與題目集 API 也在 `/api/teacher` 之下，
  同樣需要老師憑證。活動服務依賴階段規則、活動代碼產生器、時鐘、題目集儲存庫與活動儲存庫，方向與 import 一致；
  活動只經由 `JsonFileActivityRepository` 寫入 `data/activities/`。
- 類別圖：活動、活動代碼、回合、回合題目（快照中的 `RoundQuestionView`）、題目集副本、階段、階段切換紀錄、組別、
  三種快照都有同名的 schema；活動有 2～10 組、1 個回合、0～2 筆切換紀錄。
- 時序圖：建立活動（檢查組數與組名 → 複製題目集 → 建立 1 個回合 → 保存 → 回覆代碼）、學生以代碼查詢組別再加入、
  老師切換（依序處理 → 階段規則 → 保存 → 廣播三種快照）、斷線重連後再次加入取得目前狀態、重新啟動時先讀回全部活動
  再接受連線，順序都和程式相同；先保存再廣播由 `restart-recovery.test.ts` 確認（收到廣播的當下檔案已是新階段）。

## 結論

13 項差異中，8 項（第 1～8 項）是實作時合理的設計細化，已先修改三張 `.puml` 並重新產生 PNG；5 項（第 9～13 項）
是圖的抽象層級，記錄在此不改圖。沒有需要修改程式的差異。三張圖與程式**一致**。
converge 加入的 Phase 9（T091 擴充 SC-001 的量測、T092 把大螢幕的學生加入網址判斷抽成 `join-address.ts` 並補測試）
只新增測試與畫面內部的輔助函式，不影響三張圖。之後若程式再有變動，需重新比對並更新本檔。
