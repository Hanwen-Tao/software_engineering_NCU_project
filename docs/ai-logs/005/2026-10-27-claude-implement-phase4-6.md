# 005 公平機制：/speckit-implement Phase 4～6（US2～US4 均分上限、結果說明、可重現）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：US2～US4：均分上限規則（已達上限的組跳過、由後面的組遞補）、老師矩陣的跳過標示與說明、結束與重新啟動後結果不變。

### 執行指令：Read 005 spec clarifications and US1/US2　2026-10-27 13:43:30

```bash
sed -n '/^## Clarifications/,/^### User Story 3/p' specs/005-fair-ranking/spec.md
```

結果：
```
## Clarifications

### Session 2026-10-23

> 本次 clarify 掃描後，沒有需要請使用者決定的重大模糊點（E3、D7 與基準 v0.6 已把規則寫清楚）。下面一項是 FR-006 的句子可以有兩種讀法，
> Claude 依 FR-006 後半句、FR-010 與 Edge Cases「某組達到上限後，它之後的提交在矩陣中標示『已達上限』」採用其中一種，**沒有另外詢問使用者**，
> 請 B 審查時確認。

- Q: 某組已達上限之後，又送出一題「別組已經成功」的題目，這筆提交算「跳過」還是只是「沒有成功」？ → A: 算跳過。組別達到上限之後的每一筆
  被接受的提交都跳過（沒有最終順位，說明「第 n 組已達上限 k 題」），不論該題是否已有成功組；達到上限之前送出的提交照常排最終順位。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 選擇排名規則 (Priority: P1)

老師在活動開始前選擇「純速度」或「均分上限」，預設為純速度；活動開始後不能更改（E3）。學生頁面與大螢幕顯示本次採用的規則名稱。

**Why this priority**: 沒有選擇的地方，均分上限就用不到；「開始後不能改」則保證學生作答時知道規則。

**Independent Test**: 建立活動時選「均分上限」，確認老師、學生、大螢幕頁面都顯示「均分上限」；按「開始」後再試著改成純速度，確認被拒絕。

**Acceptance Scenarios**:

1. **Given** 老師正在建立活動，**When** 沒有特別選擇，**Then** 規則是「純速度」。
2. **Given** 活動在「準備中」，**When** 老師把規則改成「均分上限」，**Then** 1 秒內老師、學生、大螢幕頁面都顯示「均分上限」與每組最多成功的題數。
3. **Given** 活動已在「搶答中」，**When** 任何人要求更改規則，**Then** 伺服器拒絕並說明「搶答開始後不能更改規則」，規則不變。
4. **Given** 學生頁面，**When** 從學生頁面送出更改規則的要求，**Then** 伺服器拒絕，規則不變。

---

### User Story 2 - 均分上限 (Priority: P1)

每組在本次活動最多成功 ⌈題數 ÷ 組數⌉ 題（題組算一題）。依伺服器序號由小到大逐筆處理被接受的提交：某題目前沒有成功組、
且送出的組還沒達到上限，該組就成為成功組；已達上限的組，提交仍然保留原始順位，但被跳過，由後面的組遞補（D7）。

**Why this priority**: 這是 E3「更公平的搶答順位機制」本身；也是方案二相較於基本版的主要差異之一。

**Independent Test**: 用下面的範例提交順序分別以兩種規則計算，確認結果與範例相同。

範例：4 題、2 組，上限為 2。提交順序（序號由小到大）：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 2 組第 2 題、
第 1 組第 3 題、第 2 組第 3 題、第 2 組第 4 題。

**Acceptance Scenarios**:

1. **Given** 範例的提交順序、規則為純速度，**When** 判定，**Then** 第 1 組成功第 1、2、3 題，第 2 組成功第 4 題。
2. **Given*
…（以下省略 787 字元）
```

### 執行指令：Implement cap rule and rule selection　2026-10-27 13:43:57

