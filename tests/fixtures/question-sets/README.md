# 題目集測試資料

002 起的活動、搶答、結果等測試需要「已經建立好的題目集」。這個資料夾放的是依 001 data-model 的 `QuestionSet`
格式保存的題目集，讓這些測試不必先經過 001 的匯入畫面。

| 檔案 | 內容 | 來源 |
|---|---|---|
| `T2-group.json` | T2 的題目集：4 題（單題 2 題、題組 2 題）、6 個作答格 | 以 001 的匯入服務讀取 `../guided-notes/T2-group.xlsx` 後建立 |

## 使用方式

- 自動測試：`server/tests/helpers/fixtures.ts` 的 `questionSetFixturePath('T2-group.json')`。
- 端對端測試與人工測試：`node scripts/seed-question-set.mjs <資料目錄>` 會把這份題目集與原始的
  `T2-group.xlsx` 放進 `<資料目錄>/question-sets/`，例如 `node scripts/seed-question-set.mjs data`。

## 重新產生

`server/tests/unit/question-sets/question-set-fixture.test.ts` 會檢查這份資料符合 `QuestionSet` 格式，而且題目和重新解析
`T2-group.xlsx` 的結果相同。001 的格式或解析規則改變、這個測試失敗時，以 001 的匯入服務重新讀取 `T2-group.xlsx` 並建立
題目集（`id` 固定為 `5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8`、`importedAt` 固定為 `2026-10-22T06:00:00.000Z`），
把結果寫回 `T2-group.json`。
