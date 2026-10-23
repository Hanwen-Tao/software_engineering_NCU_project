# 003 搶答作答與判定：/speckit-implement Phase 4～7（US2～US5）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：tasks.md T042～T062：判定先後、老師矩陣、結束前看不到別組、依階段收件。

### 執行指令：Check exported activity types and research R-06　2026-10-23 07:37:13

```bash
grep -n "^export type" shared/src/activity.ts; sed -n 140,200p specs/003-buzzing/research.md
```

結果：
```
22:export type Phase = z.infer<typeof PhaseSchema>;
45:export type Group = z.infer<typeof GroupSchema>;
53:export type Round = z.infer<typeof RoundSchema>;
59:export type TransitionBy = z.infer<typeof TransitionBySchema>;
68:export type PhaseTransition = z.infer<typeof PhaseTransitionSchema>;
78:export type QuestionTextToggle = z.infer<typeof QuestionTextToggleSchema>;
90:export type ActivityQuestionSet = z.infer<typeof ActivityQuestionSetSchema>;
185:export type Activity = z.infer<typeof ActivitySchema>;
202:export type ActivitySummary = z.infer<typeof ActivitySummarySchema>;
  - `server/src/buzzing/ranking/ranking-rule.ts` 定義介面：

    '''text
    RankingRule { id; rank(input: { events, questionNumbers, groups }) → QuestionRanking[] }
    QuestionRanking { questionNumber; entries: { groupId, seq, position }[]（被接受的提交依序號排序，position 從 1 起）;
                      winner: { groupId, seq } | null }
    '''

    輸入是完整的事件紀錄（規則自己挑出被接受的提交），輸出是每題的順位與成功組。函式不讀時間、不讀檔、不改輸入。
  - `speed-rule.ts`：每題由序號最小的被接受提交成功；沒有被接受的提交時 `winner` 為 `null`（FR-013）。
  - `ranking/index.ts` 的 `rankingRuleFor(activity)` 選出活動使用的規則；本次一律回傳純速度規則。005 在活動加入規則設定、
    新增「均分上限」規則並在這裡選擇，判定流程與快照不需要修改（FR-014、D11）；005 需要的跳過原因可以加在
    `QuestionRanking` 上，不影響純速度規則。
  - 判定結果不保存；產生老師版快照（以及 004 的結果）時以「事件紀錄 + 規則」重算，同一份紀錄永遠得到同一個結果（FR-015）。
- **Rationale**：純函式可以用固定的事件序列重播測試（同一序列重算 100 次結果相同，SC-001）；不保存結果就不會有
  「紀錄和結果不一致」的問題。
- **Alternatives considered**：每次提交後把成功組寫進活動（多一份要維持一致的資料，換規則時要重算全部）；把規則寫成類別繼承
  （只有一個函式，介面加純函式就夠）。

## R-07 答案正規
…（以下省略 2182 字元）
```

### 執行指令：Create ranking rule interface, speed rule, and selector　2026-10-23 07:37:24

```bash
mkdir -p /home/claude/software_engineering_ncu_project/server/src/buzzing/ranking && cd /home/claude/software_engineering_ncu_project && cat > server/src/buzzing/ranking/ranking-rule.ts <<'EOF'
import type { ActivityEvent, Group } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（FR-015）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與順位；`position` 從 1 起。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  position: number;
}

export interface QuestionRanking {
  questionNumber: number;
  /** 該題被接受的提交，依順位排序。 */
  entries: RankingEntry[];
  /** 成功組；沒有被接受的提交時為 `null`（FR-013）。 */
  winner: { groupId: string; seq: number } | null;
}

/** 005 加入「均分上限」規則時把 `id` 改成 union，並可在 `QuestionRanking` 加上跳過的組與原因。 */
export interface RankingRule {
  id: 'speed';
  rank(input: RankingInput): QuestionRanking[];
}
EOF
cat > server/src/buzzing/ranking/speed-rule.ts <<'EOF'
import type { SubmissionEvent } from '@buzzer/shared';
import type { RankingInput, RankingRule } from './ranking-rule';

/**
 * 純速度規則（FR-013、D4）：每題被接受的提交依伺服器序號排序，序號最小的那一組成功。
 * 先後只看序號，不看任何時間（R10）。
 */
export const speedRule: RankingRule = {
  id: 'speed',
  rank({ events, questionNumbers }: RankingInput) {
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted')
      .toSorted((a, b) => a.seq - b.seq);
    return questionNumbers.map((questionNumber) => {
      const entries = accepted
        .filter((event) => event.questionNumber === questionNumber)
        .map((event, index) => ({ groupId: event.groupId, seq: event.seq, position: index + 1 }));
      const first = entries[0];
      return { questionNumber, entries, winner: first === undefined ? null : { groupId: first.groupId, seq: first.seq } };
    });
  },
};
EOF
cat > server/src/buzzing/ranking/index.ts <<'EOF'
import type { Activity } from '@buzzer/shared';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { speedRule } from './speed-rule';

/**
 * 活動使用的排名規則（FR-014、D11）。本次一律是純速度規則；005 在活動加入規則設定與「均分上限」規則後，
 * 只要在這裡選擇，判定流程與快照都不需要修改。
 */
export function rankingRuleFor(_activity: Activity): RankingRule {
  return speedRule;
}
EOF
grep -n '"lib"\|"target"' tsconfig*.json server/tsconfig.json 2>/dev/null | head
```

結果：
```
tsconfig.base.json:4:    "target": "ES2023",
tsconfig.base.json:5:    "lib": ["ES2023"],
```

### 執行指令：Write and run speed rule tests　2026-10-23 07:37:39

```bash
mkdir -p /home/claude/software_engineering_ncu_project/server/tests/unit/buzzing && cd /home/claude/software_engineering_ncu_project && cat > server/tests/unit/buzzing/speed-rule.test.ts <<'EOF'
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
        { groupId: 'g2', seq: 41, position: 1 },
        { groupId: 'g1', seq: 42, position: 2 },
      ],
      winner: { groupId: 'g2', seq: 41 },
    });
  });

  it('沒有被接受提交的題目 entries 為空、winner 為 null；輸出依 questionNumbers 的順序每題一筆', () => {
    const result = speedRule.rank({ events: EVENTS, questionNumbers: [4, 3, 2, 1], groups });
    expect(result.map((ranking) => ranking.questionNumber)).toEqual([4, 3, 2, 1]);
    expect(result[0]).toEqual({ questionNumber: 4, entries: [], winner: null });
    expect(result[1]?.winner).toEqual({ groupId: 'g4', seq: 44 });
    expect(result[2]).toEqual({ questionNumber: 2, entries: [], winner: null });
  });

  it('輸入的事件順序打亂時仍依序號排序', () => {
    const shuffled = [EVENTS[4]!, EVENTS[2]!, EVENTS[0]!, EVENTS[3]!, EVENTS[1]!];
    expect(speedRule.rank({ events: shuffled, questionNumbers: [1, 3], groups })).toEqual(speedRule.rank({ events: EVENTS, questionNumbers: [1, 3], groups }));
  });

  it('同一個輸入重算 100 次結果完全相同（SC-001 後半）', () => {
    const expected = JSON.stringify(speedRule.rank({ events: EVENTS, questionNumbers: [1, 2, 3, 4], groups }));
    for (let i = 0; i < 100; i += 1) {
      expect(JSON.stringify(speedRule.rank({ events: EVENTS, questionNumbers: [1, 2, 3, 4], groups }))).toBe(expected);
    }
  });

  it('不修改輸入（輸入已凍結）', () => {
    const events = Object.freeze(EVENTS.map((event) => Object.freeze(structuredClone(event))));
    const questionNumbers = Object.freeze([1, 3]);
    expect(() => speedRule.rank({ events, questionNumbers, groups: Object.freeze([...groups]) })).not.toThrow();
    expect(events.map((event) => event.seq)).toEqual([40, 41, 42, 43, 44]);
  });

  it('rankingRuleFor(activity) 本次一律回傳純速度規則', () => {
    expect(rankingRuleFor(activity).id).toBe('speed');
    expect(rankingRuleFor(activityInPhase('ended'))).toBe(speedRule);
  });
});
EOF
npx vitest run --project server server/tests/unit/buzzing/speed-rule.test.ts 2>&1 | grep -E "×|Tests"
```

