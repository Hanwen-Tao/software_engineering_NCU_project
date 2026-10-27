# 006 判錯遞補與倒數計時：clarify（2026-10-27）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：使用者（asdf243）於 2026-10-23 在決策卡片「倒數計時的時限範圍怎麼設？搶答中能不能延長？」選擇「30 秒～60 分鐘，可以延長」；2026-10-27 Claude 依 /speckit-clarify 把這個決定寫進 FR-012（引用共同需求基準 v0.6 E4-2），延長的方式寫成 FR-019（Claude 的讀法，待使用者確認），並修改三張圖、重新產生 PNG。FR-006 仍待使用者回答。

## Claude　2026-10-27 13:31:39

Now 006 clarify (FR-012).

### 執行指令：Switch to 006 branch and read spec　2026-10-27 13:31:40

```bash
git checkout -q 006-judging-timer && git pull -q origin 006-judging-timer 2>/dev/null; echo '{"feature_directory":"specs/006-judging-timer"}' > .specify/feature.json && cat specs/006-judging-timer/spec.md && grep -n "\[ \]\|Notes" -A0 specs/006-judging-timer/checklists/requirements.md
```

結果：
```
# Feature Specification: 判錯遞補與倒數計時

**Feature Branch**: `006-judging-timer`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "建立子功能「006 判錯遞補與倒數計時」，對應 docs/共同需求基準.md 的 E4-1、E4-2，並沿用 002 的階段同步、003 的事件紀錄與 005 的排名規則。系統沒有標準答案，「最快的組」不一定答對。老師在公布結果時，可以把某題成功組的答案判為錯誤，改由下一順位遞補。另外老師希望設定作答時限，時間到自動結束，不必一直盯著時間。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 13 節）

> 起草說明：006 是使用者（A）負責的子功能。路線圖原本排在 G4（11/13）之後，使用者在 2026-10-22 要求先繼續開發，所以提前執行 specify。
> 活動、階段、確認對話框、大螢幕沿用 002（PR #8）；提交、序號、事件紀錄、排名規則沿用 003（PR #9）；結果頁、CSV、匯出沿用 004（PR #10）；
> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 判錯遞補 (Priority: P1)

「已結束」後，老師在結果頁把某題的成功組判為錯誤，系統自動改由下一順位成為成功組，遞補時仍套用本次活動選定的排名規則（005）。
所有頁面在 1 秒內更新結果；被判錯的組在該題標示「判錯」。沒有下一順位時，該題沒有成功組（E4-1）。

**Why this priority**: 系統沒有標準答案，老師一定要能修正「最快但答錯」的情況，否則寫回學習單的會是錯的答案。

**Independent Test**: 用 T1 跑一次活動，讓第 1 題有 3 組送出；結束後把第 1 題的成功組判錯，確認成功組變成原本的第 2 名，
老師、學生、大螢幕頁面都在 1 秒內更新。

**Acceptance Scenarios**:

1. **Given** 第 1 題的順位是第 2 組、第 1 組、第 3 組（純速度），**When** 老師把第 1 題的第 2 組判錯並確認，**Then** 第 1 題的成功組變成第 1 組，
   第 2 組在第 1 題標示「判錯」，所有頁面在 1 秒內更新。
2. **Given** 承上，**When** 老師再把第 1 組判錯，**Then** 第 1 題的成功組變成第 3 組。
3. **Given** 第 4 題只有第 3 組送出，**When** 老師把第 3 組判錯，**Then** 第 4 題沒有成功組，說明「所有送出的組都被判錯」。
4. **Given** 規則為均分上限、第 1 題的下一順位第 1 組已達上限，**When** 老師把第 1 題的成功組判錯，**Then** 第 1 組被跳過，由再下一個
   還沒達上限的組遞補。
5. **Given** 活動還在「搶答中」，**When** 老師嘗試判錯，**Then** 系統不提供判錯，伺服器也拒絕，說明要先結束搶答。

---

### User Story 2 - 復原判錯 (Priority: P1)

老師可以取消判錯，結果回到判錯前的狀態
…（以下省略 5759 字元）
```

### 執行指令：Check 006 diagrams for timer wording　2026-10-27 13:31:56

```bash
ls diagrams | grep 006; grep -n "時限\|延長\|分鐘\|倒數\|FR-012" diagrams/006*.puml | head -30
```

