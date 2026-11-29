# 001 Guided Notes 匯入 人工測試

> 由**非負責人**組員依 [quickstart.md](../../specs/001-guided-notes-import/quickstart.md) 實際操作，填寫「實際結果」「通過」「截圖」。
> 截圖放在 `docs/manual-tests/img/001/`，檔名使用項目編號。E4-4 `.xlsx` 上傳／下載延期；fixture 僅供本機自動測試，不在匯入頁上傳。

- 測試人：Claude（以 Playwright 操作 Chromium 執行並截圖，**不是人工測試**；只做了不需要 Google 的第 9 項，其餘項目由組員以自己的服務帳號測試後填寫）
- 組員抽查：
- 日期：2026-11-29
- 版本（commit）：`1dcd986`（004-results-export，包含 001；程式與 `12b046e` 相同）
- 測試資料：T1～T6；請使用各 fixture 對應的 Google 試算表副本

## 準備

1. `npm install`，再 `npm run build`。
2. 依[開發手冊](../team/SpecKit開發手冊.md) 3.4 設定 Google 服務帳號；金鑰檔放在 repo 以外，`.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS` 後啟動 `npm start`。
3. 將測試用 Google 試算表副本共享給服務帳號 email，瀏覽器開啟 http://127.0.0.1:3000/teacher/import ，先輸入老師 PIN（`.env` 的 `TEACHER_PIN`；沒有設定時使用終端機顯示的 PIN）。系統重新啟動後要重新輸入。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R2、Q1～Q6 | 匯入 T1-single 的 Google 試算表副本 | 表頭第 4 列；6 題全部單題，作答格 G5、G7、G9、G11、G13、G15；沒有警告 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 2 | E1、Q6、Q7 | 匯入 T2-group 副本 | 4 題（單題 2、題組 2）；題組作答格 H5、H6、H8、H9，標籤格 G5、G6、G8、G9；單題 G11、G13 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 3 | Q1、Q2 | 匯入 T3-shifted 副本 | 表頭第 2 列；作答格 I3、I4、I6、I7、H9、H11 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 4 | Q3、Q4 | 匯入 T4-large 副本 | 12 題、15 個作答格；題號正規化為 1～12，題組座標與 fixture README 相同 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 5 | Q10 | 匯入 T5-errors-no-header 副本 | 顯示「找不到表頭」及需要「題號」「作答」關鍵字；不可建立題目集 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 6 | Q10 | 匯入 T5-errors-duplicate 副本 | 顯示第 3 題重複，位置 B9、B11；不可建立題目集 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 7 | R2、Q9 | 預覽 T1 後按「取消」 | 顯示取消訊息，題目集清單沒有新增 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 8 | R2 | 匯入 T2 並建立題目集；重新啟動程式 | 清單仍有 T2 題目集，資料目錄只有對應 JSON（不保存 `.source.xlsx`） | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 9 | D9 | 未設定 Google 憑證時開啟匯入頁 | 說明 Google 匯入停用與設定方式；不提供 `.xlsx` 上傳；畫面與終端機不洩漏憑證內容 | 分別以三種設定啟動：沒有設定 `GOOGLE_APPLICATION_CREDENTIALS`、指到不存在的檔案、指到內容不是服務帳號金鑰的假檔案（內含辨識字串）。匯入頁依序顯示「尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，並重新啟動系統。」「找不到 Google 服務帳號的金鑰檔，目前無法從 Google 試算表匯入。請確認 .env 的 GOOGLE_APPLICATION_CREDENTIALS 是金鑰檔的完整路徑（金鑰檔要放在 repo 以外），重新啟動系統。」「設定的檔案不是 Google 服務帳號金鑰，目前無法從 Google 試算表匯入。請在 Google Cloud 主控台為服務帳號重新建立 JSON 金鑰，更新 GOOGLE_APPLICATION_CREDENTIALS 後重新啟動系統。」；三種情況都沒有檔案上傳欄位，也沒有試算表網址欄位；終端機顯示「Google 試算表匯入：停用（NO_CREDENTIALS／CREDENTIALS_FILE_MISSING／CREDENTIALS_INVALID）」；假金鑰檔的辨識字串在畫面與終端機輸出中都出現 0 次，老師 PIN 也沒有出現在終端機 | ✅ | [09-google-disabled-none.png](img/001/09-google-disabled-none.png)、[09-google-disabled-missing.png](img/001/09-google-disabled-missing.png)、[09-google-disabled-invalid.png](img/001/09-google-disabled-invalid.png) |
| 10 | R2、SC-004 | 匯入 T1，檢視預覽並建立題目集 | 結果符合第 1 項，全程 2 分鐘內完成 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 11 | R2 | 匯入有兩個工作表的試算表，網址帶第二個工作表 gid | 預選第二個工作表；切換第一個工作表後預覽更新 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 12 | Q10、D9 | 匯入未共享給服務帳號的試算表 | 顯示無法存取，並指出需共享的服務帳號 email | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 13 | R2、SC-006 | 匯入前後檢視 Google 試算表版本記錄 | 匯入沒有修改來源試算表 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 14 | Q8 | T6-marker 副本中標記作答格為 `{{答}}` 後匯入 | 顯示標記模式；4 題及 6 個作答格的位置、題型、標籤與 T2 相同 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 15 | Q8、Q9 | 從 T6 刪除一個題目的標記後匯入 | 該題不匯入並顯示沒有作答標記的警告 | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 16 | SC-003 | 匯入 100 題試算表 | 從按下「讀取」到看到預覽不超過 3 秒（Google 服務正常時） | 未測：需要 Google 服務帳號與 T1～T6 的 Google 試算表副本 | | |
| 17 | SC-005 | 回顧第 5、6、12 項錯誤訊息 | 每則訊息都說明原因與下一步 | 未測：要先完成第 5、6、12 項（需要 Google 服務帳號） | | |

