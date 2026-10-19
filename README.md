# 午餐小投票

一個以 Python Flask 提供服務、HTML/CSS 呈現頁面的簡易午餐投票器。投票與自訂選項只保存在單一服務程序記憶體；重新啟動服務會回到初始狀態。

## 環境需求

- Python 3.10 或更新版本
- 單一服務程序（不支援多 worker 間同步）

## 安裝與啟動

在 Windows PowerShell 開啟專案目錄並執行：

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

若 Python 發行環境沒有 `ensurepip`，可用系統的 pip 建立虛擬環境並安裝依賴：

```powershell
py -m venv --without-pip .venv
py -m pip --python .venv install -r requirements.txt
```

服務啟動後開啟 <http://127.0.0.1:5000/>。此啟動方式使用 Flask 的單程序、多執行緒伺服器；部署時請維持單一 worker，以符合記憶體狀態及 SSE 廣播的範圍。

## 使用方式

- 在「便當」、「麵」、「沙拉」或後續新增的選項中單選並送出投票。
- 同一瀏覽器的 Cookie 預設有效一年；重送相同選項不會增加票數，改選會移動該瀏覽器的有效票。
- 所有人都能新增選項。名稱會去除前後空白；空白或忽略英文字母大小寫後重複的名稱會被拒絕。
- 其他已開啟頁面會透過 SSE 即時更新選項與票數。介面不顯示百分比，也不提供刪除或改名。
- 停止或重啟服務會清除所有投票及新增選項，並恢復三個初始選項與零票。

## 執行測試

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
