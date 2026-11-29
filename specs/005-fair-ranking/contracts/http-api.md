# Contract：005 對 HTTP API 的修改

> 沿用 002 的 [contracts/http-api.md](../../002-activity-session/contracts/http-api.md)，這裡只寫修改的部分。005 沒有新增 HTTP API。

## POST /api/teacher/activities（修改）

建立活動時可以選擇排名規則（FR-001、FR-002、research R-02）。

請求新增選填欄位 `rankingRule`：

```json
{ "questionSetId": "0f6c1d2e-…", "name": "計算機概論學習單", "groups": ["第 1 組", "第 2 組"], "rankingRule": "cap" }
```

- `rankingRule` 是 `"speed"`（純速度）或 `"cap"`（均分上限）；省略時為 `"speed"`（US1 情境 1）。舊的呼叫端不用修改。
- 規則保存在活動檔的 `rankingRule`，建立時的選擇不寫更改紀錄（data-model「RankingRuleChange」）。

回應不變：`201`，`{ "activity": ActivitySummary }`。規則與上限在之後的 `teacher:watch` 快照中（`rankingRule`）。

錯誤：`rankingRule` 不是 `"speed"`、`"cap"` 時回覆 `400 VALIDATION_ERROR`（002 的請求驗證）；其他錯誤不變。

## 測試對照

| 規則 | 測試 |
|---|---|
| 省略時為純速度、帶 `cap` 時為均分上限、不正確的代碼回覆 400 | `server/tests/integration/activities-api.test.ts`（擴充） |
| 建立時寫入規則、紀錄為空 | `server/tests/unit/activities/activity-service-create.test.ts`（擴充） |