結果：
```
006-judge-class.png
006-judge-class.puml
006-judge-component.png
006-judge-component.puml
006-judge-sequence.png
006-judge-sequence.puml
diagrams/006-judge-class.puml:4:title 006 判錯遞補與倒數計時：類別圖（領域概念）
diagrams/006-judge-class.puml:32:  時限（不限時時為空）
diagrams/006-judge-component.puml:4:title 006 判錯遞補與倒數計時：組件圖（邏輯組件）
diagrams/006-judge-component.puml:10:  [開始確認對話框\n（不限時／設定時限）] as StartDialog
diagrams/006-judge-component.puml:14:  [老師、學生、大螢幕\n倒數與結果] as Views
diagrams/006-judge-component.puml:45:StartDialog --> ActivityService : 開始（時限）
diagrams/006-judge-sequence.puml:3:title 006 判錯遞補與倒數計時：時序圖
diagrams/006-judge-sequence.puml:31:== 倒數歸零自動結束 ==
diagrams/006-judge-sequence.puml:32:Teacher -> UI : 按「開始」，設定時限 1 分鐘
diagrams/006-judge-sequence.puml:33:UI -> Activity : 開始（時限 1 分鐘）
diagrams/006-judge-sequence.puml:34:Activity -> Timer : 結束時間點 = 開始時間 + 1 分鐘
diagrams/006-judge-sequence.puml:36:Channel -> Others : 顯示倒數（依伺服器時間計算）
diagrams/006-judge-sequence.puml:37:...1 分鐘後...
```

### 執行指令：Read 006 class and component diagrams　2026-10-27 13:31:59

```bash
cat diagrams/006-judge-class.puml | sed -n 20,60p; echo ----; cat diagrams/006-judge-component.puml | sed -n 1,70p
```

結果：
```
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
----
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

d
…（以下省略 757 字元）
```

### 執行指令：Read 006 sequence diagram and class diagram head/tail　2026-10-27 13:32:03

```bash
cat diagrams/006-judge-sequence.puml; sed -n 1,19p diagrams/006-judge-class.puml; sed -n 60,80p diagrams/006-judge-class.puml
```

結果：
```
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
@startuml 006-judge-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 006 判錯遞補與倒數計時：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF {
  目前階段
}

class "事件紀錄（003）\nEventLog" as EventLog 
…（以下省略 188 字元）
```

### 執行指令：Write FR-012 clarification and FR-019 into 006 spec　2026-10-27 13:32:52

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('specs/006-judging-timer/spec.md')
s = p.read_text()
def rep(old, new):
    global s
    assert s.count(old) == 1, old[:50]
    s = s.replace(old, new)

rep("""> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。

## User Scenarios""", """> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。

## Clarifications

### Session 2026-10-27

第一題由使用者（asdf243）於 2026-10-23 在決策卡片上決定，共同需求基準 v0.6 的 E4-2 已同步寫明（PR #7）。
第二題（怎麼延長）基準沒有規定，是 Claude 採用的讀法，請使用者確認。FR-006（均分上限下判錯是否重新計算其他題目）
仍等使用者在決策卡片上回答。

- Q: 時限可以設定的範圍與單位，以及搶答中能否延長？（FR-012） → A: 時限以 30 秒為單位，可設 30 秒～60 分鐘；
  搶答中老師可以延長時限，所有頁面同步更新倒數。
- Q: 延長的方式？（FR-019） → A（Claude 的讀法）: 老師選擇要延長的時間（以 30 秒為單位、至少 30 秒），結束時間點往後移；
  可以延長多次，但延長後的總時限（開始時間到新的結束時間點）不超過 60 分鐘；不提供縮短（要提早結束就按「結束」）；
  「不限時」的活動不能在搶答中改成有時限。每次延長都與活動一起保存。

## User Scenarios""")

rep("""老師按「開始」時可以設定時限，也可以不限時。老師、學生、大螢幕都顯示同步的剩餘時間；歸零時由伺服器自動結束活動，
效果與老師按「結束」相同，之後的提交一律拒收（E4-2）。老師仍可以提前結束。""",
"""老師按「開始」時可以設定時限（30 秒～60 分鐘），也可以不限時。老師、學生、大螢幕都顯示同步的剩餘時間；倒數中老師可以延長時限；
歸零時由伺服器自動結束活動，效果與老師按「結束」相同，之後的提交一律拒收（E4-2）。老師仍可以提前結束。""")

rep("""1. **Given** 活動在「準備中」，**When** 老師按「開始」，**Then** 確認對話框中可以選「不限時」或輸入時限，預設為不限時。""",
"""1. **Given** 活動在「準備中」，**When** 老師按「開始」，**Then** 確認對話框中可以選「不限時」或設定時限（30 秒～60 分鐘，
   以 30 秒為單位），預設為不限時。""")

