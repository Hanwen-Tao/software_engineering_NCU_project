# 003 clarify：答案正規化只去掉前後空白

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：使用者在「平行開發規劃」討論串的決策卡片選擇「只去掉前後空白」（2026-10-22 11:21），該討論串的 Claude 已把規則寫進共同需求基準 v0.6 的 D3，並轉達到這裡（轉達內容記在 docs/ai-logs/000/2026-10-22-claude-constitution-amend.md 開頭）。本紀錄是 003 的 /speckit-clarify：把答案寫進 spec 的 Clarifications 與 FR-023，並同步邊界情況、Key Entities、Assumptions、類別圖與 checklist。

### 執行指令：Switch to 003 and locate the FR-023 clarification spots　2026-10-22 11:24:58

```bash
git checkout -q 003-buzzing && git pull -q origin 003-buzzing && echo '{"feature_directory": "specs/003-buzzing"}' > .specify/feature.json && grep -n "NEEDS CLARIFICATION\|正規化\|Clarifications\|前後空白\|D3\|v0.5\|v0.6\|Assumptions\|基準" specs/003-buzzing/spec.md | cut -c1-260; grep -n "\[ \]" specs/003-buzzing/checklists/requirements.md
```

結果：
```
9:**Input**: User description: "建立子功能「003 搶答作答與判定」，對應 docs/共同需求基準.md 的 R3（結束後拒收）、R4（搶答中的作答狀況）、R7、R9、R10、E1（題組一起送出）、D1、D3、D4、D8、D11（事件紀
21:（例如「（1）」），全部小題都填好才能一起送出（E1）。送出後該題鎖定，不能修改（D3）；同一組的其他成員在 1 秒內看到
44:同組兩人幾乎同時送出同一題時，只接受伺服器先收到的一筆，另一人看到「本組已送出」與被接受的答案（D3、D4）。
145:- 空白答案（只有空白字元也算）：拒收，提示「答案不能空白」；題組則指出是哪一個小題空白（D3）。
146:- 答案超過 200 字：拒收，訊息顯示目前字數與上限（D3）；題組每個小題各自計算。
159:- 答案的正規化規則（例如前後空白、全形半形、換行）：見 FR-023 的待澄清事項。
178:- **FR-006**（D3）：答案（題組為每個小題的答案）只有空白字元時 MUST 拒收；超過 200 字時 MUST 拒收，訊息顯示目前字數與上限；
182:- **FR-008**（D3、D4）：每組每題 MUST 只接受第一筆提交。同一組之後對同一題的提交 MUST 拒收，原因為「本組已送出」，
184:- **FR-009**（D3）：提交被接受後，該組該題 MUST 鎖定，不能修改或撤回。
221:**答案正規化**
223:- **FR-023**（D11）：答案在檢查空白與字數、保存與顯示之前，MUST 經過同一個「答案正規化」規則；事件紀錄同時保留原始答案。
224:  正規化規則：[NEEDS CLARIFICATION: 除了去除前後空白之外，是否還要統一全形半形、把連續空白合併成一個、把換行換成空白？
225:  共同需求基準只要求預留正規化函式（D11），沒有規定規則]。
229:依憲章原則一，功能需求必須有共同需求基準的來源編號。下列項目是憲章本身的規定，直接適用：
232:- **憲章原則七**：排名規則可替換、事件紀錄只增不改、答案正規化集中在一處，是預留給 005、006 與方案三的擴充點（D11）。
238:- **提交**：某組對某題的一次送出。屬性有序號、伺服器收到時間、活動、組別、題號、每個小題的答案（原始與正規化後）、
245:- **答案正規化規則**：把原始答案轉成保存與顯示用的答案的單一規則（D11）。
263:## Assumptions
265:- 本 spec 依共同需求基準 v0.5 的現行內容撰寫；大組會議決策單的 2-1（D1 整份開放）、2-2（D3 只收第一筆）、2-7（D8 預設只顯示題號）
271:- 學生頁面的輸入框用來輸入簡短的文字答案；答案的內容不做對錯判斷（標準答案比對不在方案二範圍，見共同需求基準第 6 節）。
16:- [ ] No [NEEDS CLARIFICATION] markers remain
```

