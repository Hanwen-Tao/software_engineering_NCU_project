# 004 結果與匯出：圖表一致性驗證

> 依憲章原則十與 tasks.md，在 implement 完成後（2026-11-29，commit `26761c8` 之後）逐一比對
> `diagrams/004-export-component.puml`、`004-export-class.puml`、`004-export-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/004-export-*.puml` 重新產生 PNG；不合理的差異改程式。
> 範圍依共同需求基準 v0.7：E4-1、E4-2、E4-4（.xlsx 備援）延期，圖上已在 commit `622f77e` 移除。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組（`server/src/results/`、`server/src/export/`、`web/src/pages/teacher/ResultsPanel.tsx`、`ExportPanel.tsx`、`web/src/pages/student/StudentResults.tsx`、`web/src/pages/screen/ScreenPage.tsx`）；相依方向與 import 方向一致；學生頁與大螢幕只收到 `PublicQuestionResult` 與 `submittedCounts` |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/results.ts`、`shared/src/api/export.ts` 的 schema，或 `server/src/export/export-store.ts`、`plan-store.ts`、`sheets-writer.ts`、`write-plan.ts`、`relocate.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `export-routes.ts` → `ExportService.previewExport` → `GuidedNotesSource.read` → `relocate`（`overlayGrid` → `parseGuidedNotes` → 逐題比對）→ `questionResults` → `buildWritePlan` → `PlanStore.add` 的順序，以及 `confirmExport` → `PlanStore.take` → `ExportStore.save`（原值）→ `SheetsWriter.writeCells` → `ExportStore.save`（寫入內容與紀錄）、`previewRestore` / `confirmRestore` 的順序逐步對照 |

另外以測試確認圖上的保證：`export-api.test.ts`（版面不同時不寫入任何格子、403 時備份已保存、連續匯出兩次結果相同、還原回到第一次匯出前、預覽用過即刪）、
`relocate.test.ts`（插入列、刪除列、修改題號、工作表改名或刪除都被停止；系統寫過的格子先換回原值）、
`write-plan.test.ts`（只寫作答格、`{{答}}` 取代標記、標籤格就是作答格時寫成「（n）答案」、沒有成功組不寫）、
`results-visibility.test.ts`（大螢幕搶答中只收到已送出組數；結束後學生與大螢幕收到的內容沒有非成功組的答案）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 類別圖 | 「活動結果」有「計算時間」屬性；程式沒有這個欄位，`questionResults(state)` 每次需要時（快照、CSV、匯出預覽）都從事件紀錄重新計算 | 合理：結果不另外保存（FR-003），沒有需要記錄的計算時間 | 改圖：屬性改為「每題判定（需要時重新計算）」 |
| 2 | 類別圖 | 「位置差異」有「項目、匯入時、現在」三個欄位；程式的 `RelocationDifferenceSchema` 是 `questionNumber`（可為 `null`）、`cell`（可為 `null`）與 `message` 句子 | 合理：工作表被刪除、改名、解析失敗時沒有題號；畫面直接顯示句子（FR-005），句子中已經寫出匯入時與現在的位置 | 改圖：欄位改為「題號（工作表層級的差異沒有）、儲存格、說明句子」 |
| 3 | 類別圖 | 「匯出紀錄」有「結果」欄位；程式的 `ExportHistoryEntrySchema` 只有 `kind`、`at`、`cellCount`，寫入失敗時拋出錯誤，不加入紀錄 | 合理：失敗的原因已經顯示在畫面上；紀錄只用來確認寫過哪些格子與次數 | 改圖：刪除「結果」，寫入格數註明「只記錄成功的寫入」 |
| 4 | 類別圖 | 「回寫目標」介面有「讀取工作表」；程式的 `SheetsWriter` 只有 `writeCells`，重新讀取使用 001 的 `GuidedNotesSource`（`GoogleExport.source(id)`），與匯入讀到的網格格式完全相同 | 合理：重新定位必須用和匯入相同的讀取方式與解析規則（Q11），共用 001 的來源可以避免兩套讀取結果不同 | 改圖：介面只留「一次寫入」，加上 001 的「試算表來源」與「定位比對 ..> 試算表來源」 |
| 5 | 類別圖 | 「匯出備份」與「匯出紀錄」畫成兩個類別；程式存在同一個檔案 `data/exports/<活動編號>.json`（`originals`、`written`、`history`） | 合理：兩者都屬於同一個活動的匯出，放在同一個檔案可以一次保存，不會只存到一半 | 不改圖：類別圖是領域概念，檔案格式寫在 data-model.md |
| 6 | 類別圖 | 「寫入項目」只畫了位置、目前內容、即將寫入、會覆蓋；程式的 `ExportPreviewCellSchema` 另有 `questionNumber`、`subQuestionOrder`、`label` | 合理：預覽表格要顯示是哪一題的哪個小題，這三個欄位只用來顯示 | 不改圖：記錄在此 |
| 7 | 組件圖 | 圖上「結果服務 → 即時通道」；程式由即時通道的快照產生器（`snapshots.ts`）呼叫 `publicResults(state)` 與 `submittedCounts(state)`，廣播器在每次狀態改變時送出 | 合理：與 003、005 相同，快照在廣播當下由同一份狀態產生；箭頭表達資料流向 | 不改圖：記錄在此（同 005 diagram-verification 第 4 項） |
| 8 | 時序圖 | 圖上「定位比對 → 原 Google 試算表：讀取同一個工作表」；程式由 `ExportService.#relocated` 讀取後，把網格交給純函式 `relocate(target, workbook, originals, parseOptions)` | 合理：比對邏輯不碰網路，單元測試可以直接給網格；讀取失敗時與匯入回覆相同的錯誤代碼 | 不改圖：時序圖表達「比對需要讀取試算表」，記錄在此 |
| 9 | 時序圖 | 圖上沒有畫「確認寫入」與「確認還原」在每個活動的依序佇列（`KeyedSerialQueue`）中執行 | 合理：避免兩個老師分頁同時確認時備份被覆蓋；有整合測試 | 不改圖：時序圖只畫主要流程 |
| 10 | 時序圖 | 圖上「確認寫入」不再讀取試算表，直接寫入預覽時的計畫，備份的原值也是預覽時讀到的；程式審查（2026-11-29）發現預覽後 10 分鐘內被人工修改的格子，還原時會被蓋回預覽時的內容；寫入途中失敗時也無法還原 | 不合理：還原必須回到寫入前的實際內容（Q12） | 改程式與改圖：確認時再讀一次並比對，備份確認當下的內容，寫入前先記下即將寫入的內容（`export-api.test.ts` 新增兩個測試）；時序圖加上「再讀一次並比對」 |

## 結論

- 改圖 4 項（第 1～4 項，都是類別圖），已重新產生 `diagrams/004-export-class.png`，並開啟 PNG 確認文字沒有重疊。
- 不改圖 5 項（第 5～9 項），都是圖的抽象程度與程式分層的差異，沒有需要修改的程式。
- 第 10 項是程式審查找到的問題：改程式並更新時序圖，已重新產生 `diagrams/004-export-sequence.png`。
- 組件圖不需要修改。
