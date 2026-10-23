# Quickstart：驗證 002 活動與即時同步

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/002-activity-session.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> API 與事件見 [contracts/](./contracts/)，資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. Node.js 22.22 以上（`node -v`），已在 repo 根目錄執行過 `npm install`。
2. 設定老師 PIN（擇一）：
   - 在 `.env` 加上一行 `TEACHER_PIN=<自己決定的 PIN，4～32 個字元>`（`.env` 不會被提交）。
   - 不設定：每次啟動時終端機會顯示「老師 PIN（本次啟動產生）：xxxxxx」，這個 PIN 只在這次啟動有效。
3. 準備至少一個題目集（擇一）：
   - 用 001 的匯入頁面上傳 `tests/fixtures/guided-notes/T2-group.xlsx` 並建立題目集。
   - 001 的匯入功能還沒完成時：`node scripts/seed-question-set.mjs data`（把 T2 題目集放進 `data/question-sets/`）。
4. 啟動：`npm run dev`，瀏覽器開 <http://localhost:5173>。也可以 `npm run build` 後 `npm start`，開
   <http://localhost:3000>。
5. 依 D10 用多個**並排的視窗**模擬老師、各組與大螢幕；要讓同一個瀏覽器的分頁代表不同組時，用「開新分頁」再輸入網址，
   不要用「複製分頁」（複製分頁會連身分一起複製，research R-02）。

## 情境 A：老師 PIN（US1 情境 1、2；FR-001、FR-002）

1. 開 `/teacher`：只看到「輸入老師 PIN」，看不到任何老師功能。直接開 `/teacher/import` 也一樣。
2. 輸入錯誤的 PIN：顯示「PIN 不正確」，畫面不出現正確 PIN 的任何部分，仍停在輸入畫面。
3. 輸入正確的 PIN：進入老師首頁。重新整理：不必再輸入。另開一個新分頁開 `/teacher`：要重新輸入（身分只屬於分頁）。

自動測試：`server/tests/integration/teacher-auth-api.test.ts`、`web/tests/teacher-gate.test.tsx`。

## 情境 B：建立活動（US1 情境 3～5；FR-005～FR-011）

1. 老師首頁 →「活動」→「建立活動」：題目集清單可以選擇；活動名稱預設為題目集名稱；預設 4 組「第 1 組」～「第 4 組」。
2. 把第 3 組改成「第 1 組」再建立：被拒絕，訊息指出第 3 組和第 1 組重複。把一組改成空白：訊息指出是哪一組空白。
3. 刪到只剩 1 組（或增加到 11 組）：被拒絕，說明組數要在 2～10 組之間。
4. 恢復預設後建立：進入控制頁，以大字顯示 6 個字元的活動代碼（沒有 0、O、1、I、L），4 個組別線上人數都是 0，階段「準備中」。
5. 回到活動清單：新活動排在最前面，顯示名稱、代碼、階段與建立時間。

自動測試：`server/tests/unit/activities/group-rules.test.ts`、`activity-code.test.ts`、
`server/tests/integration/activities-api.test.ts`。

## 情境 C：學生加入（US2；FR-012～FR-017）

1. 開 4 個學生頁面 `/student`，輸入代碼（試著輸入小寫、前後加空白），分別選第 1～4 組：每頁顯示活動名稱、自己的組別與
   「等待老師開始」，沒有任何老師按鈕。
2. 老師控制頁：每組線上人數變成 1。第 5 個學生頁面也加入第 1 組：第 1 組變成 2。
3. 輸入不存在的代碼：顯示「找不到這個活動代碼」，可以重新輸入。
4. 第 2 組的頁面按「離開活動」：回到輸入代碼畫面，老師畫面第 2 組的線上人數減 1。

自動測試：`server/tests/integration/realtime-sync.test.ts`（線上人數）、`web/tests/student-page.test.tsx`。

## 情境 D：階段切換與同步（US3；FR-018～FR-024；SC-001）

準備：老師 1 頁、第 1 組 2 頁、第 2 組 2 頁，共 5 頁；另開第二個老師分頁（輸入 PIN）進入同一個活動。

1. 老師按「開始」：先出現確認對話方塊，說明切換後不能復原，焦點在「取消」；按 Esc 或「取消」不切換。按「確定」後 5 頁
   （加上第二個老師分頁）都在 1 秒內顯示「搶答中」，學生頁出現本回合的題號列表（T2：第 1～4 題，題組標示小題數），
   老師頁的「階段紀錄」出現切換時間（台北時間）。
2. 第二個老師分頁的「開始」已經不能按，只有「結束」可以按，兩個老師分頁顯示相同的階段。兩個分頁幾乎同時按下「開始」時，
   只有一個成功，另一個顯示活動已經在「搶答中」（自動測試：`realtime-sync.test.ts`）。
3. 老師按「結束」並確認：所有頁面在 1 秒內顯示「已結束」，學生頁自動切換到「搶答已結束」，老師頁兩個按鈕都不能按。
4. 已結束的活動送出「開始」（例如從還沒更新的分頁）：伺服器拒絕，說明「活動已結束，不能重新開始」
   （自動測試：`phase-rules.test.ts`、`activity-service-phase.test.ts`）。
