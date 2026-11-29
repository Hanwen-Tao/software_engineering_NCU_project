# Quickstart：驗證 005 公平機制

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/005-fair-ranking.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> 事件與錯誤代碼見 [contracts/realtime.md](./contracts/realtime.md)、[contracts/http-api.md](./contracts/http-api.md)，
> 資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、
   準備 T2 題目集（`node scripts/seed-question-set.mjs data`）、`npm run dev`。
2. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。配 2 組時上限是 ⌈4 ÷ 2⌉ = 2，正好是 spec US2 的範例。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組學生頁 1 個、第 2 組學生頁 1 個、大螢幕 1 個。

## 情境 A：建立活動時選擇規則（US1 情境 1、2；FR-001、FR-003）

1. 老師進入「建立活動」，選 T2 題目集，組別保留 2 組。「排名規則」預設選在「純速度」。
2. 改選「均分上限」：選項旁顯示「每組最多成功 2 題」。把組數加到 3 組：改成「每組最多成功 2 題」（⌈4 ÷ 3⌉ = 2）；
   加到 5 組：改成「每組最多成功 1 題」。改回 2 組。
3. 按「建立活動」：控制頁顯示「排名規則」的選擇，目前是「均分上限」，旁邊是「每組最多成功 2 題」。
4. 第 1、2 組學生加入、大螢幕輸入代碼：兩個學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」。

自動測試：`web/tests/activity-create-page.test.tsx`、`server/tests/integration/activities-api.test.ts`、`fairness-rule.test.ts`。

## 情境 B：準備中更改、開始後鎖住（US1 情境 2～4；FR-002；SC-004）

1. 活動仍在「準備中」。老師在控制頁改選「純速度」：1 秒內兩個學生頁與大螢幕都改成「排名規則：純速度」。
2. 再改回「均分上限」：1 秒內三個頁面都改回「均分上限（每組最多成功 2 題）」。
3. 老師按「開始」：控制頁的規則選擇變成唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有可以點的選項。
4. 「開始後再送更改」與「從學生頁送出更改」都沒有畫面可以操作，由自動測試直接送出事件：回覆「搶答開始後不能更改規則。」與
   「只有老師頁面可以進行這個操作。」，規則不變。
5. 檢查 `data/activities/<活動編號>.json`：`rankingRule` 是 `"cap"`，`rankingRuleChanges` 有兩筆（cap → speed、speed → cap），
   時間都早於「開始」的切換紀錄。

自動測試：`fairness-rule.test.ts`（開始後、已結束、學生、大螢幕各重複送出，全部被拒）、`web/tests/ranking-rule-control.test.tsx`、
`web/tests/activity-control-page.test.tsx`。

## 情境 C：均分上限的範例（US2 情境 2；US3 情境 1；FR-006、FR-010、FR-011、FR-015）

在情境 B 的活動中，依 spec US2 的順序送出（每一步等畫面顯示「已送出」再做下一步）：

| 步驟 | 送出的組 | 題目 |
|---|---|---|
| 1 | 第 1 組 | 第 1 題（兩個小題都填） |
| 2 | 第 2 組 | 第 1 題 |
| 3 | 第 1 組 | 第 2 題 |
| 4 | 第 2 組 | 第 2 題 |
| 5 | 第 1 組 | 第 3 題 |
| 6 | 第 2 組 | 第 3 題 |
| 7 | 第 2 組 | 第 4 題 |

1. 步驟 5 之後，老師矩陣的第 3 題 × 第 1 組顯示「第 1 位」與「已達上限（跳過）」，說明「第 1 組已達上限 2 題」；
   第 3 題的成功組是「—」，旁邊說明「唯一送出的第 1 組已達上限 2 題」（這時只有第 1 組送出第 3 題）。
2. 步驟 6 之後，第 3 題 × 第 2 組顯示「第 2 位」「最終第 1 位」「成功」，說明「遞補：第 1 組已達上限」；第 3 題的成功組是第 2 組。
3. 全部送完：成功組依序是第 1 組、第 1 組、第 2 組、第 2 組，兩組各 2 題。
4. 老師按「結束」：矩陣保留同樣的內容與說明（004 完成前，以老師矩陣作為結束後的結果）。