```bash
cat > server/src/buzzing/ranking/cap-rule.ts <<'EOF'
import { type RankingNote, type SubmissionEvent, capFor } from '@buzzer/shared';
import type { QuestionRanking, RankingInput, RankingRule } from './ranking-rule';

/** 逐筆處理時每一筆提交的結果。 */
interface Decision {
  skipped: boolean;
  success: boolean;
  note: RankingNote | null;
}

/**
 * 均分上限規則（005 FR-005～FR-008、D7、research R-03）：每組最多成功 ⌈題數 ÷ 組數⌉ 題。
 *
 * 被接受的提交依伺服器序號由小到大逐筆處理，**跨所有題目**，不是逐題處理（spec US2 情境 6）：
 * - 送出的組已達上限 → 這一筆跳過（保留原始順位、沒有最終順位）；
 * - 否則該題還沒有成功組 → 這一筆成功，該組的成功題數加 1（題組也只加 1）；排在它前面的提交一定都已跳過，說明為遞補；
 * - 否則 → 不成功，照常有最終順位。
 *
 * 「已達上限」看的是處理到這一筆時該組已經成功的題數：組別達到上限之後的每一筆都跳過，不論該題是否已有成功組
 * （spec Clarifications）。每一筆的結果只依賴序號比它小的提交，所以搶答中後來的提交不會改變已經算出的成功組。
 * 純函式：不讀時間、不修改輸入；判定結果不保存，每次需要時重算（FR-014）。
 */
export const capRule: RankingRule = {
  id: 'cap',
  rank({ events, questionNumbers, groups }: RankingInput): QuestionRanking[] {
    // 題數是本回合的題數（沒有人作答的題目也算），組數是活動的組數（R-06）。
    const cap = capFor(questionNumbers.length, groups.length);
    const inRound = new Set(questionNumbers);
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted' && inRound.has(event.questionNumber))
      .toSorted((a, b) => a.seq - b.seq);

    const wins = new Map<string, number>();
    const winners = new Map<number, SubmissionEvent>();
    /** 每題已處理的提交（依序號），用來產生遞補說明。 */
    const processed = new Map<number, SubmissionEvent[]>();
    const decisions = new Map<number, Decision>();

    for (const event of accepted) {
      const earlier = processed.get(event.questionNumber) ?? [];
      processed.set(event.questionNumber, [...earlier, event]);
      if ((wins.get(event.groupId) ?? 0) >= cap) {
        decisions.set(event.seq, { skipped: true, success: false, note: { kind: 'skipped', groupId: event.groupId, cap } });
      } else if (!winners.has(event.questionNumber)) {
        winners.set(event.questionNumber, event);
        wins.set(event.groupId, (wins.get(event.groupId) ?? 0) + 1);
        // 該題還沒有成功組，表示前面的提交都被跳過了。
        const note: RankingNote | null = earlier.length === 0 ? null : { kind: 'substitute', skippedGroupIds: earlier.map((item) => item.groupId) };
        decisions.set(event.seq, { skipped: false, success: true, note });
      } else {
        decisions.set(event.seq, { skipped: false, success: false, note: null });
      }
    }

    return questionNumbers.map((questionNumber) => {
      const submitted = processed.get(questionNumber) ?? [];
      let finalPosition = 0;
      const entries = submitted.map((event, index) => {
        const decision = decisions.get(event.seq)!;
        if (!decision.skipped) finalPosition += 1;
        return {
          groupId: event.groupId,
          seq: event.seq,
          position: index + 1,
          finalPosition: decision.skipped ? null : finalPosition,
          success: decision.success,
          note: decision.note,
        };
      });
      const winner = winners.get(questionNumber);
      return {
        questionNumber,
        entries,
        winner: winner === undefined ? null : { groupId: winner.groupId, seq: winner.seq },
        // 有提交卻沒有成功組，只會是全部被跳過（FR-008）。
        noWinnerReason: winner === undefined && submitted.length > 0 ? { kind: 'all-skipped', groupIds: submitted.map((event) => event.groupId), cap } : null,
      };
    });
  },
};
EOF
cat > server/src/buzzing/ranking/index.ts <<'EOF'
import type { Activity } from '@buzzer/shared';
import { capRule } from './cap-rule';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { capRule } from './cap-rule';
export { speedRule } from './speed-rule';

/**
 * 活動使用的排名規則（003 FR-014、D11；005 FR-001、research R-03）：依活動保存的 `rankingRule` 選擇。
 * 老師矩陣、004 的結果頁與 CSV、006 的判錯都以 `rankingRuleFor(activity).rank(...)` 取得結果（005 research R-11），
 * 不需要判斷是哪一個規則；方案三加入其他規則時只要在這裡選擇。
 */
export function rankingRuleFor(activity: Activity): RankingRule {
  switch (activity.rankingRule) {
    case 'speed':
      return speedRule;
    case 'cap':
      return capRule;
  }
}
EOF
grep -rn "rankingRuleFor" server/src | grep -v "ranking/index.ts"
```

結果：
```
server/src/buzzing/answer-views.ts:14:import { rankingRuleFor } from './ranking';
server/src/buzzing/answer-views.ts:71:  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
```

### 執行指令：Read speed-rule test style and answer-views test outline　2026-10-27 13:44:00

```bash
sed -n 1,40p server/tests/unit/buzzing/speed-rule.test.ts; grep -n "it(\|describe(\|^const\|^function" server/tests/unit/buzzing/answer-views.test.ts | head -30
```

結果：
```
import type { ActivityEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const activity = activityInPhase('running');
const groups = activity.groups;
const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;

/** 第 1 題：第 2 組 seq 41 先、第 1 組 seq 42 後；中間有被拒收的提交與其他題。 */
const EVENTS: ActivityEvent[] = [
  submissionEvent({ seq: 40, groupId: 'g3', questionNumber: 1, answers: ['', ''], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
  submissionEvent({ seq: 41, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'] }),
  submissionEvent({ seq: 42, groupId: 'g1', questionNumber: 1, answers: ['CPU', 'OS'] }),
  submissionEvent({ seq: 43, groupId: 'g1', questionNumber: 1, answers: ['GPU', 'OS'], outcome: rejected }),
  submissionEvent({ seq: 44, groupId: 'g4', questionNumber: 3 }),
];

describe('純速度規則（003 research R-06、FR-013～FR-015）', () => {
  it('序號最小的被接受提交成功；entries 依序號排列，position 從 1 起；被拒收的不影響順位', () => {
    const [first] = speedRule.rank({ events: EVENTS, questionNumbers: [1], groups });
    expect(first).toEqual({
      questionNumber: 1,
      entries: [
        { groupId: 'g2', seq: 41, position: 1, finalPosition: 1, success: true, note: null },
        { groupId: 'g1', seq: 42, position: 2, finalPosition: 2, succ
…（以下省略 1466 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/cap-rule.test.ts`　2026-10-27 13:44:58

### 執行指令：Run cap rule unit and property tests　2026-10-27 13:44:59

```bash
timeout 300 npx vitest run --project server server/tests/unit/buzzing/cap-rule.test.ts 2>&1 | tail -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing/cap-rule.test.ts (file state is current in your context — no need to Read it back)
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  13:45:01
   Duration  962ms (tests 40%, transform 38%, import 22%, worker 1%)
```

