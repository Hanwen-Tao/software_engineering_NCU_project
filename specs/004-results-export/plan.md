# Implementation Plan: 結果與匯出

**Branch**: `004-results-export` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-results-export/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構與「全專案共用約定」（以下簡稱「約定 N」）、
[002 plan](../002-activity-session/plan.md) 的即時同步、[003 plan](../003-buzzing/plan.md) 的事件紀錄與排名規則介面，
以及 [005 plan](../005-fair-ranking/plan.md) 的說明句子。不新增套件（research R-12）。以 `diagrams/004-export-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：004 是使用者（A）負責的子功能。共同需求基準 v0.7（2026-11-29）把 E4-1、E4-2、E4-4 延期，所以本 plan 不含
> `.xlsx` 下載與判錯。004 直接使用 001～005 的程式，這些分支都還沒合併到 main，所以先把 005 分支（含 001～003，皆已更新到 v0.7）
> 合併進 004 分支；PR #10 的比較基準要改成 005 分支（或在 #11 合併後改成 main）。

## Summary

活動「已結束」後，三種畫面都顯示每題的結果：老師頁沿用 003／005 的「題 × 組」矩陣（全部順位與答案），學生頁與大螢幕的快照
新增 `results`，每題只有成功組的答案、其他組只有組名與原始順位。大螢幕「搶答中」新增每題已送出的組數，任何提交被接受後更新，
不含答案、組名與順位（E4-3）。結果一律由 003 的排名規則根據事件紀錄重算，不另外保存（FR-003）。

老師可以下載結果 CSV（UTF-8 BOM、CRLF、單引號防公式、`+08:00` 送出時間），以及把成功組答案寫回原 Google 試算表：
伺服器重新讀取同一個工作表，先把系統寫過的格子視為原值，再用 001 的解析器重新定位並逐題比對（Q11）；一致時產生「寫回計畫」
（只含作答格），老師看過預覽後確認，伺服器先把第一次匯出前的原值備份到 `data/exports/<活動編號>.json`，再以
`valueInputOption: RAW` 一次寫入（R5、Q12、FR-009）。還原同樣先預覽，列出匯出後被人工修改的格子，確認後全部寫回第一次匯出前的原值。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001～005）

**Primary Dependencies**：同 005（express 5.3、socket.io 4.8、zod 4、pino 10、`@googleapis/sheets`、`google-auth-library`、
react 19.3、react-router 8、vite 8、tailwindcss 4.3）；不新增套件

**Storage**：匯出備份 `data/exports/<活動編號>.json`（`schemaVersion` 1，先寫暫存檔再改名，約定 4）；寫回計畫與還原計畫只在
伺服器記憶體（10 分鐘有效，用過即刪）；結果不保存，由事件紀錄與排名規則重算

**Testing**：Vitest（單元、整合、元件）；Google 讀取與寫入都以假的用戶端取代（以 T1～T4、T6 的 `.xlsx` 轉成網格當作試算表內容），
真實 Socket.IO 伺服器 + socket.io-client（學生與大螢幕的結果、可見性）；Playwright（結束後的結果畫面、CSV 下載）；全部不連網。
真正的 Google 寫入在 quickstart 情境 D 以人工測試驗證（需要使用者自己的服務帳號）

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：結束後 1 秒內三種畫面都顯示結果（SC-006）；100 題以內的匯出從確認到完成 5 秒內（SC-005，一次 `values.batchUpdate`）

**Constraints**：寫入位置只來自 001 記錄的作答格（憲章原則四）；學生與大螢幕的資料不含非成功組的答案（FR-002、FR-022）；
大螢幕搶答中只有已送出組數（FR-021）；匯出前一律重新定位比對，不一致就不寫入任何格子（FR-005）；服務帳號金鑰只在伺服器端（原則五）

**Scale/Scope**：一位老師；每個活動 2～10 組、數十題；新增 6 個老師 HTTP API、7 個錯誤代碼、學生與大螢幕快照各 1～2 個欄位、
老師控制頁的結果與匯出區、學生結果畫面、大螢幕結果畫面

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-017、FR-021、FR-022 都有基準編號（R4、R5、R8、R9、R10、E2、E3、E4-3、Q7、Q8、Q11～Q13、D12）；FR-018～FR-020 隨 E4-4 延期；2026-11-29 的讀法寫在 spec 的 Clarifications，都來自基準 v0.7 的條文 | 通過 |
| 二、文件先於程式 | spec 先依 v0.7 修訂並提交，plan 對圖表的調整先改 `.puml` 再重新產生 PNG（見「本次 plan 對圖表的調整」） | 通過 |
| 三、伺服器為唯一事實來源 | 結果、可見性、定位比對、寫回計畫、備份與還原全在伺服器；學生與大螢幕的結果由伺服器先去掉非成功組的答案再送出 | 通過 |
| 四、不得以固定位置處理外部資料 | 寫入位置只來自活動保存的題目集作答格；匯出前以 001 的同一個解析器重新定位比對（Q11），不一致就停止 | 通過 |
| 五、機敏資料保護 | 寫入用的 Google 用戶端與 001 共用同一個金鑰檔路徑設定，金鑰不進 repo、不進 log；錯誤訊息只顯示服務帳號 email；log 不記錄答案內容 | 通過 |
| 六、測試優先 | 每個模組先寫失敗的測試（tasks 的測試任務排在實作之前）；結果可見性、CSV、寫回計畫、定位比對都有單元測試 | 通過 |
| 七、簡單、本機、可擴充 | 單一程序；寫入目標以 `SheetsWriter` 介面隔開（之後恢復 E4-4 時可以加 `.xlsx` 實作）；結果讀取排名規則的統一輸出 | 通過 |
| 八、繁體中文與教室友善 | 所有畫面與訊息使用繁體中文；結果頁與大螢幕使用投影字級；每個錯誤都有原因與下一步 | 通過 |
| 九、AI 對話紀錄 | 每個 SpecKit 步驟的對話紀錄匯出到 `docs/ai-logs/004/` | 通過 |
| 十、圖表優先 | 組件圖、類別圖、時序圖先更新（移除 `.xlsx` 目標、加入覆蓋層比對與還原預覽），實作後寫 `diagram-verification.md` | 通過 |

**Phase 1 設計後重新檢查**：仍全部通過；沒有需要在 Complexity Tracking 說明的例外。

## Project Structure

### Documentation (this feature)

```text
specs/004-results-export/
├── spec.md
├── plan.md              # 本檔
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── http-api.md      # 結果 CSV、匯出、還原
│   └── realtime.md      # 學生與大螢幕快照的修改
├── checklists/
│   ├── requirements.md
│   └── requirements-quality.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
shared/src/
├── results.ts                     ＋ PublicQuestionResult、SubmittedCount、ExportPreview、RestorePreview 等 schema
├── taipei-time.ts                 ＋ formatTaipeiIsoSeconds（CSV 的 +08:00）
├── realtime.ts                    ＊ StudentSnapshot、ScreenSnapshot 加入 results、submittedCounts
└── api/errors.ts                  ＋ 7 個錯誤代碼