### 執行指令：Read 003 spec header, assumptions and baseline D3 v0.6　2026-10-22 11:25:03

```bash
sed -n '1,20p;260,285p' specs/003-buzzing/spec.md; git show origin/claude/project-thread-4ums9v:docs/共同需求基準.md | grep -n "^| D3\|^| D11\|v0.6\|R9 " | cut -c1-400; git show origin/claude/project-thread-4ums9v:docs/共同需求基準.md | sed -n '/## 變更紀錄/,$p' | tail -8 | cut -c1-300
```

結果：
```
# Feature Specification: 搶答作答與判定

**Feature Branch**: `003-buzzing`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "建立子功能「003 搶答作答與判定」，對應 docs/共同需求基準.md 的 R3（結束後拒收）、R4（搶答中的作答狀況）、R7、R9、R10、E1（題組一起送出）、D1、D3、D4、D8、D11（事件紀錄、排名規則、答案正規化）。老師按「開始」後，所有題目同時開放（D1），各組可以按任意順序作答，每題最先送出的組成功。本子功能沿用 002 的活動、回合、組別與階段，負責學生作答、伺服器判定先後與成功組、老師即時看到作答狀況。公平規則的「均分上限」由 005 負責，本子功能先做「純速度」並把排名規則設計成可以替換。結果頁與匯出由 004 負責。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 10 節）

> 起草說明：本 spec 由 Claude 依提示詞草稿第 10 節代為起草。使用者在 2026-10-22 要求先繼續開發，不必等開會與搭檔 B 確定。
> 待澄清的問題由 B 或使用者在 `/speckit-clarify` 回答；plan 以後的步驟由 B 負責。
> 活動、回合、組別、階段、參與者、狀態快照等用語沿用 002 的 spec（`specs/002-activity-session/spec.md`，PR #8）。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 學生作答 (Priority: P1)

「搶答中」時，學生頁面列出本回合全部題目的題號，學生可以任選一題作答，不必照順序（D1）。預設只顯示題號；老師打開
「顯示題目敘述」後，學生頁面也顯示每題的題目敘述（D8）。單題有一個輸入框；題組的每個小題各有一個輸入框，標示小題標籤
- **SC-007**：伺服器在「搶答中」重新啟動前後，被接受的提交數、每題的成功組與順位 100% 相同；已送出的組再送同一題 100% 被拒收。
- **SC-008**：第一次使用的學生不需要說明，就能在 30 秒內選一題、輸入答案並看到「已送出」（不含想答案的時間；人工測試）。

## Assumptions

- 本 spec 依共同需求基準 v0.5 的現行內容撰寫；大組會議決策單的 2-1（D1 整份開放）、2-2（D3 只收第一筆）、2-7（D8 預設只顯示題號）
  都採用建議選項 (a)，會議若改選，要配合修改。
- 題組的 200 字上限是每個小題各自計算，因為每個小題寫進學習單的不同作答格。
- 字數以看得到的字元計算，全形與半形字元都算 1 個字。
- 「顯示題目敘述」對每個新活動預設關閉；老師頁面本身是否顯示題目敘述不受這個開關影響。
- 題目敘述來自 001 匯入時擷取並保存在活動中的內容；001 沒有擷取到題目敘述的題目只顯示題號。
- 學生頁面的輸入框用來輸入簡短的文字答案；答案的內容不做對錯判斷（標準答案比對不在方案二範圍，見共同需求基準第 6 節）。
- 學生斷線期間按送出不會成功；重新連線後由學生自己再按一次，系統不替學生自動補送。
- 不在本子功能範圍：「均分上限」與結果中的跳過原因（005）；結果頁、學生結果畫面、大螢幕的「已送出組數」與結果、CSV、
  匯出
…（以下省略 1239 字元）
```