結果：
```
Tests  6 passed (6)
```

### 執行指令：Add teacher answer matrix to schema and snapshots　2026-10-23 07:38:07

```bash
python3 - <<'EOF'
p='server/tests/unit/buzzing/buzzing-service.test.ts'
s=open(p).read()
a="""    it('別組送來同一個提交編號"""
b="""    it('同一組以不同的提交編號再送一次相同內容：是新的一筆提交，回覆 ALREADY_SUBMITTED（有新的序號）', async () => {
      const { submit, repository } = await setup();
      await submit(3, ['0'], '1'.repeat(32));
      expect((await caught(submit(3, ['0'], '2'.repeat(32)))).code).toBe('ALREADY_SUBMITTED');
      expect(repository.appends.map((append) => [append.event.seq, append.event.outcome.kind])).toEqual([
        [1, 'accepted'],
        [2, 'rejected'],
      ]);
    });

    it('別組送來同一個提交編號"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='shared/src/realtime.ts'
s=open(p).read()
a="export const TeacherSnapshotSchema = z.object({"
b="""/** 老師矩陣的一格：某組某題被接受的提交（003 data-model「老師版」）。 */
export const TeacherAnswerEntrySchema = z.object({
  groupId: GroupIdSchema,
  /** 順位，從 1 起；依排名規則計算，不保存。 */
  position: z.number().int().positive(),
  seq: z.number().int().positive(),
  /** 正規化後的答案，依小題順序。 */
  answers: z.array(z.string()),
  submittedAt: z.iso.datetime(),
});
export type TeacherAnswerEntry = z.infer<typeof TeacherAnswerEntrySchema>;

/** 老師矩陣的一列：一題的成功組與各組的作答；沒有出現在 `entries` 的組別就是還沒送出（FR-019）。 */
export const TeacherQuestionAnswersSchema = z.object({
  questionNumber: z.number().int().positive(),
  winnerGroupId: GroupIdSchema.nullable(),
  /** 依 `position` 排序。 */
  entries: z.array(TeacherAnswerEntrySchema),
});
export type TeacherQuestionAnswers = z.infer<typeof TeacherQuestionAnswersSchema>;

export const TeacherSnapshotSchema = z.object({"""
assert s.count(a)==1; s=s.replace(a,b)
a="""  /** 學生頁目前是否顯示題目敘述（老師頁一律顯示，003 FR-002）。 */
  showQuestionText: z.boolean(),
});"""
b="""  /** 學生頁目前是否顯示題目敘述（老師頁一律顯示，003 FR-002）。 */
  showQuestionText: z.boolean(),
  /** 「題 × 組」矩陣，依回合題目順序每題一筆（003 FR-019）。 */
  answers: z.array(TeacherQuestionAnswersSchema),
});"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='server/src/buzzing/answer-views.ts'
s=open(p).read()
s=s.replace("import type { Activity, ActivityEvent, MyAnswer, Question, QuestionText, SubmissionEvent } from '@buzzer/shared';",
"import type { Activity, ActivityEvent, MyAnswer, Question, QuestionText, SubmissionEvent, TeacherQuestionAnswers } from '@buzzer/shared';")
s=s.replace("import { roundQuestions } from '../activities/rounds';","import { currentRound, roundQuestions } from '../activities/rounds';\nimport { rankingRuleFor } from './ranking';")
s=s.replace(""" * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣在 US3 加入。
 */""",""" * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣由 `teacherAnswers` 產生，只放進老師版快照。
 */""")
s+='''
/**
 * 老師的「題 × 組」矩陣（FR-019）：依回合題目順序每題一筆，順位與成功組由活動的排名規則計算（R-06，不保存）。
 * 被拒收的提交不出現；還沒送出的組別不在 `entries` 中。
 */
export function teacherAnswers(state: ActivityState): TeacherQuestionAnswers[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
  return rankings.map((ranking) => ({
    questionNumber: ranking.questionNumber,
    winnerGroupId: ranking.winner?.groupId ?? null,
    entries: ranking.entries.map((entry) => {
      const event = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        position: entry.position,
        seq: entry.seq,
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    }),
  }));
}
'''
open(p,'w').write(s)

p='server/src/activities/snapshots.ts'
s=open(p).read()
s=s.replace("import { myAnswers, questionDescription, questionTexts } from '../buzzing/answer-views';","import { myAnswers, questionDescription, questionTexts, teacherAnswers } from '../buzzing/answer-views';")
a="""    showQuestionText: currentShowQuestionText(activity),
  };
}

/**
 * 學生版"""
b="""    showQuestionText: currentShowQuestionText(activity),
    answers: teacherAnswers(state),
  };
}

/**
 * 學生版"""
assert s.count(a)==1; s=s.replace(a,b)
s=s.replace("/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱與各組線上人數。 */","/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱、各組線上人數與「題 × 組」矩陣。 */")
open(p,'w').write(s)
EOF
npm run -s typecheck 2>&1 | head
```

結果：
```
tests/helpers/activity-sample.ts(19,3): error TS2719: Type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 11 more ...; serverTime: string; }' is not assignable to type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 11 more ...; serverTime: string; }'. Two different types with this name exist, but they are unrelated.
  Property 'answers' is optional in type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 11 more ...; serverTime: string; }' but required in type '{ round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 11 more ...; serverTime: string; }'.
```

### 執行指令：Fix fixtures and rerun the suite　2026-10-23 07:38:25

```bash
python3 - <<'EOF'
p='web/tests/helpers/activity-sample.ts'
s=open(p).read()
a="    showQuestionText: false,\n    ...overrides,"
b="""    showQuestionText: false,
    answers: [
      { questionNumber: 1, winnerGroupId: null, entries: [] },
      { questionNumber: 2, winnerGroupId: null, entries: [] },
    ],
    ...overrides,"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
p='shared/tests/unit/realtime.test.ts'
s=open(p).read()
a="      showQuestionText: false,\n    };\n    expect(TeacherSnapshotSchema.safeParse(snapshot).success).toBe(true);"
b="      showQuestionText: false,\n      answers: [{ questionNumber: 1, winnerGroupId: 'g2', entries: [{ groupId: 'g2', position: 1, seq: 41, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' }] }],\n    };\n    expect(TeacherSnapshotSchema.safeParse(snapshot).success).toBe(true);\n    expect(TeacherSnapshotSchema.safeParse({ ...snapshot, answers: undefined }).success).toBe(false);"
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
EOF
npm run -s typecheck 2>&1 | head -5; timeout 500 npx vitest run 2>&1 | grep -E "×|FAIL|Test Files|Tests " | head -20
```

結果：
```
Test Files  82 passed (82)
      Tests  870 passed (870)
```

### 執行指令：Add US3 server tests and run them　2026-10-23 07:39:24

