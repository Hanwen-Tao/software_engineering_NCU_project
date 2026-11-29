# Implementation Plan: 判錯遞補與倒數計時

**Branch**: `006-judging-timer` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-judging-timer/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構與「全專案共用約定」（以下簡稱「約定 N」）、
[002 plan](../002-activity-session/plan.md) 的階段切換與即時同步、[003 plan](../003-buzzing/plan.md) 的事件紀錄與排名規則介面、
[004 plan](../004-results-export/plan.md) 的結果計算與匯出、[005 plan](../005-fair-ranking/plan.md) 的均分上限與說明句子。
不新增套件。以 `diagrams/006-judge-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：共同需求基準 v0.7 把 E4-1、E4-2 延期；使用者在 2026-11-29 決定「今晚做 006，但不合併」。
> 本 plan 在 `006-judging-timer` 分支上（已合併 main：001～005 依 v0.7 完成）實作，不開 PR 合併到 main。

## Summary

**判錯遞補（E4-1）**：活動「已結束」後，老師在結果區把某題目前的成功組判錯；伺服器在事件紀錄附加一筆「判錯」事件（與提交共用序號），
結果仍由「事件紀錄 + 排名規則」重算：先照原規則算出每題的順位，再對有判錯的題目依題目順序逐題重新決定成功組
（排除被判錯的組；均分上限下跳過目前在其他題已達上限的組），其他題目不變（FR-006）。取消判錯是另一筆事件，結果回到沒有判錯時的樣子。
所有畫面、CSV、寫回計畫都讀同一個結果計算，所以自動使用判錯後的結果；匯出過的活動在匯出後有判錯時提醒重新匯出。

**倒數計時（E4-2）**：老師按「開始」時在確認對話框選擇「不限時」或 30 秒～60 分鐘的時限；伺服器在活動上保存開始時間、
結束時間點與延長紀錄，並以 `setTimeout` 在結束時間點自動切換到「已結束」（記錄為「時間到」）。提交在收到時間晚於或等於
結束時間點時拒收（`TIME_UP`），即使自動結束還沒處理。三種快照都附上結束時間點與產生快照的伺服器時間，
頁面以兩者計算時間差後倒數，不依賴本機時鐘。重新啟動時，已過結束時間點的活動直接結束，時間記為原本的結束時間點；其餘重新排程。

## Technical Context

**Language/Version**：TypeScript 6.0（strict），Node.js 22.22 以上（同 001～005）

**Primary Dependencies**：同 005（express、socket.io、zod 4、pino、react 19、react-router、vite、tailwindcss）；不新增套件

**Storage**：判錯與取消判錯是事件紀錄 `data/activities/<id>.events.jsonl` 的新事件種類；時限與延長存在活動檔的 `timer` 欄位
（選填，沒有使用倒數的活動不會有這個欄位，所以 002～005 的活動檔不需要升版）

**Testing**：Vitest（單元：判錯後的排名、時限規則、提交的時間檢查、說明句子；整合：真實 Socket.IO 伺服器的判錯、倒數、自動結束、
延長、重新啟動恢復；元件：開始對話框、倒數、判錯按鈕）；時間以可注入的時鐘與 Vitest 假計時器控制；Playwright 一個端對端情境

**Target Platform**：Windows 10/11 本機；最新版 Chrome 或 Edge

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：判錯、延長、自動結束後 1 秒內所有頁面更新（SC-003、SC-008）；各頁面倒數相差不超過 1 秒（SC-004）

**Constraints**：判錯、自動結束、剩餘時間都以伺服器為準（原則三）；學生與大螢幕仍只看到成功組的答案（004 FR-002）；
判錯不刪除任何提交；002～005 的快照在沒有使用 006 功能時內容完全不變（新欄位都是選填）

**Scale/Scope**：新增 2 個即時事件（`teacher:judge`、`teacher:extend-timer`）、`teacher:change-phase` 多一個選填欄位、
1 種事件、1 種拒收原因、7 個錯誤代碼；老師控制頁的開始對話框、倒數與延長、結果區的判錯按鈕；學生頁與大螢幕的倒數與「判錯」標示

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-019 都有基準編號（E4-1、E4-2、E2、E3、D7、D11、D12、R3、R5、R11）；2026-11-29 的讀法寫在 spec 的 Clarifications。E4-1、E4-2 在 v0.7 延期，所以本分支不合併 | 通過（範圍例外見下） |
| 二、文件先於程式 | spec 修訂先提交（96a0c22）；plan、tasks 提交後才寫程式 | 通過 |
| 三、伺服器為唯一事實來源 | 判錯檢查、遞補計算、結束時間點、自動結束、提交的時間檢查都在伺服器；頁面只依快照顯示 | 通過 |
| 四、不得以固定位置處理外部資料 | 不新增讀寫外部資料；寫回仍走 004 的重新定位比對 | 通過 |
| 五、機敏資料保護 | 不新增機密；log 只記錄活動、題號、組別與動作，不記錄答案 | 通過 |
| 六、測試優先 | tasks 每個 Phase 先寫測試；判錯排名、時限規則、時間到的拒收都有單元測試，自動結束與重新啟動有整合測試 | 通過 |
| 七、簡單、本機、可擴充 | 判錯以「排名規則的包裝」實作，`rankingRuleFor` 的呼叫端不用改；計時器是單一程序內的 `setTimeout` | 通過 |
| 八、繁體中文與教室友善 | 所有畫面與訊息使用繁體中文；倒數使用投影字級，最後 10 秒改成紅色 | 通過 |
| 九、AI 對話紀錄 | 本次對話匯出到 `docs/ai-logs/006/` | 通過 |
| 十、圖表優先 | 以三張 006 圖為藍圖；實作後寫 `diagram-verification.md`，合理的差異先改圖 | 通過 |

**範圍例外**：共同需求基準 v0.7 把 E4-1、E4-2 列為延期；本 plan 依使用者 2026-11-29 的決定只在分支上實作，不改 main 的範圍，
所以不違反「main 以現行基準為準」。之後若要合併，先把基準升版並取得四人同意。

**Phase 1 設計後重新檢查**：仍全部通過。

## Project Structure

### Documentation (this feature)

```text
specs/006-judging-timer/
├── spec.md
├── plan.md              # 本檔
├── research.md          # R-01～R-09
├── data-model.md        # 判錯事件、計時設定、快照與結果的修改
├── quickstart.md        # 人工驗證情境 A～E
├── contracts/
│   └── realtime.md      # teacher:judge、teacher:extend-timer、teacher:change-phase 的時限
├── checklists/
│   └── requirements.md
├── tasks.md
└── diagram-verification.md
```

### Source Code (repository root)

```text
shared/src/
├── judging-timer.ts         # 新增：時限常數與檢查、判錯與延長的請求、TimerView、目前的判錯集合、剩餘時間格式
├── buzzing.ts               # JudgmentEvent 加入 ActivityEvent；拒收原因 TIME_UP
├── activity.ts              # timer（選填）、TransitionBy 加入 system/timer
├── fairness.ts              # 說明句子加入「老師判錯」「遞補：第 n 組被判錯」與沒有成功組的原因
├── results.ts               # 公開結果的順位加上選填的 judgedWrong
├── realtime.ts              # 快照加上選填的 timer；老師矩陣的 judgedWrong；新事件
└── api/errors.ts            # 7 個錯誤代碼