### 執行指令：Read D3 in full and 003 FR/entity sections and checklist　2026-10-22 11:25:08

```bash
git show origin/claude/project-thread-4ums9v:docs/共同需求基準.md | sed -n '81p'; sed -n '170,226p' specs/003-buzzing/spec.md; sed -n '236,250p' specs/003-buzzing/spec.md; cat specs/003-buzzing/checklists/requirements.md | sed -n '1,45p'
```

結果：
```
| D3 | 每組每題只接受**第一筆**送出，送出後不能修改；空白答案（只有空白字元也算）拒收；單一答案上限 200 字，題組的每個小題各自計算，看得到的字元不論全形、半形都算 1 個字；答案在檢查、保存與匯出前只去掉前後的空白字元（包含全形空白與換行），中間的空白、全形半形與換行都保持學生送出的原樣；事件紀錄另外保留送出時的原文 |
- **FR-003**（R6、E1）：單題 MUST 有一個輸入框；題組 MUST 為每個小題提供一個輸入框，並標示小題標籤（例如「（1）」），
  以一個「送出」按鈕把全部小題一起送出。
- **FR-004**（R7）：學生還沒送出的輸入內容 MUST NOT 傳給同組其他成員或任何其他頁面。

**送出與驗證**（所有檢查 MUST 由伺服器實施，畫面上的檢查只是提示；憲章原則三）

- **FR-005**（R3）：伺服器 MUST 只在活動「搶答中」時接受提交；「準備中」時拒收並說明「搶答還沒開始」，「已結束」時拒收並說明
  「搶答已結束，不能再送出」。提交與階段切換的先後 MUST 以伺服器處理的順序為準。
- **FR-006**（D3）：答案（題組為每個小題的答案）只有空白字元時 MUST 拒收；超過 200 字時 MUST 拒收，訊息顯示目前字數與上限；
  題組 MUST 指出是哪一個小題不符合。
- **FR-007**（E1）：題組 MUST 所有小題都有答案才能送出；只填一部分時，學生頁面 MUST 不能送出並指出哪幾個小題沒填，
  伺服器收到這樣的提交也 MUST 拒收。
- **FR-008**（D3、D4）：每組每題 MUST 只接受第一筆提交。同一組之後對同一題的提交 MUST 拒收，原因為「本組已送出」，
  送出的頁面 MUST 顯示本組被接受的答案。
- **FR-009**（D3）：提交被接受後，該組該題 MUST 鎖定，不能修改或撤回。
- **FR-010**（D4）：同一筆提交因網路重送而重複到達時，伺服器 MUST 只算一次，並回覆與第一次相同的結果。
- **FR-011**（R1、R3）：只有已加入該活動某一組的學生頁面 MUST 能送出答案，答案算在該頁面所屬的組別；老師頁面、大螢幕頁面，
  以及題號不在本回合或組別不屬於該活動的提交，MUST 拒收並說明原因。

**先後判定**

- **FR-012**（R10、D4）：伺服器 MUST 依收到的先後，給每一筆提交（包含之後被拒收的）一個在該活動內遞增、不重複的序號；
  先後 MUST 只看序號，MUST NOT 採用學生電腦或瀏覽器的時間。
- **FR-013**（R10）：每題的「順位」是該題所有被接受的提交依序號由小到大的排序；本子功能的「純速度」規則以順位第 1 的組為成功組。
  沒有被接受的提交時，該題沒有成功組。
- **FR-014**（D11）：成功組與順位 MUST 由「排名規則」根據事件紀錄計算；排名規則 MUST 可以替換，005 新增「均分上限」時
  不需要修改提交與判定的流程。
- **FR-015**（D11）：同一份事件紀錄與同一個排名規則，MUST 每次都算出相同的成功組與順位。

**事件紀錄與保存**

- **FR-016**（D11）：每一筆提交（被接受或被拒收）MUST 寫進該活動的事件紀錄，記錄序號、伺服器收到時間、組別、題號、
  每個小題的原始答案（送出時的原樣）、送出的頁面，以及結果（接受，或拒收與原因）。事件紀錄 MUST 只增不改，已
…（以下省略 3133 字元）
```