rep("""6. **Given** 選擇「不限時」，**When** 開始搶答，**Then** 所有頁面不顯示倒數，只能由老師按「結束」。
""", """6. **Given** 選擇「不限時」，**When** 開始搶答，**Then** 所有頁面不顯示倒數，只能由老師按「結束」，也不提供延長。
7. **Given** 倒數還剩 20 秒，**When** 老師延長 1 分鐘，**Then** 結束時間點往後移 1 分鐘，所有頁面在 1 秒內顯示約 1 分 20 秒。
8. **Given** 時限已延長到 59 分 30 秒，**When** 老師要再延長 1 分鐘，**Then** 伺服器拒絕並說明最多還能延長 30 秒，倒數不變。
""")

rep("""- 時限的可設定範圍與能否延長：見 FR-012 的待澄清事項。""",
"""- 時限短於 30 秒、長於 60 分鐘或不是 30 秒的倍數：不能開始，說明可設定的範圍；伺服器也拒絕。
- 延長後總時限會超過 60 分鐘：伺服器拒絕並說明最多還能延長多少；還能延長的時間不到 30 秒時，不提供延長。
- 延長與歸零幾乎同時：以伺服器收到的時間為準，已到達結束時間點就拒絕延長，活動照常結束。
- 兩個老師分頁幾乎同時延長：兩次都生效（依收到的順序各自往後移），兩個分頁最後顯示相同的結束時間點。""")

rep("""- **FR-012**（E4-2）：時限的設定範圍與能否在搶答中延長：[NEEDS CLARIFICATION: 時限可以設定的範圍與單位（例如 1～30 分鐘、整分鐘），
  以及搶答中能否延長時間？共同需求基準沒有規定]。""",
"""- **FR-012**（E4-2）：時限 MUST 以 30 秒為單位，可設定 30 秒～60 分鐘；伺服器 MUST 拒絕超出範圍或不是 30 秒倍數的時限，
  並說明可設定的範圍。搶答中延長時限見 FR-019。""")

rep("""伺服器 MUST 在開始時以伺服器時間記錄「結束時間點」＝開始時間＋時限；""",
"""伺服器 MUST 在開始時以伺服器時間記錄「結束時間點」＝開始時間＋時限（延長後為新的結束時間點，FR-019）；""")

rep("""- **FR-018**（D12）：時限設定、結束時間點與判錯紀錄 MUST 與活動一起保存；""",
"""- **FR-018**（D12）：時限設定、結束時間點、每次延長與判錯紀錄 MUST 與活動一起保存；""")

rep("""  重新啟動期間已經超過結束時間點的活動，MUST 直接是「已結束」，結束時間記為原本的結束時間點。
""", """  重新啟動期間已經超過結束時間點的活動，MUST 直接是「已結束」，結束時間記為原本的結束時間點。
- **FR-019**（E4-2）：倒數中（「搶答中」且還沒到達結束時間點），老師 MUST 能延長時限：選擇要延長的時間（以 30 秒為單位、
  至少 30 秒），伺服器把結束時間點往後移；可以延長多次，但延長後的總時限（開始時間到新的結束時間點）MUST NOT 超過 60 分鐘，
  超過時伺服器 MUST 拒絕並說明最多還能延長多少。伺服器收到延長要求時已到達結束時間點，MUST 拒絕並說明「時間到，搶答已結束」。
  延長後，老師、學生與大螢幕頁面 MUST 在 1 秒內顯示新的剩餘時間。只有老師可以延長；「不限時」的活動不提供延長；不提供縮短時限。
""")

rep("""- **計時設定**：活動的時限（或不限時）、開始時間與結束時間點，全部以伺服器時間記錄。""",
"""- **計時設定**：活動的時限（或不限時）、開始時間、結束時間點與每次延長（伺服器時間、延長多少、哪個老師頁面），全部以伺服器時間記錄。""")

rep("""- **SC-007**：老師第一次使用時，不需要說明就能在 10 秒內完成一題的判錯（找到該題、按判錯、確認）。""",
"""- **SC-007**：老師第一次使用時，不需要說明就能在 10 秒內完成一題的判錯（找到該題、按判錯、確認）。
- **SC-008**：倒數中延長 1 分鐘後，所有頁面在 1 秒內顯示新的剩餘時間，彼此相差不超過 1 秒；總時限會超過 60 分鐘的延長與
  不是 30 秒倍數的時限 100% 被伺服器拒絕（自動測試）。""")