自動測試：`server/tests/unit/buzzing/cap-rule.test.ts`（範例與 US2 情境 3～6）、`fairness-judging.test.ts`、
`web/tests/answer-matrix.test.tsx`、`e2e/fairness.spec.ts`。

## 情境 D：純速度的對照（US2 情境 1；US3 情境 3）

1. 另建一個 T2、2 組的活動，規則保留「純速度」，開始後照情境 C 的順序送出。
2. 老師矩陣的成功組依序是第 1 組、第 1 組、第 1 組、第 2 組；沒有任何「已達上限」或說明，也沒有「最終第 m 位」，
   畫面與 003 相同。

自動測試：`cap-rule.test.ts`（同一份紀錄的純速度結果）、`speed-rule.test.ts`。

## 情境 E：結束前學生看不到跳過（FR-013；R9）

1. 在情境 C 的步驟 5 之前，第 1 組學生頁按 F12 開啟開發人員工具的 Network → WS（WebSocket）。
2. 步驟 5：第 1 組學生頁只顯示第 3 題「已送出」與本組答案，沒有「已達上限」「跳過」或順位；收到的訊息中沒有
   `finalPosition`、`skipped`、`note`。
3. 步驟 6：第 1 組學生頁**沒有收到任何新訊息**（別組送出，003 的規則）。大螢幕在整個過程中只顯示規則名稱與上限。

自動測試：`fairness-judging.test.ts`（記錄學生與大螢幕連線收到的全部內容）、`snapshots.test.ts`。

## 情境 F：重新啟動後不變（US4 情境 2；FR-004；SC-003）

1. 情境 C 的活動結束後，在執行 `npm run dev` 的終端機按 Ctrl+C，再執行 `npm run dev`。
2. 老師重新輸入 PIN 後開啟該活動：規則仍是「均分上限（每組最多成功 2 題）」，矩陣的成功組、跳過與說明都和重新啟動前相同。
3. 把一份 003 時建立的活動檔（`schemaVersion` 2）放進 `data/activities/` 後重新啟動：活動照常出現，規則是「純速度」。

自動測試：`fairness-judging.test.ts`（重新啟動）、`shared/tests/unit/activity.test.ts`（1、2 版升級）。

## 情境 G：結果頁與 CSV（US3 情境 1、2；FR-012；SC-005；004 完成後）

004 的結果頁與 CSV 完成後，以情境 C 的活動確認：第 3 題的兩列與老師矩陣相同（第 1 組原始順位 1、跳過、「第 1 組已達上限 2 題」；
第 2 組原始順位 2、最終順位 1、成功、「遞補：第 1 組已達上限」），結果頁與 CSV 的內容一致。這個情境記錄在 004 的人工測試中，
005 合併時只確認老師矩陣（情境 C）。

## 情境 H：學生看得懂說明（SC-006，人工）

找 5 位沒看過系統的同學，給他們看情境 C 結束後第 3 題的說明（004 完成前用老師矩陣的截圖，完成後用結果頁），問「第 3 題為什麼是
第 2 組成功？」。至少 4 位能說出「第 1 組已經成功 2 題，達到上限，所以由第 2 組遞補」。

## 自動測試指令

```powershell
npm run typecheck
npm test                                                        # 單元、整合、元件測試
npx vitest run server/tests/unit/buzzing/cap-rule.test.ts       # 只跑一個檔案
npm run test:e2e                                                # 端對端測試
npm run check:secrets                                           # 提交前檢查機敏資料
```

## 驗收對照

| 成功標準 | 驗證方式 |
|---|---|
| SC-001 範例在兩種規則下的結果 100% 相同 | 情境 C、D，`cap-rule.test.ts` |
| SC-002 5 題 2 組、3 題 3 組、處理順序三個情境 100% 相同 | `cap-rule.test.ts` |
| SC-003 重算 100 次與重新啟動後 100% 相同 | 情境 F，`cap-rule.test.ts`、`fairness-judging.test.ts` |
| SC-004 開始後與非老師的更改 100% 被拒絕 | 情境 B，`fairness-rule.test.ts` |
| SC-005 每一筆跳過有原因、每一筆遞補有說明 | `cap-rule.test.ts` 的性質測試、情境 C；頁面與 CSV 在 004 確認（情境 G） |
| SC-006 5 位受測者至少 4 位答對 | 情境 H |
