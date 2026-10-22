# 006 判錯遞補與倒數計時：specify（2026-10-22）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：本次 specify 的提示詞是 `docs/team/SpecKit提示詞草稿.md` 第 13 節，使用者在專案討論區說「我們現在還沒有時間去寄信和開會，請先繼續開發」後執行（該訊息的轉達紀錄在 `docs/ai-logs/003/2026-10-22-claude-specify.md` 開頭）。兩個待澄清問題以決策卡片詢問使用者，卡片內容見下方的工具呼叫。

### 執行指令：Create 006-judging-timer branch from 000-constitution　2026-10-22 10:12:40

```bash
git checkout -q 000-constitution && GIT_BRANCH_NAME=006-judging-timer pwsh -NoProfile -File .specify/extensions/git/scripts/powershell/create-new-feature-branch.ps1 -Json -ShortName judging-timer "建立子功能「006 判錯遞補與倒數計時」" 2>&1 | grep -v JAVA_TOOL; git branch --show-current; mkdir -p specs/006-judging-timer/checklists && echo '{"feature_directory": "specs/006-judging-timer"}' > .specify/feature.json
```

結果：
```
{"BRANCH_NAME":"006-judging-timer","FEATURE_NUM":"006"}
006-judging-timer
```

### Write：`/home/claude/software_engineering_ncu_project/specs/006-judging-timer/spec.md`　2026-10-22 10:13:39

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/006-judging-timer/spec.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Write 006 diagrams and render PNGs　2026-10-22 10:14:02