### 執行指令：Check 003 diagrams and edge cases, and the clarify skill format　2026-10-22 11:25:24

```bash
grep -n "正規化\|NEEDS" diagrams/003-buzz-*.puml; sed -n '140,162p' specs/003-buzzing/spec.md; ls .claude/skills/speckit-clarify/ && grep -n "Clarifications\|Session\|Q:\|coverage\|5 questions\|maximum" .claude/skills/speckit-clarify/SKILL.md | head -20
```

結果：
```
diagrams/003-buzz-class.puml:31:  正規化後的答案
diagrams/003-buzz-class.puml:72:class "答案正規化\nAnswerNormalizer" as Normalizer {
diagrams/003-buzz-class.puml:73:  +正規化(原始答案) : 答案
diagrams/003-buzz-component.puml:21:  [答案正規化] as Normalizer
diagrams/003-buzz-component.puml:52:Validator --> Normalizer : 檢查前先正規化

---

### Edge Cases

- 空白答案（只有空白字元也算）：拒收，提示「答案不能空白」；題組則指出是哪一個小題空白（D3）。
- 答案超過 200 字：拒收，訊息顯示目前字數與上限（D3）；題組每個小題各自計算。
- 題組只填了部分小題：不能送出，並指出哪幾個小題沒填（E1）；伺服器也要檢查，不能只靠畫面。
- 網路重送造成同一筆提交到達兩次：只算一次，學生看到的結果與第一次相同。
- 學生斷線重連或重新整理：看到本組已送出的題目與答案，不能再送一次；還沒送出的題目照常可以作答。
- 同一題已經有其他組送出：學生不會知道（R9），仍然可以送出，只是順位在後面。
- 一題都沒有人送出：該題沒有成功組。
- 學生先加入第 1 組送出答案，離開後改加入第 2 組再送出：系統無法分辨是同一個人（D5 的身分只屬於分頁），
  兩筆分別算在各自的組別。
- 送出的題號不在本回合中，或組別不屬於這個活動：拒收並說明原因。
- 老師頁面或大螢幕頁面送出答案：拒收；只有已加入某組的學生頁面可以送出。
- 老師在學生輸入途中切換「顯示題目敘述」：學生已輸入但還沒送出的內容不受影響。
- 伺服器重新啟動：已接受的提交全部保留（D12）；重新啟動期間學生畫面顯示 002 的「連線中斷，正在重新連線」，
  這段時間按送出不會成功，畫面要說明請稍後再送。
- 答案的正規化規則（例如前後空白、全形半形、換行）：見 FR-023 的待澄清事項。

## Requirements *(mandatory)*

SKILL.md
75:3. Load the current spec file. Perform a structured ambiguity & coverage scan using this taxonomy. For each category, mark status: Clear / Partial / Missing. Produce an internal coverage map used for prioritization (do not output raw map unless no questions will be asked).
131:4. Generate (internally) a prioritized queue of candidate clarification questions (maximum 5). Do NOT output them all at once. Apply these constraints:
137:    - Ensure category coverage balance: attempt to cover the highest impact unresolved cate
…（以下省略 935 字元）
```

### 執行指令：Read the normalizer class in the 003 class diagram　2026-10-22 11:25:26

```bash
sed -n '68,80p' diagrams/003-buzz-class.puml
```

結果：
```
順位清單
  成功組（可能沒有）
}

class "答案正規化\nAnswerNormalizer" as Normalizer {
  +正規化(原始答案) : 答案
}

Activity "1" *-- "1" EventLog
EventLog "1" o-- "0..*" Submission : 依序號排列
Submission "1" *-- "1..*" SubAnswer : 單題 1 個，題組每個小題 1 個
Submission --> "1" Group : 算在哪一組
Submission --> "1" StudentP : 送出的頁面
```