rep("""- 時限在按「開始」時設定；建立活動或「準備中」時不另外預設。""",
"""- 時限在按「開始」時設定；建立活動或「準備中」時不另外預設。搶答中只能延長，不能縮短或取消時限。""")

rep("""- 本 spec 依共同需求基準 v0.5 的 E4-1、E4-2 撰寫；""",
"""- 本 spec 依共同需求基準 v0.5 的 E4-1、E4-2 撰寫；起草時補上的定義與 2026-10-23 的決定已寫進 v0.6（PR #7）；""")
p.write_text(s)
EOF
grep -n "NEEDS CLARIFICATION" specs/006-judging-timer/spec.md | cut -c1-80
```

結果：
```
141:- **FR-006**（E4-1、D7）：均分上限下，某組因判錯少了一題�
```

### 其他 Claude 工作階段的附註　2026-10-27 13:32:39

Two results from my side. Neither needs anything from you.
      
      1. Independent R9 black-box check on 003 (d184ba4): 17/17 pass. I ran the real server with npm start and a temp DATA_DIR, then connected my own socket.io-client script, which shares no code with yours. Setup was T2 import, 2 groups, two group-1 tabs, one group-2 tab and the screen.
         - Group 2 submitted twice. Both group-1 tabs and the screen got 0 events.
         - Reusing group 2's submissionId gets VALIDATION_ERROR and leaks nothing.
         - Group 1's ack and snapshots contain no position, seq or success keys. A fresh group-1 join only sees group 1's answers.
         - The student revision didn't move on group 2's submits (1 → 3 from start plus its own submit).
         - teacher:watch and change-phase from a student socket are refused. A submit after the end gets SUBMISSION_CLOSED.
         The script is in project files at 期末專題/工具/r9-probe.mjs if you want to reuse it for 004/006.
      
      2. On PR #7 I added docs/team/實作方法與心得.md as a draft for the submission form. It has a ~200-char 系統簡述 that goes into the README at freeze, the SpecKit method and Diagram First, test counts and the independent checks, and ten problems with their fixes. Per-person 心得 are left blank. I didn't touch the README status line, to avoid conflicts. PR #7 still merges cleanly with all branches, including the new 004 (cb732f3) and 005 (622fce6) heads.

### 執行指令：Update 006 diagrams for timer extension and regenerate PNGs　2026-10-27 13:33:06

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)

edit('diagrams/006-judge-class.puml', [
("""  時限（不限時時為空）
  開始時間（伺服器時間）
  結束時間點（伺服器時間）
  +剩餘時間(伺服器目前時間)
}""", """  時限（不限時時為空；30 秒～60 分鐘）
  開始時間（伺服器時間）
  結束時間點（伺服器時間）
  +剩餘時間(伺服器目前時間)
  +延長(秒數)
}

class "延長紀錄\\nTimerExtension" as Extension {
  延長多少（30 秒的倍數）
  伺服器時間
  老師頁面
}"""),
("""Activity "1" *-- "0..1" TimerSetting""", """Activity "1" *-- "0..1" TimerSetting
TimerSetting "1" *-- "0..*" Extension : 結束時間點往後移"""),
("""  只在「開始」時設定；
""", """  「開始」時設定，以 30 秒為單位；搶答中只能延長，
  延長後的總時限不超過 60 分鐘；
"""),
])

edit('diagrams/006-judge-component.puml', [
("""  [開始確認對話框\\n（不限時／設定時限）] as StartDialog""",
 """  [開始確認對話框\\n（不限時／30 秒～60 分鐘）] as StartDialog
  [倒數延長\\n（以 30 秒為單位）] as ExtendControl"""),
("""Teacher --> StartDialog
""", """Teacher --> StartDialog
Teacher --> ExtendControl
"""),
("""ActivityService --> Timer : 設定結束時間點
""", """ExtendControl --> ActivityService : 延長（只限搶答中、只限老師）
ActivityService --> Timer : 設定或往後移結束時間點\\n（總時限不超過 60 分鐘）
"""),
])

edit('diagrams/006-judge-sequence.puml', [
("""== 倒數歸零自動結束 ==""", """== 倒數、延長與歸零自動結束 =="""),
("""Channel -> Others : 顯示倒數（依伺服器時間計算）
...1 分鐘後...
Timer -> Timer : 到達結束時間點""", """Channel -> Others : 顯示倒數（依伺服器時間計算）
...剩 20 秒...
Teacher -> UI : 按「延長」，選擇 1 分鐘
UI -> Activity : 延長（1 分鐘）
Activity -> Timer : 總時限不超過 60 分鐘？
Timer --> Activity : 是，結束時間點往後移 1 分鐘
Activity -> Channel : 新的結束時間點、伺服器時間
par 1 秒內送達
  Channel -> UI : 倒數更新（約 1 分 20 秒）
  Channel -> Others : 倒數更新
end
...1 分 20 秒後...
Timer -> Timer : 到達新的結束時間點"""),
])
EOF
for f in class component sequence; do java -jar plantuml.jar -charset UTF-8 diagrams/006-judge-$f.puml 2>&1 | grep -v JAVA_TOOL; done; git status --short
```