```bash
python3 - <<'EOF'
p='server/tests/unit/buzzing/answer-views.test.ts'
s=open(p).read()
s=s.replace("import { MyAnswerSchema } from '@buzzer/shared';","import { MyAnswerSchema, TeacherQuestionAnswersSchema } from '@buzzer/shared';")
s=s.replace("import { acceptedSubmission, myAnswers, questionTexts, toMyAnswer } from '../../../src/buzzing/answer-views';",
"import { acceptedSubmission, myAnswers, questionTexts, teacherAnswers, toMyAnswer } from '../../../src/buzzing/answer-views';\nimport { rankingRuleFor } from '../../../src/buzzing/ranking';")
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('老師的「題 × 組」矩陣（FR-019）', () => {
    const matrixEvents = [
      ...events,
      submissionEvent({ seq: 6, groupId: 'g3', questionNumber: 1, answers: [' GPU ', '系統'] }),
      submissionEvent({ seq: 7, groupId: 'g2', questionNumber: 1, answers: ['CPU', 'OS'], outcome: { kind: 'rejected', reason: 'ANSWER_COUNT_MISMATCH' } }),
    ];

    it('依回合題目順序每題一筆；entries 依順位排序，有組別、順位、序號、正規化後的答案與送出時間', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      expect(matrix.map((row) => row.questionNumber)).toEqual([1, 2, 3, 4]);
      expect(matrix[0]).toEqual({
        questionNumber: 1,
        winnerGroupId: 'g1',
        entries: [
          { groupId: 'g1', position: 1, seq: 4, answers: ['CPU', '作業系統'], submittedAt: matrixEvents[3]!.receivedAt },
          { groupId: 'g3', position: 2, seq: 6, answers: ['GPU', '系統'], submittedAt: matrixEvents[5]!.receivedAt },
        ],
      });
      for (const row of matrix) expect(TeacherQuestionAnswersSchema.parse(row)).toEqual(row);
    });

    it('還沒送出的組別不在 entries 中；被拒收的提交不出現；沒有人送出的題目沒有成功組', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      expect(matrix[1]).toEqual({ questionNumber: 2, winnerGroupId: null, entries: [] });
      expect(matrix[2]?.entries.map((entry) => entry.groupId)).toEqual(['g2']);
      expect(matrix.flatMap((row) => row.entries).map((entry) => entry.seq)).not.toContain(7);
    });

    it('成功組與 rankingRuleFor(activity).rank 的結果相同', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      const ranking = rankingRuleFor(running).rank({ events: matrixEvents, questionNumbers: [1, 2, 3, 4], groups: running.groups });
      expect(matrix.map((row) => row.winnerGroupId)).toEqual(ranking.map((row) => row.winner?.groupId ?? null));
    });
  });
});
'''
open(p,'w').write(s)

p='server/tests/unit/activities/snapshots.test.ts'
s=open(p).read()
a="""    it('老師版有 showQuestionText', () => {"""
b="""    it('老師版有「題 × 組」矩陣，以 TeacherSnapshotSchema 解析通過', () => {
      const snapshot = toTeacherSnapshot(stateOf(running, events), emptyPresence(running), SERVER_TIME);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.answers.map((row) => [row.questionNumber, row.winnerGroupId, row.entries.map((entry) => entry.groupId)])).toEqual([
        [1, null, []],
        [2, null, []],
        [3, 'g1', ['g1']],
        [4, 'g2', ['g2']],
      ]);
    });

    it('老師版有 showQuestionText', () => {"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='server/tests/integration/buzzing-submit.test.ts'
s=open(p).read()
s=s.replace("import { StudentSnapshotSchema } from '@buzzer/shared';","import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';")
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('老師矩陣（FR-019、tasks T048）', () => {
    async function watchingTeacher(): Promise<RecordedClient> {
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      await teacher.emit('teacher:watch', { activityId });
      return teacher;
    }
    const latestMatrix = (teacher: RecordedClient) => TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)).answers;

    it('提交被接受後 1 秒內兩個老師連線都收到相同的矩陣；順位與成功組依伺服器序號', async () => {
      const teachers = [await watchingTeacher(), await watchingTeacher()];
      const started = Date.now();
      await harness.submit(other, 3, ['0']);
      for (const teacher of teachers) await harness.waitFor(() => teacher.received('teacher:snapshot').length === 1, 1_000);
      expect(Date.now() - started).toBeLessThan(1_000);
      const [first, second] = teachers.map(latestMatrix);
      expect(first).toEqual(second);
      expect(first?.[2]).toEqual({
        questionNumber: 3,
        winnerGroupId: 'g2',
        entries: [{ groupId: 'g2', position: 1, seq: 1, answers: ['0'], submittedAt: expect.any(String) }],
      });

      const fourth = await harness.joinStudent(code, 'g4');
      await harness.submit(fourth, 3, ['1']);
      await harness.waitFor(() => teachers[0]!.received('teacher:snapshot').length === 2);
      expect(latestMatrix(teachers[0]!)[2]).toMatchObject({ winnerGroupId: 'g2', entries: [{ groupId: 'g2', position: 1 }, { groupId: 'g4', position: 2 }] });

      await harness.submit(a, 2, ['演算法', ' 堆疊 ']);
      await harness.waitFor(() => teachers[0]!.received('teacher:snapshot').length === 3);
      expect(latestMatrix(teachers[0]!)[1]?.entries).toEqual([{ groupId: 'g1', position: 1, seq: 3, answers: ['演算法', '堆疊'], submittedAt: expect.any(String) }]);
    });

    it('teacher:watch 的回覆快照含完整矩陣（FR-022）', async () => {
      await harness.submit(a, 3, ['0']);
      await harness.submit(other, 3, ['0']);
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      const ack = (await teacher.emit('teacher:watch', { activityId })) as { ok: true; snapshot: unknown };
      const snapshot = TeacherSnapshotSchema.parse(ack.snapshot);
      expect(snapshot.answers[2]?.entries.map((entry) => [entry.groupId, entry.position])).toEqual([
        ['g1', 1],
        ['g2', 2],
      ]);
      expect(snapshot.revision).toBe(2 + 2);
    });
  });
});
'''
open(p,'w').write(s)
EOF
timeout 300 npx vitest run --project server server/tests/unit/buzzing server/tests/unit/activities/snapshots.test.ts server/tests/integration/buzzing-submit.test.ts 2>&1 | grep -E "×|FAIL|Tests|Error" | head
```

結果：
```
Tests  79 passed (79)
```

### 進度清單　2026-10-23 07:39:34

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号
✓ US1 学生作答（MVP）：判断规则、即时事件、作答卡片、老师开关、e2e（已推送）
✱ US2～US3：✓ 纯速度排名规则、重送辨识 ✓ 老师「题 × 组」矩阵（伺服器端）✱ 矩阵画面、先后顺序的整合测试
○ US4～US6：看不到别组、依阶段收件、重新启动后保留
○ 收尾：人工测试纪录、追踪表、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-order.test.ts`　2026-10-23 07:39:53

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-order.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the order integration test five times　2026-10-23 07:39:54

```bash
for i in 1 2 3 4 5; do timeout 300 npx vitest run --project server server/tests/integration/buzzing-order.test.ts 2>&1 | grep -E "×|Tests |Duration"; done
```

結果：
```
Tests  3 passed (3)
   Duration  4.53s (tests 81%, import 14%, transform 5%)
      Tests  3 passed (3)
   Duration  4.40s (tests 82%, import 14%, transform 4%)
      Tests  3 passed (3)
   Duration  4.19s (tests 84%, import 13%, transform 4%)
      Tests  3 passed (3)
   Duration  4.39s (tests 82%, import 14%, transform 4%)
      Tests  3 passed (3)
   Duration  4.35s (tests 83%, import 13%, transform 4%)
