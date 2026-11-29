# 001 Guided Notes 匯入：圖表一致性驗證

## v0.7 範圍修訂（2026-11-29）

本次依共同需求基準 v0.7 草稿，已修改三份 `.puml`：產品流程只保留 Google 試算表，移除 `.xlsx` 上傳與原始檔保存，並註明 E4-4 延期、`.xlsx` fixture 僅供解析器測試。類別圖與組件圖也已移除產品中的 `XlsxSource`。

**完成產圖與人工比對（2026-11-29）**：安裝 Eclipse Temurin JRE 21.0.13.1+2，使用 PlantUML 1.2026.10（官方 GitHub Release，SHA-256 `e9bc9e6b2eb715e8c0c929f3dcb5fc1923be13f37599b09c293c66d354e88686`），以 UTF-8 重新產生本目錄對應的三張 PNG。目視確認三張圖均能開啟、中文字正常，內容與 `.puml` 相符。類別圖產生時發現移除 `XlsxSource` 後殘留的 `-檔名` 屬性和括號，已修正 `001-import-class.puml` 再重新產圖。

| 圖 | v0.7 圖與現行程式比對 | 結果 |
|---|---|---|
| 組件圖 | 老師畫面呼叫老師 API；匯入服務透過來源介面讀 Google、呼叫解析器，並將預覽與題目集分別交給暫存和儲存庫；`.xlsx` 只出現在解析器測試註記。題目集刪除仍以決策單 2-12 標為待決議提案。 | 一致；刪除是未實作提案，未當作現行功能 |
| 類別圖 | `GoogleSheetsSource` 實作 `GuidedNotesSource`；活頁簿快照、儲存格網格、解析結果、題目集與儲存庫對應目前型別；不再把 `XlsxSource` 畫成產品來源。 | 一致；`XlsxSource` 僅供離線 fixture 測試 |
| 時序圖 | 匯入能力檢查、Google 網址驗證、讀取活頁簿、解析（含 `{{答}}` 標記偵測）、保存預覽、切換工作表、建立或取消題目集的順序，與 `ImportPage`、import API、`ImportService`、來源介面及 `PreviewStore` 一致。 | 一致；沒有 `.xlsx` 上傳分支 |

產生指令（在 repo 根目錄；PlantUML jar 不提交）：

```powershell
java -jar plantuml.jar -charset UTF-8 ".\diagrams\001-import-component.puml" ".\diagrams\001-import-class.puml" ".\diagrams\001-import-sequence.puml"
```

三張 PNG 與 `.puml` 同名同目錄；此處理完成後仍須由非負責組員審查整體文件與人工測試表，並由組員執行自動測試／CI。

以下為 2026-10-22 的歷史驗證紀錄，僅反映當時包含 `.xlsx` 上傳功能的版本；其中「兩種來源」、「上傳原始檔」與引導改用 `.xlsx` 的判斷不適用於 v0.7。

