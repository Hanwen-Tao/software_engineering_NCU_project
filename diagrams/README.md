# 圖表（Diagram First）

依憲章「PlantUML 設計優先」原則，每個子功能在 `/speckit-specify` 階段於此目錄產生三張圖：組件圖、類別圖、時序圖。

- 檔名：`<子功能編號>-<簡稱>-component.puml`、`-class.puml`、`-sequence.puml`（例如 `001-import-class.puml`）
- 產生 PNG：在儲存庫根目錄執行 `java -jar plantuml.jar "./diagrams/*.puml"`，PNG 會輸出在同一個目錄
- `.puml` 一律使用 UTF-8，並加上 `skinparam defaultFontName "Microsoft JhengHei"`，中文才不會變成方塊
- PNG 中文若出現亂碼，改用 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"`
- 組件圖、類別圖若出現 Graphviz 錯誤，在 `@startuml` 下一行加上 `!pragma layout smetana`
- `.puml` 與 `.png` 都要提交；程式與圖不一致時，先改 `.puml` 再重新產生 PNG