server/src/
├── results/
│   ├── activity-results.ts        ＋ 純函式：老師完整結果、學生／大螢幕版結果、已送出組數
│   ├── results-csv.ts             ＋ 純函式：CSV 內容與檔名
│   ├── results-routes.ts          ＋ GET /activities/:id/results.csv
│   └── messages.ts                ＋ 繁體中文訊息
├── export/
│   ├── relocate.ts                ＋ 純函式：覆蓋層 + 重新解析 + 逐題比對（Q11）
│   ├── write-plan.ts              ＋ 純函式：寫回計畫（Q7、Q8、Q13）
│   ├── export-store.ts            ＋ 匯出備份的 JSON 檔（Q12、D12）
│   ├── plan-store.ts              ＋ 記憶體中的寫回／還原計畫（10 分鐘）
│   ├── sheets-writer.ts           ＋ SheetsWriter 介面與 Google 實作（values.batchUpdate、RAW）
│   ├── export-service.ts          ＋ 預覽、確認、還原預覽、還原
│   ├── export-routes.ts           ＋ 匯出與還原的 HTTP API
│   └── messages.ts                ＋ 繁體中文訊息
├── guided-notes/google-auth.ts    ＊ 另外建立可寫入的用戶端（spreadsheets 權限，只給 004 使用）
├── activities/snapshots.ts        ＊ 學生版、大螢幕版加入結果與已送出組數；大螢幕版本號加入被接受的提交數
├── realtime/broadcaster.ts        ＊ 被接受的提交也送大螢幕快照（只有已送出組數）
└── app.ts、index.ts               ＊ 掛上新路由與服務

web/src/
├── pages/teacher/ResultsPanel.tsx ＋ 結束後每題的成功組、答案與全部順位
├── pages/teacher/ExportPanel.tsx  ＋ 下載 CSV、匯出預覽與確認、還原預覽與確認
├── pages/teacher/ActivityControlPage.tsx ＊ 已結束時顯示上面兩個區塊
├── pages/student/StudentResults.tsx ＋ 學生結果畫面
├── pages/student/StudentPhaseView.tsx ＊ 已結束時顯示結果
├── pages/screen/ScreenPage.tsx    ＊ 搶答中顯示已送出組數，已結束顯示結果
└── api/client.ts                  ＊ CSV 下載、匯出與還原 API
```

**Structure Decision**：沿用 001 的 npm workspaces 結構。結果與匯出各自一個伺服器資料夾：`results/` 只讀判定結果，
`export/` 處理試算表；兩者都不修改活動與事件紀錄。

## 圖與程式的對照

| 圖中的組件或類別 | 程式位置 |
|---|---|
| 結果服務 | `server/src/results/activity-results.ts` |
| 匯出服務 | `server/src/export/export-service.ts` |
| 定位比對 | `server/src/export/relocate.ts`（呼叫 001 的 `parseGuidedNotes`） |
| 寫回計畫產生器 | `server/src/export/write-plan.ts` |
| 回寫目標／Google 試算表回寫 | `server/src/export/sheets-writer.ts`（`SheetsWriter`、`GoogleSheetsWriter`） |
| 匯出備份 | `server/src/export/export-store.ts` |
| CSV 產生器 | `server/src/results/results-csv.ts` |
| 結果頁、匯出預覽、還原預覽、下載 | `web/src/pages/teacher/ResultsPanel.tsx`、`ExportPanel.tsx` |
| 學生結果畫面 | `web/src/pages/student/StudentResults.tsx` |
| 大螢幕結果 | `web/src/pages/screen/ScreenPage.tsx` |

### 本次 plan 對圖表的調整

- 組件圖：移除「.xlsx 回寫」與「下載 .xlsx」（E4-4 延期）、移除 006 判錯；定位比對加上「先把系統寫過的格子視為原值」。
- 類別圖：移除 `XlsxTarget`；加入 `PlanStore`、`RestorePlan`。
- 時序圖：還原加上「還原預覽 → 確認」兩段（v0.7 Q12）。

## Complexity Tracking

沒有違反憲章的地方，不需要說明。