### 執行指令：Integrate the FR-023 answer into the 003 spec, checklist and diagram　2026-10-22 11:25:42

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/003-buzzing/spec.md'); s = p.read_text(encoding='utf-8')
rep = [
("""> 活動、回合、組別、階段、參與者、狀態快照等用語沿用 002 的 spec（`specs/002-activity-session/spec.md`，PR #8）。

## User Scenarios & Testing *(mandatory)*""",
"""> 活動、回合、組別、階段、參與者、狀態快照等用語沿用 002 的 spec（`specs/002-activity-session/spec.md`，PR #8）。

## Clarifications

### Session 2026-10-22

由使用者（asdf243）在決策卡片上決定；共同需求基準 v0.6 的 D3 同步寫明這條規則。

- Q: 學生送出的答案在檢查空白與字數、保存與匯出之前，要做哪些整理？（FR-023） → A: 只去掉前後的空白字元（包含全形空白與換行）；
  中間的空白、全形與半形字元、換行都保持學生送出的原樣；事件紀錄另外保留送出時的原文。

## User Scenarios & Testing *(mandatory)*"""),
("""- 答案的正規化規則（例如前後空白、全形半形、換行）：見 FR-023 的待澄清事項。""",
"""- 答案前後有空白或換行：送出時去掉，學生看到的「已送出」答案、老師矩陣與之後寫回學習單的答案都是去掉後的內容；
  答案中間的空白、換行與全形半形都保留原樣（FR-023）。"""),
("""- **FR-023**（D11）：答案在檢查空白與字數、保存與顯示之前，MUST 經過同一個「答案正規化」規則；事件紀錄同時保留原始答案。
  正規化規則：[NEEDS CLARIFICATION: 除了去除前後空白之外，是否還要統一全形半形、把連續空白合併成一個、把換行換成空白？
  共同需求基準只要求預留正規化函式（D11），沒有規定規則]。""",
"""- **FR-023**（D3、D11）：答案（題組為每個小題的答案）在檢查空白與字數、保存、顯示與匯出之前，MUST 經過同一個「答案正規化」規則；
  事件紀錄同時保留送出時的原文。正規化規則 MUST 只去掉前後的空白字元（包含全形空白與換行），答案中間的空白、
  全形與半形字元、換行 MUST 保持學生送出的原樣。"""),
("""- **答案正規化規則**：把原始答案轉成保存與顯示用的答案的單一規則（D11）。""",
"""- **答案正規化規則**：把原始答案轉成保存與顯示用的答案的單一規則（D11）；本次只去掉前後的空白字元（D3）。"""),
("""- 本 spec 依共同需求基準 v0.5 的現行內容撰寫；""", """- 本 spec 依共同需求基準 v0.6（PR #7）的現行內容撰寫；"""),
("""- 題組的 200 字上限是每個小題各自計算，因為每個小題寫進學習單的不同作答格。
- 字數以看得到的字元計算，全形與半形字元都算 1 個字。
""", """- 題組的 200 字上限每個小題各自計算、字數以看得到的字元計算（全形與半形都算 1 個字），已由 v0.6 的 D3 寫明；
  字數以正規化後（去掉前後空白後）的答案計算。
"""),
]
for a,b in rep:
    assert a in s, a[:50]
    s = s.replace(a,b)
p.write_text(s, encoding='utf-8')

p = pathlib.Path('specs/003-buzzing/checklists/requirements.md'); s = p.read_text(encoding='utf-8')
rep = [
("- [ ] No [NEEDS CLARIFICATION] markers remain", "- [x] No [NEEDS CLARIFICATION] markers remain"),
("""- Items marked incomplete require spec updates before `/speckit-clarify` or `/speckit-plan`""",
"""- 第二次驗證（2026-10-22，clarify 後）：16/16 通過。FR-023 依使用者的決定改成「只去掉前後的空白字元」，
  並引用共同需求基準 v0.6 的 D3；Assumptions 改為依 v0.6 撰寫。
- Items marked incomplete require spec updates before `/speckit-clarify` or `/speckit-plan`"""),
("""  D12（重新啟動後保留活動）是共同需求基準 v0.5 新增的，在 PR #7。""", """  D12（重新啟動後保留活動）是共同需求基準 v0.5 新增的；D3 的空白、字數與正規化規則在 v0.6 寫明，都在 PR #7。"""),
]
for a,b in rep:
    assert a in s, a[:50]
    s = s.replace(a,b)