```

### 執行指令：Create AnswerMatrix and show it on the control page　2026-10-23 07:40:47

```bash
cat > web/src/pages/teacher/AnswerMatrix.tsx <<'EOF'
import { type TeacherAnswerEntry, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { ANSWER_MATRIX_MESSAGES } from './messages';

/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。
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
                  {group.name}
                </th>
              ))}
              <th scope="col" className="min-w-28 border-2 border-slate-400 px-3 py-2 text-left">
                {ANSWER_MATRIX_MESSAGES.winner}
              </th>
            </tr>
          </thead>
          <tbody>
            {snapshot.round.questions.map((question) => {
              const row = rows.get(question.number);
              const entries = new Map((row?.entries ?? []).map((entry) => [entry.groupId, entry]));
              const winner = row?.winnerGroupId ?? null;
              return (
                <tr key={question.number}>
                  <th scope="row" className={sticky}>
                    第 {question.number} 題
                  </th>
                  {snapshot.groups.map((group) => {
                    const entry = entries.get(group.id);
                    if (entry === undefined) {
                      return (
                        <td key={group.id} className="border-2 border-slate-400 px-3 py-2 text-slate-600">
                          <span aria-label={ANSWER_MATRIX_MESSAGES.notSubmitted}>—</span>
                        </td>
                      );
                    }
                    const won = group.id === winner;
                    return (
                      <td key={group.id} className={`border-2 border-slate-400 px-3 py-2 align-top ${won ? 'bg-green-100' : ''}`}>
                        <Cell entry={entry} labels={question.type === 'group' ? question.subQuestionLabels : null} won={won} />
                      </td>
                    );
                  })}
                  <td className="border-2 border-slate-400 px-3 py-2 font-bold">{winner === null ? '—' : (groupNames.get(winner) ?? winner)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 一格：順位、成功標示、答案（題組依小題標籤分行）與送出時間。 */
function Cell({ entry, labels, won }: { entry: TeacherAnswerEntry; labels: (string | null)[] | null; won: boolean }) {
  return (
    <div className="space-y-1">
      <p className="font-bold">
        {ANSWER_MATRIX_MESSAGES.position(entry.position)}
        {won ? <span className="ml-2 rounded border-2 border-green-900 px-1 text-green-950">{ANSWER_MATRIX_MESSAGES.success}</span> : null}
      </p>
      {labels === null ? (
        <p className="break-words">{entry.answers[0]}</p>
      ) : (
        <ul>
          {entry.answers.map((answer, index) => (
            <li key={`${entry.seq}-${index}`} className="break-words">
              {subQuestionDisplayLabel(labels[index] ?? null, index)} {answer}
            </li>
          ))}
        </ul>
      )}
      <p className="text-base text-slate-700">{formatTaipeiSeconds(new Date(entry.submittedAt))}</p>
    </div>
  );
}
EOF
python3 - <<'EOF'
p='web/src/pages/teacher/messages.ts'
s=open(p).read()
s=s.rstrip()+'''

/** 老師的「題 × 組」矩陣（003 FR-019）。 */
export const ANSWER_MATRIX_MESSAGES = {
  title: '作答狀況（題 × 組）',
  note: '每格是該組被接受的答案與順位；順位與成功組依伺服器收到的先後，「—」表示還沒送出。時間是台北時間。',
  question: '題目',
  winner: '成功組',
  position: (position: number) => `第 ${position} 位`,
  success: '成功',
  notSubmitted: '還沒送出',
};
'''
open(p,'w').write(s)

p='web/src/pages/teacher/ActivityControlPage.tsx'
s=open(p).read()
old_start=s.index("        <div>\n          <h2 className=\"mb-3 text-xl font-bold\">題目（{snapshot.round.questions.length} 題）</h2>")
old_end=s.index("      </div>\n    </section>\n  );\n}", old_start)
block=s[old_start:old_end]
new_block="""        {snapshot.phase === 'preparing' ? <QuestionList snapshot={snapshot} /> : null}
"""
s=s[:old_start]+new_block+s[old_end:]
s=s.replace("""      </div>
    </section>
  );
}""","""      </div>
      {snapshot.phase === 'preparing' ? null : <AnswerMatrix snapshot={snapshot} />}
    </section>
  );
}

/** 準備中：題目清單與題目敘述（002）；開始後改看「題 × 組」矩陣。 */
function QuestionList({ snapshot }: { snapshot: TeacherSnapshot }) {
  return (
"""+block.replace("\n        ","\n    ").replace("        <div>","    <div>",1).rstrip()+"""
  );
}""",1)
s=s.replace("import { PhaseControls } from './PhaseControls';","import { AnswerMatrix } from './AnswerMatrix';\nimport { PhaseControls } from './PhaseControls';")
open(p,'w').write(s)
EOF
sed -n 105,175p web/src/pages/teacher/ActivityControlPage.tsx
```

結果：
```
<h2 className="text-xl font-bold">活動代碼</h2>
        <p className="font-mono text-[72px] leading-tight font-bold tracking-[0.2em]" aria-label={`活動代碼 ${snapshot.code.split('').join(' ')}`}>
          {snapshot.code}
        </p>
        <p className="text-lg">{ACTIVITY_PAGE_MESSAGES.codeHint}</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-bold">組別（{snapshot.groups.length} 組）</h2>
          <ul className="space-y-2" aria-label="各組線上人數">
            {snapshot.groups.map((group) => (
              <li key={group.id} className="flex items-center justify-between rounded border-2 border-slate-300 px-4 py-2 text-lg">
                <span className="font-bold">{group.name}</span>
                <span>線上 {presence.online[group.id] ?? 0} 個頁面</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-slate-700">{ACTIVITY_PAGE_MESSAGES.presenceNote}</p>
        </div>
        {snapshot.phase === 'preparing' ? <QuestionList snapshot={snapshot} /> : null}
      </div>
      {snapshot.phase === 'preparing' ? null : <AnswerMatrix snapshot={snapshot} />}
    </section>
  );
}

/** 準備中：題目清單與題目敘述（002）；開始後改看「題 × 組」矩陣。 */
function QuestionList({ snapshot }: { snapshot: TeacherSnapshot }) {
  return (
    <div>
      <h2 className="mb-3 text-xl font-bold">題目（{snapshot.round.questions.length} 題）</h2>
      <p className="mb-2 text-slate-700">題目集：{snapshot.questionSetName}</p>
      <ol cla
…（以下省略 537 字元）
```

### 執行指令：Write matrix and control page tests and run them　2026-10-23 07:41:14

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/AnswerMatrix.tsx'
s=open(p).read()
a="""                  <th scope="row" className={sticky}>
                    第 {question.number} 題
                  </th>"""
b="""                  <th scope="row" className={`${sticky} min-w-40 align-top`}>
                    第 {question.number} 題
                    {question.description === null ? null : <span className="mt-1 block text-base font-normal text-slate-700">{summarize(question.description, 30)}</span>}
                  </th>"""
assert a in s; s=s.replace(a,b)
s=s.replace("import { ANSWER_MATRIX_MESSAGES } from './messages';","import { summarize } from '../../format';\nimport { ANSWER_MATRIX_MESSAGES } from './messages';")
s=s.replace(" * 組別多時表格左右捲動，題號欄固定在左邊。\n */"," * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。\n */")
open(p,'w').write(s)
EOF
cat > web/tests/answer-matrix.test.tsx <<'EOF'
import type { TeacherSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnswerMatrix } from '../src/pages/teacher/AnswerMatrix';
import { teacherSnapshot } from './helpers/activity-sample';

const AT = '2026-11-03T06:07:01.120Z';

function running(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return teacherSnapshot({
    phase: 'running',
    revision: 5,
    answers: [
      { questionNumber: 1, winnerGroupId: 'g2', entries: [{ groupId: 'g2', position: 1, seq: 2, answers: ['CPU'], submittedAt: AT }, { groupId: 'g1', position: 2, seq: 3, answers: ['GPU'], submittedAt: AT }] },
      { questionNumber: 2, winnerGroupId: 'g3', entries: [{ groupId: 'g3', position: 1, seq: 1, answers: ['演算法', '堆疊'], submittedAt: AT }] },
    ],
    ...overrides,
  });
}

const rows = () => within(screen.getByRole('table')).getAllByRole('row');
const cells = (rowIndex: number) => within(rows()[rowIndex]!).getAllByRole('cell');

describe('AnswerMatrix（003 FR-019、tasks T049）', () => {
  it('列為題目、欄為組別，最右邊是成功組', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const headers = within(rows()[0]!).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['題目', '第 1 組', '第 2 組', '第 3 組', '第 4 組', '成功組']);
    expect(within(rows()[1]!).getByRole('rowheader').textContent).toContain('第 1 題');
    expect(within(rows()[2]!).getByRole('rowheader').textContent).toContain('第 2 題');
  });

  it('已送出的格子顯示「第 n 位」與答案；成功組的格子有「成功」文字；沒送出的格子顯示「—」', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const [g1, g2, g3, g4, winner] = cells(1);
    expect(g2?.textContent).toContain('第 1 位');
    expect(g2?.textContent).toContain('成功');
    expect(g2?.textContent).toContain('CPU');
    expect(g2?.className).toContain('bg-green-100');
    expect(g1?.textContent).toContain('第 2 位');
    expect(g1?.textContent).not.toContain('成功');
    expect(g1?.textContent).toContain('GPU');
    expect(g3?.textContent).toBe('—');
    expect(g4?.textContent).toBe('—');
    expect(winner?.textContent).toBe('第 2 組');
  });

  it('題組的答案依小題標籤分行，並顯示送出時間（台北時間）', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const cell = cells(2)[2]!;
    expect(within(cell).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['（1） 演算法', '（2） 堆疊']);
    expect(cell.textContent).toContain('14:07:01');
  });

  it('沒有成功組時最右邊顯示「—」', () => {
    render(<AnswerMatrix snapshot={running({ answers: [{ questionNumber: 1, winnerGroupId: null, entries: [] }, { questionNumber: 2, winnerGroupId: null, entries: [] }] })} />);
    expect(cells(1).at(-1)?.textContent).toBe('—');
    expect(cells(2).map((cell) => cell.textContent)).toEqual(['—', '—', '—', '—', '—']);
  });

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
EOF
python3 - <<'EOF'
p='web/tests/activity-control-page.test.tsx'
s=open(p).read()
s=s.rstrip()
s+='''

describe('ActivityControlPage 作答矩陣（003 US3、tasks T050）', () => {
  const matrix = () => screen.queryByRole('table');

  it('準備中不顯示矩陣、顯示題目清單；搶答中與已結束顯示矩陣，已結束保留最後的內容', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    await screen.findByText('準備中');
    expect(matrix()).toBeNull();
    expect(screen.getByRole('heading', { name: '題目（2 題）' })).toBeTruthy();

    const answers = [
      { questionNumber: 1, winnerGroupId: 'g2', entries: [{ groupId: 'g2', position: 1, seq: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }] },
      { questionNumber: 2, winnerGroupId: null, entries: [] },
    ];
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running' })));
    expect(matrix()).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '題目（2 題）' })).toBeNull();
    expect(within(matrix()!).queryByText('CPU')).toBeNull();

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 3, phase: 'running', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
    expect(within(matrix()!).getByText('成功')).toBeTruthy();

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 4, phase: 'ended', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
  });

  it('準備中與搶答中顯示「在學生頁顯示題目敘述」開關，已結束時不顯示', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    expect(await screen.findByRole('switch', { name: '在學生頁顯示題目敘述' })).toBeTruthy();
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'ended' })));
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
'''
open(p,'w').write(s)
EOF
npx vitest run --project web web/tests/answer-matrix.test.tsx web/tests/activity-control-page.test.tsx 2>&1 | grep -E "×|Tests|Error" | head
```

結果：
```
Tests  21 passed (21)
```

### 執行指令：Typecheck, run all tests, build, and run e2e　2026-10-23 07:41:23

```bash
npm run -s typecheck 2>&1 | head -5; timeout 500 npx vitest run 2>&1 | grep -E "×|FAIL|Test Files|Tests " | head; npm run -s build >/dev/null 2>&1 && timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -3
```

結果：
```
Test Files  84 passed (84)
      Tests  887 passed (887)
  1 failed
    [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） 
  11 passed (43.5s)
```

### 執行指令：Rerun the failing e2e and read it　2026-10-23 07:43:08

```bash
timeout 300 npx playwright test -c playwright.local.config.ts e2e/activity-session.spec.ts:117 2>&1 | grep -v "^\s*$" | head -40; sed -n 117,185p e2e/activity-session.spec.ts
```

結果：
```
Running 1 test using 1 worker
  ✓  1 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.9s)
  1 passed (27.1s)
test('完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083）', async ({ page, context }) => {
  test.slow();
  const code = await createActivity(page, `E2E 完整 ${Date.now()}`);
  const groups = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];
  const students: Page[] = [];
  for (const group of groups) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  const screen = await context.newPage();
  await screen.goto('/');
  await screen.getByRole('link', { name: /大螢幕/ }).click();
  await screen.getByLabel('活動代碼').fill(code.toLowerCase());
  await screen.getByRole('button', { name: '顯示' }).click();
  await expect(screen).toHaveURL(new RegExp(`/screen/${code}$`, 'u'));
  await expect(screen.getByText(code, { exact: true })).toBeVisible();
  await expect(screen.getByText('準備中')).toBeVisible();
  await expect(screen.getByRole('list', { name: '組別' }).getByRole('listitem')).toHaveText(groups);
  await expect(screen.getByRole('button')).toHaveCount(0);

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(screen.getByText('搶答中')).toBeVisible();
  for (const student of students) {
    await expect(student.getByRole('heading', { nam
…（以下省略 1764 字元）
```

### 執行指令：Rerun full e2e to check for flakiness　2026-10-23 07:43:45

```bash
timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | grep -E "✘|passed|failed|Error|expect|Timeout|›.*:[0-9]+:[0-9]+" | head -30
```

結果：
```
✓   1 [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 (1.1s)
  ✓   2 [chromium] › e2e/activity-session.spec.ts:39:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少 (2.5s)
  ✓   3 [chromium] › e2e/activity-session.spec.ts:66:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」 (3.4s)
  ✓   4 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.3s)
  ✓   5 [chromium] › e2e/activity-session.spec.ts:186:1 › 學生輸入不存在的代碼時顯示找不到 (440ms)
  ✓   6 [chromium] › e2e/buzzing.spec.ts:10:1 › 同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答 (2.5s)
  ✓   7 [chromium] › e2e/import-xlsx.spec.ts:8:1 › 上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目 (851ms)
  ✓   8 [chromium] › e2e/import-xlsx.spec.ts:37:1 › 取消預覽後回到匯入頁，不建立題目集 (696ms)
  ✓   9 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (604ms)
  ✓  10 [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面 (448ms)
  ✓  11 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (392ms)
  ✓  12 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (18ms)
  12 passed (38.6s)
```

### 執行指令：Repeat the long e2e flow four times　2026-10-23 07:44:34

```bash
timeout 580 npx playwright test -c playwright.local.config.ts e2e/activity-session.spec.ts:117 --repeat-each 4 2>&1 | grep -E "✘|✓|passed|failed|Error:|expect\(|Timeout|Received|Expected|at .*spec.ts" | head -30
```

結果：
```
✓  1 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (10.1s)
  ✓  2 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.4s)
  ✓  3 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.4s)
  ✓  4 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (9.6s)
  4 passed (57.6s)
```

### 進度清單　2026-10-23 07:45:40

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号
✓ US1 学生作答（MVP）：判断规则、即时事件、作答卡片、老师开关、e2e
✱ US2～US3：✓ 纯速度排名规则、重送辨识、先后顺序测试（连跑 5 次通过）✓ 老师「题 × 组」矩阵（887 个测试、12 个 e2e 通过）✱ 提交与推送
○ US4～US6：看不到别组、依阶段收件、重新启动后保留
○ 收尾：人工测试纪录、追踪表、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### 執行指令：Commit and push US2 and US3　2026-10-23 07:45:47

```bash
for t in 42 43 44 45 46 47 48 49 50 51 52 53; do sed -i "s/^- \[ \] T0$t /- [X] T0$t /" specs/003-buzzing/tasks.md; done
python3 - <<'EOF'
p='specs/003-buzzing/tasks.md'
s=open(p).read()
a="拒收的以 `server/src/buzzing/submission-rules.ts` 新增的 `describeRejection(state, event)` 由保存的事件重建同一個錯誤與 `details`（R-05）"
b="拒收的以 `server/src/buzzing/submission-rules.ts` 的 `describeRejection(reason, input)` 由保存的事件重建同一個錯誤與 `details`（R-05；US1 的 T036 已一併實作）"
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
EOF
npm run -s check:secrets | tail -1; git add -A; git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(003): US2 判定先後、US3 老師的「題 × 組」矩陣

- 排名規則：server/src/buzzing/ranking/（介面、純速度規則、rankingRuleFor），
  純函式，先後只看伺服器序號；判定結果不保存，每次由事件紀錄重算
- 老師版快照加入 answers（每題成功組與各組的順位、答案、送出時間）
- 老師控制頁：搶答中與已結束顯示 AnswerMatrix（成功組以底色加「成功」文字、
  題號欄固定、組別多時左右捲動、題號下方是題目摘要）；準備中保留題目清單
- 測試：純速度規則（重算 100 次相同、不修改輸入）、兩組同時送出 50 次成功組都是
  序號較小的、同組同時送出 20 次只接受一筆、同一個提交編號只算一次、
  老師矩陣 1 秒內同步（887 個測試、12 個 e2e 通過）

tasks T042～T053。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v "moved\|new location"; git log --oneline -1
```

結果：
```
已檢查 416 個檔案，沒有發現機敏資料。
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
f6ead19 feat(003): US2 判定先後、US3 老師的「題 × 組」矩陣
[This command modified 1 file you've previously read: specs/003-buzzing/tasks.md. Call Read before editing.]
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-visibility.test.ts`　2026-10-23 07:46:13

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-visibility.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the visibility integration test　2026-10-23 07:46:14

```bash
timeout 300 npx vitest run --project server server/tests/integration/buzzing-visibility.test.ts 2>&1 | grep -E "×|Tests |Error|Expected|Received|expected" | head -20
```

結果：
```
Tests  1 passed (1)
```

### 執行指令：Add T055 snapshot invariance test and inspect hook tests　2026-10-23 07:46:29

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/snapshots.test.ts'
s=open(p).read()
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('別組與被拒收的提交不改變第 1 組與大螢幕的快照（003 FR-020、FR-021、tasks T055）', () => {
    it('加入其他組被接受的提交與任何被拒收的提交後，第 1 組的學生版與大螢幕版（不含 serverTime）完全相同', () => {
      const running = activityInPhase('running');
      const base = [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 })];
      const more = [
        ...base,
        submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 3, answers: ['G2-SECRET'] }),
        submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['G1-REJECTED'], outcome: { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } }),
        submissionEvent({ seq: 4, groupId: 'g3', questionNumber: 1, answers: ['', 'x'], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
      ];
      const later = new Date(SERVER_TIME.getTime() + 60_000);
      const { serverTime: _a, ...before } = toStudentSnapshot(stateOf(running, base), 'g1', SERVER_TIME);
      const { serverTime: _b, ...after } = toStudentSnapshot(stateOf(running, more), 'g1', later);
      expect(after).toEqual(before);
      const { serverTime: _c, ...screenBefore } = toScreenSnapshot(stateOf(running, base), SERVER_TIME);
      const { serverTime: _d, ...screenAfter } = toScreenSnapshot(stateOf(running, more), later);
      expect(screenAfter).toEqual(screenBefore);
    });
  });
});
'''
open(p,'w').write(s)
EOF
grep -n "換\|key" web/tests/use-activity-channel.test.tsx | head -20
```

結果：
```
51:    ({ key }: { key: string | null }) =>
53:        key,
60:    { initialProps: { key: initialKey } },
128:  it('重新連線後重新送出加入事件；收到回覆前保留上一份快照，回覆後換成伺服器上目前的狀態', async () => {
158:  it('切換到另一個活動時關閉舊連線、清掉快照與版本號，以新連線重新加入', async () => {
163:    hook.rerender({ key: 'P3R8ST' });
175:  it('key 為 null 時不連線；卸載時關閉連線', () => {
191:        key: 'a1',
```

### 執行指令：Read the activity switch hook test　2026-10-23 07:46:33

```bash
sed -n 155,175p web/tests/use-activity-channel.test.tsx
```

結果：
```
expect(hook.result.current.error).toBeNull();
  });

  it('切換到另一個活動時關閉舊連線、清掉快照與版本號，以新連線重新加入', async () => {
    const { hook, join, fire, factory, socket } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 9 }) });

    hook.rerender({ key: 'P3R8ST' });
    expect(factory.sockets).toHaveLength(2);
    expect(socket(0).closed).toBe(true);
    expect(socket(0).listenerCount('screen:snapshot')).toBe(0);
    expect(hook.result.current.snapshot).toBeNull();
    expect(hook.result.current.status).toBe('connecting');

    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ code: 'P3R8ST', revision: 1 }) });
    expect(hook.result.current.snapshot).toMatchObject({ code: 'P3R8ST', revision: 1 });
  });

  it('key 為 null 時不連線；卸載時關閉連線', () => {
```

### 執行指令：Add T056 and T057 tests and run them　2026-10-23 07:46:45

```bash
python3 - <<'EOF'
p='web/tests/use-activity-channel.test.tsx'
s=open(p).read()
a="  it('key 為 null 時不連線；卸載時關閉連線', () => {"
b="""  it('學生改加入另一組（key 含組別）時先清掉快照與版本號，新組別的版本號比原本的小也會被採用（003 research R-08）', async () => {
    const { hook, join, fire } = setup('activity-1:g1:participant');
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 7 }) });
    expect(hook.result.current.snapshot?.revision).toBe(7);

    hook.rerender({ key: 'activity-1:g2:participant' });
    expect(hook.result.current.snapshot).toBeNull();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 2 }) });
    expect(hook.result.current.snapshot?.revision).toBe(2);
    // 之後的廣播仍依新組別的版本號比較。
    fire('screen:snapshot', screenSnapshot({ revision: 3, phase: 'running' }));
    expect(hook.result.current.snapshot).toMatchObject({ revision: 3, phase: 'running' });
  });

  it('key 為 null 時不連線；卸載時關閉連線', () => {"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='web/tests/student-page.test.tsx'
s=open(p).read()
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  it('已送出的題目只顯示「已送出」、送出時間與本組答案，沒有「第 n 位」「成功」等字樣（003 US4 情境 2）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    const myAnswers = [{ questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }];
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 3, myAnswers }));
    });
    const list = screen.getByRole('list', { name: '本回合的題目' });
    expect(list.textContent).toContain('已送出');
    expect(list.textContent).toContain('送出時間 14:07:01');
    expect(list.textContent).toContain('CPU');
    expect(document.body.textContent).not.toMatch(/第 \\d+ 位|成功|順位|名次/u);
  });
});
'''
open(p,'w').write(s)
EOF
npx vitest run --project web web/tests/use-activity-channel.test.tsx web/tests/student-page.test.tsx 2>&1 | grep -E "×|Tests |Error" | head; npx vitest run --project server server/tests/unit/activities/snapshots.test.ts 2>&1 | grep -E "×|Tests "
```

結果：
```
Tests  21 passed (21)
      Tests  20 passed (20)
```

### 執行指令：Add visibility comments and mark US4 tasks　2026-10-23 07:46:58

```bash
python3 - <<'EOF'
p='web/src/pages/student/StudentPage.tsx'
s=open(p).read()
a="  const channel = useActivityChannel({\n    key: `${identity.activityId}:${identity.groupId}:${identity.participantId}`,"
b="  const channel = useActivityChannel({\n    // key 含組別：各組的版本號各自計算（003 research R-08），換組時要先清掉目前的快照與版本號。\n    key: `${identity.activityId}:${identity.groupId}:${identity.participantId}`,"
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
p='server/src/buzzing/submission-rules.ts'
s=open(p).read()
a="""    case 'ALREADY_SUBMITTED': {
      const accepted = acceptedSubmission(events, groupId, questionNumber);"""
b="""    case 'ALREADY_SUBMITTED': {
      // 只回覆本組被接受的答案，而且經過 toMyAnswer：不帶序號與順位（FR-020）。
      const accepted = acceptedSubmission(events, groupId, questionNumber);"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
EOF
for t in 54 55 56 57 58; do sed -i "s/^- \[ \] T0$t /- [X] T0$t /" specs/003-buzzing/tasks.md; done; grep -c "^- \[X\]" specs/003-buzzing/tasks.md
```

結果：
```
58
[This command modified 1 file you've previously read: specs/003-buzzing/tasks.md. Call Read before editing.]
```

### 執行指令：Add US5 integration tests and run them　2026-10-23 07:47:20

```bash
python3 - <<'EOF'
p='server/tests/integration/buzzing-submit.test.ts'
s=open(p).read()
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('依階段收件（FR-005、tasks T059）', () => {
    it('準備中回覆 SUBMISSION_NOT_OPEN、已結束回覆 SUBMISSION_CLOSED；都寫進事件檔，任何連線都沒有收到新快照', async () => {
      const cases = [
        { phase: 'preparing', code: 'SUBMISSION_NOT_OPEN', message: '搶答還沒開始。' },
        { phase: 'ended', code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。' },
      ] as const;
      for (const expected of cases) {
        const created = await harness.createActivity({ phase: expected.phase });
        const student = await harness.joinStudent(created.code, 'g1');
        const teammate = await harness.joinStudent(created.code, 'g1');
        const teacher = harness.connectTeacher();
        await harness.connected(teacher);
        await teacher.emit('teacher:watch', { activityId: created.id });
        expect(await harness.submit(student, 3, ['0'])).toMatchObject({ ok: false, error: { code: expected.code, message: expected.message } });
        await settle();
        for (const client of [student, teammate, teacher]) expect(client.received(client === teacher ? 'teacher:snapshot' : 'student:snapshot')).toHaveLength(0);
        expect(await harness.eventLines(created.id)).toMatchObject([{ seq: 1, groupId: 'g1', outcome: { kind: 'rejected', reason: expected.code } }]);
      }
    });
  });
});
'''
open(p,'w').write(s)

p='server/tests/integration/buzzing-order.test.ts'
s=open(p).read()
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('結束的邊界（FR-005、US5 情境 3、SC-006、tasks T060）', () => {
    type PhaseAck = { ok: true; snapshot: unknown };

    /** 老師的「結束」與學生的送出在同一個事件迴圈內送出；`submitFirst` 決定誰先送。 */
    async function race(submitFirst: boolean) {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const student = await harness.joinStudent(code, 'g1');
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      await teacher.emit('teacher:watch', { activityId: id });
      const end = () => teacher.emit('teacher:change-phase', { activityId: id, to: 'ended' }) as Promise<PhaseAck>;
      const submit = () => harness.submit(student, 3, ['0']) as Promise<Ack>;
      const [endAck, submitAck] = submitFirst
        ? await Promise.all([submit(), end()]).then(([s, e]) => [e, s] as const)
        : await Promise.all([end(), submit()]);
      for (const client of [student, teacher]) client.close();
      return { endAck, submitAck, lines: (await harness.eventLines(id)) as Line[] };
    }

    it('兩種送出順序各 20 次：被接受時結束的回覆快照含這筆，被拒收時原因是 SUBMISSION_CLOSED 且不含', async () => {
      const outcomes = { accepted: 0, rejected: 0 };
      for (const submitFirst of [true, false]) {
        for (let round = 0; round < 20; round += 1) {
          const { endAck, submitAck, lines } = await race(submitFirst);
          expect(endAck.ok).toBe(true);
          const matrix = TeacherSnapshotSchema.parse(endAck.snapshot).answers;
          const entries = matrix.find((row) => row.questionNumber === 3)?.entries ?? [];
          if (submitAck.ok) {
            outcomes.accepted += 1;
            expect(entries.map((entry) => entry.groupId)).toEqual(['g1']);
            expect(lines[0]?.outcome).toEqual({ kind: 'accepted' });
          } else {
            outcomes.rejected += 1;
            expect(submitAck.error.code).toBe('SUBMISSION_CLOSED');
            expect(entries).toEqual([]);
            expect(lines[0]?.outcome).toEqual({ kind: 'rejected', reason: 'SUBMISSION_CLOSED' });
          }
        }
      }
      expect(outcomes.accepted + outcomes.rejected).toBe(40);
    });

    it('結束之後再送出 100 筆，100% 被拒收，老師矩陣不變（SC-006）', async () => {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const students = await Promise.all(['g1', 'g2', 'g3', 'g4'].map((groupId) => harness.joinStudent(code, groupId)));
      await harness.submit(students[1]!, 3, ['0']);
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      const ended = (await teacher.emit('teacher:change-phase', { activityId: id, to: 'ended' })) as PhaseAck;
      const before = TeacherSnapshotSchema.parse(ended.snapshot).answers;

      const acks = (await Promise.all(Array.from({ length: 100 }, (_, index) => harness.submit(students[index % 4]!, (index % 4) + 1, index % 4 < 2 ? ['A', 'B'] : ['A'])))) as Ack[];
      expect(acks.filter((ack) => !ack.ok && ack.error.code === 'SUBMISSION_CLOSED')).toHaveLength(100);
      const watch = (await teacher.emit('teacher:watch', { activityId: id })) as PhaseAck;
      expect(TeacherSnapshotSchema.parse(watch.snapshot).answers).toEqual(before);
      expect(teacher.received('teacher:snapshot')).toHaveLength(0);
      expect(await harness.eventLines(id)).toHaveLength(101);
    });
  });
});
'''
open(p,'w').write(s)
EOF
timeout 300 npx vitest run --project server server/tests/integration/buzzing-order.test.ts server/tests/integration/buzzing-submit.test.ts 2>&1 | grep -E "×|Tests |Error|Expected|Received" | head
```

結果：
```
Tests  14 passed (14)
```

### 執行指令：Add ended view for students and US5 web tests　2026-10-23 07:47:53

```bash
python3 - <<'EOF'
p='web/src/pages/student/StudentPhaseView.tsx'
s=open(p).read()
s=s.replace("import type { StudentSnapshot } from '@buzzer/shared';","import { type StudentSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';")
s=s.replace("import { STUDENT_MESSAGES } from './messages';","import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';")
a="""      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
    </section>
  );
}
"""
b="""      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
      {snapshot.phase === 'ended' ? <EndedAnswers snapshot={snapshot} /> : null}
    </section>
  );
}

