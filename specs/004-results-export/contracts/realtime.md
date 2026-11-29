# Contract：004 對即時同步的修改

> 沿用 002 的 [contracts/realtime.md](../../002-activity-session/contracts/realtime.md) 與 003、005 的修改。004 沒有新增事件，
> 只修改學生版與大螢幕版的快照、大螢幕的廣播對象與版本號。

## 學生版快照 `student:snapshot`

新增 `results: PublicQuestionResult[] | null`（data-model）：

- 「準備中」「搶答中」為 `null`：結束前不透露順位與成敗（R9）。
- 「已結束」：依回合題目順序每題一筆；只有成功組的答案，其他組只有組名代碼與原始順位（FR-002、R8）。
- 加入、重新整理（`student:join` 的回覆）與廣播都是同一個函式產生，所以結束後才加入的學生頁直接看到結果（US1 情境 5）。

## 大螢幕版快照 `screen:snapshot`

新增：

- `submittedCounts: SubmittedCount[]`：每題被接受的提交數（E4-3、FR-021）。
- `results: PublicQuestionResult[] | null`：規則與學生版相同（FR-022）。

版本號改為 `1 + 階段切換數 + 規則更改數 + 被接受的提交數`。

## 廣播對象

| 事件 | 老師 | 送出的那一組 | 其他組 | 大螢幕 |
|---|---|---|---|---|
| 提交被接受（003） | ✓ | ✓ | ✗ | **✓（004 新增，只有已送出組數會變）** |
| 提交被拒收（003） | ✓（回覆） | 回覆 | ✗ | ✗ |
| 階段切換、規則更改、題目敘述切換 | ✓ | ✓ | ✓ | ✓ |

其他組仍收不到任何訊息（R9）：大螢幕是公開投影，已送出組數本來就公開，不含組名、答案與順位。

## 測試對照

| 規則 | 測試 |
|---|---|
| 結束前學生與大螢幕的 `results` 是 `null`；結束後非成功組的答案出現 0 次（SC-007） | `server/tests/integration/results-visibility.test.ts` |
| 搶答中大螢幕只收到組數，答案與組名出現 0 次（SC-007、FR-021） | `server/tests/integration/results-visibility.test.ts` |
| 結束後才加入的學生直接拿到結果 | `server/tests/integration/results-visibility.test.ts` |
| 大螢幕版本號只會遞增、重啟後相同 | `server/tests/unit/activities/snapshots.test.ts`（擴充） |
| 多出欄位解析失敗 | `shared/tests/unit/results.test.ts` |