p.write_text(s, encoding='utf-8')

p = pathlib.Path('diagrams/003-buzz-class.puml'); s = p.read_text(encoding='utf-8')
a = """class "答案正規化\\nAnswerNormalizer" as Normalizer {
  +正規化(原始答案) : 答案
}"""
b = """class "答案正規化\\nAnswerNormalizer" as Normalizer {
  規則：只去掉前後的空白字元（D3）
  +正規化(原始答案) : 答案
}"""
assert a in s; p.write_text(s.replace(a,b), encoding='utf-8')
EOF
grep -n "NEEDS CLARIFICATION" specs/003-buzzing/spec.md; java -jar plantuml.jar -charset UTF-8 "./diagrams/003-buzz-class.puml" 2>&1 | grep -v JAVA_TOOL; git status --short
```

結果：
```
M diagrams/003-buzz-class.png
 M diagrams/003-buzz-class.puml
 M specs/003-buzzing/checklists/requirements.md
 M specs/003-buzzing/spec.md
```

### 執行指令：Check the export script's marker handling　2026-10-22 11:25:57

```bash
sed -n '1,40p' /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/tools/export_log.py; grep -n "end_marker\|argv" /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/tools/export_log.py | head
```

結果：
```
import json, re, sys
src, dst, start_marker, title = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
rows = [json.loads(l) for l in open(src, encoding='utf-8')]
start = next(i for i, r in enumerate(rows) if r.get('type') in ('user', 'assistant', 'attachment') and start_marker in json.dumps(r, ensure_ascii=False))
end_marker = sys.argv[5] if len(sys.argv) > 5 else None
end = next((i for i, r in enumerate(rows) if i > start and r.get('type') in ('user', 'assistant') and end_marker and end_marker in json.dumps(r, ensure_ascii=False)), len(rows))
def trunc(s, n=1500):
    s = s.strip()
    return s if len(s) <= n else s[:n] + f'\n…（以下省略 {len(s)-n} 字元）'
def fence(s, lang=''):
    s = s.replace(''''', "'''")
    return f''''{lang}\n{s}\n''''
out = [f'# {title}', '',
       '> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。', '']
SEEN = set()
def relay_parts(txt, ts):
    out = []
    key = txt.strip()
    if key in SEEN:
        return out
    SEEN.add(key)
    for m in re.finditer(r'<message [^>]*author="([^"]+)"[^>]*>(.*?)</message>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<cited [^>]*name="([^"]+)"[^>]*>(.*?)</cited>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}，經其他討論串轉達）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<note>(.*?)</note>', txt, re.S):
        out += [f'### 其他 Claude 工作階段的附註　{ts}', '', trunc(m.group(1), 1500), '']
   
…（以下省略 914 字元）
```

### 執行指令：Commit the 003 clarify changes　2026-10-22 11:26:06

```bash
git add specs/003-buzzing diagrams/003-buzz-class.* && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "docs(003): clarify 答案正規化只去掉前後空白

使用者在決策卡片選擇「只去掉前後空白」（2026-10-22），共同需求基準 v0.6 的 D3 已同步寫明。
- spec 新增 Clarifications；FR-023 改為只去掉前後的空白字元（含全形空白與換行），中間的空白、
  全形半形與換行保持原樣，事件紀錄保留原文；來源編號加上 D3
- 邊界情況、Key Entities 與 Assumptions 配合修改，Assumptions 改為依基準 v0.6 撰寫
- 類別圖的答案正規化標示規則；checklist 16/16

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe" && git log --oneline -1
```

結果：
```
4401099 docs(003): clarify 答案正規化只去掉前後空白
```