```bash
cat > diagrams/006-judge-component.puml <<'EOF'
@startuml 006-judge-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 006 判錯遞補與倒數計時：組件圖（邏輯組件）

actor "老師" as Teacher

package "老師畫面" {
  [結果頁\n（判錯、取消判錯、重新匯出提醒）] as ResultPage
  [開始確認對話框\n（不限時／設定時限）] as StartDialog
}

package "各頁面（002、004）" #EEF5FF {
  [老師、學生、大螢幕\n倒數與結果] as Views
}

package "伺服器" {
  [判錯服務\n（只限已結束、只限老師）] as JudgeService
  [計時器\n（結束時間點、自動結束）] as Timer
  [時鐘（002）\n伺服器時間] as Clock
  [活動服務與階段規則（002）] as ActivityService
  [提交管線（003）\n晚於結束時間點的拒收] as Pipeline
  [判定器（003）] as Judge
  interface "排名規則（003、005）" as RankingRule
  [事件紀錄（003）\n提交、判錯、取消判錯] as EventLog
  [匯出紀錄（004）] as ExportRecord
  [即時通道與快照（002）] as Channel
}

database "本機資料\n（活動、計時設定、事件紀錄）" as LocalData

Teacher --> ResultPage
Teacher --> StartDialog

ResultPage --> JudgeService : 判錯、取消判錯
JudgeService --> ActivityService : 是否已結束
JudgeService --> EventLog : 附加判錯紀錄
JudgeService --> Judge : 重新計算該活動結果
Judge --> EventLog : 讀取提交與判錯
Judge --> RankingRule : 排除被判錯的提交後\n依規則找下一個符合資格的組
JudgeService --> ExportRecord : 是否已匯出過
JudgeService --> Channel : 新結果
Channel --> Views

StartDialog --> ActivityService : 開始（時限）
ActivityService --> Timer : 設定結束時間點
Timer --> Clock
Timer --> ActivityService : 到點自動結束
Pipeline --> Timer : 收到時間是否晚於結束時間點
Timer --> Channel : 結束時間點與伺服器時間
EventLog --> LocalData
Timer --> LocalData

note right of Timer
  剩餘時間 = 結束時間點 − 伺服器目前時間；
  頁面不用自己的時鐘決定（憲章原則三）。
  重新啟動後依原本的結束時間點繼續（D12）。
end note
@enduml
EOF
cat > diagrams/006-judge-class.puml <<'EOF'
@startuml 006-judge-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 006 判錯遞補與倒數計時：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF {
  目前階段
}

class "事件紀錄（003）\nEventLog" as EventLog #EEF5FF
class "提交（003）\nSubmission" as Submission #EEF5FF

class "判錯紀錄\nJudgmentEvent" as Judgment {
  題號
  組別
  動作 : 判錯／取消判錯
  伺服器時間
  老師頁面
}

class "判錯狀態\nJudgmentState" as JudgmentState {
  題號
  組別
  被判錯 : 是／否
}

interface "排名規則（003、005）\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題目, 組別) : 判定結果
}

class "計時設定\nTimerSetting" as TimerSetting {
  時限（不限時時為空）
  開始時間（伺服器時間）
  結束時間點（伺服器時間）
  +剩餘時間(伺服器目前時間)
}

class "自動結束\nAutoEnd" as AutoEnd {
  原因 : 時間到
  時間 = 結束時間點
}

Activity "1" *-- "1" EventLog
EventLog "1" o-- "0..*" Submission
EventLog "1" o-- "0..*" Judgment
Judgment --> "1" Submission : 某組某題被接受的提交
Judgment ..> JudgmentState : 依序計算
RankingRule ..> JudgmentState : 被判錯的提交沒有成功資格
Activity "1" *-- "0..1" TimerSetting
TimerSetting ..> AutoEnd : 到達結束時間點時產生
AutoEnd ..> Activity : 切換到已結束

note right of Judgment
  只增不改（D11）；取消判錯也是一筆新紀錄。
  結果 = 排名規則（提交 + 判錯狀態），不另外保存。
end note

note bottom of TimerSetting
  只在「開始」時設定；
  晚於或等於結束時間點收到的提交一律拒收（E4-2）。
end note
@enduml
EOF
cat > diagrams/006-judge-sequence.puml <<'EOF'
@startuml 006-judge-sequence
skinparam defaultFontName "Microsoft JhengHei"
title 006 判錯遞補與倒數計時：時序圖

actor "老師" as Teacher
participant "老師畫面" as UI
participant "判錯服務" as JudgeService
participant "事件紀錄" as Log
participant "判定器\n（本次排名規則）" as Judge
participant "計時器" as Timer
participant "活動服務\n（階段）" as Activity
participant "即時通道" as Channel
participant "學生與大螢幕" as Others

== 判錯遞補（已結束後） ==
Teacher -> UI : 第 1 題第 2 組按「判錯」並確認
UI -> JudgeService : 判錯（第 1 題、第 2 組）
JudgeService -> Activity : 是否已結束、是否為老師
Activity --> JudgeService : 是
JudgeService -> Log : 附加判錯紀錄
JudgeService -> Judge : 重新計算
Judge -> Log : 讀取提交與判錯
Judge --> JudgeService : 第 1 題：第 2 組判錯，第 1 組遞補成功
JudgeService -> Channel : 新結果
par 1 秒內送達
  Channel -> UI : 結果更新（第 2 組標示「判錯」）
  Channel -> Others : 結果更新
end
JudgeService --> UI : 已匯出過 → 提醒「結果已變更，請重新匯出」

== 倒數歸零自動結束 ==
Teacher -> UI : 按「開始」，設定時限 1 分鐘
UI -> Activity : 開始（時限 1 分鐘）
Activity -> Timer : 結束時間點 = 開始時間 + 1 分鐘
Activity -> Channel : 搶答中、結束時間點、伺服器時間
Channel -> Others : 顯示倒數（依伺服器時間計算）
...1 分鐘後...
Timer -> Timer : 到達結束時間點
Timer -> Activity : 自動結束（時間到）
Activity -> Channel : 已結束
par 1 秒內送達
  Channel -> UI : 已結束，顯示結果
  Channel -> Others : 已結束，切換到結果畫面
end
Others -> Channel : 晚到的提交
Channel -> Activity : 提交（收到時間晚於結束時間點）
Activity --> Others : 拒收：時間到，搶答已結束
@enduml
EOF
java -jar plantuml.jar -charset UTF-8 "./diagrams/006-*.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; ls diagrams/006-*
```

結果：
```
diagrams/006-judge-class.png
diagrams/006-judge-class.puml
diagrams/006-judge-component.png
diagrams/006-judge-component.puml
diagrams/006-judge-sequence.png
diagrams/006-judge-sequence.puml
```

### 其他 Claude 工作階段的附註　2026-10-22 10:13:39

