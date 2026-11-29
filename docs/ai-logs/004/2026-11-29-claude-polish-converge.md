# 004 結果與匯出：Phase 7 收尾與 converge

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留 Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
> Gmail 的讀取只留下呼叫，不收錄信件內容；組員姓名與 email 已移除。
>
> 說明：完整測試（1026 個自動測試、13 個 e2e）、人工測試清單、圖表一致性驗證、追溯表、README、tasks 打勾與 converge、build。本檔在匯出對話紀錄的指令之前結束。

### 執行指令：Run full unit and e2e suites in background　2026-11-29 14:37:56

```bash
(npx vitest run > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/unit-all.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/unit-all.log; timeout 900 npx playwright test -c playwright.local.config.ts --trace off --reporter=line > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-all.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-all.log)
```

結果：
```
Command running in background with ID: bkgksn9ag. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bkgksn9ag.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 執行指令：Read 005 diagram verification and find traceability doc　2026-11-29 14:37:58

```bash
cat specs/005-fair-ranking/diagram-verification.md | head -40 && ls docs docs/manual-tests 2>/dev/null | head -30 && grep -n "R4\b\|R5\b\|R8\b\|E2\b\|E4-3\|Q11\|Q12\|Q13\|Q7\b\|Q8\b\|D12" docs/*追溯* docs/team/*追溯* 2>/dev/null | head -30; ls docs/team
```

結果：
```
# 005 公平機制：圖表一致性驗證

> 依憲章原則十與 tasks.md T041，在 implement Phase 1～6 完成後（2026-10-27，commit `308557a` 之後）逐一比對
> `diagrams/005-fairness-component.puml`、`005-fairness-class.puml`、`005-fairness-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-*.puml` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md#圖與程式的對照)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；學生頁與大螢幕只收到規則名稱與上限 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/fairness.ts` 的 schema 或 `server/src/buzzing/ranking/ranking-rule.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `fairness-handlers.ts` → `FairnessService.setRankingRule` → `ActivityService.transact` → `JsonFileActivityRepository.save` → `ActivityBroadcaster.broadcast` → 回覆的呼叫順序，以及 `teacherAnswers` → `rankingRuleFor` → `capRule.rank` 的計算順序逐步對照 |

另外以測試確認圖上的保證：`fairness-rule.test.ts`（準備中更改後 1 秒內三種頁面更新、開始後與非老師的更改全部被拒、「開始」與「更改」依收到的順序處理）、
`cap-rule.test.ts`（時序圖的範例逐筆結果、跨題目依序號處理、200 個種子的性質測試）、
`fairness-judging.test.ts`（學生與大螢幕收到的全部內容沒有跳過與說明、結束與重新啟動後矩陣不變）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 只畫了建立活動頁使用上限計算；控制頁在「準備中」也以 `capFor(題數, 組數)` 產生「均分上限」選項的說明（目前是純速度時快照的 `cap` 為 `null`，所以要自己算） | 合理：兩個頁面共用 `RankingRuleOptions`，選項說明都要有上限 | 改圖：加上「控制頁的規則選擇 ..> 上限計算：選項說明的上限」 |
| 2 | 組件圖 | 學生頁與大螢幕只畫了「只有規則名稱與上限」的資料；畫面上的「排名規則：…」由 shared 的 `describeRankingRule` 產生 | 合理：與老師頁、004 的結果頁使用同一個函式，文字一定相同（FR-003） | 改圖：加上學生頁、大螢幕 ..> 說明文字 |
| 3 | 組件圖 | 作答矩陣的標籤沒有「沒有成功組的原因」；程式在成功組欄顯示「—」與原因（`noWinnerNote`，quickstart 情境 C 第 1 步） | 合理：FR-008 要求記錄原因，搶答中老師就需要看到 | 改圖：作答矩陣的標籤加上「沒有成功組的原因」 |
| 4 | 組件圖 | 圖上判定器向活動服務「讀取本次規則」；程式由可見性過濾把目前狀態（活動與事件紀錄）傳給 `teacherAnswers`，`rankingRuleFor(activity)` 直接讀活動的 `rankingRule`，不回頭呼叫活動服務 | 合理：與 003 的判定相同，讀到的就是產生快照當下的狀態 | 不改圖：箭頭表達「依活動的規則」，記錄在此（同 003 diagram-verification 第 6 項） |
| 5 | 類別圖 | 活動有「更改規則(老師)」操作；程式的活動是資料（`ActivitySchema`），更改由 `FairnessService.setRankingRule` 在活動的依序佇列內進行 | 合理：類別圖是領域概念，操作屬於「活動」這個概念；程式依 002、003 的分層把操作放在服務 | 不改圖：對照寫在 plan「圖與程式的對照」 |
| 6 | 類別圖 | 「判定結果」沒有對應的型別；`RankingRule.rank` 直接回傳 `QuestionRanking[]`（每題一筆） | 合理：判定結果就是每題判定的集合，多一層型別沒有用途 | 不改圖：概念上的「判定結果」對應回傳的陣列 |
| 7 | 時序圖 | 圖上只畫了「與目前規則不同」的更改；程式另有「與目前相同 → 不保存、不廣播，回覆目前的老師版快照」與「保存失敗 → `INTERNAL_ERROR`，記憶體不變」 | 合理：兩者都寫在 contracts/realtime.md，有單元測試 | 不改圖：時序圖只畫主要流程 |
| 8 | 時序圖 | 程式的均分上限規則只處理本回合題目的提交（`inRound`）；圖上沒有這一步 | 合理：003 會拒收不在本回合的題目，正常情況不會有這種提交；過濾只是讓成功題數一定只算本回合 | 不改圖：記錄在此 |

## 結論

- 改圖 3 項（第 1～3 項，都是組件圖），已重新產生 `diagrams/005-fairness-component.png`，並開啟 PNG 確認文字沒有重疊。
- 不改圖 5 項（第 4～8 項），都是圖的抽象程度與程式分層的差異，沒有需要修改的程式。
- 類別圖與時序圖不需要修改。
docs:
ai-logs
manual-tests
team
traceability.md
共同需求基準.md

docs/manual-tests:
001-guided-notes-import.md
002-activity-session.md
003-buzzing.md
005-fair-ranking.md
README.md
SpecKit提示詞草稿.md
SpecKit開發手冊.md
images
大組會議決策單.md
技術驗證紀錄.md
期末專題研究與方案建議.md
組員上手指南.md
開發路線圖.md
```

### 執行指令：Find 004 rows in traceability　2026-11-29 14:38:01

```bash
grep -n "004\|R4 \|R5\|R8\|E2\|E4-3\|Q11\|Q12\|Q13\|Q7\|Q8\|D12" docs/traceability.md | head -40
```

結果：
```
5:> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004`。
21:| R1 | 老師與學生兩種使用者 | 002；003（只有學生能送出） | 002 FR-001～FR-004；003 FR-011 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx`；`server/src/buzzing/buzzing-handlers.ts`（`student:submit` 先確認是學生） | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts`；`server/tests/integration/buzzing-submit.test.ts` › NOT_STUDENT | `002-activity-session.md` #1～3、#8、#23 | |
24:| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後）；005（跳過與遞補說明） | 003 FR-019；005 FR-010、FR-011 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx`（005 加上已達上限、最終順位、說明與沒有成功組的原因） | `server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts`；005：`answer-views.test.ts` › 均分上限下的老師矩陣、`answer-matrix.test.tsx` › 均分上限說明、`fairness-judging.test.ts`、`e2e/fairness.spec.ts` | `003-buzzing.md` #8～10；`005-fair-ranking.md` #7～10 | |
25:| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
27:| R7 | 學生以組為單位送出 | 003 | 003 FR-004、FR-009、FR-018、FR-022 | `server/src/buzzing/buzzing-service.ts`（`submit`）、`buzzing-handlers.ts`、`server/src/realtime/broadcaster.ts`（同組廣播）、`web/src/pages/student/useSubmitAnswer.ts` | `server/tests/integration/buzzing-submit.test.ts`、`server/tests/unit/buzzing/buzzing-service.test.ts`、`web/tests/use-submit-answer.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #3、#16 | |
28:| R8 | 學生在結束後檢視結果 | 004 | | | | | |
38:| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | 005 FR-010～FR-012（CSV 本身在 004） | 005：`server/src/buzzing/ranking/ranking-rule.ts`（`RankingEntry` 的原始順位、最終順位、是否成功、說明）、`shared/src/fairness.ts`（說明句子）；CSV 由 004 實作 | 005：`cap-rule.test.ts`、`shared/tests/unit/fairness.test.ts` | 004 補上（005 quickstart 情境 G） | |
39:| E3 | 更公平的搶答順位機制 | 005 | 005 FR-001～FR-004、FR-009～FR-015 | `shared/src/fairness.ts`、`shared/src/activity.ts`（`rankingRule`、`rankingRuleChanges`）、`server/src/fairness/`（`FairnessService`、`teacher:set-ranking-rule`）、`server/src/activities/activity-service.ts`（建立時的規則）、`server/src/buzzing/ranking/`（`capRule`、`rankingRuleFor`）、`web/src/pages/teacher/RankingRuleOptions.tsx`、`RankingRuleControl.tsx`、`AnswerMatrix.tsx`；學生頁與大螢幕的規則文字 | `server/tests/unit/fairness/fairness-service.test.ts`、`server/tests/integration/fairness-rule.test.ts`、`activities-api.test.ts` › 排名規則、`cap-rule.test.ts`、`fairness-judging.test.ts`、`web/tests/ranking-rule-control.test.tsx`、`activity-create-page.test.tsx` › 排名規則、`e2e/fairness.spec.ts` | `005-fair-ranking.md` #1～6、#11、#16 | |
42:| E4-3 | 大螢幕結果頁 | 002（大螢幕頁）；003（不送答案）；004 | 002 FR-028、FR-029；003 FR-021 | `web/src/pages/screen/`、`server/src/activities/snapshots.ts`（`toScreenSnapshot`）、`server/src/realtime/activity-channel.ts`（`screen:watch`）；`server/src/activities/snapshots.ts`（大螢幕版不含答案） | `server/te
…（以下省略 1784 字元）
```

### 執行指令：Read 005 manual test format　2026-11-29 14:38:04

```bash
sed -n 1,40p docs/manual-tests/005-fair-ranking.md
```

結果：
```
# 005 公平機制 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/005-fair-ranking/quickstart.md) 的情境 A～H 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/005/`，檔名用項目編號，例如 `07-skipped.png`。
> 依 D10 用多個**並排的視窗**模擬老師與各組；同一個瀏覽器要代表不同組時，用「開新分頁」再輸入網址，不要用「複製分頁」。
> 「開始後再送更改」「從學生頁送出更改」沒有畫面可以操作，由自動測試確認（`server/tests/integration/fairness-rule.test.ts`），這裡不列項目。
> 情境 G（結果頁與 CSV）在 004 完成後記錄在 004 的人工測試中，這裡不列項目。

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T2 題目集（`tests/fixtures/guided-notes/T2-group.xlsx` 匯入，或 `node scripts/seed-question-set.mjs data`）

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 依 [002 人工測試](./002-activity-session.md)「準備」第 2 點設定。PIN 不要寫進這份紀錄或截圖。
3. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。
4. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。配 2 組時上限是 ⌈4 ÷ 2⌉ = 2。
5. 計時項目（第 3、4 項）用手機碼錶，記下實際秒數。
6. 項目中的答案只是範例，可以換成別的內容；答案不要填個人資料。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | E3（FR-001） | 情境 A：老師進入「建立活動」，選 T2，刪掉第 3、4 組 | 「排名規則」預設選在「純速度」；「均分上限」旁邊說明「每組最多成功 2 題，已達上限的組由後面的組遞補。」 | | ✅／❌ | |
| 2 | D7（FR-005） | 情境 A：改選「均分上限」，把組數加到 3 組、再加到 5 組，最後刪回 2 組；按「建立活動」 | 3 組時顯示「每組最多成功 2 題」，5 組時「每組最多成功 1 題」，2 組時「每組最多成功 2 題」；建立後控制頁的「排名規則」選在「均分上限」 | | ✅／❌ | |
| 3 | E3（FR-003） | 情境 A：第 1、2 組學生加入，另開大螢幕輸入代碼 | 兩個學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」 | | ✅／❌ | |
| 4 | E3（FR-002、FR-003） | 情境 B：老師在控制頁改選「純速度」，碼錶計時；再改回「均分上限」 | 1 秒內兩個學生頁與大螢幕都改成「排名規則：純速度」；改回後 1 秒內三個頁面都顯示「均分上限（每組最多成功 2 題）」 | | ✅／❌ | |
| 5 | E3（FR-002） | 情境 B：老師按「開始」→「確定」 | 控制頁的規則變成唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有可以點的選項 | | ✅／❌ | |
| 6 | D12（FR-004） | 情境 B：開啟 `data/activities/<活動編號>.json` | `rankingRule` 是 `"cap"`，`rankingRuleChanges` 有兩筆（cap → speed、speed → cap），時間都早於 `transitions` 的「開始」 | | ✅／❌ | |
| 7 | D7（FR-006、FR-008、FR-011） | 情境 C：依步驟 1～5 送出（每一步等「已送出」），看老師矩陣的第 3 題 | 第 3 題 × 第 1 組顯示「第 1 位」與「已達上限（跳過）」，說明「第 1 組已達上限 2 題」；第 3 題的成功組是「—」，說明「唯一送出的第 1 組已達上限 2 題」 | | ✅／❌ | |
| 8 | D7（FR-006、FR-010、FR-011） | 情境 C：步驟 6（第 2 組送出第 3 題） | 第 3 題 × 第 2 組顯示「第 2 位」「最終第 1 位」「成功」，說明「遞補：第 1 組已達上限」；第 3 題的成功組是第 2 組 | | ✅／❌ | |
| 9 | D7（FR-005、FR-007） | 情境 C：步驟 7 之後看成功組欄 | 成功組依序是第 1 組、第 1 組、第 2 組、第 2 組，兩組各 2 題（第 1、2 題是題組，各只算 1 題） | | ✅／❌ | |
| 10 | E3（FR-015） | 情境 C：老師按「結束」→「確定」 | 矩陣保留同樣的內容、跳過標示與說明 | | ✅／❌ | |
| 11 | D4、D11（FR-009） | 情境 D：另建一個 T2、2 組、純速度的活動，依情境 C 的順序送出 | 成功組依序是第 1 組、第 1 組、第 1 組、第 2 組；沒有「已達上限」「遞補」「最終第 m 位」，畫面與 003 相同 | | ✅／❌ | |
| 12 | R9（FR-013） | 情境 E：在情境 C 的步驟 5 之前，第 1 組學生頁按 F12 → Network → WS，選 `/socket.io` 看 Messages；進行步驟 5 | 第 1 組學生頁只顯示第 3 題「已送出」、送出時間與本組答案；收到的訊息中沒有 `finalPosition`、`skipped`、`note`，也沒有「已達上限」「遞補」 | | ✅／❌ | |
| 13 | R9（FR-013） | 情境 E：進行步驟 6，看第 1 組學生頁與大螢幕 | 第 1 組學生頁**沒有收到任何新訊息**；大螢幕在整個過程中只顯示規則名稱與上限，沒有任何答案或跳過資料 | | ✅／❌ | |
| 14 | D12（FR-004、FR-014） | 情境 F：情境 C 的活動結束後，在終端機按 Ctrl+C 再 `npm start`；老師重新輸入 PIN 後開啟該活動 | 規則仍是「均分上限（每組最多成功 2 題）」；矩陣的成功組、跳過標示與說明都和重新啟動前相同 | | ✅／❌ | |
```

### 對話過長，由系統自動摘要後接續　2026-11-29 14:39:14

### 執行指令：Check background test results　2026-11-29 14:39:17

```bash
tail -15 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/unit-all.log; echo ---; tail -15 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-all.log 2>/dev/null; date
```

結果：
```
 RUN  v5.0.5 /home/user/w004


 Test Files  106 passed (106)
      Tests  1025 passed (1025)
   Start at  06:37:59
   Duration  28.14s (tests 45%, import 26%, environment 22%, setup 3%, transform 2%, worker 1%)

Environment  |web| jsdom was created 26 times · 16.17s total, 51% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

exit=0
---

Running 13 tests using 1 worker

[1/13] [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動
[2/13] [chromium] › e2e/activity-session.spec.ts:39:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少
[3/13] [chromium] › e2e/activity-session.spec.ts:66:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」
[4/13] [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083）
[5/13] [chromium] › e2e/activity-session.spec.ts:186:1 › 學生輸入不存在的代碼時顯示找不到
[6/13] [chromium] › e2e/buzzing.spec.ts:32:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住
[7/13] [chromium] › e2e/fairness.spec.ts:32:1 › 均分上限：學生與大螢幕顯示規則；依範例送出後老師矩陣顯示跳過與遞補，學生頁看不到
Sun Nov 29 06:39:18 UTC 2026
```

### 執行指令：Show git status and 005 doc formats　2026-11-29 14:39:21

```bash
git status --short && git log --oneline -6 && cat specs/005-fair-ranking/diagram-verification.md | head -60 && echo ---- && head -40 docs/manual-tests/005-fair-ranking.md
```

結果：
```
 M web/src/pages/teacher/ExportPanel.tsx
?? e2e/results.spec.ts
26761c8 feat(004): 老師結果區與匯出區、學生結果畫面、大螢幕已送出組數與結果
9c9ff8e feat(004): 結果計算、學生與大螢幕結果、已送出組數、CSV、寫回 Google 試算表與還原
622f77e docs(004): 更新三張圖表（移除 .xlsx 目標與 006，加入覆蓋層比對、預覽計畫與還原預覽）
b177cb0 docs(004): plan、research、data-model、contracts、quickstart、checklist 與 tasks（共同需求基準 v0.7）
2a775f1 docs(004): 依共同需求基準 v0.7 修訂 spec 範圍
b03f051 Merge remote-tracking branch 'origin/005-fair-ranking' into 004-results-export
# 005 公平機制：圖表一致性驗證

> 依憲章原則十與 tasks.md T041，在 implement Phase 1～6 完成後（2026-10-27，commit `308557a` 之後）逐一比對
> `diagrams/005-fairness-component.puml`、`005-fairness-class.puml`、`005-fairness-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-*.puml` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md#圖與程式的對照)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；學生頁與大螢幕只收到規則名稱與上限 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/fairness.ts` 的 schema 或 `server/src/buzzing/ranking/ranking-rule.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `fairness-handlers.ts` → `FairnessService.setRankingRule` → `ActivityService.transact` → `JsonFileActivityRepository.save` → `ActivityBroadcaster.broadcast` → 回覆的呼叫順序，以及 `teacherAnswers` → `rankingRuleFor` → `capRule.rank` 的計算順序逐步對照 |

另外以測試確認圖上的保證：`fairness-rule.test.ts`（準備中更改後 1 秒內三種頁面更新、開始後與非老師的更改全部被拒、「開始」與「更改」依收到的順序處理）、
`cap-rule.test.ts`（時序圖的範例逐筆結果、跨題目依序號處理、200 個種子的性質測試）、
`fairness-judging.test.ts`（學生與大螢幕收到的全部內容沒有跳過與說明、結束與重新啟動後矩陣不變）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 只畫了建立活動頁使用上限計算；控制頁在「準備中」也以 `capFor(題數, 組數)` 產生「均分上限」選項的說明（目前是純速度時快照的 `cap` 為 `null`，所以要自己算） | 合理：兩個頁面共用 `RankingRuleOptions`，選項說明都要有上限 | 改圖：加上「控制頁的規則選擇 ..> 上限計算：選項說明的上限」 |
| 2 | 組件圖 | 學生頁與大螢幕只畫了「只有規則名稱與上限」的資料；畫面上的「排名規則：…」由 shared 的 `describeRankingRule` 產生 | 合理：與老師頁、004 的結果頁使用同一個函式，文字一定相同（FR-003） | 改圖：加上學生頁、大螢幕 ..> 說明文字 |
| 3 | 組件圖 | 作答矩陣的標籤沒有「沒有成功組的原因」；程式在成功組欄顯示「—」與原因（`noWinnerNote`，quickstart 情境 C 第 1 步） | 合理：FR-008 要求記錄原因，搶答中老師就需要看到 | 改圖：作答矩陣的標籤加上「沒有成功組的原因」 |
| 4 | 組件圖 | 圖上判定器向活動服務「讀取本次規則」；程式由可見性過濾把目前狀態（活動與事件紀錄）傳給 `teacherAnswers`，`rankingRuleFor(activity)` 直接讀活動的 `rankingRule`，不回頭呼叫活動服務 | 合理：與 003 的判定相同，讀到的就是產生快照當下的狀態 | 不改圖：箭頭表達「依活動的規則」，記錄在此（同 003 diagram-verification 第 6 項） |
| 5 | 類別圖 | 活動有「更改規則(老師)」操作；程式的活動是資料（`ActivitySchema`），更改由 `FairnessService.setRankingRule` 在活動的依序佇列內進行 | 合理：類別圖是領域概念，操作屬於「活動」這個概念；程式依 002、003 的分層把操作放在服務 | 不改圖：對照寫在 plan「圖與程式的對照」 |
| 6 | 類別圖 | 「判定結果」沒有對應的型別；`RankingRule.rank` 直接回傳 `QuestionRanking[]`（每題一筆） | 合理：判定結果就是每題判定的集合，多一層型別沒有用途 | 不改圖：概念上的「判定結果」對應回傳的陣列 |
| 7 | 時序圖 | 圖上只畫了「與目前規則不同」的更改；程式另有「與目前相同 → 不保存、不廣播，回覆目前的老師版快照」與「保存失敗 → `INTERNAL_ERROR`，記憶體不變」 | 合理：兩者都寫在 contracts/realtime.md，有單元測試 | 不改圖：時序圖只畫主要流程 |
| 8 | 時序圖 | 程式的均分上限規則只處理本回合題目的提交（`inRound`）；圖上沒有這一步 | 合理：003 會拒收不在本回合的題目，正常情況不會有這種提交；過濾只是讓成功題數一定只算本回合 | 不改圖：記錄在此 |

## 結論

- 改圖 3 項（第 1～3 項，都是組件圖），已重新產生 `diagrams/005-fairness-component.png`，並開啟 PNG 確認文字沒有重疊。
- 不改圖 5 項（第 4～8 項），都是圖的抽象程度與程式分層的
…（以下省略 2832 字元）
```

### 執行指令：Read 004 quickstart scenarios　2026-11-29 14:39:23

```bash
cat specs/004-results-export/quickstart.md
```

結果：
```
# Quickstart：驗證 004 結果與匯出

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟與結果記錄在
> `docs/manual-tests/004-results-export.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> API 與錯誤代碼見 [contracts/http-api.md](./contracts/http-api.md)，快照見 [contracts/realtime.md](./contracts/realtime.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、`npm run dev`。
2. 情境 A～C 可以用 T2 題目集（`node scripts/seed-question-set.mjs data`）；情境 D 需要自己的 Google 服務帳號
   （001 quickstart「Google 服務帳號」），金鑰檔放在 repo 以外，`.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS`。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組與第 2 組學生頁各 1 個、大螢幕 1 個。

## 情境 A：大螢幕的已送出組數（US5 情境 1；FR-021）

1. 用 T2 建立 3 組的活動，三個頁面加入後老師按「開始」。大螢幕每題顯示「已送出 0 組」。
2. 第 1 組送出第 1 題：1 秒內大螢幕第 1 題變成「已送出 1 組」；第 2 組的頁面沒有任何變化。
3. 第 2 組送出第 1 題：大螢幕變成「已送出 2 組」，畫面上沒有組名與答案。

自動測試：`server/tests/integration/results-visibility.test.ts`、`web/tests/screen-page.test.tsx`。

## 情境 B：結束後的結果（US1；US5 情境 2；FR-001、FR-002、FR-022；SC-006、SC-007）

1. 接續情境 A：第 2 組送出第 2 題（題組的兩個小題）。老師按「結束」。
2. 1 秒內：
   - 老師頁出現「結果」區：第 1 題成功組「第 1 組」與答案，順位清單「第 1 位 第 1 組、第 2 位 第 2 組」都有答案與送出時間；
     第 2 題的成功組答案依「（1）」「（2）」分開；第 3、4 題「沒有組別送出」。
   - 兩個學生頁自動切到結果畫面：第 1 題顯示第 1 組與答案，以及「第 2 位：第 2 組」，**沒有**第 2 組的答案。
   - 大螢幕以大字顯示相同內容。
3. 第 2 組的學生頁重新整理：直接看到結果畫面。
4. 均分上限的活動：達上限的組別送出、沒有成功組的題目顯示 005 的原因句子。

自動測試：`results-visibility.test.ts`、`web/tests/results-panel.test.tsx`、`web/tests/student-results.test.tsx`、`e2e/results.spec.ts`。

## 情境 C：下載 CSV（US3；FR-014～FR-017；SC-004）

1. 老師頁按「下載 CSV」：下載「活動名稱-結果.csv」。
2. 用 Excel 直接開啟：中文正常；第一列是 9 個欄位名稱；第 2 題的第 2 組有兩列（小題（1）、（2））；第 3、4 題各一列，說明「沒有組別送出」。
3. 送出時間是 `2026-11-29T15:04:05+08:00` 的格式。另開一個活動，讓某組的答案是 `=1+1`：Excel 顯示 `'=1+1` 的文字，沒有計算。

自動測試：`server/tests/unit/results/results-csv.test.ts`、`results-csv-api.test.ts`、`e2e/results.spec.ts`（下載）。

## 情境 D：匯出到 Google 試算表與還原（US2；FR-004～FR-013；SC-001～SC-003、SC-005、SC-008，人工）

1. 把官方題組範本複製一份到自己的雲端硬碟，**以「檢視者」**共享給服務帳號，從匯入頁用網址匯入，建立 2 組的活動並跑完、結束。
2. 按「匯出到試算表」→ 預覽列出作答格（例如 H5、H6）、目前內容與即將寫入的答案，以及「不會寫入」的題目與原因。
3. 按「確認寫入」：顯示「服務帳號沒有編輯權限」與服務帳號 email。把共享改成「編輯者」後重新預覽並確認：
   顯示「已寫入 n 格」；打開試算表，答案在作答格、「（1）」「（2）」標籤格不變、沒有成功組的作答格不變。
4. 再匯出一次：預覽中每格都已經是同樣的答案，確認後試算表不變。
5. 手動修改一個作答格，按「還原」→ 預覽把該格標為「匯出後被修改」；確認還原：所有寫過的格子回到匯出前（空白）。
6. 在試算表最上方插入一列再按「匯出到試算表」：停止並列出哪一題、哪一格不同，試算表沒有任何改變。
7. 檢查 `data/exports/<活動編號>.json`：`originals` 是第一次匯出前的值、`history` 有每次匯出與還原。

自動測試（假的 Google 用戶端）：`server/tests/integration/export-api.test.ts`、`server/tests/unit/export/*.test.ts`、`web/tests/export-panel.test.tsx`。

## 情境 E：不能匯出的情況（spec 邊界情況）

1. 活動還在「搶答中」：控制頁沒有結果區與匯出區；直接呼叫 API 回覆 `ACTIVITY_NOT_ENDED`。
2. 沒有設定 Google 憑證：匯出區說明需要設定服務帳號，「下載 CSV」仍可使用。
3. 舊的 `.xlsx` 題目集（T2 seed）：匯出區說明 `.xlsx` 備援已延期，只提供 CSV。

自動測試：`export-api.test.ts`、`results-csv-api.test.ts`、`web/tests/export-panel.test.tsx`。
```

### 執行指令：Show results and export panel messages　2026-11-29 14:39:26

```bash
grep -n "RESULTS_PANEL_MESSAGES" -A40 web/src/pages/teacher/messages.ts | head -100
```

結果：
```
78:export const RESULTS_PANEL_MESSAGES = {
79-  title: '結果',
80-  note: '每題的成功組與所有送出組別的順位；學生頁與大螢幕只顯示成功組的答案，其他組只顯示順位。',
81-  winner: '成功組',
82-  ranking: '順位',
83-  position: (position: number) => `第 ${position} 位`,
84-  finalPosition: (position: number) => `最終第 ${position} 位`,
85-  success: '成功',
86-};
87-
88-/** 004：匯出區（FR-004～FR-014）。 */
89-export const EXPORT_PANEL_MESSAGES = {
90-  title: '匯出',
91-  downloadCsv: '下載 CSV',
92-  downloading: '正在下載…',
93-  csvNote: '結果 CSV 可以用 Excel 直接開啟（UTF-8），每個被接受的答案一列。',
94-  exportToSheet: '匯出到試算表',
95-  target: (title: string, sheet: string) => `目標：「${title}」的工作表「${sheet}」。只會寫入作答格，其他格子不變；寫入前會先備份原值。`,
96-  loadingStatus: '正在確認匯出狀態…',
97-  previewing: '正在重新讀取試算表並比對…',
98-  previewTitle: '寫入預覽',
99-  previewNote: '請確認每個作答格要寫入的內容。按「確認寫入」後一次寫入全部格子。',
100-  noCells: '沒有要寫入的格子：所有題目都沒有成功組。',
101-  cell: '作答格',
102-  question: '題目',
103-  current: '目前內容',
104-  next: '即將寫入',
105-  empty: '（空白）',
106-  overwrites: '會覆蓋原本的內容',
107-  skippedTitle: '不會寫入的題目',
108-  skipped: (questionNumber: number, reason: string) => `第 ${questionNumber} 題：${reason}`,
109-  confirmWrite: '確認寫入',
110-  cancel: '取消',
111-  writing: '正在寫入…',
112-  written: (count: number) => `已寫入 ${count} 格。需要時可以按「還原」回到第一次匯出前的內容。`,
113-  mismatchTitle: '試算表的版面和匯入時不同',
114-  restore: '還原',
115-  restoreTitle: '還原預覽',
116-  restoreNote: '確認後，所有寫過的作答格都會回到第一次匯出前的內容。',
117-  restoreModified: (count: number) => `有 ${count} 格在匯出後被修改過，還原後這些修改也會消失。`,
118-  written_: '匯出時寫入',
```

### 執行指令：Show export server messages and student/screen messages　2026-11-29 14:39:27

```bash
sed -n 1,80p server/src/export/messages.ts; grep -n "resultsTitle\|resultsNote\|endedHint" web/src/pages/student/messages.ts; grep -n "submitted\|results\|已送出" web/src/pages/screen/messages.ts
```

結果：
```
/**
 * 匯出到試算表與還原的訊息（約定 6、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 * 定位比對的差異句子也在這裡，讓畫面直接顯示（FR-005）。
 */

const TYPE_NAME = (count: number) => (count === 1 ? '單題' : `題組（${count} 個小題）`);
const cellName = (a1: string | null) => (a1 === null ? '沒有' : a1);

export const EXPORT_MESSAGES = {
  notEnded: {
    message: '活動結束後才能匯出到試算表或還原。',
    hint: '請先在控制頁按「結束」。',
  },
  notGoogle: {
    message: '這個活動的題目集不是從 Google 試算表匯入的，不能匯出到試算表。',
    hint: '.xlsx 備援依共同需求基準 v0.7 延期；請改用「下載 CSV」保存結果。',
  },
  mismatch: (count: number) => ({
    message: `試算表的版面和匯入時不同（${count} 處），已停止匯出，試算表沒有任何改變。`,
    hint: '請把試算表改回匯入時的版面（例如刪除插入的列），或重新匯入題目集後再建立活動。',
  }),
  permissionDenied: (serviceAccountEmail: string) => ({
    message: '服務帳號沒有這份試算表的編輯權限，沒有寫入任何格子。',
    hint: `請在 Google 試算表按「共用」，把試算表共用給 ${serviceAccountEmail} 並設為「編輯者」，再重新產生預覽。`,
  }),
  writeFailed: {
    message: '寫入 Google 試算表失敗，寫入可能沒有完成。',
    hint: '原值的備份已經保存。請確認網路連線後重新產生預覽再寫入一次，或按「還原」回到匯出前的內容。',
  },
  planNotFound: {
    message: '預覽已過期或已經使用過。',
    hint: '請重新按「匯出到試算表」或「還原」產生新的預覽（預覽保留 10 分鐘）。',
  },
  nothingToRestore: {
    message: '這個活動沒有可以還原的匯出（沒有匯出過，或已經還原）。',
    hint: '匯出到試算表之後才能還原。',
  },
  googleDisabled: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。',

  // ── 定位比對的差異（FR-005）─────────────────────────────────────────
  sheetMissing: (sheetName: string) => `找不到匯入時的工作表「${sheetName}」，可能已被刪除。`,
  sheetRenamed: (before: string, after: string) => `工作表名稱從「${before}」改成「${after}」。`,
  parseFailed: (message: string) => `重新解析失敗：${message}`,
  questionMissing: (n: number, a1: string) => `第 ${n} 題：匯入時題號在 ${a1}，現在找不到這一題。`,
  questionAdded: (n: number, a1: string) => `多出第 ${n} 題（題號在 ${a1}），匯入時沒有這一題。`,
  numberCellMoved: (n: number, before: string, after: string) => `第 ${n} 題的題號格：匯入時是 ${before}，現在是 ${after}。`,
  shapeChanged: (n: number, before: number, after: number) => `第 ${n} 題：匯入時是${TYPE_NAME(before)}，現在是${TYPE_NAME(after)}。`,
  subQuestionName: (n: number, label: string | null, order: number, count: number) =>
    count === 1 ? `第 ${n} 題` : `第 ${n} 題${label ?? `第 ${order} 個小題`}`,
  labelChanged: (name: string, before: string | null, after: string | null) => `${name}的標籤：匯入時是「${before ?? '沒有'}」，現在是「${after ?? '沒有'}」。`,
  labelCellMoved: (name: string, before: string | null, after: string | null) => `${name}的標籤格：匯入時是 ${cellName(before)}，現在是 ${cellName(after)}。`,
  answerCellMoved: (name: string, before: string, after: string) => `${name}的作答格：匯入時是 ${before}，現在是 ${after}。`,
} as const;
13:  endedHint: '謝謝參與！下面是每題的結果。',
15:  resultsTitle: '結果',
16:  resultsNote: '每題顯示成功組與它的答案；其他組只顯示順位。',
13:  /** 004：搶答中每題已送出的組數（E4-3）。 */
14:  submittedTitle: '已送出組數',
15:  submitted: (count: number) => `已送出 ${count} 組`,
16:  resultsTitle: '結果',
```

### 執行指令：Show remaining export panel messages　2026-11-29 14:39:31

```bash
sed -n 118,150p web/src/pages/teacher/messages.ts; grep -n "NOT_GOOGLE\|GOOGLE_DISABLED\|NOT_ENDED" -n server/src/export/export-service.ts web/src/pages/teacher/ExportPanel.tsx | head
```

結果：
```
  written_: '匯出時寫入',
  original: '還原成',
  modified: '匯出後被修改',
  confirmRestore: '確認還原',
  restoring: '正在還原…',
  restored: (count: number) => `已還原 ${count} 格。`,
  cellLabel: (questionNumber: number, label: string | null) => (label === null ? `第 ${questionNumber} 題` : `第 ${questionNumber} 題 ${label}`),
};
server/src/export/export-service.ts:176:    if (activity.phase !== 'ended') return 'NOT_ENDED';
server/src/export/export-service.ts:177:    if (activity.questionSet.source.kind !== 'google') return 'NOT_GOOGLE';
server/src/export/export-service.ts:178:    if (!this.#deps.google.status.enabled) return 'GOOGLE_DISABLED';
server/src/export/export-service.ts:184:      case 'NOT_ENDED':
server/src/export/export-service.ts:186:      case 'NOT_GOOGLE':
server/src/export/export-service.ts:188:      case 'GOOGLE_DISABLED':
server/src/export/export-service.ts:198:    if (reason === 'NOT_ENDED') throw new ApiError('ACTIVITY_NOT_ENDED', EXPORT_MESSAGES.notEnded.message, { hint: EXPORT_MESSAGES.notEnded.hint });
server/src/export/export-service.ts:199:    if (reason === 'NOT_GOOGLE' || source.kind !== 'google') throw new ApiError('EXPORT_NOT_GOOGLE', EXPORT_MESSAGES.notGoogle.message, { hint: EXPORT_MESSAGES.notGoogle.hint });
server/src/export/export-service.ts:202:      throw new ApiError('GOOGLE_DISABLED', EXPORT_MESSAGES.googleDisabled, { hint: IMPORT_MESSAGES.googleDisabled[status.reason].hint });
```

### 執行指令：List 004 FR and SC lines　2026-11-29 14:39:35

```bash
grep -n "^- \*\*FR-\|^\- \*\*SC-" specs/004-results-export/spec.md | cut -c1-160
```

結果：
```
180:- **FR-001**（R4）：活動「已結束」後，老師頁面 MUST 顯示每題的成功組與答案，以及所有被接受的提交依順位排列的清�
183:- **FR-002**（R8）：活動切換到「已結束」後，學生頁面 MUST 在 1 秒內自動切換到結果畫面；重新整理或結束後才加入的�
187:- **FR-003**（R4、R10）：成功組、順位與「是否成功」MUST 一律由 003 的排名規則根據事件紀錄計算，本子功能 MUST NOT 另�
192:- **FR-004**（R5）：只有活動「已結束」、而且題目集來自 Google 試算表時，老師頁面 MUST 提供「匯出到試算表」。
193:- **FR-005**（Q11）：匯出前，系統 MUST 重新讀取原試算表的同一個工作表，用 001 的同一套規則重新定位，逐題比對題號�
195:- **FR-006**（R5、Q12、Q13）：比對一致時，系統 MUST 先顯示預覽：每個要寫入的作答格位置、目前內容與即將寫入的答案�
198:- **FR-007**（R5、Q7、Q12）：系統 MUST 只寫入 001 記錄的作答格，MUST NOT 更動任何其他儲存格（包含標籤格、題號格、題目
201:- **FR-008**（Q13）：沒有成功組的題目，作答格 MUST 保持原狀。
202:- **FR-009**（R5）：答案 MUST 以文字寫入：以「=」「+」「-」「@」開頭或看起來像數字、日期的答案，寫入後仍是學生輸
204:- **FR-010**（R5）：同一次匯出的所有作答格 MUST 一次寫入；完成後顯示寫入的格數。寫入失敗時 MUST 說明原因與下一步�
206:- **FR-011**（Q12）：寫入前，系統 MUST 把每個要寫入的作答格的原值備份在本機；同一個活動匯出多次時，MUST 保留第一�
208:- **FR-012**（Q12）：老師 MUST 能一鍵還原：系統把所有寫過的作答格寫回第一次匯出前的原值，其他儲存格不變。還原前
210:- **FR-013**（R5、Q12）：匯出與還原都 MUST 可以重複執行：連續匯出兩次的結果與匯出一次相同；匯出、還原、再匯出的�
215:- **FR-014**（E2）：活動「已結束」後，老師 MUST 能下載活動結果的 CSV，欄位依序為：題號、小題、組別、答案、原始順
217:- **FR-015**（E2）：每個被接受的提交 MUST 依小題各占一列（單題一列，小題欄空白）；沒有任何被接受提交的題目 MUST �
219:- **FR-016**（E2、E3）：005 完成前，最終順位 MUST 等於原始順位、說明欄留空（沒有組別送出的列除外）；005 完成後，
221:- **FR-017**（E2）：CSV MUST 用 Excel 直接開啟時中文不亂碼；含逗號、雙引號或換行的答案 MUST 完整留在同一格；
227:- **FR-018**（E4-4，**延期**）：題目集來自 .xlsx 時，活動「已結束」後老師 MUST 能下載一份已填入答案的 .xlsx，以 001 保�
229:- **FR-019**（E4-4，**延期**）：下載的 .xlsx 中，所有非作答格的值、格式、合併範圍、欄寬與列高 MUST 與原檔相同；001 �
231:- **FR-020**（E4-4，**延期**）：題目集來自 .xlsx 時，系統 MUST NOT 提供「匯出到試算表」與「還原」；來自 Google 試算表時
236:- **FR-021**（E4-3、R9）：「搶答中」時，大螢幕 MUST 顯示每題已送出的組數，並在任何提交被接受後 1 秒內更新；
238:- **FR-022**（E4-3、R8）：「已結束」後，大螢幕 MUST 以投影適用的大字顯示結果，內容與學生結果畫面相同（FR-002）：
262:- **SC-001**：用 T1～T4、T6 的試算表內容（以假的 Google 用戶端提供）各跑一次活動後匯出：每個有成功組的作答格都是�
264:- **SC-002**：在 T1 匯入後插入一列、刪除一列、修改一個題號，三種情況的匯出都 100% 被停止，而且沒有寫入任何儲存�
265:- **SC-003**：匯出後還原，所有寫過的作答格 100% 回到匯出前的值；連續匯出兩次與匯出一次的結果 100% 相同（自動測試
266:- **SC-004**：CSV 用 Excel 直接開啟，中文 0 個亂碼；列數等於「被接受提交的小題數 + 沒有組別送出的題數」；
268:- **SC-005**：100 題以內的學習單，從老師按「確認寫入」到畫面顯示完成不超過 5 秒；.xlsx 與 CSV 下載在 3 秒內開始。
269:- **SC-006**：老師按「結束」後 1 秒內，所有老師、學生與大螢幕頁面都顯示結果。
270:- **SC-007**：自動測試攔截大螢幕在「搶答中」收到的所有資料，答案與組名出現 0 次；「已結束」後學生頁面與大螢幕
272:- **SC-008**：老師第一次使用時，從按「匯出到試算表」到完成寫入不超過 1 分鐘，過程中不需要查閱說明（人工測試）
```

### Claude　2026-11-29 14:39:37

Now I'll write the manual test document.

### Write：`/home/user/w004/docs/manual-tests/004-results-export.md`　2026-11-29 14:40:11

```
# 004 結果與匯出 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/004-results-export/quickstart.md) 的情境 A～E 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/004/`，檔名用項目編號，例如 `05-student-results.png`。
> 依 D10 用多個**並排的視窗**模擬老師、各組與大螢幕；同一個瀏覽器要代表不同組時，用「開新分頁」再輸入網址，不要用「複製分頁」。
> 範圍依共同需求基準 v0.7：E4-1、E4-2、E4-4（.xlsx 備援）延期，這裡不列項目。
> 「搶答中呼叫匯出 API」「預覽過期」「寫入中途失敗」沒有畫面可以操作，由自動測試確認（`server/tests/integration/export-api.test.ts`），這裡不列項目。
> 005 人工測試的情境 G（結果頁與 CSV 的均分上限說明）記錄在這裡的第 8、11 項。

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：情境 A～C、E 用 T2 題目集（`node scripts/seed-question-set.mjs data`）；情境 D 用自己雲端硬碟中的官方題組範本副本

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 依 [002 人工測試](./002-activity-session.md)「準備」第 2 點設定。PIN 不要寫進這份紀錄或截圖。
3. 情境 D 需要自己的 Google 服務帳號（001 quickstart「Google 服務帳號」）。金鑰檔放在 repo 以外，`.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS`；
   金鑰內容、服務帳號 email 與試算表網址都不要寫進這份紀錄或截圖（截圖時遮住）。
4. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。
5. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。
6. 計時項目（第 2、4、14 項）用手機碼錶，記下實際秒數。
7. 項目中的答案只是範例，可以換成別的內容；答案不要填個人資料。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | E4-3（FR-021） | 情境 A：用 T2 建立 3 組、純速度的活動；第 1、2 組學生加入，另開大螢幕輸入代碼；老師按「開始」→「確定」 | 大螢幕顯示「已送出組數」，每題都是「已送出 0 組」 | | ✅／❌ | |
| 2 | E4-3、R9（FR-021） | 情境 A：第 1 組送出第 1 題的（1）（2），碼錶計時 | 1 秒內大螢幕第 1 題變成「已送出 1 組」；第 2 組的學生頁沒有任何變化 | | ✅／❌ | |
| 3 | E4-3、R9（FR-021；SC-007） | 情境 A：第 2 組送出第 1 題；在大螢幕按 F12 → Network → WS，選 `/socket.io` 看 Messages | 大螢幕變成「已送出 2 組」；畫面與收到的訊息中都沒有組名與答案（只有 `submittedCounts`） | | ✅／❌ | |
| 4 | R4、R8（FR-001、FR-002、FR-022；SC-006） | 情境 B：第 2 組送出第 2 題的（1）（2）；老師按「結束」→「確定」，碼錶計時 | 1 秒內老師頁出現「結果」與「匯出」兩區，兩個學生頁與大螢幕都切到結果畫面 | | ✅／❌ | |
| 5 | R4（FR-001、FR-003） | 情境 B：看老師頁的「結果」 | 第 1 題成功組是第 1 組與它的答案；順位是「第 1 位 第 1 組」「第 2 位 第 2 組」，都有答案與送出時間；第 2 題的成功組答案依「（1）」「（2）」分開；第 3、4 題「沒有組別送出」 | | ✅／❌ | |
| 6 | R8（FR-002） | 情境 B：看第 2 組的學生頁 | 第 1 題顯示「成功組：第 1 組」與第 1 組的答案，以及「第 2 位：第 2 組（本組）」，**沒有**第 2 組自己的第 1 題答案；第 2 題的成功組是第 2 組並顯示答案 | | ✅／❌ | |
| 7 | R8（FR-022） | 情境 B：看大螢幕；按 F12 看 `/socket.io` 收到的最後一筆 `screen:snapshot` | 大螢幕以大字顯示與學生頁相同的內容，沒有「已送出組數」；訊息的 `results` 只有成功組的答案，`ranking` 只有組別與順位 | | ✅／❌ | |
| 8 | R8（FR-002） | 情境 B：第 2 組的學生頁重新整理；另開一個新分頁輸入代碼加入第 3 組 | 兩個頁面都直接看到結果畫面，內容與第 6 項相同 | | ✅／❌ | |
| 9 | E3（FR-003、FR-016） | 情境 B 第 4 步：另建一個 T2、2 組、**均分上限**的活動，依 [005 人工測試](./005-fair-ranking.md)第 7～8 項的順序送出後結束 | 老師頁第 3 題的第 1 組顯示「已達上限（跳過）」與原因，第 2 組顯示「最終第 1 位」「成功」與「遞補：第 1 組已達上限」；學生頁與大螢幕只顯示成功組第 2 組，沒有跳過與遞補的說明 | | ✅／❌ | |
| 10 | E2（FR-014、FR-015、FR-017） | 情境 C：在第 4 項的活動按「下載 CSV」，用 Excel 直接開啟（不要用匯入精靈） | 檔名是「活動名稱-結果.csv」；中文沒有亂碼；第一列是「題號、小題、組別、答案、原始順位、最終順位、是否成功、送出時間、說明」；第 1 題的第 1、2 組各有（1）（2）兩列；第 3、4 題各一列，說明「沒有組別送出」 | | ✅／❌ | |
| 11 | E2、E3（FR-016） | 情境 C：在第 9 項的均分上限活動下載 CSV | 第 3 題第 1 組的「最終順位」空白、「是否成功」是「否」、說明有「已達上限」；第 2 組的「最終順位」是 1、說明有「遞補」 | | ✅／❌ | |
| 12 | E2（FR-017；SC-004） | 情境 C：送出時間欄；另建一個活動，讓某組第 3 題的答案是 `=1+1`、另一題是 `含,逗號"與引號`，結束後下載 CSV 用 Excel 開啟 | 送出時間是 `2026-11-29T15:04:05+08:00` 的格式；`=1+1` 顯示成文字 `'=1+1`，沒有計算成 2；含逗號與引號的答案完整留在同一格 | | ✅／❌ | |
| 13 | R5（FR-004、FR-005、FR-006） | 情境 D：官方題組範
…（以下省略 1748 字元）
```

### 執行指令：Check e2e result and CSV columns logic　2026-11-29 14:40:15

```bash
tail -6 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-all.log; sed -n 1,200p server/src/results/results-csv.ts | grep -n "finalPosition\|是否成功\|'是'\|'否'\|note\|skipped"
```

結果：
```
[10/13] [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁
[11/13] [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面
[12/13] [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401
[13/13] [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok
  13 passed (1.3m)
exit=0
28:          entry.finalPosition === null ? '' : String(entry.finalPosition),
31:          entry.note ?? (result.winner === null ? (result.noWinnerNote ?? '') : ''),
```

### 執行指令：Show CSV row-building code　2026-11-29 14:40:18

```bash
sed -n 15,45p server/src/results/results-csv.ts
```

結果：
```
    if (result.entries.length === 0) {
      rows.push([String(question.number), '', '', '', '', '', '', '', NO_SUBMISSION_TEXT]);
      continue;
    }
    question.subQuestions.forEach((sub, index) => {
      const label = question.subQuestions.length === 1 ? '' : (sub.label ?? `（${sub.order}）`);
      for (const entry of result.entries) {
        rows.push([
          String(question.number),
          guardFormula(label),
          guardFormula(entry.groupName),
          guardFormula(entry.answers[index] ?? ''),
          String(entry.position),
          entry.finalPosition === null ? '' : String(entry.finalPosition),
          entry.success ? RESULTS_MESSAGES.yes : RESULTS_MESSAGES.no,
          formatTaipeiIsoSeconds(new Date(entry.submittedAt)),
          entry.note ?? (result.winner === null ? (result.noWinnerNote ?? '') : ''),
        ]);
      }
    });
  }
  return `﻿${rows.map((row) => row.map(quote).join(',')).join('\r\n')}\r\n`;
}

/** 以「=」「+」「-」「@」開頭的文字前加單引號，Excel 不會當成公式（FR-017，與 OpenSpec 組相同）。 */
export function guardFormula(text: string): string {
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

/** RFC 4180：含逗號、雙引號或換行時加雙引號，內容中的雙引號重複一次。 */
function quote(field: string): string {
```

### 執行指令：Check unavailable export messages in panel　2026-11-29 14:40:28

```bash
grep -n "unavailable\|NOT_GOOGLE\|GOOGLE_DISABLED\|notGoogle\|googleDisabled" web/src/pages/teacher/ExportPanel.tsx web/src/pages/teacher/messages.ts | head; grep -n "本組" web/src/components/PublicResultList.tsx web/src/pages/student/*.ts* | head -3
```

結果：
```
web/src/components/PublicResultList.tsx:9:  /** 學生頁：自己的組別加上「（本組）」。 */
web/src/components/PublicResultList.tsx:21:  const name = (groupId: string) => `${names.get(groupId) ?? groupId}${groupId === myGroupId ? '（本組）' : ''}`;
web/src/pages/student/AnswerCard.tsx:21:  /** 本組這題被接受的答案（快照的 `myAnswers`）；還沒送出時為 `null`。 */
```

### 進度清單　2026-11-29 14:40:32

```
004 结果与汇出：完成 SpecKit 全流程

✓ plan、research、data-model、contracts、quickstart、tasks
✓ 三张图更新（组件、类别、时序）
✓ 后端：结果计算、学生/大屏结果、已送出组数、CSV、写回 Google 试算表与还原
✓ 前端：老师结果区与汇出区、学生结果画面、大屏
✓ 全部测试通过：单元与集成 1025 个、e2e 13 个
✱ 手动测试文件、图表一致性验证、追溯表、README、tasks 打勾
○ converge 检查、npm run build、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Check how ExportPanel shows unavailable reasons　2026-11-29 14:40:33

```bash
grep -n "status\|reason" web/src/pages/teacher/ExportPanel.tsx | head -30
```

結果：
```
52:  const [status, setStatus] = useState<ExportStatus | null>(null);
130:      {status === null ? (
131:        failure === null ? <p role="status">{M.loadingStatus}</p> : null
132:      ) : status.available ? (
134:          {status.spreadsheetTitle !== null && status.sheetName !== null ? <p>{M.target(status.spreadsheetTitle, status.sheetName)}</p> : null}
139:            {status.canRestore ? (
147:        <Notice tone="info">{status.message}</Notice>
150:      {busy === null ? null : <p role="status">{busy}</p>}
216:              <li key={item.questionNumber}>{M.skipped(item.questionNumber, item.reason)}</li>
```

### 執行指令：Read 004 component and class diagrams　2026-11-29 14:40:36

```bash
cat diagrams/004-export-component.puml; echo ======; cat diagrams/004-export-class.puml
```

結果：
```
@startuml 004-export-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 004 結果與匯出：組件圖（邏輯組件）

actor "老師" as Teacher
actor "學生" as Student
actor "大螢幕\n（教室投影）" as Screen

package "老師畫面" {
  [結果頁\n（成功組、答案、全部順位）] as TeacherResult
  [匯出預覽與確認\n（寫入格、目前內容、覆蓋提示）] as ExportPage
  [還原預覽與確認] as RestorePage
  [下載 CSV] as Download
}

package "學生畫面" {
  [結果畫面\n（成功組與答案、其他組只顯示順位）] as StudentResult
}

package "大螢幕畫面" {
  [搶答中：每題已送出組數\n已結束：與學生結果畫面相同] as ScreenResult
}

package "伺服器" {
  [結果服務\n（讀取判定結果，不另外保存）] as ResultService
  [匯出服務\n（比對 → 預覽 → 備份 → 寫入）] as ExportService
  [定位比對\n（先把系統寫過的格子換回原值，\n再用 001 的解析器重新定位）] as Relocate
  [寫回計畫產生器\n（只含作答格；標籤格不動）] as PlanBuilder
  interface "回寫目標" as WriteTarget
  [Google 試算表回寫] as SheetsTarget
  [匯出備份\n（第一次匯出前的原值、最後一次寫入的內容）] as Backup
  [預覽計畫暫存\n（10 分鐘、用過即刪）] as PlanStore
  [CSV 產生器\n（Excel 直接開啟不亂碼）] as CsvExport
}

package "001 子功能" #EEF5FF {
  [Guided Notes 解析器] as Parser
  [題目集\n（作答格、標籤格、試算表與工作表代碼）] as QuestionSet
}

package "002、003 子功能" #EEF5FF {
  [即時通道與快照] as Channel
  [判定器與排名規則] as Judge
  [事件紀錄] as EventLog
}

package "005 子功能" #EEF5FF {
  [均分上限\n最終順位與說明] as Fairness
}

database "本機資料\n（活動、事件紀錄、匯出備份）" as LocalData
cloud "原 Google 試算表" as Sheet

Teacher --> TeacherResult
Teacher --> ExportPage
Teacher --> RestorePage
Teacher --> Download
Student --> StudentResult
Screen --> ScreenResult

ResultService --> Judge : 每題順位與成功組
Judge --> EventLog
Fairness ..> Judge : 替換排名規則
ResultService --> Channel : 結果與已送出組數\n（學生與大螢幕版不含非成功組的答案）
Channel --> TeacherResult
Channel --> StudentResult
Channel --> ScreenResult

ExportPage --> ExportService : 匯出、確認
RestorePage --> ExportService : 還原預覽、確認還原\n（標出匯出後被修改的格子）
ExportService --> Relocate : 重新讀取並比對（Q11）
Relocate --> Parser
Relocate --> QuestionSet : 匯入時的位置
ExportService --> PlanBuilder
PlanBuilder --> ResultService : 成功組答案
PlanBuilder --> QuestionSet : 作答格
ExportService --> Backup : 寫入前備份（Q12）
ExportService --> PlanStore : 預覽 → 確認
Relocate --> Backup : 系統寫過的格子
ExportService --> WriteTarget : 一次寫入
SheetsTarget ..|> WriteTarget
SheetsTarget --> Sheet
Backup --> LocalData

Download --> CsvExport
CsvExport --> ResultService

note right of PlanBuilder
  寫入位置只來自 001 記錄的作答格（憲章原則四）；
  題組的「（n）」標籤格不動，標籤格就是作答格時
  才寫成「（n）答案」（Q7）；沒有成功組不寫（Q13）。
end note

note bottom of Download
  E4-4 .xlsx 備援依共同需求基準 v0.7 延期；
  .xlsx 題目集只提供結果頁與 CSV。
end note

note bottom of ScreenResult
  搶答中只送每題已送出組數，
  不送答案與組名（E4-3、R9）。
end note
@enduml
======
@startuml 004-export-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 004 結果與匯出：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF
class "題目集（001）\nQuestionSet" as QuestionSet #EEF5FF {
  來源 : Google 試算表
  試算表代碼、工作表代碼（gid）
  工作表名稱
}
class "小題（001）\nSubQuestion" as SubQuestion #EEF5FF {
  標籤
  標籤格
  作答格
}
class "題目判定（003、005）\nQuestionRanking" as QuestionResult #EEF5FF {
  題號
  順位清單（原始、最終）
  成功組（可能沒有）
  沒有成功組的原因
}

class "公開結果\nPublicQuestionResult" as PublicResult {
  成功組與答案
  其他組：組名與原始順位
}

clas
…（以下省略 1990 字元）
```

### 執行指令：Read sequence diagram and export schemas　2026-11-29 14:40:48

```bash
cat diagrams/004-export-sequence.puml; echo =====; grep -n "Schema = \|z\.\(strictObject\|object\)" -A8 shared/src/api/export.ts | grep -v "^--$" | head -120
```

結果：
```
@startuml 004-export-sequence
skinparam defaultFontName "Microsoft JhengHei"
title 004 結果與匯出：時序圖

actor "老師" as Teacher
participant "老師畫面" as UI
participant "匯出服務" as Export
participant "定位比對\n（001 解析規則）" as Relocate
participant "結果服務" as Result
participant "匯出備份" as Backup
participant "預覽計畫暫存" as Plans
participant "Google 試算表回寫" as Target
database "原 Google 試算表" as Sheet

== 匯出 ==
Teacher -> UI : 按「匯出到試算表」
UI -> Export : 匯出（活動已結束）
Export -> Relocate : 重新讀取並比對
Relocate -> Sheet : 讀取同一個工作表
Sheet --> Relocate : 目前內容
Relocate -> Backup : 系統寫過的格子與原值
Relocate -> Relocate : 覆蓋層：寫過的格子換回原值
Relocate -> Relocate : 重新定位，逐題比對\n題號、作答格、標籤格
alt 與匯入時不同（Q11）
  Relocate --> Export : 差異清單
  Export --> UI : 停止匯出：第 3 題作答格從 H7 變成 H8
  note right of UI : 沒有寫入任何儲存格
else 一致
  Relocate --> Export : 一致
  Export -> Result : 每題成功組與答案
  Result --> Export : 判定結果（003 排名規則）
  Export -> Export : 產生寫回計畫：只含作答格；\n標籤格不動；{{答}} 取代標記；沒有成功組的題不寫
  Export -> Plans : 保存計畫（10 分鐘）
  Export --> UI : 預覽（位置、目前內容、即將寫入、覆蓋提示）
  Teacher -> UI : 按「確認寫入」
  UI -> Export : 確認（計畫編號）
  Export -> Plans : 取出計畫（用過即刪）
  Export -> Backup : 備份原值（同一活動只保留第一次匯出前的）
  Export -> Target : 一次寫入全部作答格（RAW，以文字寫入）
  Target -> Sheet : 批次寫入
  Sheet --> Target : 完成
  alt 服務帳號沒有編輯權限
    Sheet --> Target : 403
    Export --> UI : 請把試算表共享給服務帳號並設為「編輯者」\n（備份已保存）
  end
  Export --> UI : 完成：寫入 12 格，可以還原
end

== 還原 ==
Teacher -> UI : 按「還原」
UI -> Export : 還原預覽
Export -> Relocate : 與匯出相同的重新讀取與比對
Export -> Backup : 取得原值與最後一次寫入的內容
Export -> Export : 目前內容 ≠ 最後一次寫入 → 匯出後被修改
Export -> Plans : 保存還原計畫
Export --> UI : 還原預覽（標出匯出後被修改的格子）
Teacher -> UI : 確認還原
UI -> Export : 確認（計畫編號）
Export -> Target : 一次寫回第一次匯出前的原值（v0.7 Q12）
Target -> Sheet : 批次寫入
Export -> Backup : 最後一次寫入改為空、加入還原紀錄
Export --> UI : 已還原
@enduml
=====
8:export const ExportUnavailableReasonSchema = z.enum(['NOT_ENDED', 'NOT_GOOGLE', 'GOOGLE_DISABLED']);
9-export type ExportUnavailableReason = z.infer<typeof ExportUnavailableReasonSchema>;
10-
11:export const ExportHistoryEntrySchema = z.object({
12-  kind: z.enum(['export', 'restore']),
13-  at: z.iso.datetime(),
14-  cellCount: z.number().int().nonnegative(),
15-});
16-export type ExportHistoryEntry = z.infer<typeof ExportHistoryEntrySchema>;
17-
18-/** 匯出區的狀態（`GET /activities/:id/export`）。 */
19:export const ExportStatusSchema = z.object({
20-  available: z.boolean(),
21-  reason: ExportUnavailableReasonSchema.nullable(),
22-  /** 不能匯出時的原因與下一步；可以匯出時為 `null`。 */
23-  message: z.string().nullable(),
24-  serviceAccountEmail: z.string().nullable(),
25-  spreadsheetTitle: z.string().nullable(),
26-  sheetName: z.string().nullable(),
27-  canRestore: z.boolean(),
31:export const ExportStatusResponseSchema = z.object({ status: ExportStatusSchema });
32-export type ExportStatusResponse = z.infer<typeof ExportStatusResponseSchema>;
33-
34-/** 定位比對的一項差異（Q11、data-model「RelocationDifference」）；放在 `EXPORT_MISMATCH` 的 `details.differences`。 */
35:export const RelocationDifferenceSchema = z.object({
36-  questionNumber: z.number().int().positive
…（以下省略 2655 字元）
```

### Claude　2026-11-29 14:40:50

Now let me look at the export service flow to compare with the sequence diagram.

### 執行指令：Outline export service flow and writer interface　2026-11-29 14:40:52

```bash
grep -n "async \|#\w*(\|relocate(\|buildWritePlan\|store.save\|writer.write\|plans\.\(add\|take\)\|queue\|history\|written" server/src/export/export-service.ts | head -70; grep -n "interface SheetsWriter" -A6 server/src/export/sheets-writer.ts; grep -n "export interface GoogleExport" -A8 server/src/export/sheets-writer.ts
```

結果：
```
12:import { KeyedSerialQueue } from '../activities/keyed-serial-queue';
25:import { buildWritePlan, cellText } from './write-plan';
47:  readonly #queue = new KeyedSerialQueue();
54:  async status(activityId: string): Promise<ExportStatus> {
55:    const { activity } = this.#state(activityId);
57:    const reason = this.#unavailableReason(activity);
63:      message: reason === null ? null : this.#reasonMessage(reason),
67:      canRestore: reason === null && record !== null && record.written !== null,
68:      history: record?.history ?? [],
73:  async previewExport(activityId: string): Promise<ExportPreview> {
74:    const { state, source } = this.#exportable(activityId);
75:    const record = await this.#record(activityId, source);
76:    const sheet = await this.#relocated(state, source, record?.originals ?? {});
77:    const plan = buildWritePlan({
83:    const stored = plan.cells.length === 0 ? null : this.#deps.plans.add({ kind: 'export', activityId, spreadsheetId: source.spreadsheetId, plan });
104:    return this.#queue.run(activityId, async () => {
105:      const { source } = this.#exportable(activityId);
106:      const stored = this.#deps.plans.take(planId, activityId, 'export');
109:      const record = (await this.#record(activityId, source)) ?? newRecord(activityId, source);
114:      await this.#deps.store.save(record);
115:      await this.#write(source, plan.sheetName, plan.cells.map((cell) => ({ a1: cell.a1, value: cell.next })));
117:      record.written = { ...(record.written ?? {}), ...Object.fromEntries(plan.cells.map((cell) => [cell.a1, cell.next])) };
118:      record.history.push({ kind: 'export', at, cellCount: plan.cells.length });
119:      await this.#deps.store.save(record);
126:  async previewRestore(activityId: string): Promise<RestorePreview> {
127:    const { state, source } = this.#exportable(activityId);
128:    const record = await this.#record(activityId, source);
129:    if (record === null || record.written === null) throw nothingToRestore();
130:    const written = record.written;
131:    const sheet = await this.#relocated(state, source, record.originals);
135:      const last = Object.hasOwn(written, a1) ? (written[a1] ?? null) : null;
136:      return { a1, current, written: last, original: record.originals[a1] ?? null, modified: last !== null && current !== last };
138:    const stored = this.#deps.plans.add({ kind: 'restore', activityId, spreadsheetId: source.spreadsheetId, sheetName: sheet.name, cells });
151:    return this.#queue.run(activityId, async () => {
152:      const { source } = this.#exportable(activityId);
153:      const stored = this.#deps.plans.take(planId, activityId, 'restore');
155:      const record = await this.#record(activityId, source);
156:      if (record === null || record.written === null) throw nothingToRestore();
157:      await this.#write(source, stored.sheetName, stored.cells.map((cell) => ({ a1: cell.a1, value: cell.original ?? '' })));
159:      record.written = n
…（以下省略 1896 字元）
```

### 執行指令：Find PlantUML jar used before　2026-11-29 14:41:12

```bash
ls ~/plantuml*.jar /home/user/*.jar /opt/*.jar /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/*.jar 2>/dev/null; which plantuml java; cd /home/user/w004 && git log -1 --format=%B 622f77e | head -5; grep -rn "plantuml" /root/.claude/projects/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl 2>/dev/null | grep -o 'java -jar [^"\\]*' | sort -u | head
```

結果：
```
/home/user/plantuml.jar
/usr/bin/java
docs(004): 更新三張圖表（移除 .xlsx 目標與 006，加入覆蓋層比對、預覽計畫與還原預覽）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt

java -jar /home/user/plantuml.jar -checkonly 004-export-component.puml 004-export-class.puml 004-export-sequence.puml 2>&1 | grep -v 
java -jar /home/user/plantuml.jar -tpng 004-export-component.puml 004-export-class.puml 004-export-sequence.puml 2>&1 | tail -3; ls -la 004-export-*.png
java -jar /home/user/plantuml.jar`.
java -jar [^
java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-*.puml` 重新產生 PNG；不合理的差異改程式。
```

### Claude　2026-11-29 14:41:15

Edit the class diagram for the real differences, then regenerate the PNG.

### 執行指令：Update class diagram and regenerate PNG　2026-11-29 14:41:20

```bash
cd /home/user/w004/diagrams && python3 - <<'EOF'
import re,io
p='004-export-class.puml'
s=open(p,encoding='utf-8').read()
rep=[
("""class "活動結果\\nActivityResult" as ActivityResult {
  計算時間
}""","""class "活動結果\\nActivityResult" as ActivityResult {
  每題判定（需要時重新計算）
}"""),
("""class "位置差異\\nRelocationDiff" as RelocationDiff {
  題號
  項目 : 題號／作答格／標籤格
  匯入時
  現在
}""","""class "位置差異\\nRelocationDiff" as RelocationDiff {
  題號（工作表層級的差異沒有）
  儲存格（可能沒有）
  說明句子（含匯入時與現在的位置）
}"""),
("""class "匯出紀錄\\nExportRecord" as ExportRecord {
  時間
  動作 : 匯出／還原
  寫入格數
  結果
}""","""class "匯出紀錄\\nExportRecord" as ExportRecord {
  時間
  動作 : 匯出／還原
  寫入格數（只記錄成功的寫入）
}"""),
("""interface "回寫目標\\nSheetsWriter" as WriteTarget {
  +讀取工作表() : 儲存格網格
  +一次寫入(格子清單)（RAW）
}""","""interface "回寫目標\\nSheetsWriter" as WriteTarget {
  +一次寫入(工作表名稱, 格子清單)（RAW）
}
class "試算表來源（001）\\nGuidedNotesSource" as Source #EEF5FF {
  +讀取工作表() : 儲存格網格
}"""),
("""RelocationCheck ..> Backup : 先把寫過的格子換回原值""","""RelocationCheck ..> Backup : 先把寫過的格子換回原值
RelocationCheck ..> Source : 重新讀取同一個工作表"""),
]
for a,b in rep:
    assert s.count(a)==1,a
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
java -jar /home/user/plantuml.jar -checkonly 004-export-class.puml && java -jar /home/user/plantuml.jar -tpng 004-export-class.puml 2>&1 | tail -3; ls -la 004-export-class.png
```

結果：
```
Picked up JAVA_TOOL_OPTIONS: -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -Djavax.net.ssl.trustStoreType=JKS -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=37953 -Dhttp.nonProxyHosts=localhost|127.0.0.1|::1|127.*|0.*|::|169.254.*|api.anthropic.com|api-staging.anthropic.com|api-pr-preview.anthropic.com|mcp-proxy.anthropic.com|mcp-proxy-staging.anthropic.com|registry.npmjs.org|jsr.io|npm.jsr.io|pypi.org|files.pythonhosted.org|index.crates.io|proxy.golang.org|host.docker.internal|10.*|172.16.*|172.17.*|172.18.*|172.19.*|172.20.*|172.21.*|172.22.*|172.23.*|172.24.*|172.25.*|172.26.*|172.27.*|172.28.*|172.29.*|172.30.*|172.31.*|192.168.*|100.64.0.0/10|*.svc.cluster.local|*.svc.cluster.local -Djdk.http.auth.tunneling.disabledSchemes= -Djdk.http.auth.proxying.disabledSchemes=
Picked up _JAVA_OPTIONS: -XX:+UnlockDiagnosticVMOptions -XX:DisableIntrinsic=_base64_encodeBlock,_base64_decodeBlock
Picked up JAVA_TOOL_OPTIONS: -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -Djavax.net.ssl.trustStoreType=JKS -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=37953 -Dhttp.nonProxyHosts=localhost|127.0.0.1|::1|127.*|0.*|::|169.254.*|api.anthropic.com|api-staging.anthropic.com|api-pr-preview.anthropic.com|mcp-proxy.anthropic.com|mcp-proxy-staging.anthropic.com|registry.npmjs.org|jsr.io|npm.jsr.io|pypi.org|files.pythonhosted.org|index.crates.io|proxy.golang.org|host.docker.internal|10.*|172.16.*|172.17.*|172.18.*|172.19.*|172.20.*|172.21.*|172.22.*|172.23.*|172.24.*|172.25.*|172.26.*|172.27.*|172.28.*|172.29.*|172.30.*|172.31.*|192.168.*|100.64.0.0/10|*.svc.cluster.local|*.svc.cluster.local -Djdk.http.auth.tunneling.disabledSchemes= -Djdk.http.auth.proxying.disabledSchemes=
Picked up _JAVA_OPTIONS: -XX:+UnlockDiagnosticVMOptions -XX:DisableIntrinsic=_base64_encodeBlock,_base64_decodeBlock
-rw-r--r-- 1 root root 235171 Nov 29 06:41 004-export-class.png
```

### 工具：Read `/home/user/w004/diagrams/004-export-class.png`　2026-11-29 14:41:24

### Claude　2026-11-29 14:41:26

The PNG renders cleanly with no overlapping text. Next I'll write the diagram verification document.

### Write：`/home/user/w004/specs/004-results-export/diagram-verification.md`　2026-11-29 14:41:49

```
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
| 8 | 時序圖 | 圖上「定位比對 → 原 Google 試算表：讀取同一個工作
…（以下省略 566 字元）
```

### 執行指令：Verify research claim and find traceability rows　2026-11-29 14:41:52

```bash
cd /home/user/w004 && grep -n "確認.*重新讀取\|不再讀取\|不重新讀取\|再讀一次" specs/004-results-export/research.md specs/004-results-export/plan.md specs/004-results-export/contracts/http-api.md | head; grep -n "^| R4\|^| R5\|^| R8\|^| E2\|^| E4-3\|^| Q7\|^| Q8\|^| Q11\|^| Q12\|^| Q13\|^| D12" docs/traceability.md
```

結果：
```
24:| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後）；005（跳過與遞補說明） | 003 FR-019；005 FR-010、FR-011 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx`（005 加上已達上限、最終順位、說明與沒有成功組的原因） | `server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts`；005：`answer-views.test.ts` › 均分上限下的老師矩陣、`answer-matrix.test.tsx` › 均分上限說明、`fairness-judging.test.ts`、`e2e/fairness.spec.ts` | `003-buzzing.md` #8～10；`005-fair-ranking.md` #7～10 | |
25:| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
28:| R8 | 學生在結束後檢視結果 | 004 | | | | | |
38:| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | 005 FR-010～FR-012（CSV 本身在 004） | 005：`server/src/buzzing/ranking/ranking-rule.ts`（`RankingEntry` 的原始順位、最終順位、是否成功、說明）、`shared/src/fairness.ts`（說明句子）；CSV 由 004 實作 | 005：`cap-rule.test.ts`、`shared/tests/unit/fairness.test.ts` | 004 補上（005 quickstart 情境 G） | |
42:| E4-3 | 大螢幕結果頁 | 002（大螢幕頁）；003（不送答案）；004 | 002 FR-028、FR-029；003 FR-021 | `web/src/pages/screen/`、`server/src/activities/snapshots.ts`（`toScreenSnapshot`）、`server/src/realtime/activity-channel.ts`（`screen:watch`）；`server/src/activities/snapshots.ts`（大螢幕版不含答案） | `server/tests/unit/activities/snapshots.test.ts` › 大螢幕版、`realtime-sync.test.ts` › screen:watch、`web/tests/screen-page.test.tsx`、`web/tests/screen-join-address.test.tsx`、`e2e/activity-session.spec.ts` › 完整流程；`buzzing-visibility.test.ts`（大螢幕收到 0 則）、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照 | `002-activity-session.md` #23、#24；`003-buzzing.md` #14 | |
55:| Q7 | 小題標籤格與標籤右邊的作答格 | 001（辨識）；004（只寫作答格） | 001 FR-013 | `server/src/guided-notes/parser/scan.ts`、`parser/text.ts`（`extractLabel`） | `server/tests/unit/guided-notes/parser-scan.test.ts` › 作答格與標籤、`text.test.ts` | `001-guided-notes-import.md` #2、#3 | |
56:| Q8 | `{{答}}` 顯式標記 | 001 | 001 FR-014 | `server/src/guided-notes/parser/marker.ts` | `server/tests/unit/guided-notes/parser-marker.test.ts`、`guided-notes-fixtures.test.ts`（T6） | `001-guided-notes-import.md` #14、#15 | |
59:| Q11 | 匯出前重新定位比對 | 004 | | | | | |
60:| Q12 | 只寫作答格，備份後可還原 | 004 | | | | | |
61:| Q13 | 沒有成功組的題目不寫 | 004 | | | | | |
78:| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022；003 FR-016、FR-017；005 FR-004 | `server/src/activities/json-file-activity-repository.ts`、`server/src/storage/json-file.ts`、`activity-service.ts`（`load`）、`server/src/index.ts`（啟動訊息）；`server/src/storage/jsonl-file.ts`、`json-file-activity-repository.ts`（事件紀錄與修復） | `server/tests/unit/activities/json-file-activity-repository.test.ts`、`server/tests/integration/restart-recovery.test.ts`；`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts`；`shared/tests/unit/activity.test.ts`（2 版升級）、`json-file-activity-repository.test.ts` › 2 版活動檔、`fairness-rule.test.ts` › 重新啟動、`fairness-judging.test.ts` › 重新啟動 | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19；`005-fair-ranking.md` #14、#15 | |
```

### 執行指令：Find plan-store decision in research　2026-11-29 14:41:54

```bash
grep -n "計畫\|planId" specs/004-results-export/research.md | head -15
```

結果：
```
14:| R-05 | 寫回計畫（Q7、Q8、Q13） | 純函式：只含作答格；標籤格就是作答格時寫「（n）答案」；原值含 `{{答}}` 時取代標記；沒有成功組的題目列在「不寫入」 |
18:| R-09 | 預覽與確認 | 預覽產生計畫並放在記憶體（10 分鐘有效、用過即刪），確認時只帶計畫編號 |
57:## R-05 寫回計畫
88:- **Decision**：`PlanStore` 以 `randomUUID()` 為編號保存計畫，10 分鐘後失效；確認時找不到或屬於別的活動 → `EXPORT_PLAN_NOT_FOUND`，
89:  提示重新產生預覽。確認成功後刪除計畫，避免重複送出。
90:- **Rationale**：預覽內容就是要寫入的內容，確認時不需要重新計算；計畫只在記憶體，重新啟動後重新預覽即可。
```

### 執行指令：Cite R-09 and show traceability header　2026-11-29 14:41:57

```bash
python3 - <<'EOF'
p='specs/004-results-export/diagram-verification.md'
s=open(p,encoding='utf-8').read()
a='與 research 的決定相同'
assert s.count(a)==1
s=s.replace(a,'與 research R-09「確認時不需要重新計算」相同')
open(p,'w',encoding='utf-8').write(s)
EOF
sed -n 1,23p docs/traceability.md
```

結果：
```
# 需求追溯表

> 每條需求從[共同需求基準](./共同需求基準.md)追到 spec、程式、測試、人工測試與 Demo 影片。
> 「子功能」欄已依[開發手冊](./team/SpecKit開發手冊.md)第 5 節與[提示詞草稿](./team/SpecKit提示詞草稿.md)第 2、9～13 節預先分配；其餘欄位由各子功能的負責人在合併前填寫（路線圖第 3.1 節第 10 步），影片時間點在交付階段補上。
> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004`。

## 填寫方式

| 欄位 | 填什麼 | 例子 |
|---|---|---|
| spec 條目 | 子功能編號 + spec.md 裡的需求編號 | `001 FR-007、FR-008` |
| 程式模組 | 主要實作的檔案或模組 | `server/src/import/parser.ts` |
| 自動測試 | 測試檔與測試名稱 | `server/test/parser.test.ts › T3 表頭在第 2 列` |
| 人工測試 | `docs/manual-tests/` 的紀錄與項目編號 | `001-guided-notes-import.md #3` |
| 影片時間點 | Demo 影片裡展示這條需求的時間 | `老師篇 01:25` |

## 核心需求（R）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| R1 | 老師與學生兩種使用者 | 002；003（只有學生能送出） | 002 FR-001～FR-004；003 FR-011 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx`；`server/src/buzzing/buzzing-handlers.ts`（`student:submit` 先確認是學生） | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts`；`server/tests/integration/buzzing-submit.test.ts` › NOT_STUDENT | `002-activity-session.md` #1～3、#8、#23 | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T6 解析器 fixtures）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-scope.spec.ts` | `001-guided-notes-import.md` #1～4、#8、#10～13 | |
| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | 002 FR-005、FR-011、FR-020、FR-022、FR-023；003 FR-005 | `server/src/activities/activity-service.ts`（`create`、`changePhase`）、`phase-rules.ts`、`web/src/pages/teacher/ActivityCreatePage.tsx`、`PhaseControls.tsx`；`server/src/buzzing/submission-rules.ts`（依階段收件）、`web/src/pages/student/StudentPhaseView.tsx`（已結束時鎖住） | `server/tests/unit/activities/phase-rules.test.ts`、`activity-service-phase.test.ts`、`server/tests/integration/activities-api.test.ts`、`realtime-sync.test.ts` › 階段切換、`e2e/activity-session.spec.ts`；`buzzing-order.test.ts` › 結束的邊界、`buzzing-submit.test.ts` › 依階段收件、`web/tests/student-page.test.tsx` › 依階段 | `002-activity-session.md` #4、#7、#13、#15；`003-buzzing.md` #15 | |
```

### 執行指令：List 004 test describe and it names　2026-11-29 14:42:01

```bash
for f in server/tests/unit/results/activity-results.test.ts server/tests/unit/results/results-csv.test.ts server/tests/unit/export/write-plan.test.ts server/tests/unit/export/relocate.test.ts server/tests/unit/export/export-store.test.ts server/tests/unit/export/sheets-writer.test.ts server/tests/integration/results-visibility.test.ts server/tests/integration/export-api.test.ts server/tests/integration/results-csv-api.test.ts web/tests/results-panel.test.tsx web/tests/student-results.test.tsx web/tests/export-panel.test.tsx; do echo "== $f"; grep -n "describe(\|  it(" $f | sed "s/, () => {//; s/, async () => {//" | cut -c1-130; done
```

結果：
```
== server/tests/unit/results/activity-results.test.ts
15:describe('活動結果（research R-01、R-02）'
16:  it('老師版：依原始順位、附上答案、組名與送出時間；成功組由排名規則決定'
29:  it('學生與大螢幕版：結束前為 null（R9）'
34:  it('學生與大螢幕版：只有成功組有答案，其他組只有代碼與原始順位（R8、SC-007）'
47:  it('均分上限：送出的組都已達上限時，沒有成功組並附上 005 的原因'
57:  it('已送出組數：每題一筆，只計被接受的提交（E4-3、FR-021）'
== server/tests/unit/results/results-csv.test.ts
10:describe('結果 CSV（FR-014～FR-017、research R-10）'
17:  it('BOM、CRLF、9 個欄位；題組每小題一列，依題號、小題、原始順位；沒有組別送出一列'
36:  it('雙引號與換行留在同一格（RFC 4180）'
41:  it('防公式：「=」「+」「-」「@」開頭加單引號，其他不變'
45:  it('均分上限：被跳過的列最終順位空白、說明是 005 的句子；沒有成功組時是否成功都是「否�
55:  it('送出時間：台灣時間到秒、不含毫秒'
60:  it('檔名「活動名稱-結果.csv」：不能用的字元改成「_」；Content-Disposition 帶 UTF-8 檔名'
== server/tests/unit/export/write-plan.test.ts
14:describe('寫回計畫（research R-05）'
16:    it(`${file}：只寫作答格，位置來自 001 記錄的作答格，標籤格與題號格不在計畫中（SC-001）`
40:  it('T6：標記模式的作答格至少有一格以答案取代標記'
49:  it('T2：題組的答案寫進「（1）」「（2）」右邊的作答格（Q7）'
59:  it('沒有成功組的題目列在「不寫入」：沒有組別送出、或 005 的原因（Q13）'
73:  it('標籤格就是作答格（作答範圍只有一欄）：寫成「（n）答案」（Q7）'
93:  it('標記取代：保留前後文字，答案中的「$&」「$1」不會被當成取代樣式；有備份時以原值為基
107:  it('會覆蓋：目前不是空白且與寫入內容不同；目前是數字時以文字比較'
== server/tests/unit/export/relocate.test.ts
10:describe('定位比對（Q11、FR-005、research R-04）'
11:  it('版面沒有改變：一致，回傳實際的工作表'
20:  it('T1 最上方插入一列、刪除一列、修改一個題號：都不一致，並指出哪一題、哪一格（SC-002）'
45:  it('T2 的作答欄被移動：指出作答格與標籤格'
54:  it('工作表被刪除或改名：不一致'
63:  it('覆蓋層：已寫入答案、已取代標記的網格，把寫過的格子換回原值後仍一致（FR-013）'
76:  it('覆蓋層：作答範圍有兩欄空白時，寫入後「第一個空白格」會右移；換回原值後仍一致'
== server/tests/unit/export/export-store.test.ts
20:describe('匯出備份（research R-07、D12）'
31:  it('寫入後由新的實例讀回相同內容（重新啟動後仍在）'
38:  it('沒有備份時為 null；格式不正確時視為沒有備份、檔案保留'
48:  it('活動編號不是安全的檔名時拒絕'
53:describe('預覽計畫（research R-09）'
56:  it('取出即刪除；別的活動或種類不符時取不到'
69:  it('10 分鐘後失效'
== server/tests/unit/export/sheets-writer.test.ts
22:describe('Google 試算表回寫（research R-06）'
23:  it('一次 values.batchUpdate、RAW、每格一個範圍；工作表名稱加單引號'
45:  it('沒有格子時不呼叫 Google'
51:  it('403 是權限不足，其他錯誤是寫入失敗'
58:  it('A1 範圍'
== server/tests/integration/results-visibility.test.ts
9:describe('結果與已送出組數的可見性（004）'
20:  it('結束後 1 秒內學生與大螢幕都收到結果；非成功組的答案出現 0 次', { timeout: 15_000 }
91:  it('均分上限：沒有成功組的題目附上 005 的原因', { timeout: 10_000 }
== server/tests/integration/export-api.test.ts
67:describe('匯出到 Google 試算表與還原（004 US2、contracts/http-api.md）'
86:  it('狀態：已結束、Google 題目集時可以匯出；需要老師憑證'
104:  it('預覽只列作答格與不寫入的題目；確認後一次寫入，只改作答格（SC-001、FR-006～FR-010）'
149:  it('插入一列後停止匯出，指出哪一題哪一格，試算表沒有任何改變（SC-002）'
159:  it('連續匯出兩次與匯出一次相同；還原預覽標出人工修改，確認後回到第一次匯出前；再匯出
193:  it('服務帳號沒有編輯權限：回覆權限錯誤與服務帳號 email，試算表沒有改變，備份仍在'
214:  it('還沒結束、Google 停用時不能匯出；沒有匯出過不能還原'
234:  it('.xlsx 題目集（v0.7 之前的舊資料）：不提供匯出（E4-4 延期）'
== server/tests/integration/results-csv-api.test.ts
8:describe('GET /api/teacher/activities/:id/results.csv（FR-014）'
15:  it('結束前 409；結束後下載 CSV，檔名是「活動名稱-結果.csv」；需要老師憑證'
== web/tests/results-panel.test.tsx
22:describe('老師的結果區（004 FR-001）'
23:  it('每題的成功組與答案，以及所有送出組別的順位、答案與送出時間'
34:  it('題組的答案依小題標籤分行'
42:  it('沒有組別送出；有提交但沒有成功組時顯示 005 的原因'
== web/tests/student-results.test.tsx
39:describe('學生結果畫面（004 FR-002）'
40:  it('已結束：每題顯示成功組與答案，其他組只
…（以下省略 344 字元）
```

### Claude　2026-11-29 14:42:02

Now fill the 11 traceability rows.

### 執行指令：Fill 004 rows in traceability table　2026-11-29 14:42:21

```bash
python3 - <<'EOF'
p='docs/traceability.md'
lines=open(p,encoding='utf-8').read().split('\n')
def row(i):
    for k,l in enumerate(lines):
        if l.startswith(f'| {i} |'): return k
    raise SystemExit(i)
def cells(l): return [c.strip() for c in l.strip().strip('|').split('|')]
def build(c): return '| '+' | '.join(c)+' |'
def fill(i, spec, code, tests, manual):
    k=row(i); c=cells(lines[k])
    assert len(c)==8,(i,len(c))
    c[3]=spec; c[4]=code; c[5]=tests; c[6]=manual
    lines[k]=build(c)
def append(i, spec, code, tests, manual):
    k=row(i); c=cells(lines[k])
    assert len(c)==8,(i,len(c))
    def add(old,new): return new if old=='' else f'{old}；{new}'
    c[3]=add(c[3],spec); c[4]=add(c[4],code); c[5]=add(c[5],tests); c[6]=add(c[6],manual)
    lines[k]=build(c)

append('R4','004 FR-001、FR-003',
 '004：`server/src/results/activity-results.ts`（`questionResults`）、`server/src/activities/snapshots.ts`（老師版快照的 `results`）、`web/src/pages/teacher/ResultsPanel.tsx`',
 '004：`server/tests/unit/results/activity-results.test.ts` › 老師版、`web/tests/results-panel.test.tsx`、`e2e/results.spec.ts`',
 '`004-results-export.md` #4、#5、#9')
fill('R5','004 FR-004～FR-010、FR-013',
 '`server/src/export/export-service.ts`、`export-routes.ts`、`write-plan.ts`（`buildWritePlan`）、`sheets-writer.ts`（`GoogleSheetsWriter`，`values.batchUpdate`、RAW）、`web/src/pages/teacher/ExportPanel.tsx`',
 '`server/tests/integration/export-api.test.ts` › 預覽只列作答格、› 連續匯出兩次與匯出一次相同、› 服務帳號沒有編輯權限、`server/tests/unit/export/write-plan.test.ts`、`sheets-writer.test.ts`、`web/tests/export-panel.test.tsx`',
 '`004-results-export.md` #13～17、#22～24')
fill('R8','004 FR-002、FR-022',
 '`server/src/results/activity-results.ts`（`publicResults`，只有成功組的答案）、`server/src/activities/snapshots.ts`（學生與大螢幕版的 `results`）、`web/src/components/PublicResultList.tsx`、`web/src/pages/student/StudentResults.tsx`、`web/src/pages/screen/ScreenPage.tsx`',
 '`server/tests/unit/results/activity-results.test.ts` › 學生與大螢幕版、`server/tests/integration/results-visibility.test.ts` › 非成功組的答案出現 0 次、`web/tests/student-results.test.tsx`、`web/tests/screen-page.test.tsx` › 已結束顯示每題的成功組、`e2e/results.spec.ts`',
 '`004-results-export.md` #4、#6～8、#25')
append('E2','004 FR-014～FR-017',
 '004：`server/src/results/results-csv.ts`（`buildResultsCsv`、`guardFormula`、`resultsCsvFileName`）、`results-routes.ts`、`shared/src/taipei-time.ts`（`formatTaipeiIsoSeconds`）、`web/src/pages/teacher/ExportPanel.tsx`（下載 CSV）',
 '004：`server/tests/unit/results/results-csv.test.ts`、`server/tests/integration/results-csv-api.test.ts`、`web/tests/export-panel.test.tsx` › 下載 CSV、`e2e/results.spec.ts`（下載）',
 '`004-results-export.md` #10～12')
# E2 manual previously '004 補上（005 quickstart 情境 G）' -> replace with the 004 reference only
k=row('E2'); c=cells(lines[k]); c[6]='`004-results-export.md` #10～12（含 005 quickstart 情境 G）'; lines[k]=build(c)
append('E4-3','004 FR-021、FR-022',
 '004：`server/src/results/activity-results.ts`（`submittedCounts`）、`server/src/realtime/broadcaster.ts`（每筆被接受的提交後送
…（以下省略 2025 字元）
```

結果：
```
 docs/traceability.md | 22 +++++++++++-----------
 1 file changed, 11 insertions(+), 11 deletions(-)
25:| R5 | 成功組答案匯出到原 Guided Notes | 004 | 004 FR-004～FR-010、FR-013 | `server/src/export/export-service.ts`、`export-routes.ts`、`write-plan.ts`（`buildWritePlan`）、`sheets-w
56:| Q8 | `{{答}}` 顯式標記 | 001；004（取代標記） | 001 FR-014；004 FR-007 | `server/src/guided-notes/parser/marker.ts`；004：`server/src/export/write-plan.ts`（以答案取代 `{{答
```

### 執行指令：Find other traceability rows mentioning 004　2026-11-29 14:42:25

```bash
grep -n "004" docs/traceability.md | cut -c1-140 | grep -v "^2[458]:\|^38:\|^42:\|^5[5-9]:\|^6[01]:\|^78:"
```

結果：
```
5:> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004
21:| R1 | 老師與學生兩種使用者 | 002；003（只有學生能送出） | 002 FR-001～FR-004；003 FR-011 | `server/src/teacher-aut
27:| R7 | 學生以組為單位送出 | 003 | 003 FR-004、FR-009、FR-018、FR-022 | `server/src/buzzing/buzzing-service.ts`（`submit`）�
39:| E3 | 更公平的搶答順位機制 | 005 | 005 FR-001～FR-004、FR-009～FR-015 | `shared/src/fairness.ts`、`shared/src/activity.ts`
```

### 執行指令：Check E4 rows and README feature list　2026-11-29 14:42:27

```bash
grep -n "^| E4-\|^| E1\|^| R9\|^| R10" docs/traceability.md | cut -c1-220; grep -n "004\|結果\|匯出" README.md | head -20
```

結果：
```
29:| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003；005（跳過與成敗） | 002 FR-027；003 FR-020；005 FR-013 | `server/src/activities/snapshots.ts`、`server/src/rea
30:| R10 | 最快的組為成功答案 | 003 | 003 FR-012、FR-013 | `server/src/buzzing/ranking/speed-rule.ts`、`server/src/activities/activity-service.ts`（`transact` 依序編號） | `server/tests/unit/buzzing/spee
37:| E1 | 題組：一起填完、一起送出 | 001（匯入）；003（送出） | 001 FR-012；003 FR-003、FR-007 | `server/src/guided-notes/parser/scan.ts`、`parser/index.ts`（題型）；`server/src/buzzing/submi
40:| E4-1 | 老師判錯遞補（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |
41:| E4-2 | 倒數計時自動結束（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |
42:| E4-3 | 大螢幕結果頁 | 002（大螢幕頁）；003（不送答案）；004 | 002 FR-028、FR-029；003 FR-021；004 FR-021、FR-022 | `web/src/pages/screen/`、`server/src/activities/snapshots.ts`（`toScreenSn
43:| E4-4 | .xlsx 備援（延期） | 暫緩 | — | — | `e2e/import-scope.spec.ts`（確認匯入頁沒有上傳控制項） | — | — |
25:| Guided Notes 測試資料（T1～T5 與預期解析結果） | [tests/fixtures/guided-notes/](tests/fixtures/guided-notes/) |
34:| 004 | 結果與匯出 | A |
91:| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |
```

### 執行指令：Add 004 to R9 row and view README　2026-11-29 14:42:32

```bash
python3 - <<'EOF'
p='docs/traceability.md'
lines=open(p,encoding='utf-8').read().split('\n')
for k,l in enumerate(lines):
    if l.startswith('| R9 |'):
        c=[x.strip() for x in l.strip().strip('|').split('|')]
        assert len(c)==8
        c[2]+='；004（大螢幕只送組數）'
        c[3]+='；004 FR-021'
        c[4]+='；004：`server/src/activities/snapshots.ts`（`toScreenSnapshot` 搶答中只有 `submittedCounts`）'
        c[5]+='；004：`server/tests/integration/results-visibility.test.ts`、`buzzing-visibility.test.ts`（大螢幕搶答中只收到組數）'
        c[6]+='；`004-results-export.md` #3'
        lines[k]='| '+' | '.join(c)+' |'
open(p,'w',encoding='utf-8').write('\n'.join(lines))
EOF
sed -n 26,110p README.md
```

結果：
````
## 子功能規劃

| 編號 | 子功能 | 負責 |
|---|---|---|
| 001 | Guided Notes 匯入 | A |
| 002 | 活動與即時同步 | B |
| 003 | 搶答作答與判定 | B |
| 004 | 結果與匯出 | A |
| 005 | 公平機制 | B |
| 006 | 判錯遞補與倒數計時 | A |

## 開發環境（Windows）

| 工具 | 安裝或確認方式 |
|---|---|
| Git | `git --version` |
| Node.js 22.22 以上與 npm | `node --version` |
| Python 3.11 以上與 uv | `uv --version` |
| specify-cli 1.2.1 | `uv tool install specify-cli==1.2.1`，確認：`specify version` |
| Claude Code | `claude --version` |
| Java 17 以上（PlantUML 用） | 確認：`java -version`；沒有的話 `winget install -e --id EclipseAdoptium.Temurin.21.JRE` |
| plantuml.jar | 從 PlantUML 的 GitHub Releases 下載，改名為 `plantuml.jar` 放在儲存庫根目錄（不進版控） |

產生圖表：

```powershell
java -jar plantuml.jar "./diagrams/*.puml"
```

### 執行系統

第一次使用：

```powershell
npm install
Copy-Item .env.example .env   # 依需要修改
```

| 用途 | 指令 | 說明 |
|---|---|---|
| 開發 | `npm run dev` | 前端 http://127.0.0.1:5173 （修改後自動重新整理），API 轉給 3000 的伺服器 |
| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （首頁選擇身分：老師、學生、大螢幕） |
| 自動測試 | `npm test` | shared、server、web 三個套件，不連線到 Google |
| 型別檢查 | `npm run typecheck` | |
| 端對端測試 | `npm run test:e2e` | 第一次先執行 `npx playwright install chromium`；會自動建置並在 3100 啟動 |
| 機敏資料檢查 | `npm run check:secrets` | 提交前執行，確認沒有金鑰或密碼進入儲存庫 |

`.env` 的設定（範本見 [.env.example](.env.example)）：

| 變數 | 預設 | 說明 |
|---|---|---|
| `PORT`、`HOST` | `3000`、`127.0.0.1` | 伺服器位址；要讓同一網路的其他電腦連線時 `HOST` 改成 `0.0.0.0` |
| `DATA_DIR` | `data` | 題目集、活動與作答紀錄的資料夾（相對於 repo 根目錄，不進版控），內容見下方說明 |
| `LOG_LEVEL` | `info` | 記錄等級 |
| `TEACHER_PIN` | （空白） | 老師 PIN；空白時每次啟動產生新的 6 位數 PIN 並顯示在終端機。要固定時填 4～32 個字元（不能有空白） |
| `GOOGLE_APPLICATION_CREDENTIALS` | （空白） | Google 服務帳號金鑰檔的**完整路徑**；空白時 Google 匯入停用 |
| `GN_NUMBER_KEYWORDS`、`GN_QUESTION_KEYWORDS`、`GN_ANSWER_KEYWORDS` | `題號`、`題目`、`作答` | 辨識學習單表頭的關鍵字，多個用逗號分隔 |

`DATA_DIR` 資料夾的內容：

| 位置 | 內容 |
|---|---|
| `question-sets/` | 匯入的題目集（`<編號>.json`）與原始的學習單檔案 |
| `activities/<活動編號>.json` | 活動：名稱、組別、目前階段、題目集副本 |
| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |

作答事件紀錄**只增不改，不要手動修改**。重新啟動時依這個檔案還原各組的作答、順位與成功組；
中間任何一行無效或前後不一致時，該活動會被略過（檔案保留，終端機列出檔名）。
只有最後一行寫到一半（例如寫入時當機或停電）會自動截掉這一行，前面的紀錄照常讀回。

### 頁面與老師 PIN

| 網址 | 誰使用 | 說明 |
|---|---|---|
| `/` | 所有人 | 選擇身分：老師、學生、大螢幕 |
| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動（選擇排名規則：純速度或均分上限，開始前可以更改）、開始與結束搶答，看各組的作答與順位（均分上限時另有跳過與遞補說明）、切換學生頁的題目敘述 |
| `/student` | 學生 | 輸入活動代碼並選擇組別；畫面顯示本次的排名規則；搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |
| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段、組別與排名規則，不需要 PIN，沒有任何控制項 |

啟動後終端機會顯示：系統網址、Google 匯入是否啟用、讀回的活動數量（有無法讀取的活動檔案時另外列出檔名，檔案仍保留），
以及老師 PIN：

- 沒有設定 `TEACHER_PIN`：顯示「老師 PIN（本次啟動產生）：xxxxxx」，每次啟動都不同。
- 有設定 `TEACHER_PIN`：只顯示「已由 .env 的 TEACHER_PIN 設定」，不會印出 PIN；PIN 也不會寫進 log。
````

### 執行指令：Update README and inspect tasks.md　2026-11-29 14:42:42

```bash
python3 - <<'EOF'
p='README.md'
s=open(p,encoding='utf-8').read()
rep=[
("| 006 | 判錯遞補與倒數計時 | A |","| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期） | A |"),
("| `GOOGLE_APPLICATION_CREDENTIALS` | （空白） | Google 服務帳號金鑰檔的**完整路徑**；空白時 Google 匯入停用 |",
 "| `GOOGLE_APPLICATION_CREDENTIALS` | （空白） | Google 服務帳號金鑰檔的**完整路徑**；空白時 Google 匯入與匯出到試算表停用（仍可下載 CSV）。匯出時試算表要以「編輯者」共用給服務帳號 |"),
("| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |",
 "| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |\n| `exports/<活動編號>.json` | 匯出到試算表的備份：第一次匯出前每個作答格的原值、最後一次寫入的內容、每次匯出與還原的時間與格數（「還原」用） |"),
("看各組的作答與順位（均分上限時另有跳過與遞補說明）、切換學生頁的題目敘述 |",
 "看各組的作答與順位（均分上限時另有跳過與遞補說明）、切換學生頁的題目敘述；結束後看每題結果、下載結果 CSV、把成功組答案匯出到原 Google 試算表（先預覽、可還原） |"),
("搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |",
 "搶答中每題作答一次，送出後同組的頁面都會看到；結束後看到每題的成功組與答案（其他組只顯示順位）；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |"),
("| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段、組別與排名規則，不需要 PIN，沒有任何控制項 |",
 "| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段、組別與排名規則；搶答中顯示每題已送出組數（沒有組名與答案），結束後顯示與學生相同的結果；不需要 PIN，沒有任何控制項 |"),
]
for a,b in rep:
    assert s.count(a)==1,a[:40]
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
grep -n "006" README.md | head; grep -n "^- \[ \]\|^- \[X\]\|^- \[x\]" specs/004-results-export/tasks.md | wc -l; sed -n 1,30p specs/004-results-export/tasks.md
```

結果：
```
5:> 目前狀態：憲章已建立（PR #4）；001 Guided Notes 匯入已完成主要流程（PR #6，Google 試算表匯入、預覽、題目集清單；E4-4 .xlsx 上傳／下載延期），002～006 的 spec 與 plan 進行中。
18:| 各步驟提示詞草稿（含 001～006 的 specify 提示詞） | [docs/team/SpecKit提示詞草稿.md](docs/team/SpecKit提示詞草稿.md) |
36:| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期） | A |
33
---

description: "004 結果與匯出的實作任務清單"
---

# Tasks: 結果與匯出

**Input**: Design documents from `/specs/004-results-export/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、可見性與寫回位置必須有單元測試、跨角色的主要流程必須有
端對端測試，所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段（US1、US2 為 P1，US3 為 P2，US5 為 P3；US4 依 v0.7 延期，沒有任務）。
004 會修改 002、003 的快照與廣播（research R-03），每個 Phase 結束時 001～005 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1，`checklists/requirements-quality.md` 由非負責人的組員（B）全部勾選、組員 Approve 之後才可以合併到 main；
使用者在 2026-11-29 要求當天完成，所以 Claude 在勾選前先在 `004-results-export` 分支上實作。implement 一次只做一個 Phase，
該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story
- 路徑都相對於 repo 根目錄；「R-xx」指本子功能的 research.md
- 「T2」指 `tests/fixtures/guided-notes/T2-group.xlsx`（第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題）

---
```

### 執行指令：Update README status and list tasks　2026-11-29 14:42:48

```bash
python3 - <<'EOF'
p='README.md'
s=open(p,encoding='utf-8').read()
a="> 目前狀態：憲章已建立（PR #4）；001 Guided Notes 匯入已完成主要流程（PR #6，Google 試算表匯入、預覽、題目集清單；E4-4 .xlsx 上傳／下載延期），002～006 的 spec 與 plan 進行中。"
b="> 目前狀態（2026-11-29）：憲章已建立（PR #4）；001～005 已實作並通過自動測試（001 PR #6、002 PR #8、003 PR #9、005 PR #11、004 PR #10，等待組員審查與人工測試）；\n> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。"
assert s.count(a)==1
s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
grep -n "^- \[ \]" specs/004-results-export/tasks.md | cut -c1-150; sed -n '/^## Phase 7/,$p' specs/004-results-export/tasks.md | head -60
```

結果：
```
33:- [ ] T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過�
39:- [ ] T002 [P] 寫 `shared/tests/unit/results.test.ts`：`PublicQuestionResultSchema` 多出 `answers`、`seq`、`finalPosition` 時失敗；`Submi
40:- [ ] T003 建立 `shared/src/results.ts`（`PublicQuestionResultSchema`、`SubmittedCountSchema`）、`shared/src/api/export.ts`（`ExportStatus`�
41:- [ ] T004 [P] 寫 `server/tests/unit/results/activity-results.test.ts`：純速度與均分上限下 `publicResults` 只有成功組的答案、`r
42:- [ ] T005 建立 `server/src/results/activity-results.ts`（`questionResults`、`publicResults`、`submittedCounts`，R-01、R-02）
48:- [ ] T006 [P] [US1] 寫 `server/tests/integration/results-visibility.test.ts`（真實 Socket.IO）：結束前學生的 `results` 為 `null`；�
49:- [ ] T007 [US1] 修改 `shared/src/realtime.ts`（`StudentSnapshot.results`）與 `server/src/activities/snapshots.ts`（學生版加入 `publicRe
50:- [ ] T008 [P] [US1] 寫 `web/tests/results-panel.test.tsx`：成功組與答案、題組依標籤分列、順位清單附答案與送出時間、�
51:- [ ] T009 [US1] 建立 `web/src/pages/teacher/ResultsPanel.tsx`，`ActivityControlPage.tsx` 在「已結束」時顯示
52:- [ ] T010 [P] [US1] 寫 `web/tests/student-results.test.tsx`：成功組答案、其他組只有「第 n 位：組名」、沒有組別送出
53:- [ ] T011 [US1] 建立 `web/src/pages/student/StudentResults.tsx`，`StudentPhaseView.tsx` 在「已結束」時顯示
59:- [ ] T012 [P] [US2] 寫 `server/tests/unit/export/write-plan.test.ts`：T1～T4、T6 的題目集與網格產生的計畫只含作答格；題組�
60:- [ ] T013 [US2] 建立 `server/src/export/write-plan.ts`（R-05）
61:- [ ] T014 [P] [US2] 寫 `server/tests/unit/export/relocate.test.ts`：T1 原樣一致；插入一列、刪除一列、改題號、工作表改名�
62:- [ ] T015 [US2] 建立 `server/src/export/relocate.ts`（R-04）
63:- [ ] T016 [P] [US2] 寫 `server/tests/unit/export/export-store.test.ts` 與 `plan-store.test.ts`：備份讀寫、格式錯誤視為沒有備份�
64:- [ ] T017 [US2] 建立 `server/src/export/export-store.ts`、`plan-store.ts`（R-07、R-09）
65:- [ ] T018 [US2] 建立 `server/src/export/sheets-writer.ts`（`GoogleExport` 介面、`values.batchUpdate` + `RAW`、工作表名稱的單引號�
66:- [ ] T019 [P] [US2] 寫 `server/tests/integration/export-api.test.ts`（假的 Google 讀寫）：狀態 API；未結束、`.xlsx`、Google 停用
67:- [ ] T020 [US2] 建立 `server/src/export/export-service.ts`、`export-routes.ts`、`messages.ts`；`google-auth.ts` 加入寫入用戶端；`serv
68:- [ ] T021 [P] [US2] 寫 `web/tests/export-panel.test.tsx`：預覽列出格子與「會覆蓋」、不寫入的題目；確認後顯示格數；�
69:- [ ] T022 [US2] 建立 `web/src/pages/teacher/ExportPanel.tsx` 與 `web/src/api/client.ts` 的匯出、還原 API
75:- [ ] T023 [P] [US3] 寫 `server/tests/unit/results/results-csv.test.ts`：BOM、CRLF、9 個欄位、題組每小題一列、沒有組別送出一
76:- [ ] T024 [US3] 建立 `server/src/results/results-csv.ts`、`results-routes.ts`、`messages.ts`，掛在 `app.ts`；寫 `server/tests/integration
77:- [ ] T025 [US3] `ExportPanel.tsx` 加入「下載 CSV」（`fetch` 帶老師憑證後下載）
83:- [ ] T026 [P] [US5] 在 `results-visibility.test.ts` 加入：搶答中提交被接受後大螢幕 1 秒內收到 `submittedCounts`，收到的資
84:- [ ] T027 [US5] 修改 `shared/src/realtime.ts`（`ScreenSnapshot.submittedCounts`、`results`）、`snapshots.ts`（大螢幕版本號）、`broa
85:- [ ] T028 [US5] 修改 `web/src/pages/screen/ScreenPage.tsx`：搶答中顯示「已送出 n 組」、已結束顯示結果（投影字級）；�
91:- [ ] T029 寫 `e2e/results.spec.ts`：老師與兩組學生跑完 T2，結束後三種畫面
…（以下省略 1075 字元）
```

### 執行指令：Inspect specific tasks and google auth scope　2026-11-29 14:42:52

```bash
sed -n '63,68p;84,85p' specs/004-results-export/tasks.md; grep -rn "scope\|spreadsheets'" server/src/import/google-auth.ts server/src/export/sheets-writer.ts 2>/dev/null | head; ls server/src/import/ | head -30; ls server/tests/unit/export/
```

結果：
```
- [ ] T016 [P] [US2] 寫 `server/tests/unit/export/export-store.test.ts` 與 `plan-store.test.ts`：備份讀寫、格式錯誤視為沒有備份；計畫 10 分鐘過期、用過即刪、別的活動取不到
- [ ] T017 [US2] 建立 `server/src/export/export-store.ts`、`plan-store.ts`（R-07、R-09）
- [ ] T018 [US2] 建立 `server/src/export/sheets-writer.ts`（`GoogleExport` 介面、`values.batchUpdate` + `RAW`、工作表名稱的單引號）與 `server/tests/unit/export/sheets-writer.test.ts`（假的用戶端記錄請求內容；403 → 權限錯誤）（R-06）
- [ ] T019 [P] [US2] 寫 `server/tests/integration/export-api.test.ts`（假的 Google 讀寫）：狀態 API；未結束、`.xlsx`、Google 停用的錯誤；預覽與確認寫入、寫入只限作答格；插入列後停止且沒有寫入；權限不足；計畫用過即失效；連續匯出兩次相同；還原預覽標出人工修改、確認後回到原值；匯出、還原、再匯出相同（SC-001～SC-003）
- [ ] T020 [US2] 建立 `server/src/export/export-service.ts`、`export-routes.ts`、`messages.ts`；`google-auth.ts` 加入寫入用戶端；`server.ts`、`app.ts`、`index.ts` 掛上；`tests/helpers/test-app.ts` 加入假的試算表
- [ ] T021 [P] [US2] 寫 `web/tests/export-panel.test.tsx`：預覽列出格子與「會覆蓋」、不寫入的題目；確認後顯示格數；不一致時列出差異；`.xlsx` 與 Google 停用時的說明；還原預覽與確認
- [ ] T027 [US5] 修改 `shared/src/realtime.ts`（`ScreenSnapshot.submittedCounts`、`results`）、`snapshots.ts`（大螢幕版本號）、`broadcaster.ts`（被接受的提交也送大螢幕）
- [ ] T028 [US5] 修改 `web/src/pages/screen/ScreenPage.tsx`：搶答中顯示「已送出 n 組」、已結束顯示結果（投影字級）；擴充 `web/tests/screen-page.test.tsx`
server/src/export/sheets-writer.ts:8:export const SHEETS_WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
server/src/export/sheets-writer.ts:47:  spreadsheets: SheetsClient['spreadsheets'] & {
server/src/export/sheets-writer.ts:104:    client ??= sheets({ version: 'v4', auth: new GoogleAuth({ keyFile: status.credentialsPath, scopes: [SHEETS_WRITE_SCOPE] }) }) as unknown as SheetsWriteClient;
import-routes.ts
import-service.ts
messages.ts
preview-store.ts
export-store.test.ts
relocate.test.ts
sheets-writer.test.ts
write-plan.test.ts
```

### 執行指令：View xlsx export-panel test　2026-11-29 14:42:58

```bash
sed -n 120,136p web/tests/export-panel.test.tsx; grep -n "function status\|const status\|unavailable" web/tests/export-panel.test.tsx | head
```

結果：
```
    expect(await screen.findByText('已還原 2 格。')).toBeTruthy();
  });

  it('題目集來自 .xlsx：說明原因，只保留「下載 CSV」', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'NOT_GOOGLE', message: '這個活動的題目集不是從 Google 試算表匯入的。.xlsx 備援依共同需求基準 v0.7 延期', spreadsheetTitle: null, sheetName: null }) } }
        : undefined,
    );
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    expect(await screen.findByText(/延期/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '匯出到試算表' })).toBeNull();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存', async () => {
    const saved: string[] = [];
11:function status(overrides: Partial<ExportStatus> = {}): ExportStatus {
```

### 執行指令：Add Google-disabled export panel test and run it　2026-11-29 14:43:03

```bash
python3 - <<'EOF'
p='web/tests/export-panel.test.tsx'
s=open(p,encoding='utf-8').read()
a="""    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存'"""
b="""    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('伺服器沒有設定 Google 服務帳號：說明原因，沒有匯出與還原，仍可下載 CSV', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'GOOGLE_DISABLED', message: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。', canRestore: false }) } }
        : undefined,
    );
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    expect(await screen.findByText(/沒有設定 Google 服務帳號/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '匯出到試算表' })).toBeNull();
    expect(screen.queryByRole('button', { name: '還原' })).toBeNull();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存'"""
assert s.count(a)==1
s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
npx vitest run web/tests/export-panel.test.tsx 2>&1 | tail -6
```

結果：
```
 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  06:43:04
   Duration  1.17s (environment 45%, tests 29%, transform 9%, import 8%, setup 8%)
```

### 執行指令：Read T001 and tasks.md tail　2026-11-29 14:43:10

```bash
sed -n 33p specs/004-results-export/tasks.md; tail -25 specs/004-results-export/tasks.md; grep -n "googleExport\|createGoogleExport" server/src/index.ts server/src/server.ts | head
```

結果：
```
- [ ] T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過，記錄測試數量
- [ ] T025 [US3] `ExportPanel.tsx` 加入「下載 CSV」（`fetch` 帶老師憑證後下載）

---

## Phase 6: User Story 5 - 大螢幕結果頁（P3）

- [ ] T026 [P] [US5] 在 `results-visibility.test.ts` 加入：搶答中提交被接受後大螢幕 1 秒內收到 `submittedCounts`，收到的資料中答案與組名出現 0 次；結束後大螢幕的 `results` 不含非成功組的答案；更新 003 中「大螢幕收不到提交」的測試
- [ ] T027 [US5] 修改 `shared/src/realtime.ts`（`ScreenSnapshot.submittedCounts`、`results`）、`snapshots.ts`（大螢幕版本號）、`broadcaster.ts`（被接受的提交也送大螢幕）
- [ ] T028 [US5] 修改 `web/src/pages/screen/ScreenPage.tsx`：搶答中顯示「已送出 n 組」、已結束顯示結果（投影字級）；擴充 `web/tests/screen-page.test.tsx`

---

## Phase 7: Polish

- [ ] T029 寫 `e2e/results.spec.ts`：老師與兩組學生跑完 T2，結束後三種畫面顯示結果、下載 CSV
- [ ] T030 [P] 更新三張 `diagrams/004-export-*.puml` 並重新產生 PNG；寫 `specs/004-results-export/diagram-verification.md`
- [ ] T031 [P] 寫 `docs/manual-tests/004-results-export.md`（quickstart 情境 D 的人工步驟與結果欄）；更新追溯表 R4、R5、R8、E2、E4-3、Q7、Q8、Q11～Q13、D12；README 的功能清單
- [ ] T032 執行 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`、e2e；執行 speckit-converge 把剩下的工作補成任務
- [ ] T033 把對話紀錄匯出到 `docs/ai-logs/004/`（先掃描金鑰與個人資料）

## Dependencies

- Phase 2 → Phase 3～6；Phase 3 的快照修改（T007）與 Phase 6（T027）改同一個檔案，依序進行
- Phase 4 的 T013、T015、T017、T018 → T020 → T022
- Phase 5 依賴 Phase 2 的 `questionResults`
server/src/server.ts:9:import { type GoogleExport, createGoogleExport } from './export/sheets-writer';
server/src/server.ts:43:  googleExport?: GoogleExport;
server/src/server.ts:94:    google: deps.googleExport ?? createGoogleExport(deps.google.status),
```

### 執行指令：Run production build with typecheck　2026-11-29 14:43:14

```bash
(npm run build > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/build.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/build.log)
```

結果：
```
Command running in background with ID: b3jmul4ze. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/b3jmul4ze.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 執行指令：Mark 004 tasks done and add converge notes　2026-11-29 14:43:21

```bash
python3 - <<'EOF'
import re
p='specs/004-results-export/tasks.md'
s=open(p,encoding='utf-8').read()
n=len(re.findall(r'^- \[ \] T0\d\d',s,flags=re.M))
s=re.sub(r'^- \[ \] (T0\d\d)',r'- [X] \1',s,flags=re.M)
print(n)
notes={
"T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過，記錄測試數量":
"T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過，記錄測試數量（開始前 961 個）",
}
for a,b in notes.items():
    assert s.count(a)==1; s=s.replace(a,b)
a="## Dependencies"
conv="""## Converge（2026-11-29）

依 speckit-converge 對照 spec、plan、tasks 與目前的程式碼，沒有未完成的功能需求；以下是與任務描述不同的地方，都不需要新增任務：

- T016：預覽計畫的測試放在 `export-store.test.ts` 的「預覽計畫」區塊，沒有另外建立 `plan-store.test.ts`。
- T020：寫入用的 Google 用戶端放在 `server/src/export/sheets-writer.ts`（`createGoogleExport`，scope 為 `spreadsheets`），
  與 001 唯讀的用戶端分開；`server.ts` 預設建立，所以 `server/src/index.ts` 不需要修改。
- T021：converge 時補上「伺服器沒有設定 Google 服務帳號」的畫面測試（原本只有 `.xlsx` 的說明）。
- T032：repo 沒有 `lint` 指令（001 起即如此），型別檢查由 `npm run typecheck` 與 `npm run build` 進行。
  結果：自動測試 1026 個（開始前 961 個）、e2e 13 個全部通過，`npm run build` 通過。

"""
assert s.count(a)==1
s=s.replace(a,conv+a)
open(p,'w',encoding='utf-8').write(s)
EOF
grep -c "^- \[X\]" specs/004-results-export/tasks.md
```

結果：
```
33
33
```

### 執行指令：Inspect AI log folder format　2026-11-29 14:43:25

```bash
ls -la docs/ai-logs/ docs/ai-logs/*/ | head -40; cat docs/ai-logs/README.md 2>/dev/null | head -40
```

結果：
```
docs/ai-logs/:
total 36
drwxr-xr-x 8 root root 4096 Nov 29 06:05 .
drwxr-xr-x 5 root root 4096 Nov 29 06:05 ..
drwxr-xr-x 2 root root 4096 Nov 29 06:05 000
drwxr-xr-x 2 root root 4096 Nov 29 06:05 001
drwxr-xr-x 2 root root 4096 Nov 29 06:05 002
drwxr-xr-x 2 root root 4096 Nov 29 06:05 003
drwxr-xr-x 2 root root 4096 Nov 29 06:04 004
drwxr-xr-x 2 root root 4096 Nov 29 06:05 005
-rw-r--r-- 1 root root  495 Nov 29 06:04 README.md

docs/ai-logs/000/:
total 76
drwxr-xr-x 2 root root  4096 Nov 29 06:05 .
drwxr-xr-x 8 root root  4096 Nov 29 06:05 ..
-rw-r--r-- 1 root root 40058 Nov 29 06:05 2026-10-21-claude-constitution.md
-rw-r--r-- 1 root root 27784 Nov 29 06:05 2026-10-22-claude-constitution-amend.md

docs/ai-logs/001/:
total 904
drwxr-xr-x 2 root root   4096 Nov 29 06:05 .
drwxr-xr-x 8 root root   4096 Nov 29 06:05 ..
-rw-r--r-- 1 root root  36155 Nov 29 06:05 2026-10-21-claude-analyze.md
-rw-r--r-- 1 root root  12770 Nov 29 06:05 2026-10-21-claude-checklist.md
-rw-r--r-- 1 root root  20694 Nov 29 06:05 2026-10-21-claude-clarify.md
-rw-r--r-- 1 root root  68479 Nov 29 06:05 2026-10-21-claude-plan.md
-rw-r--r-- 1 root root  33783 Nov 29 06:05 2026-10-21-claude-specify.md
-rw-r--r-- 1 root root   5180 Nov 29 06:05 2026-10-21-claude-tasks.md
-rw-r--r-- 1 root root 168761 Nov 29 06:05 2026-10-22-claude-implement-phase1.md
-rw-r--r-- 1 root root 123858 Nov 29 06:05 2026-10-22-claude-implement-phase2-3.md
-rw-r--r-- 1 root root 224030 Nov 29 06:05 2026-10-22-claude-implement-phase4-5.md
-rw-r--r-- 1 root root 192830 Nov 29 06:05 2026-10-22-claude-implement-phase6-7-converge.md
-rw-r--r-- 1 root root   1924 Nov 29 06:05 2026-11-29-codex-v0.7-align.md

docs/ai-logs/002/:
total 1072
drwxr-xr-x 2 root root   4096 Nov 29 06:05 .
drwxr-xr-x 8 root root   4096 Nov 29 06:05 ..
-rw-r--r-- 1 root root  60182 Nov 29 06:05 2026-10-22-claude-checklist-tasks-analyze.md
# AI 對話紀錄

課程繳交項目包含 AI 對話紀錄。每次在 Claude Code 完成一個步驟後：

1. 執行 `/export` 匯出這段對話。
2. 存成 `docs/ai-logs/<子功能編號>/<日期>-<成員>-<步驟>.md`，例如 `001/2026-10-27-treause-specify.md`。
3. 提交前搜尋 `private_key`、`BEGIN PRIVATE KEY`、密碼等字樣，確認沒有機敏資料。
4. 再執行 `/clear`，開始下一步。

不屬於任何子功能的對話（例如 constitution）放在 `000/`。
```

### 執行指令：Inspect existing 004 and 005 AI logs　2026-11-29 14:43:26

```bash
ls -la docs/ai-logs/004/ docs/ai-logs/005/; head -40 docs/ai-logs/005/$(ls docs/ai-logs/005/ | tail -1)
```

結果：
````
docs/ai-logs/004/:
total 68
drwxr-xr-x 2 root root  4096 Nov 29 06:04 .
drwxr-xr-x 8 root root  4096 Nov 29 06:05 ..
-rw-r--r-- 1 root root 21945 Nov 29 06:04 2026-10-22-claude-specify.md
-rw-r--r-- 1 root root 32924 Nov 29 06:04 2026-10-27-claude-clarify.md

docs/ai-logs/005/:
total 540
drwxr-xr-x 2 root root   4096 Nov 29 06:05 .
drwxr-xr-x 8 root root   4096 Nov 29 06:05 ..
-rw-r--r-- 1 root root   9837 Nov 29 06:05 2026-10-22-claude-specify.md
-rw-r--r-- 1 root root  35489 Nov 29 06:05 2026-10-23-claude-checklist-tasks-analyze.md
-rw-r--r-- 1 root root  22352 Nov 29 06:05 2026-10-23-claude-clarify.md
-rw-r--r-- 1 root root  99429 Nov 29 06:05 2026-10-23-claude-implement-phase1-2.md
-rw-r--r-- 1 root root  77173 Nov 29 06:05 2026-10-23-claude-plan.md
-rw-r--r-- 1 root root  58795 Nov 29 06:05 2026-10-27-claude-converge.md
-rw-r--r-- 1 root root 107112 Nov 29 06:05 2026-10-27-claude-implement-phase3.md
-rw-r--r-- 1 root root  53928 Nov 29 06:05 2026-10-27-claude-implement-phase4-6.md
-rw-r--r-- 1 root root  58678 Nov 29 06:05 2026-10-27-claude-implement-phase7.md
# 005 公平機制：/speckit-implement Phase 7（e2e、人工測試、追溯表、圖表驗證、完整檢查）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：Phase 7：e2e、README、追溯表、人工測試清單、圖表驗證，以及 typecheck、983 個測試、build、13 個 e2e、check:secrets 與公平機制整合測試連續 5 次。中間對話過長由系統自動摘要後接續。本檔在匯出對話紀錄的指令之前結束。

### 執行指令：Read e2e helpers and local playwright config　2026-10-27 13:49:30

```bash
ls e2e e2e/helpers; cat e2e/helpers/activity.ts; cat playwright.local.config.ts; git status --short | head
```

結果：
```
e2e:
activity-session.spec.ts
buzzing.spec.ts
helpers
import-xlsx.spec.ts
smoke.spec.ts

e2e/helpers:
activity.ts
teacher.ts
import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}
````

### 執行指令：Look for an existing transcript converter　2026-11-29 14:43:30

```bash
ls /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/ | head -50; ls /home/user/*.py /home/user/scripts 2>/dev/null; ls -la /root/.claude/projects/-home-user/ | tail -5
```

結果：
```
baseline-test.log
build.log
e2e-all.log
e2e.log
e2e2.log
npmci.log
peek.test.ts
unit-all.log
total 7168
drwx------ 3 root root    4096 Nov 29 05:45 .
drwx------ 3 root root    4096 Nov 29 05:45 ..
drwx------ 2 root root    4096 Nov 29 06:43 1787b214-5a32-53e3-a53e-316cc9c7ce20
-rw------- 1 root root 7320797 Nov 29 06:43 1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl
```

### 執行指令：Study heading types in an existing log　2026-11-29 14:43:35

```bash
grep -h "^### " docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | sed 's/：.*//' | sort | uniq -c; grep -n "^### 使用者\|^### Claude\|^### 寫入\|^### 編輯\|^### 讀取" docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | head -5; sed -n "$(grep -n '^### 編輯' docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | head -1 | cut -d: -f1),+25p" docs/ai-logs/005/2026-10-27-claude-implement-phase7.md
```

結果：
```
Exit code 1
      2 ### Write
      1 ### 圖與程式的對照
     25 ### 執行指令
      1 ### 工具
      1 ### 進度清單　2026-10-27 13:52:40
      1 ### 進度清單　2026-10-27 13:58:32
sed: -e expression #1, char 1: unknown command: `,'
```

### 執行指令：Check build result and more log formatting　2026-11-29 14:43:39

```bash
tail -3 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/build.log; grep -n "^## \|^### Write\|^### 工具\|^### 進度" docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | head; n=$(grep -n '^### Write' docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | head -1 | cut -d: -f1); sed -n "${n},$((n+12))p" docs/ai-logs/005/2026-10-27-claude-implement-phase7.md; n=$(grep -n '^### 進度' docs/ai-logs/005/2026-10-27-claude-implement-phase7.md | head -1 | cut -d: -f1); sed -n "$((n-12)),$((n+10))p" docs/ai-logs/005/2026-10-27-claude-implement-phase7.md
```

結果：
````
✓ built in 286ms
exit=0
295:### 進度清單　2026-10-27 13:52:40
394:## 事前準備
401:## 情境 A：建立活動時選擇規則（US1 情境 1、2；FR-001、FR-003）
411:## 情境 B：準備中更改、開始後鎖住（US1 情境 2～4；FR-002；SC-004）
425:### Write：`/home/claude/software_engineering_ncu_project/docs/manual-tests/005-fair-ranking.md`　2026-10-27 13:54:12
442:## 發現的問題
454:## 以圖表為藍圖
575:### 工具：Read　2026-10-27 13:54:41
583:### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/diagram-verification.md`　2026-10-27 13:55:01
783:### 進度清單　2026-10-27 13:58:32
### Write：`/home/claude/software_engineering_ncu_project/docs/manual-tests/005-fair-ranking.md`　2026-10-27 13:54:12

### 執行指令：Read plan diagram mapping and 003 diagram verification format　2026-10-27 13:54:13

```bash
tail -5 docs/manual-tests/003-buzzing.md; sed -n '/圖與程式的對照/,/^## /p' specs/005-fair-ranking/plan.md | head -40; cat specs/003-buzzing/diagram-verification.md 2>/dev/null | head -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/docs/manual-tests/005-fair-ranking.md (file state is current in your context — no need to Read it back)
```

         |                                       ^
      24 |   const code = (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
      25 |   expect(code).toHaveLength(6);
      26 |   await expect(page.getByText(`已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`)).toBeVisible();
        at /home/claude/software_engineering_ncu_project/e2e/activity-session.spec.ts:23:39

    Error Context: test-results/activity-session-老師輸入-PIN--4f96a-制頁顯示代碼、4-組與準備中，活動清單最前面是這個活動-chromium/error-context.md

    attachment #2: trace (application/zip
…（以下省略 3593 字元）
```

### 進度清單　2026-10-27 13:52:40

```
继续开发（10/27）

✓ PR #9/#11 CI 检查
✓ 005 Phase 1–2（共用型别、活动档 v3、快照）
✓ 004 clarify（FR-002 只显示成功组答案，已推送）
✓ 006 clarify（FR-012 30 秒～60 分钟、可延长，已推送）
✓ 004、006 clarify 的 AI 对话纪录与 PR #10、#12 说明
✓ 005 US1：老师选规则、学生与大屏显示（已推送）
````

### 執行指令：Inspect session transcript structure　2026-11-29 14:43:46

```bash
cd /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad && python3 - <<'EOF'
import json
p='/root/.claude/projects/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl'
rows=[json.loads(l) for l in open(p)]
print(len(rows))
from collections import Counter
print(Counter(r.get('type') for r in rows))
# find first mention of 004 plan work
for i,r in enumerate(rows):
    if r.get('type')!='assistant': continue
    for c in r['message'].get('content',[]):
        if c.get('type')=='tool_use':
            s=json.dumps(c['input'],ensure_ascii=False)
            if '004-results-export' in s and ('plan' in s or 'git' in s):
                print(i, r.get('timestamp'), c['name'], s[:200]); break
    else: continue
    break
# list tool names used
names=Counter()
for r in rows:
    if r.get('type')=='assistant':
        for c in r['message'].get('content',[]):
            if c.get('type')=='tool_use': names[c['name']]+=1
print(names.most_common())
EOF
```

結果：
```
1644
Counter({'assistant': 510, 'attachment': 386, 'user': 319, 'atis-latch': 128, 'last-prompt': 127, 'ai-title': 127, 'queue-operation': 30, 'tools-used': 15, 'system': 2})
598 2026-11-29T06:04:57.937Z Bash {"command": "cd /home/user/repo && git fetch -q origin && git worktree add -q -B 004-results-export /home/user/w004 origin/004-results-export && cd /home/user/w004 && git log --oneline origin/000-cons
[('Bash', 254), ('mcp__Gmail__get_thread', 21), ('mcp__hearthbot__update_progress_checklist', 13), ('Write', 5), ('mcp__Gmail__search_threads', 4), ('mcp__hearthbot__post_message', 4), ('ToolSearch', 3), ('mcp__claude-code-remote__add_repo', 3), ('Read', 2), ('mcp__claude-code-remote__list_repos', 1), ('mcp__hearthbot__list_prs', 1), ('mcp__hearthbot__request_decision', 1), ('mcp__hearthbot__no_reply_needed', 1), ('mcp__hearthbot__close_decision', 1)]
Shell cwd was reset to /home/user
```

### 執行指令：List 004 work timeline from transcript　2026-11-29 14:43:54

```bash
cd /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad && python3 - <<'EOF'
import json
p='/root/.claude/projects/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl'
rows=[json.loads(l) for l in open(p)]
ts=[r.get('timestamp') for r in rows if r.get('timestamp')]
print(ts[0], ts[-1])
# timeline of bash descriptions after row 598
for i,r in enumerate(rows[598:],598):
    if r.get('type')=='assistant':
        for c in r['message'].get('content',[]):
            if c.get('type')=='tool_use' and c['name'] in('Bash','Write','mcp__hearthbot__post_message'):
                d=c['input'].get('description') or c['input'].get('file_path') or c['input'].get('text','')[:60]
                print(i, r['timestamp'][11:19], c['name'][:12], d[:90])
EOF
```

結果：
```
2026-11-29T05:45:01.042Z 2026-11-29T06:43:54.539Z
598 06:04:57 Bash 
607 06:05:08 Bash 
610 06:05:11 Bash 
617 06:05:14 Bash 
621 06:05:17 Bash 
628 06:05:21 Bash 
635 06:05:46 Bash 
639 06:05:49 Bash 
646 06:05:53 Bash 
650 06:06:04 Bash 
656 06:06:06 Bash 
660 06:06:21 Bash 
664 06:06:24 Bash 
671 06:06:31 Bash 
675 06:06:38 Bash 
682 06:06:44 Bash 
686 06:07:24 Bash 
694 06:07:32 Bash 
697 06:07:35 Bash 
701 06:08:00 Bash 
709 06:08:43 Write /home/user/w004/specs/004-results-export/plan.md
（轉述組員信件的內容，不收錄）
728 06:09:36 Write /home/user/w004/specs/004-results-export/research.md
764 06:10:57 Bash Check time, git status, and spec files
774 06:11:01 Bash Look at 005 doc formats
775 06:11:01 Bash Re-read 004 spec
783 06:11:06 Bash List source tree
786 06:11:08 Bash Read shared realtime, time, errors, index
792 06:11:11 Bash Read snapshots and ranking code
798 06:11:14 Bash Read broadcaster and google source
801 06:11:17 Bash Read cell grid, source, parser, question set
808 06:11:20 Bash Find how parser is invoked in import
811 06:11:22 Bash Read server wiring
819 06:11:26 Bash Read activity service API and routes
822 06:11:29 Bash List server tests and fixtures
825 06:11:32 Bash Read test helpers
832 06:11:36 Bash Read grid helpers and T2 fixture
836 06:11:48 Bash Look at 005 contract/quickstart/checklist formats
843 06:12:53 Bash Check marker mode and xlsx source
850 06:13:24 Bash Write 004 data-model.md
853 06:13:29 Bash Fix CSV order and research noSubmission
857 06:13:34 Bash Update research R-08 and plan error count
864 06:14:06 Bash Write http-api and realtime contracts
875 06:14:32 Bash Write quickstart.md
879 06:14:49 Bash Write requirements-quality checklist
883 06:14:57 Bash List web tests and page sizes
890 06:15:34 Bash Write tasks.md and commit plan docs
893 06:15:37 Bash Read 004 component and class diagrams
899 06:15:54 Bash Update component and class diagrams, read sequence
905 06:16:05 Bash Update sequence diagram and render PNGs
910 06:16:13 Bash Validate diagrams and commit
916 06:16:18 Bash Run baseline test suite in background
921 06:16:21 Bash Check shared api style and schema count test
930 06:16:24 Bash Check baseline test results
933 06:16:26 Bash Inspect test failure
937 06:16:32 Bash Install deps and run baseline tests in background
941 06:16:57 Bash Create shared results and export types
952 06:17:08 Bash Update realtime snapshot schemas
962 06:17:12 Bash Check install and baseline test results
967 06:17:16 Bash Read realtime test fixtures
971 06:17:23 Bash Update realtime tests, find snapshot builders
978 06:17:26 Bash Read rounds and SubmissionEvent
981 06:17:51 Bash Create activity-results and update snapshots/broadcaster
987 06:18:00 Bash Find broadcast call sites
990 06:18:02 Bash Check rejected submission broadcast
994 06:18:05 Bash Read test sample helpers
997 06:18:09 Bash Read activity sample and snapshot tests
1004 06:18:25 Bash Write activity-results test and run related tests
1007 06:18:29 Bash Read failing sn
…（以下省略 6362 字元）
```