/** 已結束：作答區鎖住，只列出本組送出的題目與答案（唯讀；結果由 004 補上，FR-019）。 */
function EndedAnswers({ snapshot }: { snapshot: StudentSnapshot }) {
  const questions = new Map(snapshot.round.questions.map((question) => [question.number, question]));
  if (snapshot.myAnswers.length === 0) return <p className="text-center text-lg">{STUDENT_MESSAGES.endedNoAnswers}</p>;
  return (
    <div className="space-y-3">
      <h2 className="text-xl font-bold">{STUDENT_MESSAGES.endedAnswers}</h2>
      <ul className="space-y-3" aria-label={STUDENT_MESSAGES.endedAnswers}>
        {snapshot.myAnswers.map((answer) => {
          const labels = questions.get(answer.questionNumber)?.subQuestionLabels ?? [];
          const group = labels.length > 1;
          return (
            <li key={answer.questionNumber} className="rounded-lg border-2 border-slate-300 px-4 py-3 text-lg">
              <p>
                <span className="font-bold">第 {answer.questionNumber} 題</span>
                <span className="ml-3 text-slate-700">{ANSWER_MESSAGES.submittedAt(formatTaipeiSeconds(new Date(answer.submittedAt)))}</span>
              </p>
              {answer.answers.map((value, index) => (
                <p key={`${answer.questionNumber}-${index}`} className="break-words">
                  {group ? <span className="mr-2 font-bold">{subQuestionDisplayLabel(labels[index] ?? null, index)}</span> : null}
                  {value}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
"""
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)
p='web/src/pages/student/messages.ts'
s=open(p).read()
a="  endedHint: '謝謝參與！結果會由老師公布。',\n"
b="  endedHint: '謝謝參與！結果會由老師公布。',\n  endedAnswers: '本組送出的答案',\n  endedNoAnswers: '本組這次沒有送出任何題目。',\n"
assert s.count(a)==1; s=s.replace(a,b)
open(p,'w').write(s)

p='web/tests/student-page.test.tsx'
s=open(p).read()
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+'''
  describe('依階段（003 US5、tasks T061）', () => {
    async function joined(snapshot: StudentSnapshot, respond?: FakeSocket['respond']) {
      writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
      stubFetch(() => 'network-error');
      renderStudent();
      return connect(
        respond ??
          (async (event) => (event === 'student:join' ? { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot } : { ok: true })),
      );
    }

    it('準備中只有等待畫面，沒有作答區', async () => {
      await joined(studentSnapshot('g1'));
      await screen.findByRole('heading', { name: '等待老師開始' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('button', { name: '送出' })).toBeNull();
    });

    it('已結束時作答區鎖住，顯示「搶答已結束」與本組已送出的題目和答案', async () => {
      const myAnswers = [
        { questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' },
      ];
      await joined(studentSnapshot('g1', { phase: 'ended', revision: 4, myAnswers }));
      await screen.findByRole('heading', { name: '搶答已結束' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('button', { name: '送出' })).toBeNull();
      const list = screen.getByRole('list', { name: '本組送出的答案' });
      expect(list.textContent).toContain('第 1 題');
      expect(list.textContent).toContain('送出時間 14:07:01');
      expect(list.textContent).toContain('CPU');
    });

    it('已結束且本組沒有送出時說明沒有送出任何題目', async () => {
      await joined(studentSnapshot('g1', { phase: 'ended', revision: 3 }));
      expect(await screen.findByText('本組這次沒有送出任何題目。')).toBeTruthy();
    });

    it('送出途中活動結束、伺服器回覆 SUBMISSION_CLOSED 時顯示伺服器的訊息，輸入保留', async () => {
      const running = studentSnapshot('g1', { phase: 'running', revision: 2 });
      await joined(running, async (event) => {
        if (event === 'student:join') return { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot: running };
        return { ok: false, error: { code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。', hint: '結果會由老師公布。' } };
      });
      fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: 'CPU' } });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '送出' }));
      });
      expect(screen.getByText('搶答已結束，不能再送出。')).toBeTruthy();
      expect(screen.getByText('結果會由老師公布。')).toBeTruthy();
      expect(screen.getByLabelText<HTMLInputElement>('第 1 題 答案').value).toBe('CPU');
    });
  });
});
'''
open(p,'w').write(s)
EOF
npx vitest run --project web web/tests/student-page.test.tsx 2>&1 | grep -E "×|Tests |Error" | head
```

結果：
```
Tests  15 passed (15)
```

### 執行指令：Mark US5, typecheck, and run all tests　2026-10-23 07:48:01

```bash
for t in 59 60 61 62; do sed -i "s/^- \[ \] T0$t /- [X] T0$t /" specs/003-buzzing/tasks.md; done; npm run -s typecheck 2>&1 | head -5; timeout 500 npx vitest run 2>&1 | grep -E "×|FAIL|Test Files|Tests " | head; npm run -s check:secrets | tail -1
```

結果：
```
Test Files  85 passed (85)
      Tests  898 passed (898)
已檢查 417 個檔案，沒有發現機敏資料。
[This command modified 1 file you've previously read: specs/003-buzzing/tasks.md. Call Read before editing.]
```

### 執行指令：Commit and push US4 and US5　2026-10-23 07:48:50

```bash
git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(003): US4 結束前學生看不到別組、US5 依階段收件

- 學生頁「已結束」：作答區鎖住，列出本組送出的題目與答案（唯讀）
- 測試：記錄第 1 組兩個連線與大螢幕從加入到結束收到的全部內容，別組送出 12 筆
  與被拒收 2 筆時訊息數不變、別組答案與序號、順位欄位出現 0 次、版本號只隨本組
  看得到的變化遞增（SC-002）；快照不受別組與被拒收的提交影響；換組時清掉版本號；
  「結束」與送出同時發生兩種順序各 20 次，結果與伺服器處理順序一致；結束後 100 筆
  全部拒收、矩陣不變（SC-006）；準備中、已結束的拒收（898 個測試通過）

tasks T054～T062。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v "moved\|new location"; git log --oneline -1
```

結果：
```
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
1aa00c0 feat(003): US4 結束前學生看不到別組、US5 依階段收件
```