All four 005 definitions are now in baseline v0.6 on PR #7 (commit 695787d), under E3 and D7.
      
      The one I'd call out is sequence-order processing. It changes outcomes, so the OpenSpec group has to match it exactly, and I made it explicit in D7: process accepted submissions one at a time in sequence order across all questions, not question by question. Decision sheet row 2-15 has the example. Take 2 questions, 2 groups, cap 1, and this order: G1 sends Q2, then G1 sends Q1, then G2 sends Q1. Processing in sequence order gives G1 Q2 and G2 Q1 as a fill-in. Processing question by question gives G1 Q1, and Q2 ends up with no success group. Consider adding that as an acceptance case in 005, next to your 5Q/2G and 3Q/3G ones.
      
      Also, D7 used to say 本次活動, and your FR-005 says 本回合. They're equivalent while there's one round, and D7 now says 活動的總題數. If you prefer 本回合 for the multi-round extension point, tell me.
      
      Go ahead and post the 006 cards yourself. Please relay the answers so the cap re-evaluation and the timer range go into E4-1 and E4-2. PR #7 merges cleanly with 000–005.

### 工具：Read　2026-10-22 10:14:09

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-sequence.png"
}
```

### 工具：Read　2026-10-22 10:14:09

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-component.png"
}
```

### 工具：Read　2026-10-22 10:14:10

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-class.png"
}
```

### 工具：mcp__hearthbot__request_decision　2026-10-22 10:14:22

```json
{
 "question": "均分上限下判错后，要不要重新计算其他题目？",
 "context": "这是 006「判错递补与倒数计时」（你负责）的第 1 个待澄清问题。均分上限：每组最多成功 ⌈题数÷组数⌉ 题，已达上限的组会被跳过。例子：第 1 组原本成功第 1、2 题（达上限 2），所以第 3 题被跳过、改由第 2 组递补。现在老师把第 1 组的第 1 题判错，第 1 组只剩 1 题成功。问题是：第 3 题要不要改回由第 1 组成功（第 2 组因此失去第 3 题）？",
 "options": [
  {
   "label": "只改被判错的那一题",
   "consequence": "其他题目的成功组不变；老师判一题，只有那一题的结果会变，课堂上容易解释。"
  },
  {
   "label": "从头重新计算全部题目",
   "consequence": "把判错的提交排除后重算整场活动；最符合均分精神，但判一题可能连带改变别题的成功组。"
  }
 ],
 "recommended": 0,
 "reason": "判错时全班都在看结果，只动被判的那一题最直观；已写回学习单的其他题也不会被牵动。"
}
```

結果：
```
{"message_id":"cmsg_017w17RAMkr1DG55bX76HCiFTnDwvRP3z2vEMUF3WxX5nZ","note":"Card posted in this thread. Keep working; end the turn with post_message or no_reply_needed as usual. The choice reaches you later as a wake. If the person answers in words instead of tapping, or the question stops mattering, close the card with close_decision (message_id below), naming the option you took."}
```

### 工具：mcp__hearthbot__request_decision　2026-10-22 10:14:26

```json
{
 "question": "倒数计时的时限范围怎么设？抢答中能不能延长？",
 "context": "这是 006 的第 2 个待澄清问题。老师按「开始」时可以选「不限时」或设时限，归零后服务器自动结束。因为「已结束」不能回到「抢答中」，如果不能延长，时间一到就没办法再给学生多一点时间。",
 "options": [
  {
   "label": "1～30 分钟，可以延长",
   "consequence": "整分钟设定；抢答中老师可以按「延长 1 分钟」（可以按多次），所有画面同步更新倒数。"
  },
  {
   "label": "1～30 分钟，不能延长",
   "consequence": "整分钟设定；开始后时限固定，老师只能提前结束。实现最简单。"
  },
  {
   "label": "30 秒～60 分钟，可以延长",
   "consequence": "以 30 秒为单位设定，范围更大；抢答中可以延长。"
  }
 ],
 "recommended": 0,
 "reason": "时间到就无法重开，课堂上常需要「再给一分钟」；延长只是改服务器的结束时间点，多做的工作很少。"
}
```

結果：
```
{"message_id":"cmsg_017w17RAMkr1DG55bX76HCiFQRwSypYBDT6fc3x6D1Wo4N","note":"Card posted in this thread. Keep working; end the turn with post_message or no_reply_needed as usual. The choice reaches you later as a wake. If the person answers in words instead of tapping, or the question stops mattering, close the card with close_decision (message_id below), naming the option you took."}
```