server/src/
├── buzzing/ranking/judgments.ts   # 新增：applyJudgments（判錯後逐題重新決定）
├── buzzing/ranking/index.ts       # rankingRuleFor 包上判錯
├── buzzing/submission-rules.ts    # 收到時間晚於結束時間點 → TIME_UP
├── judging/                       # 新增：judging-service.ts、judging-handlers.ts、messages.ts
├── timer/                         # 新增：timer-rules.ts、timer-service.ts（排程、延長、重新啟動恢復）、messages.ts
├── activities/activity-service.ts # changePhase 接受時限；endByTimer
├── activities/snapshots.ts        # timer 檢視、版本號計入判錯與延長
├── activities/json-file-activity-repository.ts  # 讀回判錯事件的檢查
├── results/activity-results.ts    # judgedWrong
├── export/export-service.ts       # 匯出後有判錯 → resultsChangedSinceExport
└── server.ts、index.ts            # 接上判錯與計時

web/src/
├── components/Countdown.tsx       # 新增：以伺服器時間差倒數
├── components/PublicResultList.tsx  # 「判錯」標示
├── pages/teacher/PhaseControls.tsx  # 開始對話框的時限、倒數與延長
├── pages/teacher/ResultsPanel.tsx   # 判錯、取消判錯
├── pages/teacher/ExportPanel.tsx    # 結果已變更的提醒
├── pages/student/StudentPhaseView.tsx、pages/screen/ScreenPage.tsx  # 倒數
```

## 圖與程式的對照

| 圖上的組件／類別 | 程式 |
|---|---|
| 判錯服務 | `server/src/judging/judging-service.ts` |
| 計時器 | `server/src/timer/timer-service.ts`（排程與恢復）、`timer-rules.ts`（純函式） |
| 判定器 + 排名規則 | `server/src/buzzing/ranking/judgments.ts` 包住 003／005 的規則 |
| 提交管線的時間檢查 | `server/src/buzzing/submission-rules.ts` |
| 事件紀錄（判錯、取消判錯） | `JudgmentEvent`（`shared/src/buzzing.ts`）附加到 `.events.jsonl` |
| 匯出紀錄 | 004 的 `ExportStore`，`status` 比對最後一次匯出與最後一筆判錯的時間 |

## Complexity Tracking

沒有違反憲章的設計，不需要說明。