### 執行指令：Add coverage guard to property test and rerun　2026-10-27 13:45:10

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/unit/buzzing/cap-rule.test.ts'); s = p.read_text()
pairs = [
("""  it('200 個種子：上限、每題一個成功組、最終順位、跳過與遞補說明、沒有成功組的原因、沒有跳過時與純速度相同', () => {
    for (let seed = 1; seed <= 200; seed += 1) {""", """  it('200 個種子：上限、每題一個成功組、最終順位、跳過與遞補說明、沒有成功組的原因、沒有跳過時與純速度相同', () => {
    let casesWithSkips = 0;
    let casesWithoutSkips = 0;
    for (let seed = 1; seed <= 200; seed += 1) {"""),
("""      if (result.every((ranking) => ranking.entries.every((entry) => entry.note?.kind !== 'skipped'))) {
        expect(result, context).toEqual(speedRule.rank(input));
      }
    }
  });""", """      if (result.every((ranking) => ranking.entries.every((entry) => entry.note?.kind !== 'skipped'))) {
        casesWithoutSkips += 1;
        expect(result, context).toEqual(speedRule.rank(input));
      } else {
        casesWithSkips += 1;
      }
    }
    // 隨機資料要同時涵蓋有跳過與沒有跳過的情況，性質才有意義。
    expect(casesWithSkips).toBeGreaterThan(50);
    expect(casesWithoutSkips).toBeGreaterThan(10);
  });"""),
]
for o, n in pairs:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
timeout 300 npx vitest run --project server server/tests/unit/buzzing/cap-rule.test.ts 2>&1 | grep -E "Tests|AssertionError|expected" | head
```

結果：
```
Tests  12 passed (12)
```

## Claude　2026-10-27 13:45:15

Now T027/T030 in answer-views.test.ts.

### 執行指令：Read answer-views tests and teacherAnswers implementation　2026-10-27 13:45:16

```bash
sed -n 1,20p server/tests/unit/buzzing/answer-views.test.ts; sed -n 70,140p server/tests/unit/buzzing/answer-views.test.ts; sed -n 60,91p server/src/buzzing/answer-views.ts
```

結果：
```
import { MyAnswerSchema, TeacherQuestionAnswersSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { acceptedSubmission, myAnswers, questionTexts, teacherAnswers, toMyAnswer } from '../../../src/buzzing/answer-views';
import { rankingRuleFor } from '../../../src/buzzing/ranking';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { t2QuestionSet } from '../../helpers/fake-question-set-repository';

const running = activityInPhase('running');
const rejected = { kind: 'rejected', reason: 'ANSWER_TOO_LONG' } as const;

describe('作答狀態的檢視（003 research R-08）', () => {
  const events = [
    submissionEvent({ seq: 1, questionNumber: 4, answers: [' IP '] }),
    submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 3, answers: ['0'] }),
    submissionEvent({ seq: 3, questionNumber: 1, answers: ['CPU', ''], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
    submissionEvent({ seq: 4, questionNumber: 1, answers: ['CPU', '作業系統'] }),
    submissionEvent({ seq: 5, questionNumber: 3, answers: ['x'.repeat(201)], outcome: rejected }),
  ];

    };
    expect(questionTexts(activity).map((text) => text.description)).toEqual([null, null, null, null]);
    expect(questionTexts(activity)[0]?.subQuestions).toEqual([null, null]);
  });

  describe('老師的「題 × 組」矩陣（FR-019）', () => {
    const matrixEvents = [
      ...events,
      submissionEvent({ seq: 6, grou
…（以下省略 3754 字元）
```

### 執行指令：Add cap matrix tests to answer-views and run buzzing unit tests　2026-10-27 13:45:29

```bash
cat >> server/tests/unit/buzzing/answer-views.test.ts <<'EOF'

describe('均分上限下的老師矩陣（005 FR-010、FR-011、tasks T027、T030）', () => {
  const twoGroups = (names = ['第 1 組', '第 2 組']) => names.map((name, index) => ({ id: `g${index + 1}`, order: index + 1, name }));
  /** spec US2 的範例：T2（4 題）、2 組，上限 2。 */
  const example = [
    submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 1, answers: ['CPU', 'OS'] }),
    submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'] }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 2, answers: ['A', 'B'] }),
    submissionEvent({ seq: 4, groupId: 'g2', questionNumber: 2, answers: ['C', 'D'] }),
    submissionEvent({ seq: 5, groupId: 'g1', questionNumber: 3, answers: ['0'] }),
    submissionEvent({ seq: 6, groupId: 'g2', questionNumber: 3, answers: ['1'] }),
    submissionEvent({ seq: 7, groupId: 'g2', questionNumber: 4, answers: ['IP'] }),
  ];
  const capActivity = (names?: string[]) => activityInPhase('running', { rankingRule: 'cap', groups: twoGroups(names) });

  it('rankingRule 為 cap 時依均分上限計算成功組；為 speed 時與 003 相同', () => {
    expect(teacherAnswers(stateOf(capActivity(), example)).map((row) => row.winnerGroupId)).toEqual(['g1', 'g1', 'g2', 'g2']);
    const speed = activityInPhase('running', { groups: twoGroups() });
    expect(teacherAnswers(stateOf(speed, example)).map((row) => row.winnerGroupId)).toEqual(['g1', 'g1', 'g1', 'g2']);
  });

  it('第 3 題：第 1 組已達上限而跳過，第 2 組遞補成功；說明使用組名', () => {
    const matrix = teacherAnswers(stateOf(capActivity(), example));
    expect(matrix[2]?.entries.map(({ groupId, position, finalPosition, skipped, note }) => ({ groupId, position, finalPosition, skipped, note }))).toEqual([
      { groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題' },
      { groupId: 'g2', position: 2, finalPosition: 1, skipped: false, note: '遞補：第 1 組已達上限' },
    ]);
    for (const row of matrix) expect(TeacherQuestionAnswersSchema.parse(row)).toEqual(row);

    const named = teacherAnswers(stateOf(capActivity(['紅隊', '藍隊']), example));
    expect(named[2]?.entries.map((entry) => entry.note)).toEqual(['紅隊已達上限 2 題', '遞補：紅隊已達上限']);
  });

  it('只送到序號 5 時，第 3 題沒有成功組並說明原因', () => {
    const matrix = teacherAnswers(stateOf(capActivity(), example.slice(0, 5)));
    expect(matrix[2]).toMatchObject({ winnerGroupId: null, noWinnerNote: '唯一送出的第 1 組已達上限 2 題' });
  });
});
EOF
timeout 300 npx vitest run --project server server/tests/unit/buzzing 2>&1 | grep -E "Test Files|Tests |FAIL|Error" | head
```

結果：
```
Test Files  5 passed (5)
      Tests  69 passed (69)
```

### 執行指令：Read AnswerMatrix component and test　2026-10-27 13:45:34

```bash
cat web/src/pages/teacher/AnswerMatrix.tsx; sed -n 1,60p web/tests/answer-matrix.test.tsx
```

結果：
```
import { type TeacherAnswerEntry, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { ANSWER_MATRIX_MESSAGES } from './messages';

/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。
 */
export function AnswerMatrix({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const groupNames = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const sticky = 'sticky left-0 z-10 border-2 border-slate-400 bg-white px-3 py-2 text-left';

  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold">{ANSWER_MATRIX_MESSAGES.title}</h2>
      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
      <div className="overflow-x-auto" data-testid="answer-matrix-scroll">
        <table className="min-w-full border-collapse text-lg">
          <caption className="sr-only">{ANSWER_MATRIX_MESSAGES.title}</caption>
          <thead>
            <tr>
              <th scope="col" className={sticky}>
                {ANSWER_MATRIX_MESSAGES.question}
              </th>
              {snapshot.groups.map((group) => (
                <th key={group.id} scope="col" className="min-w-36 border-2 border-slate-400 px-3 py-2 text-left">
                
…（以下省略 6033 字元）
```

### 執行指令：Update AnswerMatrix for skipped, final position and notes　2026-10-27 13:45:54

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('web/src/pages/teacher/messages.ts', [
("""  success: '成功',
  notSubmitted: '還沒送出',
};""", """  success: '成功',
  notSubmitted: '還沒送出',
  /** 005：均分上限下被跳過的提交（文字加邊框，不只靠顏色）。 */
  skipped: '已達上限（跳過）',
  /** 005：最終順位與原始順位不同時顯示。 */
  finalPosition: (position: number) => `最終第 ${position} 位`,
  /** 005：只在均分上限的活動顯示，說明跳過、遞補與最終順位。 */
  capNote: (cap: number) => `均分上限：每組最多成功 ${cap} 題。已達上限的組標示「已達上限（跳過）」，由後面的組遞補；「最終第 m 位」不計被跳過的組。`,
};"""),
])
edit('web/src/pages/teacher/AnswerMatrix.tsx', [
("""/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。
 */""", """/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。
 * 005：均分上限下被跳過的格子標示「已達上限（跳過）」與說明，遞補成功的格子顯示最終順位與遞補說明，
 * 沒有成功組的題目顯示原因（research R-10）；句子由伺服器以 shared 的函式產生。純速度的畫面與 003 相同。
 */"""),
("""      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
""", """      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
      {snapshot.rankingRule.id === 'cap' && snapshot.rankingRule.cap !== null ? <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.capNote(snapshot.rankingRule.cap)}</p> : null}
"""),
("""                    const won = group.id === winner;
                    return (
                      <td key={group.id} className={`border-2 border-slate-400 px-3 py-2 align-top ${won ? 'bg-green-100' : ''}`}>""",
"""                    const won = group.id === winner;
                    const background = won ? 'bg-green-100' : entry.skipped ? 'bg-slate-100' : '';
                    return (
                      <td key={group.id} className={`border-2 border-slate-400 px-3 py-2 align-top ${background}`}>"""),
("""                  <td className="border-2 border-slate-400 px-3 py-2 font-bold">{winner === null ? '—' : (groupNames.get(winner) ?? winner)}</td>""",
"""                  <td className="border-2 border-slate-400 px-3 py-2 align-top font-bold">
                    {winner === null ? '—' : (groupNames.get(winner) ?? winner)}
                    {winner === null && row?.noWinnerNote != null ? <span className="mt-1 block text-base font-normal text-slate-700">{row.noWinnerNote}</span> : null}
                  </td>"""),
("""/** 一格：順位、成功標示、答案（題組依小題標籤分行）與送出時間。 */
function Cell({ entry, labels, won }: { entry: TeacherAnswerEntry; labels: (string | null)[] | null; won: boolean }) {
  return (
    <div className="space-y-1">
      <p className="font-bold">
        {ANSWER_MATRIX_MESSAGES.position(entry.position)}
        {won ? <span className="ml-2 rounded border-2 border-green-900 px-1 text-green-950">{ANSWER_MATRIX_MESSAGES.success}</span> : null}
      </p>""", """/** 一格：順位（與最終順位）、成功或跳過標示、說明、答案（題組依小題標籤分行）與送出時間。 */
function Cell({ entry, labels, won }: { entry: TeacherAnswerEntry; labels: (string | null)[] | null; won: boolean }) {
  const showFinal = entry.finalPosition !== null && entry.finalPosition !== entry.position;
  return (
    <div className="space-y-1">
      <p className="font-bold">
        {ANSWER_MATRIX_MESSAGES.position(entry.position)}
        {showFinal ? <span className="ml-2">{ANSWER_MATRIX_MESSAGES.finalPosition(entry.finalPosition!)}</span> : null}
        {won ? <span className="ml-2 rounded border-2 border-green-900 px-1 text-green-950">{ANSWER_MATRIX_MESSAGES.success}</span> : null}
        {entry.skipped ? <span className="ml-2 rounded border-2 border-slate-700 px-1 text-slate-900">{ANSWER_MATRIX_MESSAGES.skipped}</span> : null}
      </p>
      {entry.note === null ? null : <p className="text-base text-slate-800">{entry.note}</p>}"""),
])
EOF
npm run -s typecheck 2>&1 | tail -5
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Tidy null check and read rest of matrix test　2026-10-27 13:46:16

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('web/src/pages/teacher/AnswerMatrix.tsx'); s = p.read_text()
o = """              const winner = row?.winnerGroupId ?? null;
"""
n = """              const winner = row?.winnerGroupId ?? null;
              const noWinnerNote = row?.noWinnerNote ?? null;
"""
assert s.count(o) == 1; s = s.replace(o, n)
o = """{winner === null && row?.noWinnerNote != null ? <span className="mt-1 block text-base font-normal text-slate-700">{row.noWinnerNote}</span> : null}"""
n = """{winner === null && noWinnerNote !== null ? <span className="mt-1 block text-base font-normal text-slate-700">{noWinnerNote}</span> : null}"""
assert s.count(o) == 1; s = s.replace(o, n)
p.write_text(s)
EOF
sed -n 60,140p web/tests/answer-matrix.test.tsx
```

結果：
```
it('10 組時表格可以左右捲動、題號欄固定', () => {
    const groups = Array.from({ length: 10 }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
    render(<AnswerMatrix snapshot={running({ groups })} />);
    expect(screen.getByTestId('answer-matrix-scroll').className).toContain('overflow-x-auto');
    expect(within(rows()[0]!).getAllByRole('columnheader')).toHaveLength(12);
    expect(within(rows()[1]!).getByRole('rowheader').className).toContain('sticky');
  });

  it('題號下方顯示題目敘述的摘要（老師頁一律顯示題目敘述）', () => {
    render(<AnswerMatrix snapshot={running()} />);
    expect(within(rows()[1]!).getByRole('rowheader').textContent).toContain('電腦的中央處理器英文縮寫是什麼？');
  });
});
```

### 執行指令：Add T031 matrix tests and run　2026-10-27 13:46:28

```bash
cat >> web/tests/answer-matrix.test.tsx <<'EOF'

describe('AnswerMatrix 的均分上限說明（005 FR-010、FR-011、tasks T031）', () => {
  /** 2 組、上限 2：第 1 題第 1 組跳過、第 2 組遞補；第 2 題只有已達上限的第 1 組送出。 */
  function capped(): TeacherSnapshot {
    return running({
      groups: teacherSnapshot().groups.slice(0, 2),
      rankingRule: { id: 'cap', cap: 2 },
      answers: [
        {
          questionNumber: 1,
          winnerGroupId: 'g2',
          noWinnerNote: null,
          entries: [
            { groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題', seq: 5, answers: ['0'], submittedAt: AT },
            { groupId: 'g2', position: 2, finalPosition: 1, skipped: false, note: '遞補：第 1 組已達上限', seq: 6, answers: ['1'], submittedAt: AT },
          ],
        },
        {
          questionNumber: 2,
          winnerGroupId: null,
          noWinnerNote: '唯一送出的第 1 組已達上限 2 題',
          entries: [{ groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題', seq: 7, answers: ['演算法', '堆疊'], submittedAt: AT }],
        },
      ],
    });
  }

  it('被跳過的格子以文字標示「已達上限（跳過）」與說明，不只靠顏色', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    const skipped = cells(1)[0]!;
    expect(skipped.textContent).toContain('第 1 位');
    expect(within(skipped).getByText('已達上限（跳過）').className).toContain('border-2');
    expect(skipped.textContent).toContain('第 1 組已達上限 2 題');
    expect(skipped.textContent).not.toContain('成功');
    expect(skipped.textContent).not.toContain('最終');
  });

  it('遞補成功的格子顯示原始順位、最終順位、「成功」與遞補說明', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    const substitute = cells(1)[1]!;
    expect(substitute.textContent).toContain('第 2 位');
    expect(substitute.textContent).toContain('最終第 1 位');
    expect(substitute.textContent).toContain('成功');
    expect(substitute.textContent).toContain('遞補：第 1 組已達上限');
    expect(cells(1).at(-1)?.textContent).toBe('第 2 組');
  });

  it('沒有成功組的題目在成功組欄顯示「—」與原因；表格說明補上均分上限的意思', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    expect(cells(2).at(-1)?.textContent).toBe('—唯一送出的第 1 組已達上限 2 題');
    expect(screen.getByText(/^均分上限：每組最多成功 2 題。/u)).toBeTruthy();
  });

  it('最終順位等於原始順位時不顯示「最終第 m 位」；純速度的畫面沒有任何 005 的文字', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const text = screen.getByRole('table').parentElement!.parentElement!.textContent ?? '';
    for (const word of ['最終', '已達上限', '遞補', '均分上限']) expect(text).not.toContain(word);
  });
});
EOF
timeout 300 npx vitest run --project web web/tests/answer-matrix.test.tsx 2>&1 | grep -E "Tests |FAIL|Error|expected" | head
```

結果：
```
Tests  10 passed (10)
```

### 進度清單　2026-10-27 13:46:36

```
继续开发（10/27）

✓ PR #9/#11 CI 检查
✓ 005 Phase 1–2（共用型别、活动档 v3、快照）
✓ 004 clarify（FR-002 只显示成功组答案，已推送）
✓ 006 clarify（FR-012 30 秒～60 分钟、可延长，已推送）
✓ 004、006 clarify 的 AI 对话纪录与 PR #10、#12 说明
✓ 005 US1：老师选规则、学生与大屏显示（已推送，958 个测试通过）
✱ 005 US2–US4：均分上限判定、200 组随机性质测试、老师矩阵已完成；正在写整合测试（学生看不到跳过资料、重启后结果不变）
○ 005 收尾（e2e、人工测试、AI 纪录、PR 更新）
```

結果：
```
Status updated.
```

### 執行指令：Read visibility and scale integration tests as models　2026-10-27 13:46:37

```bash
sed -n 1,80p server/tests/integration/buzzing-visibility.test.ts; sed -n 1,60p server/tests/integration/buzzing-scale.test.ts
```

結果：
```
import { randomBytes } from 'node:crypto';
import { ScreenSnapshotSchema, StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** 給廣播送達的時間；R9 要確認「沒有收到」，所以要多等一下。 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

/**
 * 結束前學生看不到別組（003 US4、SC-002、FR-020、FR-021、R9）：記錄第 1 組兩個連線與大螢幕從加入到結束收到的
 * 全部事件與回覆，期間讓其他組送出多筆答案。
 */
describe('學生只收到本組的資料（tasks T054）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  // 每筆送出後固定等 200 毫秒，共 14 筆，本機約 3 秒；GitHub Actions 較慢，放寬到 30 秒。
  it('別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位', { timeout: 30_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ phase: 'running' });
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });

    // 第 1 組兩個連線；加入的回覆也是收到的資料，一併記錄。
    const mine: RecordedClient[] = [];
    const joinAcks: unknown[] = [];
    for (let i = 0; i < 2; i += 1) {
      const client = harness.connect();
      await harness.connected(client);
      joinAcks.push(await client.emit('student:join', { code, groupId: 'g1', participantId: randomBytes(16).toString('hex') }));
      mine.push(client);
    }

…（以下省略 4610 字元）
```

### 執行指令：Read rest of buzzing-scale test　2026-10-27 13:46:40

```bash
sed -n 60,140p server/tests/integration/buzzing-scale.test.ts
```

結果：
```
];
    for (const [roundIndex, round] of rounds.entries()) {
      const sentAt = new Map<string, number>();
      const acks = (await Promise.all(
        groupIds.map((groupId) => {
          sentAt.set(groupId, performance.now());
          return harness.submit(students.get(groupId)![roundIndex]!, round.questionNumber, round.answers(groupId));
        }),
      )) as Ack[];
      expect(acks.every((ack) => ack.ok)).toBe(true);

      const teacherSees = (arrival: Arrival, groupId: string) =>
        TeacherSnapshotSchema.parse(arrival.payload)
          .answers.find((row) => row.questionNumber === round.questionNumber)
          ?.entries.some((entry) => entry.groupId === groupId) ?? false;
      const studentSees = (arrival: Arrival) => StudentSnapshotSchema.parse(arrival.payload).myAnswers.some((answer) => answer.questionNumber === round.questionNumber);

      for (const groupId of groupIds) {
        const sent = sentAt.get(groupId)!;
        const watchers = [
          ...teachers.map((arrivals) => () => arrivals.find((arrival) => teacherSees(arrival, groupId))),
          ...studentArrivals.get(groupId)!.map((arrivals) => () => arrivals.find((arrival) => studentSees(arrival))),
        ];
        for (const firstSeen of watchers) {
          await harness.waitFor(() => firstSeen() !== undefined, LIMIT_MS * 2);
          latencies.push(firstSeen()!.at - sent);
        }
      }
    }

    // 2 輪 × 10 組 × （2 個老師連線 + 5 個同組連線）。
    expect(latencies).toHaveLength(2 * G
…（以下省略 402 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/fairness-judging.test.ts`　2026-10-27 13:47:10

### 執行指令：Run fairness-judging integration test　2026-10-27 13:47:11

```bash
timeout 300 npx vitest run --project server server/tests/integration/fairness-judging.test.ts 2>&1 | grep -E "Tests |FAIL|Error|expected|✓|×" | head -20
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/fairness-judging.test.ts (file state is current in your context — no need to Read it back)
```

結果：
```
Tests  3 passed (3)
```

### 執行指令：Run buzzing-scale for both ranking rules　2026-10-27 13:47:24

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/integration/buzzing-scale.test.ts'); s = p.read_text()
pairs = [
("""import { GROUP_COUNT_MAX, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';""",
 """import { GROUP_COUNT_MAX, type RankingRuleId, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';"""),
(""" * 從用戶端送出的那一刻開始計時，每筆被接受的提交在 1 秒內出現在老師連線與同組 5 個連線收到的快照中。
 */""", """ * 從用戶端送出的那一刻開始計時，每筆被接受的提交在 1 秒內出現在老師連線與同組 5 個連線收到的快照中。
 * 005 起純速度與均分上限各跑一次：均分上限在每次產生老師版快照時重算，同樣要在 1 秒內（005 plan Performance Goals）。
 */"""),
("""  it('兩輪各 10 筆同時送出：每筆都在 1 秒內出現在兩個老師連線與同組 5 個連線', { timeout: 30_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ groups: GROUPS, phase: 'running' });""",
"""  for (const rankingRule of ['speed', 'cap'] satisfies RankingRuleId[]) {
  it(`${rankingRule}：兩輪各 10 筆同時送出，每筆都在 1 秒內出現在兩個老師連線與同組 5 個連線`, { timeout: 30_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ groups: GROUPS, phase: 'running', rankingRule });"""),
("""    expect(lines.every((line) => line.outcome.kind === 'accepted')).toBe(true);
  });
});""", """    expect(lines.every((line) => line.outcome.kind === 'accepted')).toBe(true);
  });
  }
});"""),
]
for o, n in pairs:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
timeout 300 npx vitest run --project server server/tests/integration/buzzing-scale.test.ts 2>&1 | grep -E "Tests |FAIL|Error|expected" | head
```

結果：
```
Tests  2 passed (2)
```

### 執行指令：Reindent loop body in scale test　2026-10-27 13:47:33

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/integration/buzzing-scale.test.ts'); lines = p.read_text().split('\n')
start = next(i for i,l in enumerate(lines) if l.startswith('  for (const rankingRule of'))
end = max(i for i,l in enumerate(lines) if l == '  }')
for i in range(start+1, end):
    if lines[i]:
        lines[i] = '  ' + lines[i]
p.write_text('\n'.join(lines))
EOF
sed -n 30,40p server/tests/integration/buzzing-scale.test.ts; tail -8 server/tests/integration/buzzing-scale.test.ts
```

結果：
```
let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  for (const rankingRule of ['speed', 'cap'] satisfies RankingRuleId[]) {
      expect(latencies).toHaveLength(2 * GROUP_COUNT_MAX * (2 + STUDENTS_PER_GROUP));
      expect(Math.max(...latencies)).toBeLessThan(LIMIT_MS);
      const lines = (await harness.eventLines(activityId)) as { seq: number; outcome: { kind: string } }[];
      expect(lines.map((line) => line.seq)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
      expect(lines.every((line) => line.outcome.kind === 'accepted')).toBe(true);
    });
  }
});
```

### 執行指令：Inspect repository tests for upgrade coverage　2026-10-27 13:47:37

```bash
grep -n "it(\|schemaVersion\|rankingRule" server/tests/unit/activities/json-file-activity-repository.test.ts | head -40; sed -n 1,50p server/tests/unit/activities/json-file-activity-repository.test.ts
```

結果：
```
29:  it('資料目錄不存在時回傳空陣列', async () => {
33:  it('保存後 loadAll 讀回相同內容；檔案為 activities/<id>.json，沒有留下 .tmp', async () => {
42:  it('再次保存覆蓋舊版本', async () => {
48:  it('saveSourceFile 寫出 <id>.source.xlsx 並回傳檔名', async () => {
56:  it('格式錯誤、階段與切換紀錄不一致、檔名與編號不一致的檔案略過並記錄 log，其他活動照常讀回', async () => {
80:    it('appendEvent 寫到 <id>.events.jsonl，loadAll 讀回相同的事件；沒有事件檔的活動事件為空', async () => {
92:      expect(text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as unknown)).toEqual(events);
101:    it('序號不連續、組別不在活動中、提交編號重複的事件檔讓該活動被略過，其他活動照常讀回', async () => {
122:    it('1 版的活動檔讀回為 3 版，題目敘述的切換紀錄為空、規則是純速度', async () => {
123:      const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
125:      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify({ ...rest, schemaVersion: 1 }));
127:      expect(loaded?.activity.schemaVersion).toBe(3);
129:      expect(loaded?.activity.rankingRule).toBe('speed');
132:    it('附加的事件不會改變活動檔', async () => {
143:    const lines = async (id = SAMPLE_ACTIVITY_ID) => (await readFile(eventsFile(id), 'utf8')).split('\n');
149:      it(`${name}：截掉這一行，前面的事件照常讀回，log 只記下檔名；之後附加的事件接在完整的最後一行後面`, async () => {
170:    it('中間有無效的 JSON 或不符合 schema 的行時，略過整個活動並列在 skippedFiles', async () => {
186:    it('只有事件檔、沒有活動檔時忽略並記錄 log', async () => {
import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } f
…（以下省略 2358 字元）
```

### 執行指令：Read upgrade test in repository test　2026-10-27 13:47:39

```bash
sed -n 118,135p server/tests/unit/activities/json-file-activity-repository.test.ts
```

結果：
```
expect(loaded.skippedFiles).toEqual(ids.map((id) => `${id}.events.jsonl`));
      expect(warnings.filter((line) => line.msg === '活動的事件紀錄不一致，已略過這個活動')).toHaveLength(3);
    });

    it('1 版的活動檔讀回為 3 版，題目敘述的切換紀錄為空、規則是純速度', async () => {
      const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify({ ...rest, schemaVersion: 1 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity.schemaVersion).toBe(3);
      expect(loaded?.activity.questionTextToggles).toEqual([]);
      expect(loaded?.activity.rankingRule).toBe('speed');
    });

    it('附加的事件不會改變活動檔', async () => {
      await repository.save(sampleActivity());
      const before = await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`));
      await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
```

### 執行指令：Add T035 repository upgrade and invalid-rule tests　2026-10-27 13:47:51

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/unit/activities/json-file-activity-repository.test.ts'); s = p.read_text()
o = """    it('附加的事件不會改變活動檔', async () => {"""
n = """    it('2 版的活動檔（003 建立，沒有規則欄位）讀回為 3 版純速度；更改規則後保存為 3 版（005 tasks T035）', async () => {
      const { rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity({ questionTextToggles: [{ show: true, at: '2026-11-03T06:01:00.000Z', by: STARTED.by }] });
      const file = join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`);
      await repository.save(sampleActivity());
      await writeFile(file, JSON.stringify({ ...rest, schemaVersion: 2 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity).toMatchObject({ schemaVersion: 3, rankingRule: 'speed', rankingRuleChanges: [] });
      expect(loaded?.activity.questionTextToggles).toHaveLength(1);

      const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by: STARTED.by } as const;
      await repository.save({ ...loaded!.activity, revision: 2, rankingRule: 'cap', rankingRuleChanges: [change] });
      const saved = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
      expect(saved).toMatchObject({ schemaVersion: 3, rankingRule: 'cap', rankingRuleChanges: [change] });
    });

    it('規則的更改紀錄不合法（最後一筆和目前的規則不同、在開始之後更改）的活動檔被略過並列在 skippedFiles', async () => {
      const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by: STARTED.by } as const;
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify(sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change] })));
      await writeFile(
        join(dataDir, 'activities', `${OTHER_ID}.json`),
        JSON.stringify(
          sampleActivity({
            id: OTHER_ID,
            code: 'P3R5TW',
            phase: 'running',
            revision: 3,
            transitions: [STARTED],
            rankingRule: 'cap',
            rankingRuleChanges: [{ ...change, at: '2026-11-03T06:06:00.000Z' }],
          }),
        ),
      );
      const loaded = await repository.loadAll();
      expect(loaded.activities).toEqual([]);
      expect(loaded.skippedFiles.toSorted()).toEqual([`${SAMPLE_ACTIVITY_ID}.json`, `${OTHER_ID}.json`].toSorted());
    });

    it('附加的事件不會改變活動檔', async () => {"""
assert s.count(o) == 1
p.write_text(s.replace(o, n))
EOF
timeout 300 npx vitest run --project server server/tests/unit/activities/json-file-activity-repository.test.ts 2>&1 | grep -E "Tests |FAIL|Error|expected|Received" | head
```

結果：
```
Tests  15 passed (15)
```

### 執行指令：Verify invalid-rule files fail for the intended reason　2026-10-27 13:48:03

```bash
cat > server/tests/unit/tmp-check.test.ts <<'EOF'
import { ActivitySchema } from '@buzzer/shared';
import { it } from 'vitest';
import { sampleActivity } from '../helpers/activity-sample';
const by = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;
const STARTED = { from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by } as const;
const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by } as const;
it('x', () => {
  for (const a of [
    sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change] }),
    sampleActivity({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', code: 'P3R5TW', phase: 'running', revision: 3, transitions: [STARTED], rankingRule: 'cap', rankingRuleChanges: [{ ...change, at: '2026-11-03T06:06:00.000Z' }] }),
    sampleActivity({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', code: 'P3R5TW', phase: 'running', revision: 3, transitions: [STARTED], rankingRule: 'cap', rankingRuleChanges: [change] }),
  ]) {
    const r = ActivitySchema.safeParse(a);
    console.log(r.success ? 'OK' : r.error.issues.map((i) => i.message).join(' | '));
  }
});
EOF
timeout 120 npx vitest run --project server server/tests/unit/tmp-check.test.ts 2>&1 | grep -E "OK|規則|revision|stdout" | head; rm server/tests/unit/tmp-check.test.ts
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Print schema issues via failing assertion　2026-10-27 13:48:12

```bash
cat > server/tests/unit/tmp-check.test.ts <<'EOF'
import { ActivitySchema } from '@buzzer/shared';
import { expect, it } from 'vitest';
import { sampleActivity } from '../helpers/activity-sample';
const by = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;
const STARTED = { from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by } as const;
const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by } as const;
it('x', () => {
  const out = [
    sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change] }),
    sampleActivity({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', code: 'P3R5TW', phase: 'running', revision: 3, transitions: [STARTED], rankingRule: 'cap', rankingRuleChanges: [{ ...change, at: '2026-11-03T06:06:00.000Z' }] }),
    sampleActivity({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', code: 'P3R5TW', phase: 'running', revision: 3, transitions: [STARTED], rankingRule: 'cap', rankingRuleChanges: [change] }),
  ].map((a) => { const r = ActivitySchema.safeParse(a); return r.success ? 'OK' : r.error.issues.map((i) => i.message).join(' | '); });
  expect(out).toEqual([]);
});
EOF
timeout 120 npx vitest run --project server server/tests/unit/tmp-check.test.ts 2>&1 | grep -A8 "Expected\|Received" | head -20; rm server/tests/unit/tmp-check.test.ts
```

結果：
```
- Expected
+ Received

- []
+ [
+   "目前的規則和最後一筆更改紀錄不一致",
+   "規則只能在「準備中」更改",
+   "OK",
+ ]
```

### 執行指令：Typecheck and run full suite　2026-10-27 13:48:18

```bash
npm run -s typecheck 2>&1 | tail -5 && timeout 600 npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL" | head
```

結果：
```
Test Files  93 passed (93)
      Tests  983 passed (983)
```

### 執行指令：Commit US2–US4, push, read Phase 7 tasks　2026-10-27 13:49:22

```bash
sed -i -E 's/^- \[ \] (T0(2[5-9]|3[0-6]) )/- [X] \1/' specs/005-fair-ranking/tasks.md && grep -c "^- \[X\]" specs/005-fair-ranking/tasks.md && git add -A server shared web specs/005-fair-ranking/tasks.md && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(005): 均分上限、結果說明與可重現（US2～US4）

- cap-rule.ts：被接受的提交跨題目依序號逐筆處理，已達上限的組跳過、由後面的組遞補；
  最終順位不計被跳過的提交；全部被跳過的題目記錄原因。rankingRuleFor 依活動的規則選擇。
- 老師矩陣：「已達上限（跳過）」標籤與說明、最終順位、遞補說明、沒有成功組的原因；
  純速度的畫面與 003 相同。
- 測試：spec US2 情境 1～6 與 Clarifications、200 個種子的性質測試、老師矩陣、
  真實連線下學生與大螢幕收不到跳過資料、結束與重新啟動後矩陣不變、
  規模測試純速度與均分上限各一次、2 版活動檔升級與不合法的規則紀錄；全部 983 個測試通過。

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 005-fair-ranking 2>&1 | grep -v "moved\|new location"; git log --oneline -1; sed -n '/^## Phase 7/,/^## Dependencies/p' specs/005-fair-ranking/tasks.md
```

結果：
```
36
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
308557a feat(005): 均分上限、結果說明與可重現（US2～US4）
## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T037 [P] 修改 `e2e/helpers/activity.ts` 的 `createActivity(page, name, options?)`：選項 `groupCount`（刪掉多出的組別）與 `rankingRule`（`'speed' | 'cap'`），沒有帶時行為不變；寫 `e2e/fairness.spec.ts`：老師以 T2、2 組、均分上限建立活動；第 1、2 組學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」；開始後依範例送出（每一步等「已送出」）；老師矩陣第 3 題第 1 組顯示「已達上限（跳過）」與「第 1 組已達上限 2 題」、第 2 組顯示「最終第 1 位」與「遞補：第 1 組已達上限」，成功組欄依序是第 1 組、第 1 組、第 2 組、第 2 組；第 1 組學生頁沒有「已達上限」的文字；控制頁的規則只剩唯讀文字
- [ ] T038 [P] 修改 `README.md` 的「頁面與老師 PIN」：`/teacher` 一列加入「建立活動時選擇排名規則（純速度或均分上限）」，`/student` 與大螢幕說明會顯示規則
- [ ] T039 [P] 修改 `docs/traceability.md`：E2、E3、D4、D7、D11、D12、R4、R9 的列加入 005 的 FR、程式位置、自動測試與人工測試編號（E3、D7 的子功能欄已有 005，補上其他欄位）
- [ ] T040 [P] 建立 `docs/manual-tests/005-fair-ranking.md`：依 quickstart 情境 A～H 列出步驟、預期結果、實際結果與截圖欄位（格式同 `docs/manual-tests/003-buzzing.md`）；情境 G 註明在 004 驗收
- [ ] T041 寫 `specs/005-fair-ranking/diagram-verification.md`（憲章原則十）：逐一比對三張圖與實作（plan「圖與程式的對照」），列出差異與處理方式
- [ ] T042 執行 `npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`、`npm run check:secrets` 全部通過；001～003 的測試數量與 T001 相同（只多了新的測試）；`fairness-rule.test.ts` 與 `fairness-judging.test.ts` 連續執行 5 次都通過
- [ ] T043 匯出各 Phase 的 AI 對話紀錄到 `docs/ai-logs/005/`（檔名 `2026-MM-DD-claude-implement-<階段>.md`），提交前以 `npm run check:secrets` 檢查，並確認沒有代理連接埠、PEM 標記、個人資料

---

## Dependencies & Execution Order
```