5. 新建一個活動：「準備中」時「結束」不能按；直接送出結束時伺服器拒絕，說明要先開始搶答（自動測試：`realtime-auth.test.ts`）。

自動測試：`server/tests/unit/activities/phase-rules.test.ts`、`server/tests/integration/realtime-sync.test.ts`、
`realtime-auth.test.ts`（學生與大螢幕送出切換被拒絕，SC-004）、`realtime-scale.test.ts`（10 組 50 個學生頁面，SC-002）。

## 情境 E：學生只收到自己組別的資料（FR-027；SC-005）

人工無法完整檢查，以自動測試為準：`server/tests/integration/realtime-filtering.test.ts` 記錄每個學生連線收到的全部內容，
確認沒有其他組別的資料。人工抽查：在第 1 組的頁面開開發者工具 → Network → WS，選取 `/socket.io` 連線看 Messages，
`student:snapshot` 的 `myGroup` 只有第 1 組，也沒有題目敘述。

## 情境 F：重新整理、中途加入、斷線重連（US4 情境 1～4；FR-025、FR-026；SC-003、SC-007）

1. 活動在「搶答中」時開一個新學生頁面加入：直接看到「搶答中」與題號列表。
2. 第 3 組的頁面重新整理 10 次：每次都回到第 3 組與目前階段（SC-003）。
3. 第 1 組的頁面開開發者工具 → Network → 把 Throttling 設成 Offline：頁面上方出現「連線中斷，正在重新連線」。
   這時老師按「結束」。把 Offline 改回 No throttling：3 秒內頁面自動顯示「已結束」，仍是第 1 組，不需要任何操作（SC-007）。
   所有頁面都連到同一台電腦，關掉 Wi-Fi 不會中斷連線；有些 Chrome 版本的 Offline 也不會切斷已建立的 WebSocket，
   這時提示不會出現，改用情境 G（停止伺服器）驗證中斷提示與自動恢復，並在人工測試紀錄註明。

自動測試：`server/tests/integration/realtime-reconnect.test.ts`、`e2e/activity-session.spec.ts`。

## 情境 G：伺服器重新啟動（US4 情境 5、6；FR-022；SC-008）

1. 準備三個活動：一個「準備中」、一個「搶答中」（第 2 組有學生頁面開著）、一個「已結束」；大螢幕開著「搶答中」的活動。
2. 在執行 `npm run dev` 的終端機按 Ctrl+C 停止，所有頁面出現「連線中斷，正在重新連線」。
3. 再執行 `npm run dev`：10 秒內學生頁自動回到「搶答中」與第 2 組，大螢幕也恢復，不需要重新輸入代碼或選組。
4. 老師頁面回到「輸入老師 PIN」（沒有設定 `TEACHER_PIN` 時，使用終端機顯示的新 PIN）；輸入後活動清單仍有三個活動，
   代碼、組別、階段都和重新啟動前相同。
5. 檢查 `data/activities/`：每個活動一個 `.json` 檔；來源是 .xlsx 的活動另有 `.source.xlsx`。

自動測試：`server/tests/integration/restart-recovery.test.ts`。

## 情境 H：大螢幕（US5；FR-028、FR-029）

1. 開 `/screen` 輸入代碼：網址變成 `/screen/<代碼>`，以大字顯示活動名稱、代碼、目前階段與組別清單，沒有任何按鈕與答案。
   「準備中」時另外顯示學生的加入方式：以區網位址開啟時顯示學生要開的網址，以 localhost 開啟時請學生開啟老師提供的網址。
2. 老師切換階段：大螢幕在 1 秒內更新。重新整理大螢幕：不必再輸入代碼。

自動測試：`server/tests/integration/realtime-sync.test.ts`、`e2e/activity-session.spec.ts`。

## 自動測試指令

```powershell
npm run typecheck
npm test                                   # 單元、整合、元件測試
npx vitest run server/tests/integration/restart-recovery.test.ts   # 只跑一個檔案
npm run test:e2e                           # 端對端測試（自動放入 T2 題目集、隨機產生老師 PIN）
npm run check:secrets                      # 提交前檢查機敏資料
```

## 驗收對照

| 成功標準 | 驗證方式 |
|---|---|
| SC-001 5 個頁面 1 秒內更新 | 情境 D、`realtime-sync.test.ts` |
| SC-002 10 組 50 個學生頁面 1 秒內更新 | `realtime-scale.test.ts` |
| SC-003 多分頁重新整理 10 次都正確 | 情境 F、`e2e/activity-session.spec.ts` |
| SC-004 非老師的切換 100% 被拒絕 | `realtime-auth.test.ts`、`teacher-auth-api.test.ts` |
| SC-005 學生收到其他組別的資料 0 次 | 情境 E、`realtime-filtering.test.ts` |
| SC-006 學生 30 秒內看到等待畫面、老師 1 分鐘內取得代碼 | 情境 B、C 計時 |
| SC-007 網路恢復後 3 秒內正確 | 情境 F、`realtime-reconnect.test.ts` |
| SC-008 重新啟動前後相同，10 秒內恢復 | 情境 G、`restart-recovery.test.ts` |