> 依憲章原則十與 tasks.md T083，在 implement Phase 1～6 完成後（2026-10-22，commit `ec3769e` 之後）逐一比對
> `diagrams/001-import-component.puml`、`001-import-class.puml`、`001-import-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；外部系統（Google、上傳檔案、本機資料）只經由圖上的組件存取 |
| 類別圖 | 每個類別／介面都有對應的型別、類別或模組；圖上的屬性與操作在程式中存在；組成與相依關係與欄位、參數一致 |
| 時序圖 | 依 `import-service.ts`、`import-routes.ts`、`ImportPage.tsx` 的呼叫順序逐步對照訊息順序與分支 |

另外以指令確認解析器沒有寫死任何儲存格位置（憲章原則四、T081）：

```bash
grep -rnE "['\"\`][A-Z]{1,3}[0-9]+['\"\`]|['\"\`][A-Z]{1,2}['\"\`]" server/src/guided-notes/ server/src/import/
```

結果只有註解中的範例（例如 `B5:B6`），沒有程式碼使用固定座標或欄字母；表頭在第 2 列、作答在 H:I 欄的 T3 也通過測試。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 時序圖 | 建立題目集時，程式先「取出」預覽（同時移除）再儲存，儲存失敗時放回；圖上是先儲存、成功後才移除 | 合理：同一個預覽同時按兩次也只會建立一份（contracts「同一個預覽不能建立兩次」），儲存失敗時老師仍可再按一次 | 改圖：第 43～49 步改為「取出 → 儲存 → 失敗時放回／成功時回傳摘要」 |
| 2 | 時序圖 | 程式在開啟匯入頁時先呼叫「匯入能力」決定 Google 是否可用（FR-006、User Story 3 情境 1），圖上沒有 | 合理：spec 要求沒有憑證時先說明原因並引導改用 .xlsx | 改圖：在編號訊息之前加上「開啟匯入頁 → 匯入能力() → 停用時說明原因、.xlsx 放最上方」 |
| 3 | 時序圖 | 讀取 Google 失敗時，程式另有「其他錯誤」分支（`GOOGLE_UNAVAILABLE`），圖上只有「沒有權限」與「逾時」 | 合理：contracts 定義了 `GOOGLE_UNAVAILABLE` | 改圖：加上「其他錯誤」分支，並更新附註中 .xlsx 取代的步驟範圍（第 6～19 步） |
| 4 | 時序圖 | 預設工作表在所有工作表都找不到表頭時選第一個，圖上沒有寫 | 合理：FR-002 要求一定有選定的工作表，預覽顯示錯誤讓老師改選 | 改圖：補上「都沒有就選第一個」 |
| 5 | 時序圖 | 切換工作表時程式呼叫預覽暫存的「更新」（同時重新計算到期時間），圖上是「保存」 | 合理：contracts 規定切換後到期時間重新計算 | 改圖：第 37 步改為「更新」 |
| 6 | 類別圖 | `ImportService` 另有 `capabilities()`；`createQuestionSet` 回傳題目集摘要（`QuestionSetSummary`），圖上回傳題目集 | 合理：與 contracts 的 `POST /question-sets` 回應一致，完整內容由 `GET /question-sets/{id}` 取得 | 改圖：加上「匯入能力()」，回傳改為「題目集摘要」 |
| 7 | 類別圖 | `PreviewStore` 另有 `update`（切換工作表）與 `take`（取出並移除） | 合理：見第 1、5 項 | 改圖：加上「更新」與「取出」 |
| 8 | 類別圖 | 「Guided Notes 解析器」在程式中是 `server/src/guided-notes/parser/` 的純函式模組（`parseGuidedNotes`、`detectHeader`，內部的 `hasMarker`、`scanQuestions`／`scanMarkerQuestions`、`checkQuestions`），不是一個類別 | 合理：類別圖表達領域概念；純函式不讀檔、不連網、不讀時間，最容易測試（contracts/parser.md） | 不改圖，記錄在此 |
| 9 | 類別圖 | 圖上的「匯入預覽」同時含快照與解析結果；程式在伺服器端以 `PendingPreview`（含活頁簿快照、.xlsx 原始檔）保存，回應給畫面的是 `ImportPreview`（不含快照） | 合理：快照與原始檔不需要傳給瀏覽器 | 不改圖，記錄在此 |
| 10 | 類別圖 | 程式的資料比圖上多幾個欄位：小題的 `labelNumber`、題目集的 `schemaVersion`、`stats`、`warnings`，來源資訊的 `sheetId`、`storedFile` | 合理：圖只列領域概念的主要屬性，完整欄位以 data-model.md 為準 | 不改圖 |
| 11 | 類別圖、組件圖 | 題目集儲存庫的「刪除」與題目集清單的刪除操作尚未實作 | 符合計畫：圖上已標示「待決策單 2-12」，tasks T076 有閘門 | 不改圖；大組決定後依 T076 實作或從圖中刪除 |
| 12 | 組件圖 | 「設定」到解析器是虛線相依；程式中解析器不直接讀設定，而是由 `server/src/index.ts` 把設定的表頭關鍵字轉成 `ParseOptions` 交給匯入服務 | 合理：解析器維持純函式；邏輯上仍依設定的關鍵字運作 | 不改圖 |
| 13 | 組件圖 | Google 試算表來源的憑證由 `google-auth.ts`（`createGoogleImport`）讀取並建立用戶端，網址解析在 `google-sheets-url.ts` | 合理：plan 的對照表已列出這兩個檔案，屬於「Google 試算表來源」組件的內部 | 不改圖 |

## 已確認一致的部分

- 組件圖：老師端畫面只經由老師 API 存取伺服器（`web/src/api/client.ts`）；匯入服務只經由「學習單來源」介面讀取來源；
  兩種來源都是唯讀（Google 使用 `spreadsheets.readonly`，.xlsx 只讀記憶體中的複本，測試確認上傳內容前後雜湊相同）；
  題目集只經由題目集儲存庫寫入 `data/question-sets/`。
- 類別圖：`GuidedNotesSource`、`GoogleSheetsSource`、`XlsxSource`、`WorkbookSnapshot`、`SheetSnapshot`、`CellGrid`、`MergedRange`、
  `CellRef`、`ParseOptions`、`HeaderLayout`、`ParseResult`、`ParseIssue`、`Question`、`SubQuestion`、`QuestionType`、`QuestionSet`、
  `SourceInfo`、`QuestionSetRepository`、`JsonFileQuestionSetRepository` 都有同名的型別或類別，關係與欄位一致。
- 時序圖：網址檢查 → 一次讀取整份活頁簿 → 每個工作表找表頭 → 選預設工作表 → 解析（找表頭 → 偵測標記 → 逐列掃描 → 檢查）
  → 保存預覽 → 回傳預覽；切換工作表不再連線讀取 Google（整合測試確認 Google 只被呼叫一次）；取消時移除預覽。

## 結論

13 項差異中，7 項（第 1～7 項）是實作時合理的設計細化，已先修改 `001-import-sequence.puml`、`001-import-class.puml`
並重新產生 PNG；6 項（第 8～13 項）是圖的抽象層級或計畫中尚未實作的部分，記錄在此不改圖。沒有需要修改程式的差異。
三張圖與程式**一致**。`/speckit-converge` 之後若程式再有變動，需重新比對並更新本檔。