結果：
```
M diagrams/006-judge-class.png
 M diagrams/006-judge-class.puml
 M diagrams/006-judge-component.png
 M diagrams/006-judge-component.puml
 M diagrams/006-judge-sequence.png
 M diagrams/006-judge-sequence.puml
 M specs/006-judging-timer/spec.md
?? .e2e-data/
?? playwright.local.config.ts
```

### 工具：Read　2026-10-27 13:33:12

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-class.png"
}
```

### 工具：Read　2026-10-27 13:33:13

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-component.png"
}
```

### 工具：Read　2026-10-27 13:33:13

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/006-judge-sequence.png"
}
```

### 執行指令：Read 006 checklist notes　2026-10-27 13:33:15

```bash
sed -n 30,60p specs/006-judging-timer/checklists/requirements.md
```

結果：
```
- [x] No implementation details leak into specification

## Notes

- 第一次驗證（2026-10-22，specify 後）：15/16 通過。未通過的是「No [NEEDS CLARIFICATION] markers remain」：
  依提示詞要求標成待澄清的兩項，由使用者在 `/speckit-clarify` 回答（已用決策卡片詢問）：
  - FR-006：均分上限下判錯後，是否重新計算其他題目。
  - FR-012：時限的設定範圍與能否延長。
- 每條功能需求都標了共同需求基準的來源編號（E4-1、E4-2、E4-3、E2、E3、D7、D11、D12、R3、R5、R11）。
- 提示詞的審查重點：判錯可復原且有紀錄（US2、FR-007、FR-008）；剩餘時間以伺服器為準（US4、FR-017）；兩個待澄清項目已列出。
- Items marked incomplete require spec updates before `/speckit-clarify` or `/speckit-plan`
```

### 執行指令：Commit and push 006 clarify　2026-10-27 13:33:25

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('specs/006-judging-timer/checklists/requirements.md')
s = p.read_text()
old = "  - FR-012：時限的設定範圍與能否延長。\n"
assert s.count(old) == 1
s = s.replace(old, old + """- 第二次驗證（2026-10-27，clarify 後）：仍是 15/16。FR-012 依使用者 10/23 在決策卡片上的選擇（基準 v0.6 E4-2）改寫：
  時限 30 秒～60 分鐘、以 30 秒為單位，搶答中可延長；延長的方式（每次以 30 秒為單位、總時限不超過 60 分鐘、不提供縮短、
  不限時不能改成有時限）是 Claude 的讀法，寫成新的 FR-019 與 SC-008，請使用者確認。三張圖已加上延長並重新產生 PNG。
  FR-006 仍等使用者回答，回答後再執行一次 `/speckit-clarify`。
""")
p.write_text(s)
EOF
git add diagrams/006-judge-* specs/006-judging-timer && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(006): clarify 時限 30 秒～60 分鐘、搶答中可延長（FR-012）

- FR-012：時限以 30 秒為單位，可設 30 秒～60 分鐘（使用者 10/23 決定，基準 v0.6 E4-2）。
- 新增 FR-019、SC-008：搶答中延長時限，每次以 30 秒為單位、總時限不超過 60 分鐘、
  不提供縮短、不限時不能改成有時限（Claude 的讀法，待使用者確認）。
- US3 情境、Edge Cases、FR-013、FR-018、計時設定與 Assumptions 同步修改。
- 三張圖加上延長並重新產生 PNG；FR-006 仍待使用者回答（檢查表 15/16）。

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 006-judging-timer 2>&1 | grep -v moved | grep -v "new location" ; git log --oneline -1; wc -l < /root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl
```

結果：
```
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
1d32878 docs(006): clarify 時限 30 秒～60 分鐘、搶答中可延長（FR-012）
13687
```

