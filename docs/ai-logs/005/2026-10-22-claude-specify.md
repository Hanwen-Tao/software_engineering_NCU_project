# 005 公平機制：specify（Claude 替搭檔 B 起草，2026-10-22）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：本次 specify 的提示詞是 `docs/team/SpecKit提示詞草稿.md` 第 12 節，使用者在專案討論區說「我們現在還沒有時間去寄信和開會，請先繼續開發」後執行（該訊息的轉達紀錄在 `docs/ai-logs/003/2026-10-22-claude-specify.md` 開頭）。

### 執行指令：Create 005-fair-ranking branch from 000-constitution　2026-10-22 10:09:37

```bash
git checkout -q 000-constitution && GIT_BRANCH_NAME=005-fair-ranking pwsh -NoProfile -File .specify/extensions/git/scripts/powershell/create-new-feature-branch.ps1 -Json -ShortName fair-ranking "建立子功能「005 公平機制」" 2>&1 | grep -v JAVA_TOOL; git branch --show-current; mkdir -p specs/005-fair-ranking/checklists && echo '{"feature_directory": "specs/005-fair-ranking"}' > .specify/feature.json
```

結果：
```
{"BRANCH_NAME":"005-fair-ranking","FEATURE_NUM":"005"}
005-fair-ranking
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/spec.md`　2026-10-22 10:10:29

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/spec.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Write 005 diagrams and render PNGs　2026-10-22 10:10:53

```bash
cat > diagrams/005-fairness-component.puml <<'EOF'
@startuml 005-fairness-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 005 公平機制：組件圖（邏輯組件）

actor "老師" as Teacher

package "老師畫面" {
  [建立活動／準備中控制\n（選擇排名規則）] as RulePicker
}

package "各頁面（002、004）" #EEF5FF {
  [老師矩陣、結果頁] as TeacherViews
  [學生結果畫面] as StudentViews
  [大螢幕] as ScreenViews
  [CSV] as Csv
}

package "伺服器" {
  [活動服務（002）\n保存規則選擇；只有準備中能改] as ActivityService
  [判定器（003）] as Judge
  interface "排名規則" as RankingRule
  [純速度規則（003）] as SpeedRule
  [均分上限規則\n（上限 = ⌈題數 ÷ 組數⌉）] as CapRule
  [上限計算] as CapCalc
  [事件紀錄（003）] as EventLog
}

database "本機資料\n（活動、規則、事件紀錄）" as LocalData

Teacher --> RulePicker
RulePicker --> ActivityService : 選擇規則
ActivityService --> LocalData
Judge --> ActivityService : 讀取本次規則
Judge --> RankingRule : 依規則計算
SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
CapRule --> CapCalc
Judge --> EventLog : 讀取被接受的提交
Judge --> TeacherViews : 原始順位、最終順位、說明
Judge --> StudentViews : 結束後才送
Judge --> ScreenViews : 結束後才送
Judge --> Csv

note right of CapRule
  依序號由小到大逐筆處理：
  題目還沒有成功組、而且該組還沒達上限 → 成功；
  已達上限 → 跳過，保留原始順位，由後面的組遞補（D7）。
end note

note bottom of Judge
  003 的提交、驗證、序號與事件紀錄都不修改；
  只新增一個排名規則實作（E3、D11）。
end note
@enduml
EOF
cat > diagrams/005-fairness-class.puml <<'EOF'
@startuml 005-fairness-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 005 公平機制：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF {
  排名規則選擇 : 純速度／均分上限
  +更改規則(老師)（只限準備中）
}

class "事件紀錄（003）\nEventLog" as EventLog #EEF5FF

interface "排名規則（003）\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題目, 組別) : 判定結果
}

class "純速度規則（003）\nSpeedRule" as SpeedRule #EEF5FF

class "均分上限規則\nCapRule" as CapRule {
  +上限(題數, 組數) : ⌈題數 ÷ 組數⌉
}

class "判定結果\nJudgeResult" as JudgeResult
class "題目判定\nQuestionResult" as QuestionResult {
  題號
  成功組（可能沒有）
  沒有成功組的原因
}

class "提交的排名結果\nSubmissionRanking" as SubmissionRanking {
  組別
  原始順位
  最終順位（被跳過時沒有）
  是否成功
  說明
}

class "跳過原因\nSkipReason" as SkipReason {
  組別
  已達上限的題數
  文字：「第 1 組已達上限 2 題」
}

class "遞補說明\nSubstitutionNote" as SubstitutionNote {
  被跳過的組
  文字：「遞補：第 1 組已達上限」
}

SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
Activity --> RankingRule : 本次採用
RankingRule ..> EventLog : 讀取
RankingRule ..> JudgeResult : 產生
JudgeResult "1" *-- "1..*" QuestionResult
QuestionResult "1" *-- "0..*" SubmissionRanking : 依原始順位排列
SubmissionRanking "1" o-- "0..1" SkipReason
SubmissionRanking "1" o-- "0..1" SubstitutionNote

note right of CapRule
  題組算一題；沒有人作答的題目也算在題數內。
  同一份事件紀錄 + 同一個規則 → 永遠相同的結果（D11）。
end note
@enduml
EOF
cat > diagrams/005-fairness-sequence.puml <<'EOF'
@startuml 005-fairness-sequence
skinparam defaultFontName "Microsoft JhengHei"
title 005 公平機制：時序圖（範例：4 題、2 組、上限 2）

participant "判定器（003）" as Judge
participant "事件紀錄" as Log
participant "均分上限規則" as Cap
participant "結果（004）" as Result

Judge -> Log : 依序號讀取被接受的提交
Log --> Judge : #1 第 1 組第 1 題、#2 第 2 組第 1 題、#3 第 1 組第 2 題、\n#4 第 2 組第 2 題、#5 第 1 組第 3 題、#6 第 2 組第 3 題、#7 第 2 組第 4 題
Judge -> Cap : 判定（題數 4、組數 2）
Cap -> Cap : 上限 = ⌈4 ÷ 2⌉ = 2

group 逐筆處理
  Cap -> Cap : #1 第 1 題沒有成功組、第 1 組 0 題 → 成功（第 1 組 1 題）
  Cap -> Cap : #2 第 1 題已有成功組 → 最終順位 2
  Cap -> Cap : #3 第 2 題沒有成功組、第 1 組 1 題 → 成功（第 1 組 2 題，達上限）
  Cap -> Cap : #4 第 2 題已有成功組 → 最終順位 2
  Cap -> Cap : #5 第 1 組已達上限 2 題 → 跳過\n（保留原始順位 1，記錄跳過原因）
  Cap -> Cap : #6 第 3 題沒有成功組、第 2 組 0 題 → 遞補成功\n（說明：遞補：第 1 組已達上限）
  Cap -> Cap : #7 第 4 題沒有成功組、第 2 組 1 題 → 成功（第 2 組 2 題）
end

Cap --> Judge : 每題成功組，以及每筆的原始順位、最終順位與說明
Judge --> Result : 結果頁與 CSV 顯示原始順位、最終順位、跳過原因

note over Judge, Cap
  純速度下同一份紀錄：第 1 組成功第 1、2、3 題，第 2 組成功第 4 題。
  均分上限：兩組各 2 題。
end note
@enduml
EOF
java -jar plantuml.jar -charset UTF-8 "./diagrams/005-*.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; ls diagrams/005-*
```

