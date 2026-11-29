# OpenSpec 組起步指南

> 本指南是 OpenSpec 組早期起步規劃，原先按兩位組員、六個 change 編寫；實際 OpenSpec 組由一位組員完成十個 change，並已依共同需求基準 v0.7 實作、合併至 [OpenSpec repo](https://github.com/LaiTzuYung/software_engineering_openspecG)。因此本指南的分工與 change 數僅供早期規劃參考。
> 兩組系統功能須符合共同需求基準；OpenSpec 組於 2026-11-29 審查後確認 v0.7 與其實作一致並同意合併。v0.7 仍待大組四人確認定稿。

## 1. 第一週

| 順序 | 事項 | 說明 |
|---|---|---|
| 1 | 建立自己的儲存庫，把 SpecKit 組兩位加成 Collaborator | 決策單 4-1 |
| 2 | 執行 `openspec init`，選 Claude Code | 之後在 Claude Code 輸入 `/` 確認 OpenSpec 的指令（例如 propose、apply、archive）都出現；下面用 `/opsx:propose` 舉例，以你們實際看到的指令名稱為準 |
| 3 | 把 `openspec/config.yaml` 的 `context` 改成第 2 節的內容 | 讓每份產出都用繁體中文並引用需求編號 |
| 4 | 複製測試資料：本儲存庫的 `tests/fixtures/guided-notes/` 整個資料夾（含 README） | 決策單 4-2；預期結果以這份 README 為準 |
| 5 | 複製 `docs/共同需求基準.md`，之後兩邊有修改都要同步 | 基準的「變更紀錄」寫明每次修改的原因 |
| 6 | 用第 3 節的提示詞建立第一個 change（Guided Notes 匯入） | 技術棧依決策單 3-1 的結論 |

## 2. config.yaml 的 context

```yaml
context: |
  Language: zh-TW
  All artifacts must be written in zh-TW.
  Keep OpenSpec structural headings and SHALL/MUST keywords in English.
  需求以 docs/共同需求基準.md 為準，每條 requirement 都要標出對應的 R／E／Q／D 編號。
  Guided Notes 的位置一律依表頭關鍵字辨識，不得寫死儲存格；測試資料在 tests/fixtures/guided-notes/。
  Google 服務帳號金鑰放在儲存庫以外，不得提交，也不要貼進 AI 對話。
```

## 3. 早期規劃：六個 change 與提示詞

以下六個 change 是本指南撰寫時的預估拆分，不代表 OpenSpec 組最後的實際 change 數。實際成果與清單請以 OpenSpec repo 的 README 為準。

拆分與順序和 SpecKit 組相同（[開發路線圖](./開發路線圖.md)第 0 節的「固定名稱」表），跨組對照時可以逐項比對：

| 順序 | OpenSpec change | 對應 SpecKit 子功能 | 提示詞來源（[SpecKit 提示詞草稿](./SpecKit提示詞草稿.md)） |
|---|---|---|---|
| 1 | `add-guided-notes-import` | 001 | 第 2 節 |
| 2 | `add-activity-session` | 002 | 第 9 節 |
| 3 | `add-buzzing` | 003 | 第 10 節 |
| 4 | `add-results-export` | 004 | 第 11 節 |
| 5 | `add-fair-ranking` | 005 | 第 12 節 |
| 6 | `add-judging-timer` | 006（延期，本次不實作） | 第 13 節 |

**propose 提示詞的寫法**：把對應章節 `/speckit-specify` 區塊裡，從「建立子功能」到「非功能需求」的內容貼在 change 名稱後面，再加上最後兩句。**不要**貼 `GIT_BRANCH_NAME`、`SPECIFY_FEATURE_DIRECTORY` 兩行，也不要貼最後一段 PlantUML 圖表的要求（Diagram First 只規定 SpecKit 組要做）。

```text
/opsx:propose add-guided-notes-import
（貼上 SpecKit 提示詞草稿第 2 節的需求內容）
design.md 請寫明技術選擇與理由，並說明怎麼用 tests/fixtures/guided-notes/ 的 T1～T5 驗證。
tasks.md 的每項實作任務都要有對應的自動測試任務；共同需求基準沒有規定的事項，在 proposal 列為待確認，不要自行決定。
```

- 第一個 change 的 design.md 會定下整個系統的技術架構，之後的 change 沿用。技術棧可以參考 SpecKit 組 001 的 plan（`specs/001-guided-notes-import/plan.md`），但不必相同；課程只要求功能一致。
- 每個 change 在自己的分支開發，經另一位組員審查 Pull Request 後才合併，合併後執行 archive，把 spec 併入 `openspec/specs/`。
- 每一步的 AI 對話都要匯出保存，繳交時要附上。

## 4. 已經定案、容易做錯的地方

- **題組小題的作答格**（基準 v0.4 的 Q7）：官方題組範本的「（1）」寫在窄的標籤格，答案要寫進右邊、仍在「作答」表頭範圍內的空白格，標籤格不動。原因與對照圖見[技術驗證紀錄](./技術驗證紀錄.md) V-02。
- 題號可能是數值 `1.0` 或文字 `5.`、`６`、`Q7`、`第8題`（Q4，T4 測試表）。
- 題組的題號格上下合併，小題那一列讀到空值（Q3）。
- 結束前學生端收不到任何其他組的資料，連本組的順位與是否成功也不送；要在伺服器端過濾，不能只隱藏畫面（R9）。
- 先後只看伺服器收到的順序，不用客戶端時間（D4）。
- 均分上限依伺服器序號**逐筆**處理所有題目的提交，不是一題一題處理；兩種做法的結果會不同，例子見大組會議決策單 2-15（D7，v0.6）。
- 學生的答案只去掉前後空白（包含全形空白與換行），其他內容保持原樣（D3，v0.6）。
- 答案一律以文字寫入 Google 試算表；CSV 也要防止 Excel 把答案當成公式（Q12、E2，v0.6）。`.xlsx` 回寫屬延期的 E4-4。
- 活動的組數可設 2～10 組，超出範圍拒絕建立（D6）；伺服器重新啟動後保留所有活動並回到原本的階段（D12，v0.5 新增）。
- Q8 `{{答}}` 標記兩組都要支援；E4-1 判錯、E4-2 倒數、E4-4 `.xlsx` 備援延期，本次不實作、不驗收。

## 5. 跨組對照

| 時間 | 對照什麼 |
|---|---|
| 匯入完成後 | T1～T6 的匯入結果和 `tests/fixtures/guided-notes/README.md` 的預期結果逐格相同；T6 驗證 Q8 `{{答}}` 標記 |
| 11/15 | 第一次跨組對照：同一份 T1、T2，在兩個系統各跑一次匯入與搶答，比較題數、作答格位置與判定結果 |
| 第二次跨組對照 | 依 v0.7 草稿對照核心流程、Q8、E3 公平規則、Google 試算表匯出、CSV 與 E4-3；E4-1、E4-2、E4-4 本次延期 |

需求有任何疑問或想修改，先在群組提出，改共同需求基準並記在變更紀錄，兩組都確認後再改各自的規格。