## 發現的問題

- Claude 只能執行第 9 項（不需要 Google），三種設定都通過，沒有發現程式問題。
- 其餘 16 項都要用真的 Google 服務帳號讀取試算表副本，金鑰只放在負責人的電腦，請組員以自己的服務帳號測試後填寫。
- 第 1～6、14、15 項的解析結果已由本機 fixture 的自動測試確認（`server/tests/unit/guided-notes/fixtures-expected.test.ts`、`parser-checks.test.ts`、`server/tests/integration/guided-notes-fixtures.test.ts`），人工測試要確認的是經過 Google 讀取後結果相同。


# 00N <子功能名稱> 人工測試

- 測試人：吳鴻銘
- 日期：2026-11-29
- 版本（commit）：557be19
- 測試資料：T1／T2／T3／T4／T5*2／T6

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R2、Q1～Q6 | 匯入 T1-single 的 Google 試算表副本 | 表頭第 4 列；6 題全部單題，作答格 G5、G7、G9、G11、G13、G15；沒有警告 | 同預期結果 |✅| T1.jpg|
| 2 | E1、Q6、Q7 | 匯入 T2-group 副本 | 4 題（單題 2、題組 2）；題組作答格 H5、H6、H8、H9，標籤格 G5、G6、G8、G9；單題 G11、G13 | 同預期結果 |✅|T2_1.jpg, T2_2.jpg |
| 3 | Q1、Q2 | 匯入 T3-shifted 副本 | 表頭第 2 列；作答格 I3、I4、I6、I7、H9、H11 | 同預期結果 |✅|T3_1.jpg, T3_2.jpg|
| 4 | Q3、Q4 | 匯入 T4-large 副本 | 12 題、15 個作答格；題號正規化為 1～12，題組座標與 fixture README 相同 | 同預期結果 |✅|T4_1.jpg |
| 5 | Q10 | 匯入 T5-errors-no-header 副本 | 顯示「找不到表頭」及需要「題號」「作答」關鍵字；不可建立題目集 | 同預期結果|✅|T5_no_head.jpg|
| 6 | Q10 | 匯入 T5-errors-duplicate 副本 | 顯示第 3 題重複，位置 B9、B11；不可建立題目集 | 同預期結果|✅|T5_dup.jpg|
| 14 | Q8 | T6-marker 副本中標記作答格為 `{{答}}` 後匯入 | 顯示標記模式；4 題及 6 個作答格的位置、題型、標籤與 T2 相同 |同預期結果|✅|T6_1.jpg|
| 15 | Q8、Q9 | 從 T6 刪除一個題目的標記後匯入 | 該題不匯入並顯示沒有作答標記的警告 | 該題不匯入但沒有作答標記的警告|❌| T6_2.jpg|


## 發現的問題
- 15