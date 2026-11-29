# Research: 結果與匯出

> 沿用 [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)、002～005 的 research。
> 這裡只記錄 004 新增的決定。範圍依共同需求基準 v0.7：E4-1、E4-2、E4-4 延期。

## 決定一覽

| 編號 | 主題 | 決定 |
|---|---|---|
| R-01 | 結果從哪裡來 | 每次產生快照或 CSV 時，以 005 的 `rankingRuleFor(activity).rank(...)` 重算；老師版直接沿用 003／005 的矩陣 `answers` |
| R-02 | 學生與大螢幕的結果 | 新的 `PublicQuestionResult`：成功組與答案、其他組只有組名與原始順位、沒有成功組的原因；只在「已結束」時送出 |
| R-03 | 大螢幕已送出組數 | 大螢幕快照新增 `submittedCounts`；被接受的提交也送大螢幕快照；大螢幕版本號加上被接受的提交數 |
| R-04 | 定位比對（Q11） | 重新讀取同一個工作表（以 gid 尋找），把系統寫過的格子換回原值後，用 001 的解析器與同一組設定重新解析，逐題比對 |
| R-05 | 寫回計畫（Q7、Q8、Q13） | 純函式：只含作答格；標籤格就是作答格時寫「（n）答案」；原值含 `{{答}}` 時取代標記；沒有成功組的題目列在「不寫入」 |
| R-06 | 寫入方式（FR-009、FR-010） | `spreadsheets.values.batchUpdate`、`valueInputOption: 'RAW'`，一次寫入所有格子；寫入用的用戶端另外建立（`spreadsheets` 權限） |
| R-07 | 匯出備份（Q12、D12） | `data/exports/<活動編號>.json`：第一次寫入每格前的原值、最後一次寫入的內容、匯出與還原的紀錄；寫入試算表之前先保存 |
| R-08 | 還原（Q12） | 還原預覽讀取目前內容，與最後一次寫入的內容比較，列出被人工修改的格子；確認後全部寫回第一次匯出前的原值 |
| R-09 | 預覽與確認 | 預覽產生計畫並放在記憶體（10 分鐘有效、用過即刪），確認時只帶計畫編號 |
| R-10 | CSV（E2） | UTF-8 BOM、CRLF、RFC 4180 引號；以「=」「+」「-」「@」開頭的答案前加 `'`；送出時間 `YYYY-MM-DDTHH:mm:ss+08:00` |
| R-11 | 老師畫面 | 控制頁「已結束」時顯示結果區與匯出區；CSV 以 `fetch` 帶老師憑證取得後下載 |
| R-12 | 套件 | 不新增套件 |

## R-01 結果從哪裡來

- **Decision**：結果不保存（FR-003）。`server/src/results/activity-results.ts` 以活動與事件紀錄呼叫排名規則，產生每題的結果。
  老師版快照已有 003／005 的「題 × 組」矩陣（全部順位、答案、說明、沒有成功組的原因），結果頁直接使用，不另外加欄位。
- **Rationale**：005 已把「原始順位、最終順位、是否成功、說明」統一在同一個輸出形狀；重算只是一次排序與掃描，數百筆提交在 1 毫秒內。
- **Alternatives**：結束時把結果寫進活動檔：違反 FR-003，005 的規則改變時要同步兩份資料。

## R-02 學生與大螢幕的結果

- **Decision**：`PublicQuestionResult = { questionNumber, winner: { groupId, answers } | null, ranking: [{ groupId, position }], noWinnerNote }`（`ranking` 是空陣列就是「沒有組別送出」）。
  `ranking` 依原始順位列出所有被接受提交的組（含成功組），沒有答案；成功組的答案依小題順序。學生版與大螢幕版內容相同
  （spec Clarifications 第一題）。只在「已結束」時是陣列，其他階段為 `null`，所以結束前不會透露順位與成敗（R9）。
- **Rationale**：伺服器端就去掉非成功組的答案（FR-002、SC-007），用 strict schema 確保沒有多出的欄位。
- **Alternatives**：送出完整矩陣讓前端隱藏：違反 R8 與憲章原則三。

## R-03 大螢幕已送出組數

- **Decision**：大螢幕快照新增 `submittedCounts: [{ questionNumber, count }]`，依回合題目順序、只計被接受的提交。
  003 的廣播對象 `teacherAndGroup` 改為同時送大螢幕快照；大螢幕版本號改為
  `1 + 階段切換數 + 規則更改數 + 被接受的提交數`，只會遞增。學生版不變：其他組仍收不到任何訊息（R9）。
- **Rationale**：E4-3 要求「搶答中顯示已送出組數」，大螢幕是公開投影，組數本來就是公開資訊；不含組名、答案與順位。
- **Alternatives**：大螢幕定時輪詢：多一條 HTTP API，而且延遲超過 1 秒。

## R-04 定位比對（Q11）

- **Decision**：
  1. 以活動保存的 `questionSet.source`（`spreadsheetId`、`sheetId`）重新讀取試算表；找不到這個 gid 的工作表、或名稱改了，都算不一致。
  2. 建立「覆蓋層」：匯出備份裡系統寫過的格子，換回第一次匯出前的原值（沒有備份時不換）。這樣再次匯出時，`{{答}}` 已被取代、
     或題組的作答格已有答案，都不會讓解析結果改變。
  3. 用 001 的 `parseGuidedNotes` 與伺服器目前的解析設定重新解析，逐題比對：題號清單、題號格、題型、小題數、每個小題的標籤與
     標籤格、作答格。任何一項不同就回傳差異清單（哪一題、哪一格、匯入時與現在的內容），不寫入任何格子。