結果：
```
diagrams/005-fairness-class.png
diagrams/005-fairness-class.puml
diagrams/005-fairness-component.png
diagrams/005-fairness-component.puml
diagrams/005-fairness-sequence.png
diagrams/005-fairness-sequence.puml
```

### 其他 Claude 工作階段的附註　2026-10-22 10:10:54

The 004 items are now in baseline v0.6 on PR #7 (commit a2afa93):
      - Q12: text-only writes, the backup survives a restart, restore goes back to the values before the first export, and export needs the service account as Editor (import only Viewer).
      - E2: no formula execution in Excel, and send time shown in UTC+8 to the second.
      - E4-3: during 搶答中 the big screen doesn't show which groups submitted.
      
      Decision sheet row 2-14 records them. Traceability adds 004 to the D12 row (export backup). The handbook §3.4 and the TA email draft already say Editor, so nothing to change there.
      
      I won't duplicate your FR-002 card. When the user answers it, please relay the answer to me so I can add it to R8 for the OpenSpec group. PR #7 still merges cleanly with 000–004. When you start 005 and 006, send me anything that needs to go into the baseline, the same way you did here.

### 工具：Read　2026-10-22 10:10:58

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-sequence.png"
}
```

### 工具：Read　2026-10-22 10:10:59

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-class.png"
}
```

### 工具：Read　2026-10-22 10:10:59

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-component.png"
}
```

### 執行指令：Fix '#n' rendering in 005 sequence, check 003 for same issue　2026-10-22 10:11:05

```bash
sed -i -E 's/#([0-9]) /序號 \1：/g' diagrams/005-fairness-sequence.puml && grep -n "序號" diagrams/005-fairness-sequence.puml | head -3 && java -jar plantuml.jar -charset UTF-8 "./diagrams/005-fairness-sequence.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; grep -n "#[0-9]" diagrams/003-buzz-sequence.puml | head
```

結果：
```
10:Judge -> Log : 依序號讀取被接受的提交
11:Log --> Judge : 序號 1：第 1 組第 1 題、序號 2：第 2 組第 1 題、序號 3：第 1 組第 2 題、\n序號 4：第 2 組第 2 題、序號 5：第 1 組第 3 題、序號 6：第 2 組第 3 題、序號 7：第 2 組第 4 題
16:  Cap -> Cap : 序號 1：第 1 題沒有成功組、第 1 組 0 題 → 成功（第 1 組 1 題）
grep: diagrams/003-buzz-sequence.puml: No such file or directory
```

### 工具：Read　2026-10-22 10:11:10

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-sequence.png"
}
```

