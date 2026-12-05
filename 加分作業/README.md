# 期末專題加分作業（第 26 組）

比較 SpecKit 與 OpenSpec 兩套流程的 AI 使用情形。報告：`report_group26.pdf`（原始檔 `report_group26.html`）。

## 檔案

| 檔案 | 內容 |
|---|---|
| `session_stats.py` | 課程提供的統計程式（未修改） |
| `codex-usage.csv`、`吳鴻銘.txt` | SpecKit／illdoitok 的 Codex 統計 |
| `claude-cloud-usage.csv` | SpecKit／Hanwen-Tao 的 Claude Code 雲端工作階段統計（從 Claude 桌面版操作）（`--idle 600`） |
| `data/claude-cloud-logs/` | 由平台工作階段紀錄轉成的 JSONL（官方累計用量＋真實時間戳），做法見報告附錄 A |
| `openspec/` | **OpenSpec 的統計 CSV 放這裡（待補）** |
| `problems.csv` | 報告第 4 節「問題發現階段比較」表，用 Excel 編輯即可 |
| `tools/` | 轉換、產生報告、轉 PDF 的程式 |

## 待補：OpenSpec（LaiTzuYung）

1. 把 OpenSpec 專題那幾個 session 的 log 放在同一個資料夾（Codex 的 log 不分專案，只挑做期末專題的那些檔），執行：

   ```
   # 用 Codex
   python session_stats.py -a codex --dir "放 log 的資料夾" --all --format csv > openspec/openspec-usage.csv
   # 用 Claude Code
   python session_stats.py -a claude --dir "%USERPROFILE%\.claude\projects\OpenSpec專案資料夾" --all --format csv > openspec/openspec-usage.csv
   ```

2. 打開 `problems.csv`，把標「待賴子涌確認／填寫」的格子改好；OpenSpec 自己遇到的其他問題可以加新的一列（SpecKit 兩欄填「—」）。階段可寫 proposal、design、tasks、apply、archive 或「產生程式碼後的驗證」。
3. 推上來（或把 CSV 傳給組長），再重新產生報告。

## 重新產生報告

```
python tools/make_report.py      # 產生 report_group26.html
node tools/to_pdf.cjs            # 轉 PDF（需要 Playwright）；也可以用瀏覽器開 HTML 列印成 PDF
```