- **Rationale**：只比對「位置」，不比對作答格的內容；覆蓋層讓匯出、還原、再匯出的結果相同（FR-013）。
- **Alternatives**：只檢查題號格的值：無法發現插入列以外的版面改變（例如作答欄被移動）。

## R-05 寫回計畫

- **Decision**：`buildWritePlan(questions, results, currentValues, baseValues, marker)`：對每個有成功組的題目，第 i 個小題寫入成功組的
  第 i 個答案；標籤格與作答格相同時寫 `${label}${answer}`（Q7）；基準值（有備份時是備份的原值，否則是目前內容）是含有 `{{答}}`
  的文字時，用答案取代第一個標記、保留前後文字（Q8）。每一格附上目前內容、即將寫入的內容與「會覆蓋」（目前不是空白且與寫入內容不同）。
  沒有成功組的題目列在 `skipped`，原因是「沒有組別送出」或 005 的原因句子（Q13）。
- **Rationale**：純函式，可以用 T1～T4、T6 的網格直接測試；寫入位置只來自活動保存的題目集（憲章原則四）。

## R-06 寫入方式

- **Decision**：新的 `SheetsWriter` 介面：`readValues`（由 `GoogleSheetsSource` 取得網格）與 `writeCells(spreadsheetId, cells)`；
  Google 實作呼叫 `spreadsheets.values.batchUpdate`，`valueInputOption: 'RAW'`，每格一個 range（`'工作表'!H5`，工作表名稱中的 `'` 改成 `''`）。
  RAW 模式下「=1+1」「001」「2026/1/1」都保存為文字（FR-009）。寫入用的用戶端以 `https://www.googleapis.com/auth/spreadsheets`
  權限另外建立，001 的匯入仍只用唯讀權限。Google 回 403 時回傳 `EXPORT_PERMISSION_DENIED`，提示把試算表共享給服務帳號 email 並設為編輯者。
- **Alternatives**：`USER_ENTERED` 加上前置單引號：試算表會把單引號當成格式，但匯出回來的值不同；RAW 最直接。

## R-07 匯出備份

- **Decision**：`ExportRecord = { schemaVersion: 1, activityId, spreadsheetId, sheetId, sheetName, originals: Record<A1, CellValue>, written: Record<A1, string> | null, history: [{ kind, at, cellCount }] }`。
  確認匯出時：只為還沒有原值的格子加入原值（保留第一次匯出前的原值，FR-011），寫入備份檔，再寫入試算表，成功後更新 `written` 與 `history`。
  試算表寫入失敗時備份仍在，可以重試或還原。
- **Rationale**：先備份再寫入，寫入途中斷線也能還原（spec 邊界情況）；檔案在重新啟動後仍在（D12）。

## R-08 還原

- **Decision**：還原預覽：先做與匯出相同的定位比對（R-04，覆蓋層會把人工修改的格子也換回原值，所以只會因版面改變而停止），再讀取備份中每一格的目前內容，與 `written` 比較；不同的格子標為「匯出後被修改」。確認後把所有格子寫回 `originals`
  （`null` 寫成空字串），`written` 改為 `null`，加入一筆還原紀錄。沒有匯出過或已經還原時回傳 `NOTHING_TO_RESTORE`。
- **Rationale**：v0.7 Q12：人工修改的格子先預覽、老師確認後一併還原到第一次匯出前的原值，與 OpenSpec 組相同。

## R-09 預覽與確認

- **Decision**：`PlanStore` 以 `randomUUID()` 為編號保存計畫，10 分鐘後失效；確認時找不到或屬於別的活動 → `EXPORT_PLAN_NOT_FOUND`，
  提示重新產生預覽。確認成功後刪除計畫，避免重複送出。
- **Rationale**：預覽內容就是要寫入的內容，確認時不需要重新計算；計畫只在記憶體，重新啟動後重新預覽即可。
- **審查後補充（2026-11-29）**：確認時仍再讀一次試算表並做定位比對，備份取自確認當下的內容（預覽後最多 10 分鐘內可能被人工修改）；
  寫入前先記下即將寫入的內容，寫入途中失敗也能還原（403 時一格都沒寫，回到寫入前）。

## R-10 CSV

- **Decision**：欄位：題號、小題、組別、答案、原始順位、最終順位、是否成功、送出時間、說明。單題的「小題」空白；題組用 001 的標籤原文，
  沒有標籤時用「（n）」。每個被接受的提交依小題各一列；沒有任何提交的題目一列，說明為「沒有組別送出」；
  有提交但沒有成功組時，每一列的說明是 005 的跳過原因。最終順位在被跳過時空白；是否成功為「是」或「否」。
  檔名「活動名稱-結果.csv」，以 `Content-Disposition: attachment; filename*=UTF-8''…` 傳送。
- **Rationale**：v0.7 E2 的格式與 OpenSpec 組一致（單引號防公式、`+08:00` 不含毫秒）。

## R-11 老師畫面

- **Decision**：`ActivityControlPage` 在「已結束」時顯示 `ResultsPanel`（每題的成功組與答案、全部順位）與 `ExportPanel`
  （下載 CSV、匯出到試算表、還原）。題目集來自 `.xlsx` 或 Google 停用時，匯出區只說明原因並保留 CSV。
- **Rationale**：老師只需要一個頁面完成課堂收尾；不新增路由。

## R-12 套件

- **Decision**：不新增套件。CSV 與 A1 範圍自己產生；Google 寫入使用既有的 `@googleapis/sheets`。
