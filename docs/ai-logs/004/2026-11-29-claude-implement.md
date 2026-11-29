# 004 結果與匯出：/speckit-implement Phase 1～7（實作與 e2e）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留 Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
> Gmail 的讀取只留下呼叫，不收錄信件內容；組員姓名與 email 已移除。
>
> 說明：共用型別、結果計算、學生與大螢幕結果、已送出組數、CSV、寫回 Google 試算表與還原、老師結果區與匯出區、e2e。

### 執行指令：Run baseline test suite in background　2026-11-29 14:16:18

```bash
(npm test > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log)
```

結果：
```
Command running in background with ID: b2d9cmtni. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/b2d9cmtni.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### Claude　2026-11-29 14:16:20

Now shared types.

### 執行指令：Check shared api style and schema count test　2026-11-29 14:16:21

```bash
cat shared/src/api/activities.ts | head -40 && ls shared/tests/unit && grep -n "36\|schemas" shared/tests/unit/*.test.ts | head
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, ActivitySummarySchema, PhaseSchema } from '../activity';
import { RankingRuleIdSchema } from '../fairness';
import { GroupViewSchema } from '../realtime';

/** 活動的 HTTP API（002 contracts/http-api.md）。 */

/**
 * 建立活動。`groups` 只限制為最多 50 個字串（避免過大的請求）；組數與組名的規則由活動服務檢查，
 * 才能回傳指出是哪一組的訊息（FR-006、FR-007）。`name` 省略時使用題目集名稱。
 * `rankingRule` 省略時為純速度（005 contracts/http-api.md），舊的呼叫端不用修改。
 */
export const CreateActivityRequestSchema = z.object({
  questionSetId: z.string().min(1).max(64),
  name: z.string().max(1000).optional(),
  groups: z.array(z.string().max(1000)).max(50),
  rankingRule: RankingRuleIdSchema.optional(),
});
export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;

export const CreateActivityResponseSchema = z.object({ activity: ActivitySummarySchema });
export type CreateActivityResponse = z.infer<typeof CreateActivityResponseSchema>;

/** 活動清單，依建立時間由新到舊（FR-011）。 */
export const ActivityListResponseSchema = z.object({ activities: z.array(ActivitySummarySchema) });
export type ActivityListResponse = z.infer<typeof ActivityListResponseSchema>;

/** 學生以代碼查詢活動的公開資訊與組別清單（FR-012、FR-014）。 */
export const StudentActivityResponseSchema = z.strictObject({
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
});
export type StudentActivityResponse = z.infer<typeof StudentActivityResponseSchema>;
activity.test.ts
answers.test.ts
buzzing.test.ts
cell-ref.test.ts
fairness.test.ts
realtime.test.ts
schemas.test.ts
taipei-time.test.ts
shared/tests/unit/schemas.test.ts:214:    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(36);
```

### 執行指令：Check baseline test results　2026-11-29 14:16:24

```bash
tail -30 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log | grep -E "Test Files|Tests|exit|Duration"
```

結果：
```
exit=127
```

### 執行指令：Inspect test failure　2026-11-29 14:16:26

```bash
cat /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log | head; ls node_modules | head -3; cat package.json | grep -A12 '"scripts"'
```

結果：
```
> classroom-buzzer@0.1.0 test
> vitest run

sh: 1: vitest: not found
exit=127
ls: cannot access 'node_modules': No such file or directory
  "scripts": {
    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
    "build": "npm run typecheck && npm run build -w web",
    "start": "npm run start -w server",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
    "check:secrets": "node scripts/check-secrets.mjs"
  },
  "devDependencies": {
    "@playwright/test": "^1.64.1",
    "@types/node": "^22.20.5",
    "concurrently": "^10.0.6",
```

### 執行指令：Install deps and run baseline tests in background　2026-11-29 14:16:32

```bash
ls /home/user/w005/node_modules | wc -l && (npm ci --no-audit --no-fund > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/npmci.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/npmci.log; npm test > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log 2>&1; echo "exit=$?" >> /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log)
```

結果：
```
Command running in background with ID: b70u8ho2r. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/b70u8ho2r.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### Claude　2026-11-29 14:16:33

Now write shared files.

### 執行指令：Create shared results and export types　2026-11-29 14:16:57

```bash
cat > shared/src/results.ts <<'EOF'
import { z } from 'zod';
import { GroupIdSchema } from './activity';

/**
 * 004 的公開結果（data-model「PublicQuestionResult」、research R-02）：學生頁與大螢幕看到的每題結果。
 * 只有成功組附上答案，其他組只有組別代碼與原始順位（R8、FR-002、FR-022）；伺服器產生時就去掉非成功組的答案，
 * strict schema 保證沒有多出的欄位（SC-007）。`ranking` 是空陣列就是「沒有組別送出」。
 */
export const PublicQuestionResultSchema = z
  .strictObject({
    questionNumber: z.number().int().positive(),
    /** 成功組與它正規化後的答案（依小題順序）；沒有成功組時為 `null`。 */
    winner: z.strictObject({ groupId: GroupIdSchema, answers: z.array(z.string()) }).nullable(),
    /** 所有被接受提交的組（含成功組），依原始順位；沒有答案。 */
    ranking: z.array(z.strictObject({ groupId: GroupIdSchema, position: z.number().int().positive() })),
    /** 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null`。 */
    noWinnerNote: z.string().nullable(),
  })
  .refine((result) => result.winner === null || result.ranking.some((entry) => entry.groupId === result.winner?.groupId), {
    message: '成功組必須出現在順位清單中',
    path: ['winner'],
  })
  .refine((result) => result.winner === null || result.noWinnerNote === null, { message: '有成功組時沒有「沒有成功組」的原因', path: ['noWinnerNote'] });
export type PublicQuestionResult = z.infer<typeof PublicQuestionResultSchema>;

/** 大螢幕「搶答中」每題已送出的組數（E4-3、FR-021）：只計被接受的提交，不含組名、答案與順位。 */
export const SubmittedCountSchema = z.strictObject({
  questionNumber: z.number().int().positive(),
  count: z.number().int().nonnegative(),
});
export type SubmittedCount = z.infer<typeof SubmittedCountSchema>;

/** 沒有任何被接受提交的題目在結果頁、學生頁、大螢幕、CSV 與匯出預覽中的標示（FR-001、FR-015）。 */
export const NO_SUBMISSION_TEXT = '沒有組別送出';
EOF
cat > shared/src/api/export.ts <<'EOF'
import { z } from 'zod';

/**
 * 004 匯出到 Google 試算表與還原的 HTTP API（contracts/http-api.md）。
 * 試算表的目前內容以文字顯示（數字、布林轉成文字），空白為 `null`。
 */

export const ExportUnavailableReasonSchema = z.enum(['NOT_ENDED', 'NOT_GOOGLE', 'GOOGLE_DISABLED']);
export type ExportUnavailableReason = z.infer<typeof ExportUnavailableReasonSchema>;

export const ExportHistoryEntrySchema = z.object({
  kind: z.enum(['export', 'restore']),
  at: z.iso.datetime(),
  cellCount: z.number().int().nonnegative(),
});
export type ExportHistoryEntry = z.infer<typeof ExportHistoryEntrySchema>;

/** 匯出區的狀態（`GET /activities/:id/export`）。 */
export const ExportStatusSchema = z.object({
  available: z.boolean(),
  reason: ExportUnavailableReasonSchema.nullable(),
  /** 不能匯出時的原因與下一步；可以匯出時為 `null`。 */
  message: z.string().nullable(),
  serviceAccountEmail: z.string().nullable(),
  spreadsheetTitle: z.string().nullable(),
  sheetName: z.string().nullable(),
  canRestore: z.boolean(),
  history: z.array(ExportHistoryEntrySchema),
});
export type ExportStatus = z.infer<typeof ExportStatusSchema>;
export const ExportStatusResponseSchema = z.object({ status: ExportStatusSchema });
export type ExportStatusResponse = z.infer<typeof ExportStatusResponseSchema>;

/** 定位比對的一項差異（Q11、data-model「RelocationDifference」）；放在 `EXPORT_MISMATCH` 的 `details.differences`。 */
export const RelocationDifferenceSchema = z.
…（以下省略 3918 字元）
```

結果：
```
      FILE_TOO_LARGE: 413,
      PREVIEW_NOT_FOUND: 404,
      PREVIEW_HAS_ERRORS: 409,
      SHEET_NOT_FOUND: 404,
      QUESTION_SET_NOT_FOUND: 404,
      NOT_FOUND: 404,
      INTERNAL_ERROR: 500,
    });
    // 001 的 13 個、002 的 12 個、003 的 10 個、005 的 1 個。
    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);
    expect(API_ERROR_STATUS.RANKING_RULE_LOCKED).toBe(409);
  });

  it('建立題目集：name 可省略，提供時去除前後空白', () => {
    expect(CreateQuestionSetRequestSchema.parse({ previewId: 'p' })).toEqual({ previewId: 'p' });
    expect(CreateQuestionSetRequestSchema.parse({ previewId: 'p', name: ' 第三週 ' })).toEqual({ previewId: 'p', name: '第三週' });
```

### 執行指令：Update realtime snapshot schemas　2026-11-29 14:17:08

```bash
python3 - <<'EOF'
p='shared/tests/unit/schemas.test.ts'; s=open(p).read()
s=s.replace("    // 001 的 13 個、002 的 12 個、003 的 10 個、005 的 1 個。\n    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);\n    expect(API_ERROR_STATUS.RANKING_RULE_LOCKED).toBe(409);","    // 001 的 13 個、002 的 12 個、003 的 10 個、005 的 1 個、004 的 7 個。\n    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);\n    expect(API_ERROR_STATUS.RANKING_RULE_LOCKED).toBe(409);\n    expect(API_ERROR_STATUS.EXPORT_PERMISSION_DENIED).toBe(403);\n    expect(API_ERROR_STATUS.EXPORT_PLAN_NOT_FOUND).toBe(404);\n    expect(API_ERROR_STATUS.EXPORT_WRITE_FAILED).toBe(502);")
open(p,'w').write(s)
p='shared/src/realtime.ts'; s=open(p).read()
s=s.replace("import { QuestionTypeSchema } from './guided-notes';","import { QuestionTypeSchema } from './guided-notes';\nimport { PublicQuestionResultSchema, SubmittedCountSchema } from './results';")
s=s.replace("""  /** 開關關閉時為 `null`；開啟時依回合題目順序每題一筆。 */
  questionTexts: z.array(QuestionTextSchema).nullable(),
});""","""  /** 開關關閉時為 `null`；開啟時依回合題目順序每題一筆。 */
  questionTexts: z.array(QuestionTextSchema).nullable(),
  /** 004：只有「已結束」時是陣列，依回合題目順序每題一筆；只有成功組的答案（FR-002、R8、R9）。 */
  results: z.array(PublicQuestionResultSchema).nullable(),
});""")
s=s.replace("""/** 大螢幕版：只有公開資訊，結束前不含任何答案（FR-028）。 */
export const ScreenSnapshotSchema = z.strictObject(publicShape);""","""/**
 * 大螢幕版：公開資訊、每題已送出的組數，以及結束後的結果（FR-028；004 FR-021、FR-022）。
 * 結束前不含任何答案與組別的作答狀態，只有組數。
 */
export const ScreenSnapshotSchema = z.strictObject({
  ...publicShape,
  /** 004：每題被接受的提交數，依回合題目順序（E4-3）。 */
  submittedCounts: z.array(SubmittedCountSchema),
  /** 004：只有「已結束」時是陣列；內容與學生版相同。 */
  results: z.array(PublicQuestionResultSchema).nullable(),
});""")
open(p,'w').write(s)
EOF
grep -n "ScreenSnapshot\|StudentSnapshot" shared/tests/unit/realtime.test.ts | head -20
```

結果：
```
9:  ScreenSnapshotSchema,
13:  StudentSnapshotSchema,
37:    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
38:    expect(StudentSnapshotSchema.safeParse({ ...snapshot, presence: { activityId: 'a', online: {} } }).success).toBe(false);
39:    expect(StudentSnapshotSchema.safeParse({ ...snapshot, otherGroups: [] }).success).toBe(false);
40:    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myGroup: { id: 'g1', name: '第 1 組', answers: [] } }).success).toBe(false);
42:    expect(StudentSnapshotSchema.safeParse(withDescription).success).toBe(false);
46:    expect(ScreenSnapshotSchema.safeParse(publicInfo).success).toBe(true);
47:    expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' } }).success).toBe(false);
48:    expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, presence: { activityId: 'a', online: {} } }).success).toBe(false);
148:    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
150:      expect(StudentSnapshotSchema.safeParse({ ...snapshot, [key]: [] }).success).toBe(false);
152:    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myAnswers: [{ ...answer, seq: 1 }] }).success).toBe(false);
153:    expect(StudentSnapshotSchema.safeParse({ ...snapshot, questionTexts: [{ ...texts[0], answer: 'CPU' }] }).success).toBe(false);
155:    expect(StudentSnapshotSchema.safeParse(withoutAnswers).success).toBe(false);
187:    expect(ScreenSnapshotSchema.safeParse(withoutRule).success).toBe(false);
188:    expect(StudentSnapshotSchema.safeParse({ ...student, rankingRule: undefined }).success).toBe(false);
189:    expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, rankingRule: { id: 'cap', cap: 2 } }).success).toBe(true);
194:      expect(StudentSnapshotSchema.safeParse({ ...student, ...extra }).success).toBe(false);
195:      expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, ...extra }).success).toBe(false);
```

### 執行指令：Check install and baseline test results　2026-11-29 14:17:12

```bash
tail -3 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/npmci.log; grep -E "Test Files|Tests  |exit=|FAIL" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/baseline-test.log | head -20
```

結果：
```
added 473 packages in 5s
exit=0
 Test Files  93 passed (93)
      Tests  961 passed (961)
exit=0
```

### 執行指令：Read realtime test fixtures　2026-11-29 14:17:16

```bash
sed -n 15,50p shared/tests/unit/realtime.test.ts && sed -n 135,200p shared/tests/unit/realtime.test.ts
```

結果：
```
  RankingRuleViewSchema,
  TeacherSnapshotSchema,
} from '../../src';

const publicInfo = {
  activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
  code: 'K7M2QX',
  name: '計算機概論學習單',
  phase: 'preparing',
  groups: [
    { id: 'g1', order: 1, name: '第 1 組' },
    { id: 'g2', order: 2, name: '第 2 組' },
  ],
  round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] }] },
  rankingRule: { id: 'speed', cap: null },
  revision: 1,
  serverTime: '2026-11-03T06:00:00.000Z',
} as const;

describe('即時事件 schema（002 contracts/realtime.md）', () => {
  it('學生版快照只允許公開資訊與自己的組別（strict，R-05）', () => {
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [], showQuestionText: false, questionTexts: null };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, presence: { activityId: 'a', online: {} } }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, otherGroups: [] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myGroup: { id: 'g1', name: '第 1 組', answers: [] } }).success).toBe(false);
    const withDescription = { ...snapshot, round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: '題組' }] } };
    expect(StudentSnapshotSchema.safeParse(withDescription).success).toBe(false);
  });

  it('大螢幕版只允許公開資訊（strict，FR-028）', () => {
    expect(ScreenSnapshotSchema.safeParse(publicInfo).success).toBe(true);
    expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' } }).success).toBe(false);
    expect(ScreenSnapshotSchema.safeParse({ ...publicInfo, presence: { activityId: 'a', online: {} } }).success).toBe(false);
  });


  it('本組的作答狀態沒有序號、順位與成功與否（FR-020）', () => {
    const answer = { questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' };
    expect(MyAnswerSchema.safeParse(answer).success).toBe(true);
    expect(MyAnswerSchema.safeParse({ ...answer, seq: 41 }).success).toBe(false);
    expect(MyAnswerSchema.safeParse({ ...answer, position: 1 }).success).toBe(false);
    expect(MyAnswerSchema.safeParse({ ...answer, winner: true }).success).toBe(false);
  });

  it('學生版有本組的作答狀態與題目敘述；多出答案、序號、順位、成功組或矩陣時失敗（FR-020、R9）', () => {
    const answer = { questionNumber: 1, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' };
    const texts = [{ number: 1, description: '題組', subQuestions: ['第一小題', null] }];
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [answer], showQuestionText: true, questionTexts: texts };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    for (const key of ['answers', 'seq', 'position', 'winnerGroupId', 'entries']) {
      expect(StudentSnapshotSchema.safeParse({ ...snapshot, [key]: [] }).success).toBe(false);
    }
 
…（以下省略 2618 字元）
```

### 執行指令：Update realtime tests, find snapshot builders　2026-11-29 14:17:23

```bash
python3 - <<'EOF'
p='shared/tests/unit/realtime.test.ts'; s=open(p).read()
s=s.replace("""  serverTime: '2026-11-03T06:00:00.000Z',
} as const;
""","""  serverTime: '2026-11-03T06:00:00.000Z',
} as const;

/** 大螢幕版的公開資訊加上 004 的已送出組數與結果。 */
const screenInfo = { ...publicInfo, submittedCounts: [{ questionNumber: 1, count: 0 }], results: null };
""",1)
s=s.replace("ScreenSnapshotSchema.safeParse(publicInfo","ScreenSnapshotSchema.safeParse(screenInfo").replace("ScreenSnapshotSchema.safeParse({ ...publicInfo","ScreenSnapshotSchema.safeParse({ ...screenInfo")
s=s.replace("const { rankingRule: _omitted, ...withoutRule } = publicInfo;","const { rankingRule: _omitted, ...withoutRule } = screenInfo;")
s=s.replace("questionTexts: null }","questionTexts: null, results: null }").replace("questionTexts: texts }","questionTexts: texts, results: null }")
open(p,'w').write(s)
EOF
grep -rln "questionTexts:\|ScreenSnapshot\b\|screen:snapshot" server/tests web/tests web/src server/src e2e | head -30
```

結果：
```
server/tests/integration/realtime-scale.test.ts
server/tests/integration/buzzing-question-text.test.ts
server/tests/integration/fairness-rule.test.ts
server/tests/integration/buzzing-visibility.test.ts
server/tests/integration/realtime-sync.test.ts
server/tests/integration/realtime-auth.test.ts
server/tests/unit/activities/snapshots.test.ts
web/tests/answer-sheet.test.tsx
web/tests/screen-join-address.test.tsx
web/tests/student-page.test.tsx
web/tests/screen-page.test.tsx
web/tests/use-activity-channel.test.tsx
web/src/realtime/useActivityChannel.ts
web/src/pages/screen/ScreenPage.tsx
server/src/realtime/broadcaster.ts
server/src/realtime/activity-channel.ts
server/src/activities/snapshots.ts
```

### 執行指令：Read rounds and SubmissionEvent　2026-11-29 14:17:26

```bash
sed -n 1,40p server/src/activities/rounds.ts && grep -n "SubmissionEvent\b" -A25 shared/src/buzzing.ts | head -50
```

結果：
```
import type { Activity, Question, Round } from '@buzzer/shared';

/** 目前的回合；本次只有一個（D1）。 */
export function currentRound(activity: Activity): Round {
  const round = activity.rounds[0];
  if (round === undefined) throw new Error(`活動 ${activity.id} 沒有回合`);
  return round;
}

/** 目前回合的題目，依回合的題號順序。 */
export function roundQuestions(activity: Activity): Question[] {
  const byNumber = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return currentRound(activity).questionNumbers.map((number) => {
    const question = byNumber.get(number);
    if (question === undefined) throw new Error(`活動 ${activity.id} 的回合包含不存在的第 ${number} 題`);
    return question;
  });
}

/** 本回合的某一題；題號不在本回合時為 `null`（003 FR-011）。 */
export function roundQuestion(activity: Activity, questionNumber: number): Question | null {
  if (!currentRound(activity).questionNumbers.includes(questionNumber)) return null;
  return activity.questionSet.questions.find((question) => question.number === questionNumber) ?? null;
}

/** 小題標籤，依小題順序；沒有標籤時為 `null`（003 data-model「回合題目」）。 */
export function subQuestionLabels(question: Question): (string | null)[] {
  return question.subQuestions.map((sub) => sub.label);
}
6: * 003 的提交與事件紀錄（data-model「SubmissionEvent」「事件紀錄」、contracts/realtime.md）。
7- * 事件紀錄的每一行都是一筆 `ActivityEvent`；006 會以新的 `kind` 加入判錯事件，與提交共用序號（D11）。
8- */
9-
10-/** 提交編號：分頁按「送出」時產生，網路重送時沿用（research R-05）。 */
11-export const SubmissionIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '提交編號格式不正確');
12-
13-/** 每個答案最多 1,000 個 UTF-16 字元：200 字上限的 5 倍，只用來擋住異常的大量資料（research R-02）。 */
14-export const RAW_ANSWER_MAX_UTF16 = 1000;
15-/** 題組最多的小題數；只用來擋住異常的資料。 */
16-export const MAX_ANSWERS_PER_SUBMISSION = 50;
17-
18-const RawAnswerSchema = z.string().max(RAW_ANSWER_MAX_UTF16);
19-
20-/** 一個小題的答案：送出時的原文與正規化後的值（FR-016、FR-023）。 */
21-export const SubmittedAnswerSchema = z.strictObject({ raw: RawAnswerSchema, normalized: z.string() });
22-export type SubmittedAnswer = z.infer<typeof SubmittedAnswerSchema>;
23-
24-/** 拒收原因，判斷順序由上往下（research R-02、data-model「SubmissionOutcome」）。 */
25-export const RejectReasonSchema = z.enum([
26-  'SUBMISSION_NOT_OPEN',
27-  'SUBMISSION_CLOSED',
28-  'QUESTION_NOT_IN_ROUND',
29-  'ALREADY_SUBMITTED',
30-  'ANSWER_COUNT_MISMATCH',
31-  'ANSWER_EMPTY',
--
59:export type SubmissionEvent = z.infer<typeof SubmissionEventSchema>;
60-
61-/** 事件紀錄的一行；目前只有提交（006 加入判錯事件）。 */
62-export const ActivityEventSchema = z.discriminatedUnion('kind', [SubmissionEventSchema]);
63-export type ActivityEvent = z.infer<typeof ActivityEventSchema>;
64-
65-// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────
66-
67-/** `student:submit`：組別與活動取自連線，內容裡沒有（contracts/realtime.md）。 */
68-export const SubmitAnswerRequestSchema = z.object({
69-  questionNumber: z.number().int().positive(),
70-  answers: z.array(RawAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
71-  submissionId: SubmissionIdSchema,
72-});
73-export type SubmitAnswerRequest = z.infer<typeo
…（以下省略 302 字元）
```

### 執行指令：Create activity-results and update snapshots/broadcaster　2026-11-29 14:17:51

```bash
mkdir -p /home/user/w004/server/src/results /home/user/w004/server/src/export /home/user/w004/server/tests/unit/results /home/user/w004/server/tests/unit/export && cd /home/user/w004 && cat > server/src/results/activity-results.ts <<'EOF'
import {
  type Activity,
  type PublicQuestionResult,
  type Question,
  type SubmissionEvent,
  type SubmittedCount,
  describeNoWinnerReason,
  describeRankingNote,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { currentRound, roundQuestions } from '../activities/rounds';
import { rankingRuleFor } from '../buzzing/ranking';

/**
 * 004 的活動結果（research R-01、R-02，純函式）。結果不保存（FR-003）：每次需要時以活動選定的排名規則根據事件紀錄重算，
 * 所以結果頁、學生與大螢幕、CSV、寫回計畫看到的成功組一定相同。
 *
 * 可見性規則：學生頁與大螢幕的結果只經過 `publicResults` 產生，非成功組只有組別代碼與原始順位、沒有答案（R8、FR-002、FR-022）；
 * 結束前是 `null`，不透露順位與成敗（R9）。
 */

/** 某題某組被接受的提交與排名結果，附上提交內容與說明句子（CSV、寫回計畫使用）。 */
export interface ResultEntry {
  groupId: string;
  groupName: string;
  position: number;
  finalPosition: number | null;
  success: boolean;
  /** 005 的說明句子；沒有時為 `null`。 */
  note: string | null;
  /** 正規化後的答案，依小題順序。 */
  answers: string[];
  submittedAt: string;
}

export interface QuestionResult {
  question: Question;
  /** 依原始順位。 */
  entries: ResultEntry[];
  winner: ResultEntry | null;
  /** 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null`。 */
  noWinnerNote: string | null;
}

/** 依回合題目順序每題一筆（不論活動是否已結束；呼叫端自己決定何時可以公開）。 */
export function questionResults(state: ActivityState): QuestionResult[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const names = new Map(activity.groups.map((group) => [group.id, group.name]));
  const groupName = (groupId: string) => names.get(groupId);
  const questions = new Map(roundQuestions(activity).map((question) => [question.number, question]));
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });

  return rankings.map((ranking) => {
    const question = questions.get(ranking.questionNumber);
    if (question === undefined) throw new Error(`活動 ${activity.id} 沒有第 ${ranking.questionNumber} 題`);
    const entries = ranking.entries.map((entry): ResultEntry => {
      const event: SubmissionEvent | undefined = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        groupName: names.get(entry.groupId) ?? entry.groupId,
        position: entry.position,
        finalPosition: entry.finalPosition,
        success: entry.success,
        note: entry.note === null ? null : describeRankingNote(entry.note, groupName),
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    });
    return {
      question,
      entries,
      winner: entries.find((entry) => entry.success) ??
…（以下省略 3965 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Find broadcast call sites　2026-11-29 14:18:00

```bash
grep -rn "teacherAndGroup\|broadcast(" server/src | grep -v "^server/src/realtime/broadcaster.ts"
```

結果：
```
server/src/activities/activity-service.ts:180:      const broadcast = change.broadcast === null ? null : this.#deps.broadcaster.broadcast(next, change.broadcast);
server/src/buzzing/buzzing-service.ts:89:    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
```

### 執行指令：Check rejected submission broadcast　2026-11-29 14:18:02

```bash
sed -n 60,100p server/src/buzzing/buzzing-service.ts
```

結果：
```
  }

  #decideSubmit(state: ActivityState, member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Decision<SubmitResult> {
    const previous = state.events.find((event): event is SubmissionEvent => event.kind === 'submission' && event.submissionId === request.submissionId);
    if (previous !== undefined) return { change: null, result: replay(state, previous, member) };

    const seq = (state.events.at(-1)?.seq ?? 0) + 1;
    const decision = decideSubmission({
      activity: state.activity,
      events: state.events,
      groupId: member.groupId,
      questionNumber: request.questionNumber,
      answers: request.answers,
    });
    const event: SubmissionEvent = {
      kind: 'submission',
      seq,
      receivedAt: receivedAt.toISOString(),
      submissionId: request.submissionId,
      groupId: member.groupId,
      participantId: member.participantId,
      questionNumber: request.questionNumber,
      answers: decision.answers,
      outcome: decision.outcome,
    };
    if (decision.rejection !== null) {
      // 被拒收的也寫進事件紀錄（FR-016），但沒有人的畫面改變，所以不廣播。
      return { change: { event, broadcast: null }, result: { kind: 'rejected', rejection: decision.rejection, seq } };
    }
    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
  }

  /**
   * 學生頁的「顯示題目敘述」開關（FR-002、R-09）：已結束時不能切換；與目前相同時不寫紀錄、不廣播，
   * 回覆目前的老師版快照；否則加入切換紀錄並廣播給所有人。
   */
  async setQuestionText(activityId: string, show: boolean, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      if (activity.phase === 'ended') throw new ApiError('ACTIVITY_ENDED', BUZZING_MESSAGES.activityEnded.message);
      if (currentShowQuestionText(activity) === show) return { change: null, result: null };
      const next: Activity = {
```

### 執行指令：Read test sample helpers　2026-11-29 14:18:05

```bash
sed -n 1,80p server/tests/helpers/event-sample.ts && grep -n "export function\|export const" server/tests/helpers/activity-sample.ts server/tests/helpers/question-set-sample.ts
```

結果：
```
import { type SubmissionEvent, type SubmissionOutcome, normalizeAnswer } from '@buzzer/shared';

export const SAMPLE_PARTICIPANT_ID = '9a1b2c3d4e5f60718293a4b5c6d7e8f9';

export interface SubmissionEventOptions {
  seq: number;
  groupId?: string;
  questionNumber?: number;
  /** 送出時的原文；正規化後的值依 `normalizeAnswer` 產生。 */
  answers?: string[];
  outcome?: SubmissionOutcome;
  /** 預設依序號產生，序號越大越晚。 */
  receivedAt?: string;
  /** 預設依序號產生，不重複。 */
  submissionId?: string;
  participantId?: string;
}

/** 產生一筆符合 schema 的提交事件（003 tasks T021），單元測試共用。預設是第 1 組第 3 題被接受的提交。 */
export function submissionEvent(options: SubmissionEventOptions): SubmissionEvent {
  const { seq } = options;
  return {
    kind: 'submission',
    seq,
    receivedAt: options.receivedAt ?? new Date(Date.UTC(2026, 10, 3, 6, 10, 0, seq * 10)).toISOString(),
    submissionId: options.submissionId ?? seq.toString(16).padStart(32, '0'),
    groupId: options.groupId ?? 'g1',
    participantId: options.participantId ?? SAMPLE_PARTICIPANT_ID,
    questionNumber: options.questionNumber ?? 3,
    answers: (options.answers ?? ['0']).map((raw) => ({ raw, normalized: normalizeAnswer(raw) })),
    outcome: options.outcome ?? { kind: 'accepted' },
  };
}
server/tests/helpers/activity-sample.ts:5:export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';
server/tests/helpers/activity-sample.ts:8:export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
server/tests/helpers/activity-sample.ts:31:export const SAMPLE_TEACHER_BY = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;
server/tests/helpers/activity-sample.ts:43:export function activityInPhase(phase: Phase, overrides: Partial<Activity> = {}): Activity {
server/tests/helpers/activity-sample.ts:54:export function stateOf(activity: Activity, events: readonly ActivityEvent[] = []): ActivityState {
server/tests/helpers/question-set-sample.ts:4:export function sampleQuestionSet(overrides: Partial<QuestionSet> = {}): QuestionSet {
```

### 執行指令：Read activity sample and snapshot tests　2026-11-29 14:18:09

```bash
cat server/tests/helpers/activity-sample.ts server/tests/helpers/question-set-sample.ts && grep -n "screen\|Screen" server/tests/unit/activities/snapshots.test.ts | head -30
```

結果：
```
import type { Activity, ActivityEvent, Phase } from '@buzzer/shared';
import type { ActivityState } from '../../src/activities/activity-service';
import { t2QuestionSet } from './fake-question-set-repository';

export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

/** 以 T2 題目集建立的「準備中」活動：4 組、一個回合包含 4 題。 */
export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
  const set = t2QuestionSet();
  return {
    schemaVersion: 3,
    id: SAMPLE_ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    createdAt: '2026-11-03T06:00:00.000Z',
    revision: 1,
    phase: 'preparing',
    transitions: [],
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    rounds: [{ id: 'r1', order: 1, questionNumbers: set.questions.map((question) => question.number) }],
    questionSet: { id: set.id, name: set.name, importedAt: set.importedAt, source: set.source, layout: set.layout, questions: set.questions },
    sourceFile: null,
    questionTextToggles: [],
    rankingRule: 'speed',
    rankingRuleChanges: [],
    ...overrides,
  };
}

/** 範例的老師登入編號（切換紀錄的 `by`）。 */
export const SAMPLE_TEACHER_BY = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;

const PHASE_STEPS: Record<Phase, [Phase, Phase][]> = {
  preparing: [],
  running: [['preparing', 'running']],
  ended: [
    ['preparing', 'running'],
    ['running', 'ended'],
  ],
};

/** 依序切換到指定階段的範例活動；`revision` 與切換紀錄一致（1 + 切換次數），開始在 06:05、結束在 06:15。 */
export function activityInPhase(phase: Phase, overrides: Partial<Activity> = {}): Activity {
  const transitions = PHASE_STEPS[phase].map(([from, to], index) => ({
    from,
    to,
    at: new Date(Date.parse('2026-11-03T06:05:00.000Z') + index * 600_000).toISOString(),
    by: SAMPLE_TEACHER_BY,
  }));
  return sampleActivity({ phase, revision: 1 + transitions.length, transitions, ...overrides });
}

/** 活動加上事件紀錄（快照與判定的單元測試使用）。 */
export function stateOf(activity: Activity, events: readonly ActivityEvent[] = []): ActivityState {
  return { activity, events };
}
import { type QuestionSet, cellRef } from '@buzzer/shared';

/** 一份最小但完整的題目集（兩題：一題題組、一題單題），供儲存庫與 API 測試使用。 */
export function sampleQuestionSet(overrides: Partial<QuestionSet> = {}): QuestionSet {
  const sheet = overrides.source?.sheetName ?? '學習單';
  return {
    schemaVersion: 1,
    id: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
    name: 'T2-group - 學習單',
    importedAt: '2026-10-21T06:30:00.000Z',
    source: { kind: 'google', spreadsheetId: 'sample-spreadsheet-id', spreadsheetTitle: 'T2-group', sheetName: sheet, sheetId: 0 },
    layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
    questions: [
      {
        number: 1,
        rawNumber: 1,
        numberCell: cellRef(sheet, 5, 2),
        type: 'group',
        description: '題組',
        subQuestions: [
          { order: 1, label: '（1）', labelNumber: 1, labelCell: ce
…（以下省略 2352 字元）
```

### 執行指令：Write activity-results test and run related tests　2026-11-29 14:18:25

```bash
cat > server/tests/unit/results/activity-results.test.ts <<'EOF'
import { PublicQuestionResultSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { publicResults, questionResults, submittedCounts } from '../../../src/results/activity-results';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

/** T2：第 1、2 題是有兩個小題的題組，第 3、4 題是單題；範例活動有 4 組。 */
const events = [
  submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'] }),
  submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌體'] }),
  submissionEvent({ seq: 3, groupId: 'g3', questionNumber: 1, answers: ['', ''], outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }),
  submissionEvent({ seq: 4, groupId: 'g1', questionNumber: 3, answers: ['0'] }),
];

describe('活動結果（research R-01、R-02）', () => {
  it('老師版：依原始順位、附上答案、組名與送出時間；成功組由排名規則決定', () => {
    const [first, , third, fourth] = questionResults(stateOf(activityInPhase('ended'), events));
    expect(first?.winner?.groupId).toBe('g2');
    expect(first?.entries.map((entry) => [entry.groupName, entry.position, entry.answers])).toEqual([
      ['第 2 組', 1, ['CPU', '作業系統']],
      ['第 1 組', 2, ['GPU', '韌體']],
    ]);
    expect(third?.winner?.groupName).toBe('第 1 組');
    expect(fourth?.entries).toEqual([]);
    expect(fourth?.winner).toBeNull();
    expect(fourth?.noWinnerNote).toBeNull();
  });

  it('學生與大螢幕版：結束前為 null（R9）', () => {
    expect(publicResults(stateOf(activityInPhase('running'), events))).toBeNull();
    expect(publicResults(stateOf(activityInPhase('preparing')))).toBeNull();
  });

  it('學生與大螢幕版：只有成功組有答案，其他組只有代碼與原始順位（R8、SC-007）', () => {
    const results = publicResults(stateOf(activityInPhase('ended'), events));
    expect(results).toEqual([
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['CPU', '作業系統'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: null, ranking: [], noWinnerNote: null },
      { questionNumber: 3, winner: { groupId: 'g1', answers: ['0'] }, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: null },
      { questionNumber: 4, winner: null, ranking: [], noWinnerNote: null },
    ]);
    for (const result of results ?? []) expect(PublicQuestionResultSchema.parse(result)).toEqual(result);
    expect(JSON.stringify(results)).not.toContain('GPU');
    expect(JSON.stringify(results)).not.toContain('韌體');
  });

  it('均分上限：送出的組都已達上限時，沒有成功組並附上 005 的原因', () => {
    // 4 題 4 組時上限是 1：第 1 組成功第 3 題之後，再送第 4 題就被跳過。
    const capEvents = [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 }), submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 4 })];
    const activity = activityInPhase('ended', { rankingRule: 'cap' });
    const results = publicResults(stateOf(activity, capEvents));
    expect(results?.[3]).toEqual({ questionNumber: 4, wi
…（以下省略 741 字元）
```

結果：
```
       × 只含公開資訊與自己的組別；以 strict schema 解析通過 16ms
       × 只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過 8ms
       × 大螢幕版只隨階段切換遞增 1ms
       × 加入其他組被接受的提交與任何被拒收的提交後，第 1 組的學生版與大螢幕版（不含 serverTime）完全相同 6ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/unit/activities/snapshots.test.ts > 狀態快照（002 data-model「狀態快照」） > 學生版 > 只含公開資訊與自己的組別；以 strict schema 解析通過
AssertionError: expected [ 'activityId', 'code', …(12) ] to deeply equal [ 'activityId', 'code', …(11) ]
 FAIL  |server| tests/unit/activities/snapshots.test.ts > 狀態快照（002 data-model「狀態快照」） > 大螢幕版（FR-028、FR-029） > 只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過
AssertionError: expected [ Array(11) ] to deeply equal [ Array(9) ]
 FAIL  |server| tests/unit/activities/snapshots.test.ts > 狀態快照（002 data-model「狀態快照」） > 依角色的版本號（003 data-model「版本號」） > 大螢幕版只隨階段切換遞增
AssertionError: expected 3 to be 2 // Object.is equality
 FAIL  |server| tests/unit/activities/snapshots.test.ts > 狀態快照（002 data-model「狀態快照」） > 別組與被拒收的提交不改變第 1 組與大螢幕的快照（003 FR-020、FR-021、tasks T055） > 加入其他組被接受的提交與任何被拒收的提交後，第 1 組的學生版與大螢幕版（不含 serverTime）完全相同
AssertionError: expected { …(10) } to deeply equal { …(10) }
      Tests  4 failed | 143 passed (147)
```

### 執行指令：Read failing snapshot tests　2026-11-29 14:18:29

```bash
sed -n 60,110p server/tests/unit/activities/snapshots.test.ts && sed -n 140,160p server/tests/unit/activities/snapshots.test.ts && sed -n 262,290p server/tests/unit/activities/snapshots.test.ts
```

結果：
```
      expect(emptyPresence(sampleActivity())).toEqual({ activityId: sampleActivity().id, online: { g1: 0, g2: 0, g3: 0, g4: 0 } });
    });
  });

  describe('學生版', () => {
    it('只含公開資訊與自己的組別；以 strict schema 解析通過', () => {
      const activity = activityInPhase('running');
      const snapshot = toStudentSnapshot(stateOf(activity), 'g3', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual([
        'activityId', 'code', 'groups', 'myAnswers', 'myGroup', 'name', 'phase', 'questionTexts', 'rankingRule', 'revision', 'round', 'serverTime', 'showQuestionText',
      ]);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);
    });

    it('不含題目敘述、線上人數、切換紀錄與題目集名稱', () => {
      const snapshot = toStudentSnapshot(stateOf(sampleActivity()), 'g1', SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      expect(text).not.toContain('presence');
      expect(text).not.toContain('transitions');
      expect(text).not.toContain('T2-group - 學習單');
      expect(snapshot.round.questions.every((question) => !('description' in question))).toBe(true);
    });

    it('組別不存在時丟出錯誤', () => {
      expect(() => toStudentSnapshot(stateOf(sampleActivity()), 'g9', SERVER_TIME)).toThrow('沒有組別 g9');
    });
  });

  describe('大螢幕版（FR-028、FR-029）', () => {
    it('只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過', () => {
      const activity = activityInPhase('ended');
      const snapshot = toScreenSnapshot(stateOf(activity), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'name', 'phase', 'rankingRule', 'revision', 'round', 'serverTime']);
      expect(snapshot).toMatchObject({ code: activity.code, name: activity.name, phase: 'ended', revision: 3, serverTime: SERVER_TIME.toISOString() });
      expect(snapshot.groups.map((group) => group.name)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);
    });

    it('不含題目敘述、作答格、myGroup、線上人數、切換紀錄與題目集名稱', () => {
      const snapshot = toScreenSnapshot(stateOf(sampleActivity()), SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      for (const key of ['myGroup', 'presence', 'transitions', 'description', 'cells', 'answer']) {
        expect(text).not.toContain(key);

    it('第 1 組的學生版：別組被接受、任何提交被拒收時不變；本組被接受、階段切換、題目敘述切換時加 1', () => {
      const base = studentRevision(stateOf(running), 'g1');
      expect(base).toBe(2);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1, groupId: 'g2' })]), 'g1')).toBe(base);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1, outcome: rejected 
…（以下省略 2357 字元）
```

### 執行指令：Update snapshot tests and rerun　2026-11-29 14:18:46

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/snapshots.test.ts'; s=open(p).read()
s=s.replace("""        'activityId', 'code', 'groups', 'myAnswers', 'myGroup', 'name', 'phase', 'questionTexts', 'rankingRule', 'revision', 'round', 'serverTime', 'showQuestionText',
      ]);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);""","""        'activityId', 'code', 'groups', 'myAnswers', 'myGroup', 'name', 'phase', 'questionTexts', 'rankingRule', 'results', 'revision', 'round', 'serverTime', 'showQuestionText',
      ]);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);
      // 004：結束前沒有結果（R9）。
      expect(snapshot.results).toBeNull();""")
s=s.replace("""    it('只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過', () => {
      const activity = activityInPhase('ended');
      const snapshot = toScreenSnapshot(stateOf(activity), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'name', 'phase', 'rankingRule', 'revision', 'round', 'serverTime']);""","""    it('只有公開資訊、已送出組數與結束後的結果；以 strict schema 解析通過', () => {
      const activity = activityInPhase('ended');
      const snapshot = toScreenSnapshot(stateOf(activity), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual([
        'activityId', 'code', 'groups', 'name', 'phase', 'rankingRule', 'results', 'revision', 'round', 'serverTime', 'submittedCounts',
      ]);
      expect(snapshot.submittedCounts.map((count) => count.count)).toEqual([0, 0, 0, 0]);
      expect(snapshot.results?.map((result) => result.ranking)).toEqual([[], [], [], []]);""")
s=s.replace("""    it('大螢幕版只隨階段切換遞增', () => {
      const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, groupId: 'g2', outcome: rejected })];
      const withToggles = { ...running, revision: running.revision + 1, questionTextToggles: toggled([true]) };
      expect(screenRevision(stateOf(withToggles, events))).toBe(2);
      expect(screenRevision(stateOf(activityInPhase('ended'), events))).toBe(3);
    });""","""    it('大螢幕版隨階段切換與被接受的提交遞增，被拒收的提交與題目敘述切換不計（004 research R-03）', () => {
      const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, groupId: 'g2', outcome: rejected })];
      const withToggles = { ...running, revision: running.revision + 1, questionTextToggles: toggled([true]) };
      expect(screenRevision(stateOf(withToggles))).toBe(2);
      expect(screenRevision(stateOf(withToggles, events))).toBe(3);
      expect(screenRevision(stateOf(activityInPhase('ended'), events))).toBe(4);
      expect(screenRevision(stateOf(running, [...events, submissionEvent({ seq: 3, groupId: 'g3' })]))).toBe(4);
    });""")
s=s.replace("""  describe('別組與被拒收的提交不改變第 1 組與大螢幕的快照（003 FR-020、FR-021、tasks T055）', () => {
    
…（以下省略 1360 字元）
```

結果：
```
      Tests  147 passed (147)
```

### 執行指令：Rerun snapshot and integration tests　2026-11-29 14:18:52

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/snapshots.test.ts'; s=open(p).read()
s=s.replace("""      for (const secret of ['G2-SECRET', 'G1-REJECTED', 'g2']) expect(screenText).not.toContain(`"${secret}"`.replace('"g2"', '"groupId":"g2"'));""","""      for (const secret of ['G2-SECRET', 'G1-REJECTED', '"groupId"']) expect(screenText).not.toContain(secret);""")
open(p,'w').write(s)
EOF
npx vitest run server/tests/unit/activities/snapshots.test.ts 2>&1 | grep -E "Tests"; npx vitest run server/tests/integration 2>&1 | grep -E "×|FAIL|Tests" | head -30
```

結果：
```
      Tests  24 passed (24)
     × 別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位 364ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/integration/buzzing-visibility.test.ts > 學生只收到本組的資料（tasks T054） > 別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位
      Tests  1 failed | 200 passed (201)
```

### 執行指令：Read failing visibility test　2026-11-29 14:19:05

```bash
grep -n "別組送出時，第 1 組與大螢幕收不到任何訊息" -A40 server/tests/integration/buzzing-visibility.test.ts | head -60
```

結果：
```
25:  it('別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位', { timeout: 30_000 }, async () => {
26-    const { id: activityId, code } = await harness.createActivity({ phase: 'running' });
27-    const teacher = harness.connectTeacher();
28-    await harness.connected(teacher);
29-    await teacher.emit('teacher:watch', { activityId });
30-
31-    // 第 1 組兩個連線；加入的回覆也是收到的資料，一併記錄。
32-    const mine: RecordedClient[] = [];
33-    const joinAcks: unknown[] = [];
34-    for (let i = 0; i < 2; i += 1) {
35-      const client = harness.connect();
36-      await harness.connected(client);
37-      joinAcks.push(await client.emit('student:join', { code, groupId: 'g1', participantId: randomBytes(16).toString('hex') }));
38-      mine.push(client);
39-    }
40-    const screen = harness.connect();
41-    await harness.connected(screen);
42-    const screenAck = await screen.emit('screen:watch', { code });
43-    const others = { g2: await harness.joinStudent(code, 'g2'), g3: await harness.joinStudent(code, 'g3'), g4: await harness.joinStudent(code, 'g4') };
44-
45-    const secrets: string[] = [];
46-    const observed = () => [...mine, screen].map((client) => client.events.length);
47-    let teacherSnapshots = teacher.received('teacher:snapshot').length;
48-
49-    /** 別組送出一筆，等老師收到（被接受）或回覆（被拒收）後再多等 200 毫秒，確認第 1 組與大螢幕的訊息數不變。 */
50-    const otherSubmits = async (client: RecordedClient, groupId: string, questionNumber: number, answers: string[], accepted: boolean) => {
51-      const before = observed();
52-      const ack = (await harness.submit(client, questionNumber, answers)) as { ok: boolean };
53-      expect(ack.ok).toBe(accepted);
54-      if (accepted) {
55-        teacherSnapshots += 1;
56-        await harness.waitFor(() => teacher.received('teacher:snapshot').length === teacherSnapshots);
57-      }
58-      await settle();
59-      expect(observed(), `${groupId} 送出第 ${questionNumber} 題後`).toEqual(before);
60-    };
61-
62-    for (const [groupId, client] of Object.entries(others)) {
63-      for (const questionNumber of [1, 2, 3, 4]) {
64-        const tag = () => `${groupId.toUpperCase()}-Q${questionNumber}-${randomBytes(4).toString('hex')}`;
65-        const answers = questionNumber <= 2 ? [tag(), tag()] : [tag()];
```

### 執行指令：Read rest of visibility test　2026-11-29 14:19:08

```bash
sed -n 65,110p server/tests/integration/buzzing-visibility.test.ts
```

結果：
```
        const answers = questionNumber <= 2 ? [tag(), tag()] : [tag()];
        secrets.push(...answers);
        // 第 2～4 組各送 4 題，共 12 筆被接受。
        await otherSubmits(client, groupId, questionNumber, answers, true);
      }
    }
    // 2 筆被拒收：已送出、空白。
    const rejectedTag = `G2-REJECTED-${randomBytes(4).toString('hex')}`;
    secrets.push(rejectedTag);
    await otherSubmits(others.g2, 'g2', 3, [rejectedTag], false);
    await otherSubmits(others.g3, 'g3', 1, [' ', rejectedTag], false);

    // 第 1 組送出一題：只有第 1 組的兩個連線收到，大螢幕仍然沒有。
    const screenBefore = screen.events.length;
    await harness.submit(mine[0]!, 3, ['MINE']);
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 1);
    // 老師打開題目敘述、再結束：所有人都收到。
    await teacher.emit('teacher:set-question-text', { activityId, show: true });
    await teacher.emit('teacher:change-phase', { activityId, to: 'ended' });
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 3);
    await harness.waitFor(() => screen.received('screen:snapshot').length === 2);
    expect(screen.events.length - screenBefore).toBe(2);

    // 全部學生快照與回覆以 strict schema 解析通過。
    const studentPayloads = [...joinAcks.map((ack) => (ack as { snapshot: unknown }).snapshot), ...mine.flatMap((client) => client.received('student:snapshot'))];
    for (const payload of studentPayloads) StudentSnapshotSchema.parse(payload);
    for (const payload of [(screenAck as { snapshot: unknown }).snapshot, ...screen.received('screen:snapshot')]) ScreenSnapshotSchema.parse(payload);

    // 別組的答案字串、序號與順位相關的欄位名稱出現 0 次（SC-002）。
    const text = JSON.stringify([joinAcks, screenAck, ...[...mine, screen].map((client) => [client.events, client.acks])]);
    for (const secret of secrets) expect(text).not.toContain(secret);
    for (const field of ['"seq"', '"position"', '"winnerGroupId"', '"entries"', '"submissionId"', '"participantId"']) expect(text).not.toContain(field);
    expect(text).toContain('MINE');

    // 第 1 組的版本號只在本組送出、題目敘述切換、階段切換時遞增。
    const revisions = mine[1]!.received('student:snapshot').map((payload) => StudentSnapshotSchema.parse(payload).revision);
    const joinRevision = StudentSnapshotSchema.parse((joinAcks[1] as { snapshot: unknown }).snapshot).revision;
    expect([joinRevision, ...revisions]).toEqual([2, 3, 4, 5]);
  });
});
```

### 執行指令：Update 003 visibility test for screen counts　2026-11-29 14:19:31

```bash
python3 - <<'EOF'
p='server/tests/integration/buzzing-visibility.test.ts'; s=open(p).read()
old_start=s.index("  it('別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位'")
s=s.replace("  it('別組送出時，第 1 組與大螢幕收不到任何訊息；收到的內容沒有別組的答案、序號與順位'","  it('別組送出時，第 1 組收不到任何訊息、大螢幕只收到已送出組數（004 FR-021）；結束前收到的內容沒有別組的答案、序號與順位'")
s=s.replace("""    const secrets: string[] = [];
    const observed = () => [...mine, screen].map((client) => client.events.length);
    let teacherSnapshots = teacher.received('teacher:snapshot').length;

    /** 別組送出一筆，等老師收到（被接受）或回覆（被拒收）後再多等 200 毫秒，確認第 1 組與大螢幕的訊息數不變。 */""","""    const secrets: string[] = [];
    const observed = () => mine.map((client) => client.events.length);
    let teacherSnapshots = teacher.received('teacher:snapshot').length;
    let screenSnapshots = screen.received('screen:snapshot').length;

    /**
     * 別組送出一筆，等老師收到（被接受）或回覆（被拒收）後再多等 200 毫秒，確認第 1 組的訊息數不變；
     * 被接受時大螢幕多收到一份快照（004：已送出組數），被拒收時大螢幕也不變。
     */""")
s=s.replace("""      if (accepted) {
        teacherSnapshots += 1;
        await harness.waitFor(() => teacher.received('teacher:snapshot').length === teacherSnapshots);
      }
      await settle();
      expect(observed(), `${groupId} 送出第 ${questionNumber} 題後`).toEqual(before);""","""      if (accepted) {
        teacherSnapshots += 1;
        screenSnapshots += 1;
        await harness.waitFor(() => teacher.received('teacher:snapshot').length === teacherSnapshots);
        await harness.waitFor(() => screen.received('screen:snapshot').length === screenSnapshots);
      }
      await settle();
      expect(observed(), `${groupId} 送出第 ${questionNumber} 題後`).toEqual(before);
      expect(screen.received('screen:snapshot').length, `${groupId} 送出第 ${questionNumber} 題後的大螢幕`).toBe(screenSnapshots);""")
s=s.replace("""    // 第 1 組送出一題：只有第 1 組的兩個連線收到，大螢幕仍然沒有。
    const screenBefore = screen.events.length;
    await harness.submit(mine[0]!, 3, ['MINE']);
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 1);
    // 老師打開題目敘述、再結束：所有人都收到。
    await teacher.emit('teacher:set-question-text', { activityId, show: true });
    await teacher.emit('teacher:change-phase', { activityId, to: 'ended' });
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 3);
    await harness.waitFor(() => screen.received('screen:snapshot').length === 2);
    expect(screen.events.length - screenBefore).toBe(2);

    // 全部學生快照與回覆以 strict schema 解析通過。
    const studentPayloads = [...joinAcks.map((ack) => (ack as { snapshot: unknown }).snapshot), ...mine.flatMap((client) => client.received('student:snapshot'))];
    for (const payload of studentPayloads) StudentSnapshotSchema.parse(payload);
    for (const payload of [(screenAck as { snapshot: unknown }).snapshot, ...screen.received('screen:snapshot')]) ScreenSnapshotSchema.parse(payload);

    // 別組的答案字串、序號與順位相關的欄位名稱出現 0 次（SC-002）。
    const text = JSON.stringify([joinAcks, screenAck, ...[...min
…（以下省略 2673 字元）
```

結果：
```
      Tests  1 passed (1)
```

### 進度清單　2026-11-29 14:19:40

```
今晚完成 SpecKit 版（截止 11/30 00:00）

✓ 拉最新仓库、读 Gmail、整理现况
✓ 002 / 003 / 005 分支更新到 v0.7（合并新版 001，测试全绿，已推送）
✓ 004 spec 依 v0.7 修订
✓ 004 plan 阶段文件（plan、research、data-model、contracts、quickstart、checklist、tasks）
✓ 004 图表更新（三张 .puml 与 PNG）
✱ 004 实现：共用型别、结果计算、学生与大屏快照已完成；下一步写回试算表与 CSV
○ 004 画面：老师结果区与汇出区、学生结果、大屏组数与结果
○ 004 测试、e2e、converge、追溯表、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Inspect realtime harness API　2026-11-29 14:19:43

```bash
grep -n "^  [a-zA-Z]*(\|^  async [a-zA-Z]*\|^export\|^    [a-zA-Z]*:" server/tests/helpers/realtime-harness.ts | head -40 && sed -n 1,24p server/tests/integration/buzzing-visibility.test.ts
```

結果：
```
14:export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
17:export interface ReceivedEvent {
23:export interface RecordedClient {
30:  emit(event: string, payload: unknown): Promise<unknown>;
32:  received(event: string): unknown[];
33:  close(): void;
37:export interface CreateActivityOptions {
51:export interface HarnessOptions {
63:export async function startRealtimeHarness(options: HarnessOptions = {}) {
78:  async function build(): Promise<BuiltServer> {
93:  async function stopServer(): Promise<void> {
135:  async function createActivity(options: CreateActivityOptions = {}): Promise<{ id: string; code: string }> {
145:  async function joinStudent(code: string, groupId: string): Promise<RecordedClient> {
198:    connectTeacher: (): RecordedClient => connect({ teacherToken: teacherToken() }),
221:export type RealtimeHarness = Awaited<ReturnType<typeof startRealtimeHarness>>;
224:export async function waitFor(condition: () => boolean, timeoutMs = 2_000): Promise<void> {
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
```

### 執行指令：Read harness details　2026-11-29 14:19:46

```bash
sed -n 37,220p server/tests/helpers/realtime-harness.ts
```

結果：
```
export interface CreateActivityOptions {
  /** 組別名稱，預設 4 組（「第 1 組」～「第 4 組」）。 */
  groups?: string[];
  /** 建立後直接透過服務切換到這個階段，預設「準備中」。 */
  phase?: Phase;
  /** 建立時選的排名規則，預設純速度（005 tasks T016、T032）。 */
  rankingRule?: RankingRuleId;
}

/** 測試直接透過服務切換階段時使用的老師登入編號。 */
const HARNESS_TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

let participantSequence = 0;

export interface HarnessOptions {
  /** 假時鐘的起點，預設 2026-11-03 14:00（台北時間）。 */
  start?: string;
}

const ACK_TIMEOUT_MS = 2_000;

/**
 * 即時通道的整合測試工具（002 research R-11）：在連接埠 0 啟動完整伺服器
 * （暫存資料目錄、記憶體題目集、假時鐘、依序產生的編號），建立 socket.io-client 連線並記錄收到的全部內容。
 * `restart()` 以同一個資料目錄與連接埠重新啟動，模擬伺服器重新啟動（老師憑證全部失效）。
 */
export async function startRealtimeHarness(options: HarnessOptions = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'buzzer-realtime-'));
  const logger = createLogger('silent');
  const questionSets = new FakeQuestionSetRepository();
  const teacherPin = String(randomInt(10_000_000, 100_000_000));
  let now = new Date(options.start ?? '2026-11-03T06:00:00.000Z').getTime();
  const clock = () => new Date(now);
  let sequence = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;

  const clients: RecordedClient[] = [];
  let teacherAuth = new TeacherAuth(teacherPin);
  let server: BuiltServer = await build();
  let port = await listen(server, 0);

  async function build(): Promise<BuiltServer> {
    return buildServer({
      dataDir,
      webDistDir: null,
      logger,
      google: { status: { enabled: false, reason: 'NO_CREDENTIALS' }, source: () => { throw new Error('測試不使用 Google'); } },
      parseOptions: {},
      teacherAuth,
      clock,
      newId,
      randomInt,
      questionSets,
    });
  }

  async function stopServer(): Promise<void> {
    await closeServer(server.io);
  }

  /** 以正確 PIN 取得目前這個伺服器實例的老師憑證。 */
  function teacherToken(): string {
    const session = teacherAuth.login(teacherPin);
    if (session === null) throw new Error('測試用 PIN 應該正確');
    return session.token;
  }

  function connect(auth?: { teacherToken: string }): RecordedClient {
    const socket: ClientSocket = connectClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      reconnectionDelay: 50,
      reconnectionDelayMax: 100,
      ...(auth === undefined ? {} : { auth }),
    });
    const events: ReceivedEvent[] = [];
    const acks: unknown[] = [];
    socket.onAny((event: string, payload: unknown) => {
      events.push({ event, payload });
    });
    const client: RecordedClient = {
      socket,
      events,
      acks,
      async emit(event, payload) {
        const untyped = socket as unknown as Socket;
        const ack: unknown = await untyped.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload);
        acks.push(ack);
        return ack;
      },
      received: (event) => events.filter((item) => item.event === event).map((item) => item.payload),
      close: () => socket.disconnect(),
  
…（以下省略 3405 字元）
```

### 執行指令：Write results visibility integration test　2026-11-29 14:20:09

```bash
cat > server/tests/integration/results-visibility.test.ts <<'EOF'
import { ScreenSnapshotSchema, StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, startRealtimeHarness } from '../helpers/realtime-harness';

/**
 * 004 結果的可見性（FR-002、FR-021、FR-022、SC-006、SC-007、tasks T006、T026）：真實 Socket.IO 伺服器，
 * 記錄學生與大螢幕收到的全部內容，確認結束後只有成功組的答案、搶答中大螢幕只有組數。
 */
describe('結果與已送出組數的可見性（004）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('結束後 1 秒內學生與大螢幕都收到結果；非成功組的答案出現 0 次', { timeout: 15_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ phase: 'running', groups: ['紅隊', '藍隊', '綠隊'] });
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    const red = await harness.joinStudent(code, 'g1');
    const blue = await harness.joinStudent(code, 'g2');
    const green = await harness.joinStudent(code, 'g3');
    const screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });

    // 第 1 題：藍隊先、紅隊後；第 3 題：紅隊；第 4 題沒有人送出。
    expect(await harness.submit(blue, 1, ['WIN-B1', 'WIN-B2'])).toMatchObject({ ok: true });
    expect(await harness.submit(red, 1, ['LOSE-R1', 'LOSE-R2'])).toMatchObject({ ok: true });
    expect(await harness.submit(red, 3, ['WIN-R3'])).toMatchObject({ ok: true });
    expect(await harness.submit(green, 2, ['WIN-G1', 'WIN-G2'])).toMatchObject({ ok: true });

    // 搶答中：大螢幕只有組數，沒有任何答案與組別代碼（FR-021、SC-007）。
    await harness.waitFor(() => screen.received('screen:snapshot').length === 4);
    const runningScreen = JSON.stringify(screen.events);
    for (const text of ['WIN-', 'LOSE-', '"groupId"', '"position"']) expect(runningScreen).not.toContain(text);
    expect(ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)).submittedCounts).toEqual([
      { questionNumber: 1, count: 2 },
      { questionNumber: 2, count: 1 },
      { questionNumber: 3, count: 1 },
      { questionNumber: 4, count: 0 },
    ]);
    // 搶答中學生的結果是 null（R9）。
    for (const payload of red.received('student:snapshot')) expect(StudentSnapshotSchema.parse(payload).results).toBeNull();

    const before = { red: red.received('student:snapshot').length, green: green.received('student:snapshot').length, screen: screen.received('screen:snapshot').length };
    const endedAt = Date.now();
    await teacher.emit('teacher:change-phase', { activityId, to: 'ended' });
    await harness.waitFor(() => red.received('student:snapshot').length === before.red + 1, 1_000);
    await harness.waitFor(() => green.received('student:snapshot').length === before.green + 1, 1_000);
    await harness.waitFor(() => screen.received('screen:snapshot').length === before.screen + 1, 1_000);
    e
…（以下省略 3121 字元）
```

結果：
```
      Tests  2 passed (2)
```

### 執行指令：Check storage, schemas, queue, preview store　2026-11-29 14:20:28

```bash
cat server/src/storage/json-file.ts | grep -n "export" && grep -n "CellValueSchema\|ParseErrorSchema\|ParseIssue\|export const ParseError\|cells:" shared/src/guided-notes.ts shared/src/cell-ref.ts | head && cat server/src/activities/keyed-serial-queue.ts | grep -n "export\|run\|  [a-z]*(" | head && cat server/src/import/preview-store.ts | head -60
```

結果：
```
12:export class JsonFileError extends Error {
36:export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
54:export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
59:export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
74:export function isNotFound(error: unknown): boolean {
shared/src/guided-notes.ts:13:export const CellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
shared/src/guided-notes.ts:14:export type CellValue = z.infer<typeof CellValueSchema>;
shared/src/guided-notes.ts:43:    originalValue: CellValueSchema,
shared/src/guided-notes.ts:59:    rawNumber: CellValueSchema,
shared/src/guided-notes.ts:91:export const ParseIssueSchema = z.object({
shared/src/guided-notes.ts:96:  cells: z.array(CellRefSchema),
shared/src/guided-notes.ts:98:export type ParseIssue = z.infer<typeof ParseIssueSchema>;
shared/src/guided-notes.ts:100:export const ParseErrorSchema = ParseIssueSchema.extend({ severity: z.literal('error') });
shared/src/guided-notes.ts:101:export type ParseError = z.infer<typeof ParseErrorSchema>;
shared/src/guided-notes.ts:102:export const ParseWarningSchema = ParseIssueSchema.extend({ severity: z.literal('warning') });
5:export class KeyedSerialQueue {
8:  run<T>(key: string, task: () => Promise<T> | T): Promise<T> {
12:      () => undefined,
13:      () => undefined,
import { PREVIEW_TTL_MS, type ParseResult } from '@buzzer/shared';
import type { WorkbookSnapshot } from '../guided-notes/source';

export type PreviewSource = { kind: 'google'; spreadsheetId: string; title: string; gid: number | null };

/** 伺服器內部的匯入預覽（data-model.md 的 PendingPreview），只存在記憶體。 */
export interface PendingPreview {
  id: string;
  source: PreviewSource;
  /** 讀取來源當下的快照；切換工作表時以快照重新解析，不再連線。 */
  workbook: WorkbookSnapshot;
  sheets: { name: string; hidden: boolean; hasHeader: boolean }[];
  selectedSheet: string;
  result: ParseResult;
  readAt: Date;
  expiresAt: Date;
}

export type NewPreview = Omit<PendingPreview, 'expiresAt'>;

export interface PreviewStoreOptions {
  ttlMs?: number;
  maxEntries?: number;
}

/**
 * 未確認的匯入預覽（research R-13、FR-016）：保留 30 分鐘、同時最多 20 份，超過時最久沒有使用的先失效。
 * 時間一律透過注入的 clock 取得（plan「全專案共用約定」第 3 點）。伺服器重新啟動後全部消失。
 */
export class PreviewStore {
  private readonly clock: () => Date;
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  /** Map 保持插入順序：最前面的是最久沒有使用的。 */
  private readonly previews = new Map<string, PendingPreview>();

  constructor(clock: () => Date, options: PreviewStoreOptions = {}) {
    this.clock = clock;
    this.ttlMs = options.ttlMs ?? PREVIEW_TTL_MS;
    this.maxEntries = options.maxEntries ?? 20;
  }

  get size(): number {
    this.removeExpired();
    return this.previews.size;
  }

  add(preview: NewPreview): PendingPreview {
    this.removeExpired();
    const stored = { ...preview, expiresAt: this.expiry() };
    this.previews.delete(
…（以下省略 266 字元）
```

### Claude　2026-11-29 14:20:32

Now the export modules.

### 執行指令：Write write-plan and relocate modules　2026-11-29 14:21:00

```bash
sed -n 54,80p server/src/storage/json-file.ts && cat > server/src/export/write-plan.ts <<'EOF'
import type { CellValue } from '@buzzer/shared';
import { NO_SUBMISSION_TEXT } from '@buzzer/shared';
import type { CellGrid } from '../guided-notes/cell-grid';
import type { QuestionResult } from '../results/activity-results';

/** 寫回計畫的一格（data-model「WritePlan」）。 */
export interface WritePlanCell {
  a1: string;
  row: number;
  column: number;
  questionNumber: number;
  subQuestionOrder: number;
  label: string | null;
  /** 重新讀取時的內容。 */
  current: CellValue;
  /** 即將寫入的文字。 */
  next: string;
  /** 目前不是空白且與即將寫入的內容不同（FR-006）。 */
  overwrites: boolean;
}

export interface WritePlan {
  sheetName: string;
  cells: WritePlanCell[];
  /** 沒有成功組、不寫入的題目與原因（Q13）。 */
  skipped: { questionNumber: number; reason: string }[];
}

export interface WritePlanInput {
  results: readonly QuestionResult[];
  /** 重新讀取的工作表（實際內容，不是覆蓋層）。 */
  grid: CellGrid;
  /** 匯出備份中第一次匯出前的原值；沒有備份時為空物件。 */
  originals: Readonly<Record<string, CellValue>>;
  /** 作答標記（Q8），與匯入時的解析設定相同。 */
  marker: string;
}

/** 儲存格內容的顯示文字：空白為 `null`，數字與布林轉成文字。 */
export function cellText(value: CellValue): string | null {
  return value === null ? null : String(value);
}

/**
 * 產生寫回計畫（research R-05，純函式）。寫入位置只來自活動保存的題目集作答格（憲章原則四）；
 * 有成功組的題目，第 i 個小題寫入成功組的第 i 個答案，寫入的文字依序判斷：
 *
 * 1. 基準值（備份中有原值時用原值，否則用目前內容）是含有標記的文字 → 以答案取代第一個標記、保留前後文字（Q8）；
 * 2. 標籤格與作答格是同一格 → 「（n）答案」，「（n）」是 001 保存的標籤原文（Q7）；
 * 3. 其他 → 答案本身。
 *
 * 沒有成功組的題目列在 `skipped`（Q13）：沒有任何被接受的提交時為「沒有組別送出」，否則為 005 的原因句子。
 */
export function buildWritePlan(input: WritePlanInput): WritePlan {
  const { results, grid, originals, marker } = input;
  const cells: WritePlanCell[] = [];
  const skipped: WritePlan['skipped'] = [];
  for (const result of results) {
    const { question, winner } = result;
    if (winner === null) {
      skipped.push({ questionNumber: question.number, reason: result.entries.length === 0 ? NO_SUBMISSION_TEXT : (result.noWinnerNote ?? NO_SUBMISSION_TEXT) });
      continue;
    }
    question.subQuestions.forEach((sub, index) => {
      const answer = winner.answers[index] ?? '';
      const { a1, row, column } = sub.answerCell;
      const current = grid.value(row, column);
      const base = Object.hasOwn(originals, a1) ? (originals[a1] ?? null) : current;
      let next: string;
      if (typeof base === 'string' && base.includes(marker)) {
        // 以函式取代，答案中的「$&」等字元不會被當成取代樣式。
        next = base.replace(marker, () => answer);
      } else if (sub.labelCell !== null && sub.labelCell.a1 === a1) {
        next = `${sub.label ?? ''}${answer}`;
      } else {
        next = answer;
      }
      const currentText = cellText(current);
      cells.push({
        a1,
        row,
        column,
        questionNumber: question.number,
        subQuestionOrder: sub.order,
        label: sub.label,
        current,
        next,
        overwrites: currentText !== null && currentText !== next,
      });
    });
  }
  return { sheetNa
…（以下省略 5016 字元）
```

結果：
```
export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await writeFileAtomic(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** 讀取並以 schema 驗證；檔案不存在時回傳 `null`。 */
export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  try {
    return schema.parse(JSON.parse(text));
  } catch (error) {
    throw new JsonFileError(path, error);
  }
}

export function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}
ok
```

### 執行指令：Check atomic write and import messages　2026-11-29 14:21:03

```bash
sed -n 30,53p server/src/storage/json-file.ts && cat server/src/import/messages.ts | head -40
```

結果：
```
        .join('；');
    }
    return this.cause instanceof SyntaxError ? '不是有效的 JSON' : '無法解析';
  }
}

export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
  const tmp = `${path}.tmp`;
  try {
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(tmp, path);
  } catch (error) {
    await rm(tmp, { force: true, recursive: true });
    throw error;
  }
}

/** 以 2 格縮排、結尾換行寫出 JSON，方便人工查看與比對。 */
import type { GoogleDisabledReason } from '@buzzer/shared';

/**
 * 匯入相關錯誤的訊息（plan「全專案共用約定」第 6 點、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const IMPORT_MESSAGES = {
  googleDisabled: {
    NO_CREDENTIALS: {
      message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。',
      hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，並重新啟動系統。',
    },
    CREDENTIALS_FILE_MISSING: {
      message: '找不到 Google 服務帳號的金鑰檔，目前無法從 Google 試算表匯入。',
      hint: '請確認 .env 的 GOOGLE_APPLICATION_CREDENTIALS 是金鑰檔的完整路徑（金鑰檔要放在 repo 以外），重新啟動系統。',
    },
    CREDENTIALS_INVALID: {
      message: '設定的檔案不是 Google 服務帳號金鑰，目前無法從 Google 試算表匯入。',
      hint: '請在 Google Cloud 主控台為服務帳號重新建立 JSON 金鑰，更新 GOOGLE_APPLICATION_CREDENTIALS 後重新啟動系統。',
    },
  } satisfies Record<GoogleDisabledReason, { message: string; hint: string }>,

  invalidUrl: {
    message: '這不是 Google 試算表的網址。',
    hint: '請在 Google 試算表的網址列複製完整網址，格式像 https://docs.google.com/spreadsheets/d/試算表代碼/edit#gid=0。',
  },
  notAccessible: (serviceAccountEmail: string) => ({
    message: '無法存取這份試算表（沒有權限或試算表不存在）。',
      hint: `請在 Google 試算表按「共用」，把試算表共用給 ${serviceAccountEmail}（匯入需要檢視者權限；回寫答案時需要編輯者權限），再重新讀取。`,
  }),
  googleTimeout: {
    message: 'Google 試算表超過 15 秒沒有回應。',
    hint: '請稍後再試；如果一直逾時，請檢查網路連線與 Google 試算表服務狀態。',
  },
  googleUnavailable: {
    message: 'Google 試算表服務暫時無法使用。',
    hint: '請確認網路連線與 Google 試算表服務狀態後再試。',
  },
  previewNotFound: {
    message: '預覽已過期或不存在。',
```

### 執行指令：Write export messages, store, plan store　2026-11-29 14:21:32

```bash
cat > server/src/export/messages.ts <<'EOF'
/**
 * 匯出到試算表與還原的訊息（約定 6、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 * 定位比對的差異句子也在這裡，讓畫面直接顯示（FR-005）。
 */

const TYPE_NAME = (count: number) => (count === 1 ? '單題' : `題組（${count} 個小題）`);
const cellName = (a1: string | null) => (a1 === null ? '沒有' : a1);

export const EXPORT_MESSAGES = {
  notEnded: {
    message: '活動結束後才能匯出到試算表或還原。',
    hint: '請先在控制頁按「結束」。',
  },
  notGoogle: {
    message: '這個活動的題目集不是從 Google 試算表匯入的，不能匯出到試算表。',
    hint: '.xlsx 備援依共同需求基準 v0.7 延期；請改用「下載 CSV」保存結果。',
  },
  mismatch: (count: number) => ({
    message: `試算表的版面和匯入時不同（${count} 處），已停止匯出，試算表沒有任何改變。`,
    hint: '請把試算表改回匯入時的版面（例如刪除插入的列），或重新匯入題目集後再建立活動。',
  }),
  permissionDenied: (serviceAccountEmail: string) => ({
    message: '服務帳號沒有這份試算表的編輯權限，沒有寫入任何格子。',
    hint: `請在 Google 試算表按「共用」，把試算表共用給 ${serviceAccountEmail} 並設為「編輯者」，再重新產生預覽。`,
  }),
  writeFailed: {
    message: '寫入 Google 試算表失敗，寫入可能沒有完成。',
    hint: '原值的備份已經保存。請確認網路連線後重新產生預覽再寫入一次，或按「還原」回到匯出前的內容。',
  },
  planNotFound: {
    message: '預覽已過期或已經使用過。',
    hint: '請重新按「匯出到試算表」或「還原」產生新的預覽（預覽保留 10 分鐘）。',
  },
  nothingToRestore: {
    message: '這個活動沒有可以還原的匯出（沒有匯出過，或已經還原）。',
    hint: '匯出到試算表之後才能還原。',
  },
  googleDisabled: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。',

  // ── 定位比對的差異（FR-005）─────────────────────────────────────────
  sheetMissing: (sheetName: string) => `找不到匯入時的工作表「${sheetName}」，可能已被刪除。`,
  sheetRenamed: (before: string, after: string) => `工作表名稱從「${before}」改成「${after}」。`,
  parseFailed: (message: string) => `重新解析失敗：${message}`,
  questionMissing: (n: number, a1: string) => `第 ${n} 題：匯入時題號在 ${a1}，現在找不到這一題。`,
  questionAdded: (n: number, a1: string) => `多出第 ${n} 題（題號在 ${a1}），匯入時沒有這一題。`,
  numberCellMoved: (n: number, before: string, after: string) => `第 ${n} 題的題號格：匯入時是 ${before}，現在是 ${after}。`,
  shapeChanged: (n: number, before: number, after: number) => `第 ${n} 題：匯入時是${TYPE_NAME(before)}，現在是${TYPE_NAME(after)}。`,
  subQuestionName: (n: number, label: string | null, order: number, count: number) =>
    count === 1 ? `第 ${n} 題` : `第 ${n} 題${label ?? `第 ${order} 個小題`}`,
  labelChanged: (name: string, before: string | null, after: string | null) => `${name}的標籤：匯入時是「${before ?? '沒有'}」，現在是「${after ?? '沒有'}」。`,
  labelCellMoved: (name: string, before: string | null, after: string | null) => `${name}的標籤格：匯入時是 ${cellName(before)}，現在是 ${cellName(after)}。`,
  answerCellMoved: (name: string, before: string, after: string) => `${name}的作答格：匯入時是 ${before}，現在是 ${after}。`,
} as const;
EOF
cat > server/src/export/export-store.ts <<'EOF'
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { CellValueSchema, ExportHistoryEntrySchema } from '@buzzer/shared';
import { z } from 'zod';
import type { Logger } from '../logger';
import { JsonFileError, readJsonFile, writeJsonAtomic } from '../storage/json-file';

/**
 * 匯出備份（data-model「ExportRecord」、research R-07、Q12、D12）：`<dataDir>/exports/<活動編號>.json`。
 * `originals` 是每個寫過的格子第一次匯出前的值；`written` 是最後一次匯出寫入的內容，
…（以下省略 3728 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write sheets-writer module　2026-11-29 14:21:55

```bash
cat > server/src/export/sheets-writer.ts <<'EOF'
import { sheets } from '@googleapis/sheets';
import { GoogleAuth } from 'google-auth-library';
import type { GoogleImportStatus } from '../guided-notes/google-auth';
import { GOOGLE_TIMEOUT_MS, GoogleSheetsSource, type SheetsClient } from '../guided-notes/google-sheets-source';
import type { GuidedNotesSource } from '../guided-notes/source';

/** 004 寫回需要的權限；001 的匯入仍只用唯讀權限（research R-06）。 */
export const SHEETS_WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

/** 要寫入的一格：值是文字、數字或布林（還原時寫回原值；空白寫成空字串）。 */
export interface CellWrite {
  a1: string;
  value: string | number | boolean;
}

/** 回寫目標（plan「圖與程式的對照」）：之後恢復 E4-4 時可以加 `.xlsx` 實作。 */
export interface SheetsWriter {
  /** 一次寫入所有格子（FR-010）；失敗時拋出 `WriteError`。 */
  writeCells(sheetName: string, cells: readonly CellWrite[]): Promise<void>;
}

export class WriteError extends Error {
  readonly kind: 'permission' | 'failed';

  constructor(kind: 'permission' | 'failed', message: string, options: { cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'WriteError';
    this.kind = kind;
  }
}

/** 匯出服務使用的 Google 介面；測試以假的試算表取代。 */
export interface GoogleExport {
  readonly status: GoogleImportStatus;
  /** 重新讀取試算表（與 001 相同的網格格式）。 */
  source(spreadsheetId: string): GuidedNotesSource;
  writer(spreadsheetId: string): SheetsWriter;
}

export interface BatchUpdateParams {
  spreadsheetId: string;
  requestBody: { valueInputOption: 'RAW'; data: { range: string; values: (string | number | boolean)[][] }[] };
}

/** sheets 用戶端中寫回用到的部分；`@googleapis/sheets` 的用戶端符合這個介面，測試可以換成假物件。 */
export interface SheetsWriteClient extends SheetsClient {
  spreadsheets: SheetsClient['spreadsheets'] & {
    values: { batchUpdate(params: BatchUpdateParams, options?: { timeout?: number }): Promise<unknown> };
  };
}

/** `'工作表'!H5`：工作表名稱一律加單引號，名稱中的單引號重複一次（A1 表示法的規則）。 */
export function a1Range(sheetName: string, a1: string): string {
  return `'${sheetName.replaceAll("'", "''")}'!${a1}`;
}

/**
 * Google 試算表回寫（research R-06）：`spreadsheets.values.batchUpdate` 一次寫入所有格子，`valueInputOption: 'RAW'`，
 * 所以「=1+1」「001」「2026/1/1」都保存為學生輸入的文字（FR-009）。Google 回 403 時是權限不足。
 */
export class GoogleSheetsWriter implements SheetsWriter {
  readonly #client: SheetsWriteClient;
  readonly #spreadsheetId: string;

  constructor(client: SheetsWriteClient, spreadsheetId: string) {
    this.#client = client;
    this.#spreadsheetId = spreadsheetId;
  }

  async writeCells(sheetName: string, cells: readonly CellWrite[]): Promise<void> {
    if (cells.length === 0) return;
    try {
      await this.#client.spreadsheets.values.batchUpdate(
        {
          spreadsheetId: this.#spreadsheetId,
          requestBody: { valueInputOption: 'RAW', data: cells.map((cell) => ({ range: a1Range(sheetName, cell.a1), values: [[cell.value]] })) },
        },
        { timeout: GOOGLE_TIMEOUT_MS },
      );
    } catch (error) {
      const status = httpStatus(error);
   
…（以下省略 1395 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Find activity-not-found error usage　2026-11-29 14:22:15

```bash
grep -rn "ACTIVITY_NOT_FOUND" server/src | head -5 && grep -n "activityNotFound" -A3 server/src/activities/messages.ts | head -8
```

結果：
```
server/src/realtime/activity-channel.ts:111:      throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
server/src/activities/activity-service.ts:174:        throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
32:  activityNotFound: {
33-    message: '找不到這個活動。',
34-    hint: '它可能已被刪除，請回到活動清單重新選擇。',
35-  },
```

### 執行指令：Write export service and routes　2026-11-29 14:23:09

```bash
cat > server/src/export/export-service.ts <<'EOF'
import {
  type Activity,
  type CellValue,
  type ExportPreview,
  type ExportStatus,
  type ExportUnavailableReason,
  type RestorePreview,
  type WriteResult,
  parseA1,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { KeyedSerialQueue } from '../activities/keyed-serial-queue';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { type ParseOptions, resolveParseOptions } from '../guided-notes/parser/options';
import { SourceError, type SheetSnapshot } from '../guided-notes/source';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import { questionResults } from '../results/activity-results';
import type { ExportRecord, ExportStore } from './export-store';
import { EXPORT_MESSAGES } from './messages';
import type { PlanStore, RestorePlanCell } from './plan-store';
import { relocate } from './relocate';
import { type GoogleExport, WriteError } from './sheets-writer';
import { buildWritePlan, cellText } from './write-plan';

export interface ExportServiceDeps {
  /** 只需要讀取活動狀態；匯出不修改活動與事件紀錄。 */
  activities: { getState(id: string): ActivityState | null };
  google: GoogleExport;
  store: ExportStore;
  plans: PlanStore;
  parseOptions: Partial<ParseOptions>;
  clock: () => Date;
  logger: Logger;
}

type GoogleSource = Extract<Activity['questionSet']['source'], { kind: 'google' }>;

/**
 * 匯出到 Google 試算表與還原（spec US2、research R-04～R-09）。每個動作都是「預覽 → 確認」兩段：
 * 預覽時重新讀取並做定位比對（Q11），把要寫入的內容放進計畫；確認時只帶計畫編號，先保存備份再一次寫入。
 * 同一個活動的確認依序處理，避免兩次確認同時寫入。log 不記錄答案內容（憲章原則五）。
 */
export class ExportService {
  readonly #deps: ExportServiceDeps;
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ExportServiceDeps) {
    this.#deps = deps;
  }

  /** 匯出區的狀態（contracts/http-api.md「GET /activities/:id/export」）。 */
  async status(activityId: string): Promise<ExportStatus> {
    const { activity } = this.#state(activityId);
    const { google } = this.#deps;
    const reason = this.#unavailableReason(activity);
    const record = await this.#deps.store.get(activityId);
    const source = activity.questionSet.source;
    return {
      available: reason === null,
      reason,
      message: reason === null ? null : this.#reasonMessage(reason),
      serviceAccountEmail: google.status.enabled ? google.status.serviceAccountEmail : null,
      spreadsheetTitle: source.kind === 'google' ? source.spreadsheetTitle : null,
      sheetName: source.kind === 'google' ? source.sheetName : null,
      canRestore: reason === null && record !== null && record.written !== null,
      history: record?.history ?? [],
    };
  }

  /** 匯出預覽（FR-005、FR-006）：不一致時拋出 `EXPORT_MISMATCH`，沒有寫入任何格子。 */
  async previewExport(activityId: string): Promise<ExportPreview> {
    const { state, source } = this.#exportable(activityId);
    const record = await this.#record(activityId, sour
…（以下省略 12154 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write CSV modules and wire routes　2026-11-29 14:23:36

```bash
cat > server/src/results/messages.ts <<'EOF'
/** 結果與 CSV 的訊息（約定 6、憲章原則八）。 */
export const RESULTS_MESSAGES = {
  notEnded: {
    message: '活動結束後才能下載結果。',
    hint: '請先在控制頁按「結束」。',
  },
  csvHeader: ['題號', '小題', '組別', '答案', '原始順位', '最終順位', '是否成功', '送出時間', '說明'],
  yes: '是',
  no: '否',
  fileSuffix: '-結果.csv',
} as const;
EOF
cat > server/src/results/results-csv.ts <<'EOF'
import { type Activity, NO_SUBMISSION_TEXT, formatTaipeiIsoSeconds } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { questionResults } from './activity-results';
import { RESULTS_MESSAGES } from './messages';

/**
 * 結果 CSV（spec US3、FR-014～FR-017、research R-10，純函式）：UTF-8 BOM、CRLF、RFC 4180 引號。
 * 每個被接受的提交依小題各一列；沒有任何提交的題目一列，說明為「沒有組別送出」。
 * 列的順序依題號（回合順序）、小題，再依原始順位（FR-015）。
 */
export function buildResultsCsv(state: ActivityState): string {
  const rows: string[][] = [[...RESULTS_MESSAGES.csvHeader]];
  for (const result of questionResults(state)) {
    const { question } = result;
    if (result.entries.length === 0) {
      rows.push([String(question.number), '', '', '', '', '', '', '', NO_SUBMISSION_TEXT]);
      continue;
    }
    question.subQuestions.forEach((sub, index) => {
      const label = question.subQuestions.length === 1 ? '' : (sub.label ?? `（${sub.order}）`);
      for (const entry of result.entries) {
        rows.push([
          String(question.number),
          guardFormula(label),
          guardFormula(entry.groupName),
          guardFormula(entry.answers[index] ?? ''),
          String(entry.position),
          entry.finalPosition === null ? '' : String(entry.finalPosition),
          entry.success ? RESULTS_MESSAGES.yes : RESULTS_MESSAGES.no,
          formatTaipeiIsoSeconds(new Date(entry.submittedAt)),
          entry.note ?? (result.winner === null ? (result.noWinnerNote ?? '') : ''),
        ]);
      }
    });
  }
  return `﻿${rows.map((row) => row.map(quote).join(',')).join('\r\n')}\r\n`;
}

/** 以「=」「+」「-」「@」開頭的文字前加單引號，Excel 不會當成公式（FR-017，與 OpenSpec 組相同）。 */
export function guardFormula(text: string): string {
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

/** RFC 4180：含逗號、雙引號或換行時加雙引號，內容中的雙引號重複一次。 */
function quote(field: string): string {
  return /[",\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field;
}

/** 「活動名稱-結果.csv」；Windows 檔名不能用的字元改成「_」。 */
export function resultsCsvFileName(activity: Activity): string {
  const name = activity.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || '活動';
  return `${name}${RESULTS_MESSAGES.fileSuffix}`;
}

/** `Content-Disposition`：ASCII 備用檔名加上 RFC 5987 的 UTF-8 檔名。 */
export function contentDisposition(fileName: string): string {
  return `attachment; filename="results.csv"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
EOF
cat > server/src/results/results-routes.ts <<'EOF'
import { Router } from 'express';
import type { ActivityService } from '../activities/activity-service';
import { ACTIVITY_MESSAGES } from '../activities/
…（以下省略 3792 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Inspect fixture expectations　2026-11-29 14:23:47

```bash
python3 -c "
import json;d=json.load(open('tests/fixtures/guided-notes/expected.json'))
for f in d['fixtures']:
  print(f['file'],f['sheet'],f['ok'],f.get('layout',{}) and f['layout'].get('mode'), len(f.get('questions',[])))
  if f['ok']:
    for q in f['questions'][:3]: print('   ',q['number'],q['type'],q['subQuestions'])
"; sed -n 1,40p server/tests/integration/guided-notes-fixtures.test.ts
```

結果：
```
T1-single.xlsx 學習單 True header 6
    1 single [{'label': None, 'labelCell': None, 'answerCell': 'G5'}]
    2 single [{'label': None, 'labelCell': None, 'answerCell': 'G7'}]
    3 single [{'label': None, 'labelCell': None, 'answerCell': 'G9'}]
T2-group.xlsx 學習單 True header 4
    1 group [{'label': '（1）', 'labelCell': 'G5', 'answerCell': 'H5'}, {'label': '（2）', 'labelCell': 'G6', 'answerCell': 'H6'}]
    2 group [{'label': '（1）', 'labelCell': 'G8', 'answerCell': 'H8'}, {'label': '（2）', 'labelCell': 'G9', 'answerCell': 'H9'}]
    3 single [{'label': None, 'labelCell': None, 'answerCell': 'G11'}]
T3-shifted.xlsx 學習單 True header 4
    1 group [{'label': '（1）', 'labelCell': 'H3', 'answerCell': 'I3'}, {'label': '（2）', 'labelCell': 'H4', 'answerCell': 'I4'}]
    2 group [{'label': '（1）', 'labelCell': 'H6', 'answerCell': 'I6'}, {'label': '（2）', 'labelCell': 'H7', 'answerCell': 'I7'}]
    3 single [{'label': None, 'labelCell': None, 'answerCell': 'H9'}]
T4-large.xlsx 學習單 True header 12
    1 single [{'label': None, 'labelCell': None, 'answerCell': 'G5'}]
    2 single [{'label': None, 'labelCell': None, 'answerCell': 'G6'}]
    3 group [{'label': '（1）', 'labelCell': 'G7', 'answerCell': 'H7'}, {'label': '（2）', 'labelCell': 'G8', 'answerCell': 'H8'}, {'label': '（3）', 'labelCell': 'G9', 'answerCell': 'H9'}]
T5-errors-no-header.xlsx 學習單 False None 0
T5-errors-duplicate.xlsx 學習單 False header 0
T6-marker.xlsx 學習單 True marker 4
    1 group [{'label': '（1）', 'labelCell': 'G5', 'answerCell': 'H5'}, {'label': '（2）', 'labelCell': 'G6', 'answerCell': 'H6'}]
    2 group [{'label': '（1）', 'labelCell': 'G8', 'answerCell': 'H8'}, {'label': '（2）', 'labelCell': 'G9', 'answerCell': 'H9'}]
    3 single [{'label': None, 'labelCell': None, 'answerCell': 'G11'}]
import { readFile } from 'node:fs/promises';
import { type CellRef, type HeaderLayout, type ParseResult, ParseResultSchema, columnToLetters } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { XlsxSource } from '../../src/guided-notes/xlsx-source';
import { fixturePath, loadExpectedResults } from '../helpers/fixtures';

/**
 * T1～T6 經 XlsxSource 與解析器的結果，與 tests/fixtures/guided-notes/expected.json 逐項比對（SC-001、SC-002）。
 * 不需要網路與憑證。
 */

function layoutInLetters(layout: HeaderLayout | null) {
  if (layout === null) return null;
  return {
    mode: layout.mode,
    headerRow: layout.headerRow,
    numberColumn: columnToLetters(layout.numberColumn),
    questionColumn: layout.questionColumn === null ? null : columnToLetters(layout.questionColumn),
    answerColumn: columnToLetters(layout.answerColumn),
    answerColumnEnd: columnToLetters(layout.answerColumnEnd),
  };
}

const a1 = (cell: CellRef) => cell.a1;

/** 把解析結果轉成 expected.json 的格式。 */
function toExpectedShape(result: ParseResult) {
  if (!result.ok) {
    return {
      ok: false,
      layout: layoutInLetters(result.layout),
      errors: result.errors.map((issue) => ({ cod
…（以下省略 204 字元）
```

### 執行指令：Peek at T6 and T1 fixture cell values　2026-11-29 14:23:59

```bash
cat > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/peek.test.ts <<'EOF'
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { XlsxSource } from '../../../../../home/user/w004/server/src/guided-notes/xlsx-source';
it('peek', async () => {
  for (const f of ['T6-marker.xlsx', 'T1-single.xlsx']) {
    const wb = await new XlsxSource(f, readFileSync(`/home/user/w004/tests/fixtures/guided-notes/${f}`)).readWorkbook();
    const g = wb.sheets[0]!.grid;
    console.log(f, wb.sheets.map((s) => s.name), g.lastRow, g.lastColumn);
    for (const a of [[5, 7], [5, 8], [6, 8], [11, 7], [5, 2]]) console.log(a, JSON.stringify(g.value(a[0]!, a[1]!)));
  }
});
EOF
cp /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/peek.test.ts server/tests/unit/peek.test.ts && sed -i "s#'../../../../../home/user/w004/server/src/guided-notes/xlsx-source'#'../../src/guided-notes/xlsx-source'#" server/tests/unit/peek.test.ts && npx vitest run server/tests/unit/peek.test.ts 2>&1 | grep -v "^$" | grep -E "^\[|T6|T1" ; rm server/tests/unit/peek.test.ts
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Peek fixture values (full output)　2026-11-29 14:24:04

```bash
cp /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/peek.test.ts server/tests/unit/peek.test.ts && sed -i "s#'../../../../../home/user/w004/server/src/guided-notes/xlsx-source'#'../../src/guided-notes/xlsx-source'#" server/tests/unit/peek.test.ts && npx vitest run server/tests/unit/peek.test.ts 2>&1 | tail -30 ; rm server/tests/unit/peek.test.ts
```

結果：
```
 RUN  v5.0.5 /home/user/w004


 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  06:24:05
   Duration  413ms (import 67%, tests 19%, transform 13%, worker 1%)
```

### 執行指令：Peek fixture values via stderr　2026-11-29 14:24:11

```bash
cp /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/peek.test.ts server/tests/unit/peek.test.ts && sed -i "s#'../../../../../home/user/w004/server/src/guided-notes/xlsx-source'#'../../src/guided-notes/xlsx-source'#; s#console.log#process.stderr.write(JSON.stringify([#; " server/tests/unit/peek.test.ts && python3 - <<'EOF'
p='/home/user/w004/server/tests/unit/peek.test.ts'; s=open(p).read()
s=s.replace("process.stderr.write(JSON.stringify([f, wb.sheets.map((s) => s.name), g.lastRow, g.lastColumn);","process.stderr.write(JSON.stringify([f, wb.sheets.map((s) => s.name), g.lastRow, g.lastColumn])+'\\n');")
s=s.replace("process.stderr.write(JSON.stringify([a, JSON.stringify(g.value(a[0]!, a[1]!)));","process.stderr.write(JSON.stringify([a, g.value(a[0]!, a[1]!)])+'\\n');")
open(p,'w').write(s)
EOF
npx vitest run server/tests/unit/peek.test.ts --silent=false 2>&1 | grep "^\[" ; rm server/tests/unit/peek.test.ts
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write fake spreadsheet test helper　2026-11-29 14:24:38

```bash
cat > server/tests/helpers/fake-spreadsheet.ts <<'EOF'
import { readFileSync } from 'node:fs';
import { type CellValue, type Question, parseA1 } from '@buzzer/shared';
import { CellGrid, type MergedRange } from '../../src/guided-notes/cell-grid';
import type { GoogleImportStatus } from '../../src/guided-notes/google-auth';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { SourceError, type WorkbookSnapshot } from '../../src/guided-notes/source';
import { XlsxSource } from '../../src/guided-notes/xlsx-source';
import { type CellWrite, type GoogleExport, WriteError } from '../../src/export/sheets-writer';
import type { QuestionResult, ResultEntry } from '../../src/results/activity-results';
import { fixturePath } from './fixtures';

/** 讀取 `tests/fixtures/guided-notes/` 的 .xlsx，取第一張工作表的網格（004 以它當作試算表的內容）。 */
export async function fixtureGrid(fileName: string): Promise<CellGrid> {
  const workbook = await new XlsxSource(fileName, readFileSync(fixturePath(fileName))).readWorkbook();
  const sheet = workbook.sheets[0];
  if (sheet === undefined) throw new Error(`${fileName} 沒有工作表`);
  return sheet.grid;
}

/** 解析網格並取出題目；解析失敗時讓測試失敗。 */
export function parsedQuestions(grid: CellGrid): Question[] {
  const result = parseGuidedNotes(grid);
  if (!result.ok) throw new Error(`預期解析成功：${result.errors.map((error) => error.message).join('；')}`);
  return result.questions;
}

/** 複製網格的所有值（每列一個陣列）。 */
function gridRows(grid: CellGrid): CellValue[][] {
  const rows: CellValue[][] = [];
  for (let row = 1; row <= grid.lastRow; row++) {
    const cells: CellValue[] = [];
    for (let column = 1; column <= grid.lastColumn; column++) cells.push(grid.value(row, column));
    rows.push(cells);
  }
  return rows;
}

/** 把指定的格子改成新值（A1 → 值），合併範圍不變。 */
export function withValues(grid: CellGrid, values: Readonly<Record<string, CellValue>>): CellGrid {
  const rows = gridRows(grid);
  for (const [a1, value] of Object.entries(values)) {
    const { row, column } = parseA1(a1);
    while (rows.length < row) rows.push([]);
    const cells = rows[row - 1]!;
    while (cells.length < column) cells.push(null);
    cells[column - 1] = value;
  }
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges });
}

/** 在第 `at` 列之前插入一列空白列（合併範圍一起下移）。 */
export function insertRow(grid: CellGrid, at: number): CellGrid {
  const rows = gridRows(grid);
  rows.splice(at - 1, 0, []);
  const shift = (range: MergedRange): MergedRange =>
    range.top >= at ? { ...range, top: range.top + 1, bottom: range.bottom + 1 } : range.bottom >= at ? { ...range, bottom: range.bottom + 1 } : range;
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges.map(shift) });
}

/** 刪除第 `at` 列（該列的合併範圍一起刪除，下方的上移）。 */
export function deleteRow(grid: CellGrid, at: number): CellGrid {
  const rows = gridRows(grid);
  rows.splice(at - 1, 1);
  const merges = grid.merges
    .filter((range) => !(range.top === at && range.bottom === at))
    .map((range) => (ra
…（以下省略 3585 字元）
```

結果：
```
(Bash completed with no output)
```

### 進度清單　2026-11-29 14:24:47

```
今晚完成 SpecKit 版（截止 11/30 00:00）

✓ 拉最新仓库、读 Gmail、整理现况
✓ 002 / 003 / 005 分支更新到 v0.7（合并新版 001，测试全绿，已推送）
✓ 004 spec 依 v0.7 修订
✓ 004 plan 阶段文件（plan、research、data-model、contracts、quickstart、checklist、tasks）
✓ 004 图表更新（三张 .puml 与 PNG）
✱ 004 后端：结果、学生与大屏快照、CSV、写回试算表（定位比对、预览、备份、还原）已写好，正在补单元与整合测试
○ 004 画面：老师结果区与汇出区、学生结果、大屏组数与结果
○ 004 e2e、converge、追溯表、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Write write-plan and relocate tests and run　2026-11-29 14:25:25

```bash
cat > server/tests/unit/export/write-plan.test.ts <<'EOF'
import type { Question } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { buildWritePlan } from '../../../src/export/write-plan';
import { buildGrid } from '../../helpers/grid-builder';
import { fixtureGrid, parsedQuestions, resultsFor, withValues } from '../../helpers/fake-spreadsheet';

const MARKER = '{{答}}';

/** 每題的成功組答案：題號 n 的第 i 個小題是 `Q{n}-{i}`。 */
function answersFor(questions: readonly Question[]): Record<number, string[]> {
  return Object.fromEntries(questions.map((question) => [question.number, question.subQuestions.map((sub) => `Q${question.number}-${sub.order}`)]));
}

describe('寫回計畫（research R-05）', () => {
  for (const file of ['T1-single.xlsx', 'T2-group.xlsx', 'T3-shifted.xlsx', 'T4-large.xlsx', 'T6-marker.xlsx']) {
    it(`${file}：只寫作答格，位置來自 001 記錄的作答格，標籤格與題號格不在計畫中（SC-001）`, async () => {
      const grid = await fixtureGrid(file);
      const questions = parsedQuestions(grid);
      const plan = buildWritePlan({ results: resultsFor(questions, answersFor(questions)), grid, originals: {}, marker: MARKER });
      const answerCells = questions.flatMap((question) => question.subQuestions.map((sub) => sub.answerCell.a1));
      expect(plan.cells.map((cell) => cell.a1)).toEqual(answerCells);
      const protectedCells = questions.flatMap((question) => [
        question.numberCell.a1,
        ...question.subQuestions.flatMap((sub) => (sub.labelCell === null || sub.labelCell.a1 === sub.answerCell.a1 ? [] : [sub.labelCell.a1])),
      ]);
      for (const a1 of protectedCells) expect(plan.cells.some((cell) => cell.a1 === a1)).toBe(false);
      expect(plan.skipped).toEqual([]);
      for (const question of questions) {
        question.subQuestions.forEach((sub) => {
          const cell = plan.cells.find((candidate) => candidate.a1 === sub.answerCell.a1)!;
          const answer = `Q${question.number}-${sub.order}`;
          const original = sub.originalValue;
          // 標記模式：答案取代標記、保留前後文字（Q8）；其他是答案本身。
          expect(cell.next).toBe(typeof original === 'string' && original.includes(MARKER) ? original.replace(MARKER, answer) : answer);
        });
      }
    });
  }

  it('T6：標記模式的作答格至少有一格以答案取代標記', async () => {
    const grid = await fixtureGrid('T6-marker.xlsx');
    const questions = parsedQuestions(grid);
    const plan = buildWritePlan({ results: resultsFor(questions, answersFor(questions)), grid, originals: {}, marker: MARKER });
    const replaced = plan.cells.filter((cell) => typeof cell.current === 'string' && cell.current.includes(MARKER));
    expect(replaced.length).toBeGreaterThan(0);
    for (const cell of replaced) expect(cell.next).not.toContain(MARKER);
  });

  it('T2：題組的答案寫進「（1）」「（2）」右邊的作答格（Q7）', async () => {
    const grid = await fixtureGrid('T2-group.xlsx');
    const questions = parsedQuestions(grid);
    const plan = buildWritePlan({ results: resultsFor(questions, { 1: ['CPU', '作業系統'] }), grid, originals: {}, marker: 
…（以下省略 7420 字元）
```

結果：
```
     × 覆蓋層：已寫入答案、已取代標記的網格，把寫過的格子換回原值後仍一致（FR-013） 14ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/unit/export/relocate.test.ts > 定位比對（Q11、FR-005、research R-04） > 覆蓋層：已寫入答案、已取代標記的網格，把寫過的格子換回原值後仍一致（FR-013）
AssertionError: expected true to be false // Object.is equality
      Tests  1 failed | 15 passed (16)
```

### 執行指令：Fix overlay test and rerun　2026-11-29 14:25:37

```bash
python3 - <<'EOF'
p='server/tests/unit/export/relocate.test.ts'; s=open(p).read()
s=s.replace("""    // 沒有覆蓋層時，標記已被取代，解析結果不同。
    expect(relocate(target, workbook(exported), {}, {}).ok).toBe(false);
    const result""","""    const result""")
s=s.replace("""    if (result.ok) expect(result.sheet.grid.value(cells[0]!.answerCell.row, cells[0]!.answerCell.column)).toBe('答案1');
  });
});""","""    if (result.ok) expect(result.sheet.grid.value(cells[0]!.answerCell.row, cells[0]!.answerCell.column)).toBe('答案1');
  });

  it('覆蓋層：作答範圍有兩欄空白時，寫入後「第一個空白格」會右移；換回原值後仍一致', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', null, null, null, '作答', null, null],
        [null, 1, '題組', null, null, null, '（1）', null, null],
        [null, null, '第二小題', null, null, null, '（2）', null, null],
      ],
      ['G1:I1'],
    );
    const questions = parsedQuestions(grid);
    expect(questions[0]?.subQuestions.map((sub) => sub.answerCell.a1)).toEqual(['H2', 'H3']);
    const target = { sheetName: '學習單', sheetId: 0, questions };
    const exported = withValues(grid, { H2: 'CPU', H3: '作業系統' });
    expect(relocate(target, workbook(exported), {}, {}).ok).toBe(false);
    expect(relocate(target, workbook(exported), { H2: null, H3: null }, {}).ok).toBe(true);
  });
});""")
s=s.replace("import { deleteRow, fixtureGrid, insertRow, parsedQuestions, withValues } from '../../helpers/fake-spreadsheet';","import { deleteRow, fixtureGrid, insertRow, parsedQuestions, withValues } from '../../helpers/fake-spreadsheet';\nimport { buildGrid } from '../../helpers/grid-builder';")
open(p,'w').write(s)
EOF
npx vitest run server/tests/unit/export 2>&1 | grep -E "×|FAIL|Tests|Error|expected" | head -30
```

結果：
```
      Tests  17 passed (17)
```

### 執行指令：Write store and writer unit tests and run　2026-11-29 14:25:58

```bash
cat > server/tests/unit/export/export-store.test.ts <<'EOF'
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ExportRecord, ExportStore } from '../../../src/export/export-store';
import { PlanStore } from '../../../src/export/plan-store';
import { createLogger } from '../../../src/logger';

const record: ExportRecord = {
  schemaVersion: 1,
  activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
  spreadsheetId: 'sheet-1',
  sheetId: 0,
  sheetName: '學習單',
  originals: { H5: null, H6: '原本', G11: 3 },
  written: { H5: 'CPU', H6: '作業系統', G11: '0' },
  history: [{ kind: 'export', at: '2026-11-29T06:00:00.000Z', cellCount: 3 }],
};

describe('匯出備份（research R-07、D12）', () => {
  let dataDir: string;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'buzzer-export-'));
  });

  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it('寫入後由新的實例讀回相同內容（重新啟動後仍在）', async () => {
    await new ExportStore(dataDir, createLogger('silent')).save(record);
    expect(await new ExportStore(dataDir, createLogger('silent')).get(record.activityId)).toEqual(record);
    const text = await readFile(join(dataDir, 'exports', `${record.activityId}.json`), 'utf8');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('沒有備份時為 null；格式不正確時視為沒有備份、檔案保留', async () => {
    const store = new ExportStore(dataDir, createLogger('silent'));
    expect(await store.get(record.activityId)).toBeNull();
    await mkdir(join(dataDir, 'exports'), { recursive: true });
    const path = join(dataDir, 'exports', `${record.activityId}.json`);
    await writeFile(path, '{"schemaVersion":2}');
    expect(await store.get(record.activityId)).toBeNull();
    expect(await readFile(path, 'utf8')).toBe('{"schemaVersion":2}');
  });

  it('活動編號不是安全的檔名時拒絕', async () => {
    await expect(new ExportStore(dataDir, createLogger('silent')).get('../x')).rejects.toThrow('不能當作檔名');
  });
});

describe('預覽計畫（research R-09）', () => {
  const plan = { kind: 'export' as const, activityId: 'a1', spreadsheetId: 's', plan: { sheetName: '學習單', cells: [], skipped: [] } };

  it('取出即刪除；別的活動或種類不符時取不到', () => {
    let now = 0;
    let id = 0;
    const store = new PlanStore(() => new Date(now), () => `plan-${++id}`);
    const { id: planId, expiresAt } = store.add(plan);
    expect(expiresAt.getTime()).toBe(10 * 60_000);
    expect(store.take(planId, 'other', 'export')).toBeNull();
    expect(store.take(planId, 'a1', 'restore')).toBeNull();
    expect(store.take(planId, 'a1', 'export')).toEqual(plan);
    expect(store.take(planId, 'a1', 'export')).toBeNull();
    now = 0;
  });

  it('10 分鐘後失效', () => {
    let now = 0;
    const store = new PlanStore(() => new Date(now), () => 'p');
    store.add(plan);
    now = 10 * 60_000 - 1;
    expect(store.size).toBe(1);
    now = 10 * 60_000;
    e
…（以下省略 2332 字元）
```

結果：
```
      Tests  26 passed (26)
```

### 執行指令：Check ActivityChange and question set repo　2026-11-29 14:26:08

```bash
sed -n 50,85p server/src/activities/activity-service.ts && grep -n "save\|async\|export class" server/src/question-sets/question-set-repository.ts | head && grep -n "T2_QUESTION_SET_ID\|export function t2QuestionSet" -A6 server/tests/helpers/fake-question-set-repository.ts | head -20
```

結果：
```
/**
 * `transact` 的 `decide` 要做的改變（003 research R-01）。一次只會有 `activity` 或 `event` 其中一個：
 * 每個操作只寫一個檔案（research R-04）。
 */
export interface ActivityChange {
  /** 新版本的活動，以 `ActivitySchema` 驗證後保存活動檔。 */
  activity?: Activity;
  /** 要附加的一筆事件，驗證後附加到事件紀錄。 */
  event?: ActivityEvent;
  /** 保存後的廣播對象；`null` 時不廣播。 */
  broadcast: BroadcastAudience | null;
}

export interface Decision<R> {
  /** `null`：什麼都不寫、不廣播。 */
  change: ActivityChange | null;
  result: R;
}

export interface TransactOutcome<R> {
  result: R;
  /** 處理完之後的狀態。 */
  state: ActivityState;
  /** 廣播器回傳的老師版快照；沒有廣播時為 `null`。 */
  broadcast: BroadcastResult | null;
}

/** 本次只有一個回合（D1、D11）。 */
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動與事件紀錄放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過 `transact()` 修改活動。
 */
export class ActivityService {
9:  save(set: QuestionSet): Promise<void>;
7:export function t2QuestionSet(): QuestionSet {
8-  return QuestionSetSchema.parse(JSON.parse(readFileSync(questionSetFixturePath('T2-group.json'), 'utf8')));
9-}
10-
11:export const T2_QUESTION_SET_ID = '5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8';
12-
13-/**
14- * 記憶體中的題目集（002 起的活動測試使用）。預設放入 T2 題目集，
15- * 測試不必先經過 001 的匯入流程。
16- */
17-export class FakeQuestionSetRepository implements QuestionSetRepository {
```

### 執行指令：Add fake spreadsheets to test app　2026-11-29 14:26:17

```bash
python3 - <<'EOF'
p='server/tests/helpers/test-app.ts'; s=open(p).read()
s=s.replace("import { fakeSheetsClient, t2SheetsResponse } from './google-fake';","import { type FakeSpreadsheet, fakeGoogleExport } from './fake-spreadsheet';\nimport { fakeSheetsClient, t2SheetsResponse } from './google-fake';")
s=s.replace("""  /** 使用既有的資料目錄（模擬重新啟動）；清除仍由建立該目錄的一方負責。 */
  dataDirOverride?: string;
}""","""  /** 使用既有的資料目錄（模擬重新啟動）；清除仍由建立該目錄的一方負責。 */
  dataDirOverride?: string;
  /** 004 匯出使用的假試算表；預設沒有任何試算表。 */
  spreadsheets?: FakeSpreadsheet[];
}""")
s=s.replace("""    randomInt: options.randomInt ?? randomInt,
  });""","""    randomInt: options.randomInt ?? randomInt,
    googleExport: fakeGoogleExport(options.spreadsheets ?? [], status),
  });""")
open(p,'w').write(s)
EOF
grep -n "buildApp({" -A14 server/tests/helpers/test-app.ts | tail -5; grep -n "activities, " server/tests/helpers/test-app.ts
```

結果：
```
68-    googleExport: fakeGoogleExport(options.spreadsheets ?? [], status),
69-  });
70-  const teacherToken = () => {
71-    const session = teacherAuth.login(teacherPin);
72-    if (session === null) throw new Error('測試用 PIN 應該正確');
```

### Claude　2026-11-29 14:26:19

Now the export-api integration test.

### 執行指令：Write export API integration test and run　2026-11-29 14:27:00

```bash
cat > server/tests/integration/export-api.test.ts <<'EOF'
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type ExportPreview, type QuestionSet, QuestionSetSchema, type RestorePreview } from '@buzzer/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { CellGrid } from '../../src/guided-notes/cell-grid';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { submissionEvent } from '../helpers/event-sample';
import { FakeSpreadsheet, fixtureGrid, insertRow } from '../helpers/fake-spreadsheet';
import { TEST_SERVICE_ACCOUNT, createTestApp } from '../helpers/test-app';

const SPREADSHEET_ID = 'gsheet-t2';
const TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

/** 以網格建立來自 Google 試算表的題目集（等同 001 匯入後保存的內容）。 */
function googleQuestionSet(grid: CellGrid, id: string): QuestionSet {
  const result = parseGuidedNotes(grid);
  if (!result.ok) throw new Error('解析失敗');
  return QuestionSetSchema.parse({
    schemaVersion: 1,
    id,
    name: 'T2 學習單',
    importedAt: '2026-11-29T05:00:00.000Z',
    source: { kind: 'google', spreadsheetId: SPREADSHEET_ID, spreadsheetTitle: '計算機概論基礎 學習單', sheetName: '學習單', sheetId: 0 },
    layout: result.layout,
    questions: result.questions,
    stats: result.stats,
    warnings: result.warnings,
  });
}

interface Setup {
  app: TestApp;
  sheet: FakeSpreadsheet;
  activityId: string;
}

/**
 * T2 的 Google 題目集、2 組的活動：第 1 題第 2 組先送出（成功）、第 1 組後送出；第 3 題第 1 組送出 `=1+1`；
 * 第 2、4 題沒有人送出。`ended` 為 false 時停在「搶答中」。
 */
async function setup(options: { ended?: boolean; googleEnabled?: boolean } = {}): Promise<Setup> {
  const grid = await fixtureGrid('T2-group.xlsx');
  const sheet = new FakeSpreadsheet(SPREADSHEET_ID, '計算機概論基礎 學習單', [{ name: '學習單', sheetId: 0, grid }]);
  const app = await createTestApp({
    spreadsheets: [sheet],
    ...(options.googleEnabled === false ? { googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } as const } : {}),
  });
  const set = googleQuestionSet(grid, '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d');
  await app.questionSets.save(set);
  const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, groups: ['第 1 組', '第 2 組'] });
  expect(created.status).toBe(201);
  const activityId = created.body.activity.id as string;
  await app.activities.changePhase(activityId, 'running', TEACHER);
  const events = [
    submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'], receivedAt: '2026-10-22T06:01:00.000Z' }),
    submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌體'], receivedAt: '2026-10-22T06:01:01.000Z' }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['=1+1'], receivedAt: '2026-10-22T06:01:02.000Z' }),
  ];
  for (const event of events) await app.activities.transact(activityId, () => ({ change: { event, broadcast: null }, r
…（以下省略 9628 字元）
```

結果：
```
      Tests  7 passed (7)
```

### 執行指令：Make xlsx test real and rerun　2026-11-29 14:27:10

```bash
python3 - <<'EOF'
p='server/tests/integration/export-api.test.ts'; s=open(p).read()
s=s.replace("""    const app = await createTestApp();
    current = { app, sheet: new FakeSpreadsheet('x', 'x', []), activityId: '' };
    const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: '5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8', groups: ['第 1 組', '第 2 組'] });
    if (created.status !== 201) return; // 測試資料目錄沒有 T2 時略過（T2 只在記憶體版題目集中）
    current.activityId""","""    const app = await createTestApp();
    current = { app, sheet: new FakeSpreadsheet('x', 'x', []), activityId: '' };
    const set = t2QuestionSet();
    expect(set.source.kind).toBe('xlsx');
    await app.questionSets.save(set);
    const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, groups: ['第 1 組', '第 2 組'] });
    expect(created.status).toBe(201);
    current.activityId""")
s=s.replace("""    const response = await app.teacher.post(api('/export/preview')).send({});
    expect(response.body.error.code).toBe('EXPORT_NOT_GOOGLE');""","""    const response = await app.teacher.post(api('/export/preview')).send({});
    expect([response.status, response.body.error.code]).toEqual([409, 'EXPORT_NOT_GOOGLE']);
    const status = (await app.teacher.get(api('/export'))).body.status;
    expect(status).toMatchObject({ available: false, reason: 'NOT_GOOGLE', spreadsheetTitle: null });
    expect(status.message).toContain('延期');""")
s=s.replace("import { submissionEvent } from '../helpers/event-sample';","import { submissionEvent } from '../helpers/event-sample';\nimport { t2QuestionSet } from '../helpers/fake-question-set-repository';")
open(p,'w').write(s)
EOF
npx vitest run server/tests/integration/export-api.test.ts 2>&1 | grep -E "×|FAIL|Tests|Error|expected|→" | head -30
```

結果：
```
      Tests  7 passed (7)
```

### Claude　2026-11-29 14:27:14

Now CSV tests.

### 執行指令：Write CSV tests and run　2026-11-29 14:27:37

```bash
cat > server/tests/unit/results/results-csv.test.ts <<'EOF'
import { describe, expect, it } from 'vitest';
import { buildResultsCsv, contentDisposition, guardFormula, resultsCsvFileName } from '../../../src/results/results-csv';
import { formatTaipeiIsoSeconds } from '@buzzer/shared';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

/** 去掉 BOM、以 CRLF 分列；欄位內的換行在引號內，所以只在測試資料沒有換行時使用。 */
const lines = (csv: string) => csv.slice(1).split('\r\n');

describe('結果 CSV（FR-014～FR-017、research R-10）', () => {
  const events = [
    submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'], receivedAt: '2026-11-27T13:47:01.123Z' }),
    submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌, 體'], receivedAt: '2026-11-27T13:47:02.000Z' }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['=SUM(A1)'], receivedAt: '2026-11-27T13:48:00.000Z' }),
  ];

  it('BOM、CRLF、9 個欄位；題組每小題一列，依題號、小題、原始順位；沒有組別送出一列', () => {
    const csv = buildResultsCsv(stateOf(activityInPhase('ended'), events));
    expect(csv.startsWith('﻿題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv.includes('\n') && !/[^\r]\n/.test(csv)).toBe(true);
    expect(lines(csv).slice(0, -1)).toEqual([
      '題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明',
      '1,（1）,第 2 組,CPU,1,1,是,2026-11-27T21:47:01+08:00,',
      '1,（1）,第 1 組,GPU,2,2,否,2026-11-27T21:47:02+08:00,',
      '1,（2）,第 2 組,作業系統,1,1,是,2026-11-27T21:47:01+08:00,',
      '1,（2）,第 1 組,"韌, 體",2,2,否,2026-11-27T21:47:02+08:00,',
      '2,,,,,,,,沒有組別送出',
      "3,,第 1 組,'=SUM(A1),1,1,是,2026-11-27T21:48:00+08:00,",
      '4,,,,,,,,沒有組別送出',
    ]);
    // 列數 = 被接受提交的小題數（2 × 2 + 1）+ 沒有組別送出的題數（2）+ 標題（SC-004）。
    expect(lines(csv).length - 2).toBe(7);
  });

  it('雙引號與換行留在同一格（RFC 4180）', () => {
    const csv = buildResultsCsv(stateOf(activityInPhase('ended'), [submissionEvent({ seq: 1, questionNumber: 3, answers: ['他說"好"\n然後'] })]));
    expect(csv).toContain('"他說""好""\n然後"');
  });

  it('防公式：「=」「+」「-」「@」開頭加單引號，其他不變', () => {
    expect(['=1+1', '+886', '-3', '@SUM', '1-2', 'CPU'].map(guardFormula)).toEqual(["'=1+1", "'+886", "'-3", "'@SUM", '1-2', 'CPU']);
  });

  it('均分上限：被跳過的列最終順位空白、說明是 005 的句子；沒有成功組時是否成功都是「否」', () => {
    // 4 題 4 組上限 1：第 1 組成功第 3 題後，第 4 題被跳過、沒有成功組。
    const capEvents = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3, receivedAt: '2026-11-27T13:47:01.000Z' }),
      submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 4, receivedAt: '2026-11-27T13:47:02.000Z' }),
    ];
    const csv = buildResultsCsv(stateOf(activityInPhase('ended', { rankingRule: 'cap' }), capEvents));
    expect(lines(csv)).toContain('4,,第 1 組,0,1,,否,2026-11-27T21:47:02+08:00,第 1 組已達上限 1 題');
  });

  it('送出時間：台灣時間到秒、不含毫秒', () => {
    expect(formatTaipeiIsoSeconds(new Date('2026-11-27T13:47:01.999Z'))).toBe('2026-11-27T21
…（以下省略 3149 字元）
```

結果：
```
      Tests  12 passed (12)
```

### 執行指令：Typecheck and run server/shared tests　2026-11-29 14:27:42

```bash
npx tsc --noEmit -p server 2>&1 | head -5; npx tsc --noEmit -p shared 2>&1 | head -5; npx vitest run --project server --project shared 2>&1 | grep -E "×|FAIL|Test Files|Tests " | head -20
```

結果：
```
     × { teacherAndGroup: g2 }：只有老師房間與 g2 的房間收到，其他組與大螢幕 0 次 5ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/unit/realtime/broadcaster.test.ts > ActivityBroadcaster（003 research R-08） > { teacherAndGroup: g2 }：只有老師房間與 g2 的房間收到，其他組與大螢幕 0 次
 Test Files  1 failed | 78 passed (79)
      Tests  1 failed | 821 passed (822)
```

### 執行指令：Read broadcaster unit test　2026-11-29 14:28:06

```bash
grep -n "teacherAndGroup: g2" -A25 server/tests/unit/realtime/broadcaster.test.ts | head -35
```

結果：
```
41:  it('{ teacherAndGroup: g2 }：只有老師房間與 g2 的房間收到，其他組與大螢幕 0 次', () => {
42-    const { broadcaster, sent, rooms } = setup();
43-    broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
44-    expect(rooms()).toEqual([teacherRoom(SAMPLE_ACTIVITY_ID), groupRoom(SAMPLE_ACTIVITY_ID, 'g2')]);
45-    expect(sent.map((message) => message.event)).toEqual(['teacher:snapshot', 'student:snapshot']);
46-    expect(sent[1]?.payload).toMatchObject({ myGroup: { id: 'g2' }, revision: 3 });
47-  });
48-
49-  it('回傳的老師版快照與送到老師房間的內容相同', () => {
50-    const { broadcaster, sent } = setup();
51-    const result = broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
52-    expect(sent[0]).toEqual({ room: teacherRoom(SAMPLE_ACTIVITY_ID), event: 'teacher:snapshot', payload: result.teacher });
53-    expect(result.teacher.revision).toBe(3);
54-  });
55-
56-  it('還沒有 attach 時只產生老師版快照，不送出', () => {
57-    const broadcaster = new ActivityBroadcaster(new PresenceTracker(), () => new Date('2026-11-03T06:10:00.000Z'));
58-    expect(broadcaster.broadcast(state, 'everyone').teacher.activityId).toBe(SAMPLE_ACTIVITY_ID);
59-  });
60-});
```

### 執行指令：Update broadcaster test　2026-11-29 14:28:15

```bash
python3 - <<'EOF'
p='server/tests/unit/realtime/broadcaster.test.ts'; s=open(p).read()
s=s.replace("""  it('{ teacherAndGroup: g2 }：只有老師房間與 g2 的房間收到，其他組與大螢幕 0 次', () => {
    const { broadcaster, sent, rooms } = setup();
    broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
    expect(rooms()).toEqual([teacherRoom(SAMPLE_ACTIVITY_ID), groupRoom(SAMPLE_ACTIVITY_ID, 'g2')]);
    expect(sent.map((message) => message.event)).toEqual(['teacher:snapshot', 'student:snapshot']);
    expect(sent[1]?.payload).toMatchObject({ myGroup: { id: 'g2' }, revision: 3 });
  });""","""  it('{ teacherAndGroup: g2 }：老師房間、g2 的房間與大螢幕收到（004：已送出組數），其他組 0 次', () => {
    const { broadcaster, sent, rooms } = setup();
    broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
    expect(rooms()).toEqual([teacherRoom(SAMPLE_ACTIVITY_ID), groupRoom(SAMPLE_ACTIVITY_ID, 'g2'), screenRoom(SAMPLE_ACTIVITY_ID)]);
    expect(sent.map((message) => message.event)).toEqual(['teacher:snapshot', 'student:snapshot', 'screen:snapshot']);
    expect(sent[1]?.payload).toMatchObject({ myGroup: { id: 'g2' }, revision: 3 });
    expect(Object.keys(sent[2]?.payload as object)).toContain('submittedCounts');
  });""")
open(p,'w').write(s)
EOF
grep -n "^import" server/tests/unit/realtime/broadcaster.test.ts; npx vitest run server/tests/unit/realtime/broadcaster.test.ts 2>&1 | grep -E "×|Tests |Error" | head
```

結果：
```
1:import { describe, expect, it } from 'vitest';
2:import { ActivityBroadcaster } from '../../../src/realtime/broadcaster';
3:import { PresenceTracker } from '../../../src/realtime/presence';
4:import { groupRoom, screenRoom, teacherRoom } from '../../../src/realtime/rooms';
5:import type { RealtimeServer } from '../../../src/realtime/socket';
6:import { SAMPLE_ACTIVITY_ID, activityInPhase, stateOf } from '../../helpers/activity-sample';
7:import { submissionEvent } from '../../helpers/event-sample';
      Tests  4 passed (4)
```

### Claude　2026-11-29 14:28:18

Now commit backend and move to web.

### 執行指令：Check lint tool and stage changes　2026-11-29 14:28:19

```bash
npx biome --version 2>/dev/null; cat package.json | grep -i "lint\|biome\|eslint" | head; git add -A && git status --short | head -40
```

結果：
```
0.3.3
M  server/src/activities/snapshots.ts
M  server/src/app.ts
A  server/src/export/export-routes.ts
A  server/src/export/export-service.ts
A  server/src/export/export-store.ts
A  server/src/export/messages.ts
A  server/src/export/plan-store.ts
A  server/src/export/relocate.ts
A  server/src/export/sheets-writer.ts
A  server/src/export/write-plan.ts
M  server/src/realtime/broadcaster.ts
A  server/src/results/activity-results.ts
A  server/src/results/messages.ts
A  server/src/results/results-csv.ts
A  server/src/results/results-routes.ts
M  server/src/server.ts
A  server/tests/helpers/fake-spreadsheet.ts
M  server/tests/helpers/test-app.ts
M  server/tests/integration/buzzing-visibility.test.ts
A  server/tests/integration/export-api.test.ts
A  server/tests/integration/results-csv-api.test.ts
A  server/tests/integration/results-visibility.test.ts
M  server/tests/unit/activities/snapshots.test.ts
A  server/tests/unit/export/export-store.test.ts
A  server/tests/unit/export/relocate.test.ts
A  server/tests/unit/export/sheets-writer.test.ts
A  server/tests/unit/export/write-plan.test.ts
M  server/tests/unit/realtime/broadcaster.test.ts
A  server/tests/unit/results/activity-results.test.ts
A  server/tests/unit/results/results-csv.test.ts
M  shared/src/api/errors.ts
A  shared/src/api/export.ts
M  shared/src/index.ts
M  shared/src/realtime.ts
A  shared/src/results.ts
M  shared/src/taipei-time.ts
M  shared/tests/unit/realtime.test.ts
M  shared/tests/unit/schemas.test.ts
```

### 執行指令：Add shared results test and commit backend　2026-11-29 14:28:34

```bash
cat > shared/tests/unit/results.test.ts <<'EOF'
import { describe, expect, it } from 'vitest';
import { PublicQuestionResultSchema, SubmittedCountSchema, formatTaipeiIsoSeconds } from '../../src';

const result = {
  questionNumber: 1,
  winner: { groupId: 'g2', answers: ['CPU', '作業系統'] },
  ranking: [
    { groupId: 'g2', position: 1 },
    { groupId: 'g1', position: 2 },
  ],
  noWinnerNote: null,
};

describe('004 的公開結果（data-model「PublicQuestionResult」）', () => {
  it('只允許成功組的答案；其他組只有代碼與原始順位（strict，SC-007）', () => {
    expect(PublicQuestionResultSchema.safeParse(result).success).toBe(true);
    expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g1', position: 2, answers: ['GPU'] }] }).success).toBe(false);
    for (const extra of [{ seq: 1 }, { finalPosition: 1 }, { entries: [] }]) {
      expect(PublicQuestionResultSchema.safeParse({ ...result, ...extra }).success).toBe(false);
      expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g2', position: 1, ...extra }] }).success).toBe(false);
    }
    expect(PublicQuestionResultSchema.safeParse({ ...result, winner: { ...result.winner, submittedAt: '2026-11-29T06:00:00.000Z' } }).success).toBe(false);
  });

  it('成功組必須在順位清單中；有成功組時沒有「沒有成功組」的原因', () => {
    expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g1', position: 1 }] }).success).toBe(false);
    expect(PublicQuestionResultSchema.safeParse({ ...result, noWinnerNote: '唯一送出的第 1 組已達上限 1 題' }).success).toBe(false);
    expect(PublicQuestionResultSchema.safeParse({ questionNumber: 4, winner: null, ranking: [], noWinnerNote: null }).success).toBe(true);
  });

  it('已送出組數不能是負數，也不能附上組別', () => {
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: 0 }).success).toBe(true);
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: -1 }).success).toBe(false);
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: 1, groupIds: ['g1'] }).success).toBe(false);
  });

  it('CSV 的送出時間：台灣時間、到秒、+08:00', () => {
    expect(formatTaipeiIsoSeconds(new Date('2026-11-27T13:47:01.123Z'))).toBe('2026-11-27T21:47:01+08:00');
  });
});
EOF
npx vitest run shared/tests/unit/results.test.ts 2>&1 | grep -E "×|Tests " && git add -A && git commit -q -m "feat(004): 結果計算、學生與大螢幕結果、已送出組數、CSV、寫回 Google 試算表與還原

- 結果一律由排名規則重算（FR-003）；學生與大螢幕的結果只有成功組的答案（FR-002、FR-022）
- 大螢幕快照加入每題已送出組數，被接受的提交也送大螢幕（FR-021）
- 結果 CSV：UTF-8 BOM、CRLF、防公式單引號、+08:00 送出時間（FR-014～FR-017）
- 匯出：覆蓋層 + 001 解析器重新定位比對（Q11）、預覽計畫、先備份再以 RAW 一次寫入（FR-005～FR-011）
- 還原：預覽標出匯出後被修改的格子，確認後回到第一次匯出前的原值（FR-012、FR-013）
- 003 的大螢幕可見性測試改為允許已送出組數

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt" && git log --oneline -1
```

結果：
```
      Tests  4 passed (4)
9c9ff8e feat(004): 結果計算、學生與大螢幕結果、已送出組數、CSV、寫回 Google 試算表與還原
```

### 執行指令：Check time and read teacher control page　2026-11-29 14:28:38

```bash
TZ=Asia/Taipei date +%H:%M && cat web/src/pages/teacher/ActivityControlPage.tsx && cat web/src/format.ts | head -40
```

結果：
```
14:28
import { type ActivitySummary, ActivitySummarySchema, type Presence, type TeacherSnapshot } from '@buzzer/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { AnswerMatrix } from './AnswerMatrix';
import { PhaseControls } from './PhaseControls';
import { QuestionTextToggle } from './QuestionTextToggle';
import { RankingRuleControl } from './RankingRuleControl';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016、FR-020、FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段與切換按鈕、各組線上人數與題號。
 */
export function ActivityControlPage() {
  const { activityId = '' } = useParams();
  const created = readCreated(useLocation().state);
  const teacherToken = useMemo(() => readTeacherToken(), []);
  const channel = useActivityChannel({
    key: activityId === '' ? null : activityId,
    snapshotEvent: 'teacher:snapshot',
    ...(teacherToken === null ? {} : { auth: { teacherToken } }),
    join: (socket: ClientSocket) => socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:watch', { activityId }),
    onJoinError: (error) => {
      if (error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
    },
  });

  const presence = usePresence(channel.socket, channel.snapshot);

  if (channel.error !== null && channel.snapshot === null) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold">活動</h1>
        <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />
        <Link to="/teacher/activities" className="font-bold">
          回到活動清單
        </Link>
      </section>
    );
  }
  if (channel.snapshot === null) {
    return <p role="status">{ACTIVITY_PAGE_MESSAGES.connecting}</p>;
  }
  return (
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <ControlView
        snapshot={channel.snapshot}
        presence={presence ?? channel.snapshot.presence}
        notice={created !== null && creat
…（以下省略 4806 字元）
```

### 執行指令：Read matrix, student phase view, screen page　2026-11-29 14:28:42

```bash
cat web/src/pages/teacher/AnswerMatrix.tsx web/src/pages/student/StudentPhaseView.tsx web/src/pages/screen/ScreenPage.tsx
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
 * 005：均分上限下被跳過的格子標示「已達上限（跳過）」與說明，遞補成功的格子顯示最終順位與遞補說明，
 * 沒有成功組的題目顯示原因（research R-10）；句子由伺服器以 shared 的函式產生。純速度的畫面與 003 相同。
 */
export function AnswerMatrix({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const groupNames = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const sticky = 'sticky left-0 z-10 border-2 border-slate-400 bg-white px-3 py-2 text-left';

  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold">{ANSWER_MATRIX_MESSAGES.title}</h2>
      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
      {snapshot.rankingRule.id === 'cap' && snapshot.rankingRule.cap !== null ? <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.capNote(snapshot.rankingRule.cap)}</p> : null}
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
              const noWinnerNote = row?.noWinnerNote ?? null;
              return (
                <tr key={question.number}>
                  <th scope="row" className={`${sticky} min-w-40 align-top`}>
                    第 {question.number} 題
                    {question.description === null ? null : <span className="mt-1 block text-base font-normal text-slate-700">{summarize(question.description, 30)}</span>}
                  </th>
                  {snapshot.groups.map((group) => {
                    const entry = entries.get(group.id);
                    if (entry === undefined) {
                      return (
                      
…（以下省略 10148 字元）
```

### 執行指令：Read web API client and components　2026-11-29 14:28:50

```bash
cat web/src/api/client.ts && cat web/src/components/ErrorMessage.tsx web/src/components/styles.ts | head -60 && ls web/src/components
```

結果：
```
import {
  ActivityListResponseSchema,
  type ActivitySummary,
  type ApiErrorCode,
  ApiErrorBodySchema,
  type CreateActivityRequest,
  CreateActivityResponseSchema,
  type CreateQuestionSetRequest,
  type GooglePreviewRequest,
  type ImportCapabilities,
  ImportCapabilitiesSchema,
  type ImportPreview,
  ImportPreviewSchema,
  QuestionSetListResponseSchema,
  type QuestionSetSummary,
  QuestionSetSummarySchema,
  type SelectSheetRequest,
  type StudentActivityResponse,
  StudentActivityResponseSchema,
  type TeacherSessionRequest,
  TeacherSessionResponseSchema,
} from '@buzzer/shared';
import { clearTeacherToken, readTeacherToken, writeTeacherToken } from '../session/tab-storage';
import { CLIENT_MESSAGES } from './messages';

/** 伺服器的錯誤代碼，加上前端自己判斷的兩種：連不到伺服器、回應格式不對。 */
export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'BAD_RESPONSE';

/** API 呼叫失敗。`message` 說明發生什麼事，`hint` 說明下一步（憲章原則八）。 */
export class ApiRequestError extends Error {
  readonly code: ClientErrorCode;
  readonly hint: string | null;
  /** HTTP 狀態碼；連不到伺服器時為 null。 */
  readonly status: number | null;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: ClientErrorCode, message: string, options: { hint?: string | undefined; status?: number | null; details?: Record<string, unknown> | undefined } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.hint = options.hint ?? null;
    this.status = options.status ?? null;
    this.details = options.details ?? {};
  }
}

/** 回應以 shared 的 zod schema 驗證，前後端約定不一致時立刻發現。 */
interface ResponseSchema<T> {
  parse(data: unknown): T;
}

const TEACHER = '/api/teacher';

/** 憑證失效時要回到 PIN 畫面的訂閱者（`TeacherGate`）。 */
const teacherAuthListeners = new Set<() => void>();

/** 老師憑證已失效（HTTP 或即時通道回傳 `TEACHER_AUTH_REQUIRED`）：清掉憑證，通知 `TeacherGate` 回到 PIN 畫面。 */
export function reportTeacherAuthRequired(): void {
  clearTeacherToken();
  for (const listener of teacherAuthListeners) listener();
}

/** 任何老師 API 回傳 `TEACHER_AUTH_REQUIRED` 時通知；回傳取消訂閱的函式（002 research R-01）。 */
export function onTeacherAuthRequired(listener: () => void): () => void {
  teacherAuthListeners.add(listener);
  return () => {
    teacherAuthListeners.delete(listener);
  };
}

/** 老師 API 附上分頁保存的老師憑證；學生與大螢幕的 API 不附上。 */
function withTeacherToken(path: string, init: RequestInit): RequestInit {
  const token = path.startsWith(`${TEACHER}/`) ? readTeacherToken() : null;
  if (token === null) return init;
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return { ...init, headers };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, withTeacherToken(path, init));
  } catch {
    throw new ApiRequestError('NETWORK_ERROR', CLIENT_MESSAGES.network.message, { hint: CLIENT_MESSAGES.network.hint });
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() =
…（以下省略 5951 字元）
```

### Claude　2026-11-29 14:28:52

Add client API functions, then the components.

### 執行指令：Add web API client functions　2026-11-29 14:29:02

```bash
python3 - <<'EOF'
p='web/src/api/client.ts'; s=open(p).read()
s=s.replace("""  type CreateQuestionSetRequest,""","""  type ConfirmPlanRequest,
  type CreateQuestionSetRequest,
  type ExportPreview,
  ExportPreviewResponseSchema,
  type ExportStatus,
  ExportStatusResponseSchema,
  type RestorePreview,
  RestorePreviewResponseSchema,
  type WriteResult,
  WriteResultResponseSchema,""")
s+='''
// ── 004：結果 CSV、匯出到試算表與還原（004 contracts/http-api.md）──────────────────

const activityPath = (activityId: string) => `${TEACHER}/activities/${encodeURIComponent(activityId)}`;

/** 下載的檔案：內容與伺服器指定的檔名。 */
export interface DownloadedFile {
  blob: Blob;
  fileName: string;
}

/** 從 `Content-Disposition` 取出 UTF-8 檔名（`filename*=UTF-8''…`），沒有時用 `fallback`。 */
export function fileNameFromDisposition(header: string | null, fallback: string): string {
  const match = header?.match(/filename\\*=UTF-8''([^;]+)/i);
  if (match?.[1] === undefined) return fallback;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return fallback;
  }
}

/** 結果 CSV（FR-014）：以 `fetch` 帶老師憑證取得（research R-11），由畫面另存。 */
export async function downloadResultsCsv(activityId: string): Promise<DownloadedFile> {
  const response = await send(`${activityPath(activityId)}/results.csv`, { method: 'GET' });
  if (!response.ok) throw toRequestError(response.status, await readBody(response));
  return { blob: await response.blob(), fileName: fileNameFromDisposition(response.headers.get('Content-Disposition'), 'results.csv') };
}

export async function getExportStatus(activityId: string): Promise<ExportStatus> {
  return (await request(`${activityPath(activityId)}/export`, { method: 'GET' }, ExportStatusResponseSchema)).status;
}

/** 匯出預覽；版面與匯入時不同時丟出 `EXPORT_MISMATCH`，差異在 `details.differences`（Q11）。 */
export async function previewExport(activityId: string): Promise<ExportPreview> {
  return (await request(`${activityPath(activityId)}/export/preview`, json('POST', {}), ExportPreviewResponseSchema)).preview;
}

export async function confirmExport(activityId: string, planId: string): Promise<WriteResult> {
  return (await request(`${activityPath(activityId)}/export/confirm`, json('POST', { planId } satisfies ConfirmPlanRequest), WriteResultResponseSchema)).result;
}

export async function previewRestore(activityId: string): Promise<RestorePreview> {
  return (await request(`${activityPath(activityId)}/restore/preview`, json('POST', {}), RestorePreviewResponseSchema)).preview;
}

export async function confirmRestore(activityId: string, planId: string): Promise<WriteResult> {
  return (await request(`${activityPath(activityId)}/restore/confirm`, json('POST', { planId } satisfies ConfirmPlanRequest), WriteResultResponseSchema)).result;
}
'''
open(p,'w').write(s)
EOF
grep -n "subQuestionDisplayLabel" -A6 shared/src/*.ts | head -12; sed -n 1,60p web/src/pages/teacher/messages.ts | head -80
```

結果：
```
shared/src/answers.ts:27:export function subQuestionDisplayLabel(label: string | null, index: number): string {
shared/src/answers.ts-28-  return label ?? `第 ${index + 1} 小題`;
shared/src/answers.ts-29-}
shared/src/answers.ts-30-
shared/src/answers.ts-31-export type AnswerProblem =
shared/src/answers.ts-32-  | { kind: 'count-mismatch'; expected: number; actual: number }
shared/src/answers.ts-33-  | { kind: 'empty'; index: number; label: string | null }
/** 匯入頁自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const IMPORT_PAGE_MESSAGES = {
  previewExpired: '預覽已過期，請重新讀取。',
  cancelled: '已取消匯入，沒有建立題目集。',
};

/** 老師 PIN 畫面自己顯示的訊息（002 FR-001、FR-002）；PIN 錯誤時直接顯示伺服器的訊息。 */
export const TEACHER_GATE_MESSAGES = {
  intro: '老師頁面需要老師 PIN。PIN 是 .env 裡 TEACHER_PIN 的值；沒有設定時，請看啟動系統的終端機視窗。',
  expired: '老師身分已失效（例如系統重新啟動），請重新輸入老師 PIN。',
  checking: '正在確認老師身分…',
};

/** 活動頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const ACTIVITY_PAGE_MESSAGES = {
  noQuestionSets: '還沒有題目集。請先匯入學習單，建立題目集。',
  created: (code: string) => `已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`,
  connecting: '正在取得活動狀態…',
  codeHint: '學生在首頁選「學生」，輸入這個代碼並選擇組別。',
  presenceNote: '線上人數是開著學生頁面的分頁數；同一位學生開多個分頁會分別計算。',
  /** 切換階段前的確認（FR-021）：說明切換到哪個階段、會發生什麼事與不能復原。 */
  phaseConfirm: {
    running: { title: '要切換到「搶答中」嗎？', body: '開始搶答後，學生就可以作答，不能回到準備中。' },
    ended: { title: '要切換到「已結束」嗎？', body: '結束後所有作答都不再接受，不能重新開始。' },
  },
  irreversible: '切換後不能復原。',
  phaseOffline: '連線恢復後才能切換階段。',
  phaseNoResponse: {
    message: '沒有收到伺服器的回應，不確定階段是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會自動顯示目前的階段，再決定要不要重按。',
  },
};

/** 學生頁的「顯示題目敘述」開關（003 FR-002）。 */
export const QUESTION_TEXT_MESSAGES = {
  label: '在學生頁顯示題目敘述',
  on: '學生頁目前會顯示每題的題目敘述。',
  off: '學生頁目前只顯示題號與小題，不顯示題目敘述。',
  noResponse: {
    message: '沒有收到伺服器的回應，不確定開關是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的設定。',
  },
};

/** 老師的「題 × 組」矩陣（003 FR-019）。 */
export const ANSWER_MATRIX_MESSAGES = {
  title: '作答狀況（題 × 組）',
  note: '每格是該組被接受的答案與順位；順位與成功組依伺服器收到的先後，「—」表示還沒送出。時間是台北時間。',
  question: '題目',
  winner: '成功組',
  position: (position: number) => `第 ${position} 位`,
  success: '成功',
  notSubmitted: '還沒送出',
  /** 005：均分上限下被跳過的提交（文字加邊框，不只靠顏色）。 */
  skipped: '已達上限（跳過）',
  /** 005：最終順位與原始順位不同時顯示。 */
  finalPosition: (position: number) => `最終第 ${position} 位`,
  /** 005：只在均分上限的活動顯示，說明跳過、遞補與最終順位。 */
  capNote: (cap: number) => `均分上限：每組最多成功 ${cap} 題。已達上限的組標示「已達上限（跳過）」，由後面的組遞補；「最終第 m 位」不計被跳過的組。`,
};
```

### Claude　2026-11-29 14:29:03

Now the web components.

### 執行指令：Add messages and ResultsPanel　2026-11-29 14:29:24

```bash
cat >> web/src/pages/teacher/messages.ts <<'EOF'

/** 004：結束後的結果區（FR-001）。 */
export const RESULTS_PANEL_MESSAGES = {
  title: '結果',
  note: '每題的成功組與所有送出組別的順位；學生頁與大螢幕只顯示成功組的答案，其他組只顯示順位。',
  winner: '成功組',
  ranking: '順位',
  position: (position: number) => `第 ${position} 位`,
  finalPosition: (position: number) => `最終第 ${position} 位`,
  success: '成功',
};

/** 004：匯出區（FR-004～FR-014）。 */
export const EXPORT_PANEL_MESSAGES = {
  title: '匯出',
  downloadCsv: '下載 CSV',
  downloading: '正在下載…',
  csvNote: '結果 CSV 可以用 Excel 直接開啟（UTF-8），每個被接受的答案一列。',
  exportToSheet: '匯出到試算表',
  target: (title: string, sheet: string) => `目標：「${title}」的工作表「${sheet}」。只會寫入作答格，其他格子不變；寫入前會先備份原值。`,
  loadingStatus: '正在確認匯出狀態…',
  previewing: '正在重新讀取試算表並比對…',
  previewTitle: '寫入預覽',
  previewNote: '請確認每個作答格要寫入的內容。按「確認寫入」後一次寫入全部格子。',
  noCells: '沒有要寫入的格子：所有題目都沒有成功組。',
  cell: '作答格',
  question: '題目',
  current: '目前內容',
  next: '即將寫入',
  empty: '（空白）',
  overwrites: '會覆蓋原本的內容',
  skippedTitle: '不會寫入的題目',
  skipped: (questionNumber: number, reason: string) => `第 ${questionNumber} 題：${reason}`,
  confirmWrite: '確認寫入',
  cancel: '取消',
  writing: '正在寫入…',
  written: (count: number) => `已寫入 ${count} 格。需要時可以按「還原」回到第一次匯出前的內容。`,
  mismatchTitle: '試算表的版面和匯入時不同',
  restore: '還原',
  restoreTitle: '還原預覽',
  restoreNote: '確認後，所有寫過的作答格都會回到第一次匯出前的內容。',
  restoreModified: (count: number) => `有 ${count} 格在匯出後被修改過，還原後這些修改也會消失。`,
  written_: '匯出時寫入',
  original: '還原成',
  modified: '匯出後被修改',
  confirmRestore: '確認還原',
  restoring: '正在還原…',
  restored: (count: number) => `已還原 ${count} 格。`,
  cellLabel: (questionNumber: number, label: string | null) => (label === null ? `第 ${questionNumber} 題` : `第 ${questionNumber} 題 ${label}`),
};
EOF
cat > web/src/pages/teacher/ResultsPanel.tsx <<'EOF'
import { NO_SUBMISSION_TEXT, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { RESULTS_PANEL_MESSAGES } from './messages';

/**
 * 老師的結果區（004 FR-001、research R-11）：活動「已結束」後每題一張卡片，顯示成功組與答案、所有送出組別的順位、
 * 答案與送出時間。資料是老師快照的「題 × 組」矩陣（由伺服器的排名規則計算，FR-003），不另外請求。
 * 題組的答案依小題標籤分行；沒有組別送出的題目標示「沒有組別送出」，有提交但沒有成功組時顯示 005 的原因。
 */
export function ResultsPanel({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const names = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const name = (groupId: string) => names.get(groupId) ?? groupId;

  return (
    <section className="space-y-4" aria-labelledby="results-title">
      <h2 id="results-title" className="text-2xl font-bold">
        {RESULTS_PANEL_MESSAGES.title}
      </h2>
      <p className="text-slate-700">{RESULTS_PANEL_MESSAGES.note}</p>
      <ol className="grid gap-4 lg:grid-cols-2" aria-label={RESULTS_PANEL_MESSAGES.title}>
        {snapshot.round.questions.map((question) => {
          const row = rows.get(question.number);
          const entries = row?.entries ?? [];
          const winner 
…（以下省略 3175 字元）
```

結果：
```
ok
```

### 執行指令：Write ExportPanel component　2026-11-29 14:29:59

```bash
cat web/src/components/Notice.tsx | head -20 && cat > web/src/pages/teacher/ExportPanel.tsx <<'EOF'
import { type ExportPreview, type ExportStatus, type RelocationDifference, RelocationDifferenceSchema, type RestorePreview } from '@buzzer/shared';
import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import {
  ApiRequestError,
  confirmExport,
  confirmRestore,
  downloadResultsCsv,
  getExportStatus,
  previewExport,
  previewRestore,
} from '../../api/client';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton } from '../../components/styles';
import { EXPORT_PANEL_MESSAGES as M } from './messages';

type Step = { kind: 'idle' } | { kind: 'export'; preview: ExportPreview } | { kind: 'restore'; preview: RestorePreview };

interface PanelError {
  error: DisplayError;
  differences: RelocationDifference[];
}

const DifferencesSchema = z.array(RelocationDifferenceSchema);

function toPanelError(error: unknown): PanelError {
  const differences = error instanceof ApiRequestError && error.code === 'EXPORT_MISMATCH' ? DifferencesSchema.safeParse(error.details.differences) : null;
  return { error: toDisplayError(error), differences: differences?.success === true ? differences.data : [] };
}

/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）。 */
function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * 老師的匯出區（004 US2、US3、research R-11）：下載 CSV、匯出到試算表（預覽 → 確認）、還原（預覽 → 確認）。
 * 預覽的內容就是要寫入的內容；伺服器發現版面和匯入時不同時，列出每一處差異，試算表不會被改變（Q11）。
 * 題目集來自 `.xlsx` 或伺服器沒有 Google 服務帳號時，只說明原因並保留「下載 CSV」。
 */
export function ExportPanel({ activityId }: { activityId: string }) {
  const [status, setStatus] = useState<ExportStatus | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<PanelError | null>(null);

  const reload = useCallback(async () => {
    try {
      setStatus(await getExportStatus(activityId));
    } catch (error) {
      setFailure(toPanelError(error));
    }
  }, [activityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (label: string, task: () => Promise<void>) => {
    setBusy(label);
    setFailure(null);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setFailure(toPanelError(error));
    } finally {
      setBusy(null);
    }
  };

  const downloadCsv = () =>
    run(M.downloading, async () => {
      const file = await downloadResultsCsv(activityId);
      saveFile(file.blob, file.fileName);
    });

  const startExport = () =>
    run(M.previ
…（以下省略 7840 字元）
```

結果：
```
import type { ReactNode } from 'react';

const TONES = {
  success: 'border-green-800 bg-green-50 text-green-950',
  info: 'border-blue-800 bg-blue-50 text-blue-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
} as const;

/** 成功、提示與注意訊息（錯誤請用 ErrorMessage）。 */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role="status" className={`rounded-md border-2 p-4 ${TONES[tone]}`}>
      {children}
    </div>
  );
}
web/tests/answer-sheet.test.tsx(14,3): error TS2719: Type '{ myGroup: { id: string; name: string; }; myAnswers: { questionNumber: number; answers: string[]; submittedAt: string; }[]; showQuestionText: boolean; questionTexts: { number: number; description: string | null; subQuestions: (string | null)[]; }[] | null; ... 9 more ...; serverTime: string; }' is not assignable to type '{ myGroup: { id: string; name: string; }; myAnswers: { questionNumber: number; answers: string[]; submittedAt: string; }[]; showQuestionText: boolean; questionTexts: { number: number; description: string | null; subQuestions: (string | null)[]; }[] | null; ... 9 more ...; serverTime: string; }'. Two different types with this name exist, but they are unrelated.
  Property 'results' is optional in type '{ myGroup: { id: string; name: string; }; myAnswers: { questionNumber: number; answers: string[]; submittedAt: string; }[]; showQuestionText: boolean; questionTexts: { number: number; description: string | null; subQuestions: (string | null)[]; }[] | null; ... 9 more ...; serverTime: string; }' but required in type '{ myGroup: { id: string; name: string; }; myAnswers: { questionNumber: number; answers: string[]; submittedAt: string; }[]; showQuestionText: boolean; questionTexts: { number: number; description: string | null; subQuestions: (string | null)[]; }[] | null; ... 9 more ...; serverTime: string; }'.
web/tests/screen-page.test.tsx(20,3): error TS2322: Type '{ submittedCounts?: { questionNumber: number; count: number; }[]; results?: { questionNumber: number; winner: { groupId: string; answers: string[]; } | null; ranking: { groupId: string; position: number; }[]; noWinnerNote: string | null; }[] | null; ... 8 more ...; serverTime: string; }' is not assignable to type '{ submittedCounts: { questionNumber: number; count: number; }[]; results: { questionNumber: number; winner: { groupId: string; answers: string[]; } | null; ranking: { groupId: string; position: number; }[]; noWinnerNote: string | null; }[] | null; ... 8 more ...; serverTime: string; }'.
  Property 'submittedCounts' is optional in type '{ submittedCounts?: { questionNumber: number; count: number; }[]; results?: { questionNumber: number; winner: { groupId: string; answers: string[]; } | null; ranking: { groupId: string; position: number; }[]; noWinnerNote: string | null; }[] | null; ... 8 more ...; serverTime: string; }' but required in type '{ submittedCounts: { questionNumber: number; count: number; }[]; results: { ques
…（以下省略 2929 字元）
```

### 進度清單　2026-11-29 14:30:08

```
今晚完成 SpecKit 版（截止 11/30 00:00）

✓ 拉最新仓库、读 Gmail、整理现况
✓ 002 / 003 / 005 分支更新到 v0.7（合并新版 001，测试全绿，已推送）
✓ 004 spec 依 v0.7 修订
✓ 004 plan 阶段文件（plan、research、data-model、contracts、quickstart、checklist、tasks）
✓ 004 图表更新（三张 .puml 与 PNG）
✓ 004 后端：结果、学生与大屏快照、CSV、写回试算表（定位比对、预览、备份、还原），测试全绿
✱ 004 画面：老师结果区与汇出区已写，正在做学生结果、大屏组数与结果、元件测试
○ 004 e2e、converge、追溯表、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Look at web test snapshot fixtures　2026-11-29 14:30:12

```bash
sed -n 1,30p web/tests/answer-sheet.test.tsx | grep -n "questionTexts\|results\|Snapshot" ; sed -n 15,30p web/tests/screen-page.test.tsx; sed -n 20,32p web/tests/student-page.test.tsx; sed -n 5,20p web/tests/use-activity-channel.test.tsx; ls web/tests/helpers
```

結果：
```
1:import type { StudentSnapshot } from '@buzzer/shared';
8:const QUESTIONS: StudentSnapshot['round']['questions'] = [
13:function snapshot(overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
27:    questionTexts: null,
beforeEach(() => {
  factory.sockets.length = 0;
});

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }, { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] }] },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    ...overrides,

const GROUPS = [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` }));
const ACTIVITY = { activityId: ACTIVITY_ID, code: 'K7M2QX', name: '計算機概論學習單', phase: 'preparing', groups: GROUPS };

function studentSnapshot(groupId: string, overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
  const group = GROUPS.find((item) => item.id === groupId) ?? GROUPS[0]!;
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: GROUPS,
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }] },
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';

type JoinResult = { snapshot: ScreenSnapshot };

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: '7d1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [
      { id: 'g1', order: 1, name: '第 1 組' },
      { id: 'g2', order: 2, name: '第 2 組' },
    ],
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }] },
    rankingRule: { id: 'speed', cap: null },
activity-sample.ts
fake-socket.ts
fetch-stub.ts
preview-sample.ts
teacher.ts
```

### 執行指令：Patch web test fixtures　2026-11-29 14:30:16

```bash
python3 - <<'EOF'
import re
for p,needle,add in [
 ('web/tests/answer-sheet.test.tsx',"    questionTexts: null,\n","    questionTexts: null,\n    results: null,\n"),
 ('web/tests/student-page.test.tsx',None,None),
 ('web/tests/screen-page.test.tsx',"    serverTime: '2026-11-03T06:00:00.000Z',\n    ...overrides,","    serverTime: '2026-11-03T06:00:00.000Z',\n    submittedCounts: [],\n    results: null,\n    ...overrides,"),
 ('web/tests/use-activity-channel.test.tsx',None,None),
]:
  s=open(p).read()
  if needle and needle in s:
    s=s.replace(needle,add,1)
  open(p,'w').write(s)
EOF
grep -n "questionTexts\|serverTime" web/tests/student-page.test.tsx web/tests/use-activity-channel.test.tsx web/tests/answer-sheet.test.tsx | head; grep -rn "questionTexts: \|serverTime: '" web/tests/helpers/*.ts | head
```

結果：
```
web/tests/student-page.test.tsx:35:    serverTime: '2026-11-03T06:00:00.000Z',
web/tests/student-page.test.tsx:39:    questionTexts: null,
web/tests/use-activity-channel.test.tsx:22:    serverTime: '2026-11-03T06:00:00.000Z',
web/tests/answer-sheet.test.tsx:23:    serverTime: '2026-11-03T06:05:00.000Z',
web/tests/answer-sheet.test.tsx:27:    questionTexts: null,
web/tests/answer-sheet.test.tsx:56:    update(snapshot({ revision: 3, showQuestionText: true, questionTexts: TEXTS }));
web/tests/answer-sheet.test.tsx:65:    update(snapshot({ revision: 3, showQuestionText: true, questionTexts: TEXTS }));
web/tests/helpers/activity-sample.ts:34:    serverTime: '2026-11-03T06:00:00.000Z',
```

### 執行指令：Patch remaining fixtures and typecheck web　2026-11-29 14:30:20

```bash
sed -i "39s/    questionTexts: null,/    questionTexts: null,\n    results: null,/" web/tests/student-page.test.tsx && sed -i "22s/    serverTime: '2026-11-03T06:00:00.000Z',/    serverTime: '2026-11-03T06:00:00.000Z',\n    submittedCounts: [],\n    results: null,/" web/tests/use-activity-channel.test.tsx && grep -n "results: null" web/tests/answer-sheet.test.tsx | head -2; npx tsc --noEmit -p web 2>&1 | head -5
```

結果：
```
28:    results: null,
```

### 執行指令：Create public results components　2026-11-29 14:30:39

```bash
cat > web/src/components/PublicResultList.tsx <<'EOF'
import { type GroupView, NO_SUBMISSION_TEXT, type PublicQuestionResult, type RoundQuestionView, subQuestionDisplayLabel } from '@buzzer/shared';

export interface PublicResultListProps {
  results: readonly PublicQuestionResult[];
  questions: readonly RoundQuestionView[];
  groups: readonly GroupView[];
  /** `screen`：大螢幕的深色背景與投影字級。 */
  variant: 'page' | 'screen';
  /** 學生頁：自己的組別加上「（本組）」。 */
  myGroupId?: string;
}

/**
 * 學生頁與大螢幕的結果（004 FR-002、FR-022、R8）：每題的成功組與答案（題組依小題標籤分行），其他組只有「第 n 位：組名」。
 * 資料由伺服器先去掉非成功組的答案（`PublicQuestionResult`），畫面沒有可以隱藏的答案。
 */
export function PublicResultList({ results, questions, groups, variant, myGroupId }: PublicResultListProps) {
  const names = new Map(groups.map((group) => [group.id, group.name]));
  const labelsOf = new Map(questions.map((question) => [question.number, question.type === 'group' ? question.subQuestionLabels : null]));
  const screen = variant === 'screen';
  const name = (groupId: string) => `${names.get(groupId) ?? groupId}${groupId === myGroupId ? '（本組）' : ''}`;
  const card = screen ? 'rounded-xl border-4 border-slate-300 bg-slate-900 p-6 text-3xl' : 'rounded-lg border-2 border-slate-400 p-4 text-lg';
  const winnerBox = screen ? 'rounded-lg border-4 border-green-300 bg-green-950 p-4' : 'rounded border-2 border-green-900 bg-green-50 p-3';
  const noneBox = screen ? 'rounded-lg border-4 border-slate-500 p-4 font-bold' : 'rounded border-2 border-slate-500 bg-slate-50 p-3 font-bold';

  return (
    <ol className={screen ? 'grid gap-6 lg:grid-cols-2' : 'space-y-4'} aria-label="每題結果">
      {results.map((result) => {
        const labels = labelsOf.get(result.questionNumber) ?? null;
        const others = result.ranking.filter((entry) => entry.groupId !== result.winner?.groupId);
        return (
          <li key={result.questionNumber} className={`space-y-3 ${card}`} aria-label={`第 ${result.questionNumber} 題`}>
            <h3 className={screen ? 'text-4xl font-bold' : 'text-xl font-bold'}>第 {result.questionNumber} 題</h3>
            {result.winner === null ? (
              <p className={noneBox}>{result.ranking.length === 0 ? NO_SUBMISSION_TEXT : (result.noWinnerNote ?? NO_SUBMISSION_TEXT)}</p>
            ) : (
              <div className={winnerBox}>
                <p className="font-bold">成功組：{name(result.winner.groupId)}</p>
                {labels === null ? (
                  <p className="break-words">{result.winner.answers[0]}</p>
                ) : (
                  <ul>
                    {result.winner.answers.map((answer, index) => (
                      <li key={index} className="break-words">
                        <span className="mr-2 font-bold">{subQuestionDisplayLabel(labels[index] ?? null, index)}</span>
                        {answer}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {others.length === 0 ? null : (
  
…（以下省略 1397 字元）
```

結果：
```
12:  ended: '搶答已結束',
13:  endedHint: '謝謝參與！結果會由老師公布。',
14:  endedAnswers: '本組送出的答案',
15:  endedNoAnswers: '本組這次沒有送出任何題目。',
7:  phaseText: {
8-    preparing: '等待老師開始',
9-    running: '搶答進行中',
10-    ended: '搶答已結束',
11-  },
12:  questionCount: (count: number) => `本回合共 ${count} 題`,
13-  /** 005：本次活動的排名規則。 */
14-  rankingRule: (text: string) => `排名規則：${text}`,
15-};
```

### 執行指令：Wire results into student, screen, teacher pages　2026-11-29 14:30:57

```bash
python3 - <<'EOF'
p='web/src/pages/student/messages.ts'; s=open(p).read()
s=s.replace("  endedHint: '謝謝參與！結果會由老師公布。',","  endedHint: '謝謝參與！下面是每題的結果。',\n  /** 004：結果畫面（FR-002）。 */\n  resultsTitle: '結果',\n  resultsNote: '每題顯示成功組與它的答案；其他組只顯示順位。',")
open(p,'w').write(s)
p='web/src/pages/screen/messages.ts'; s=open(p).read()
s=s.replace("  questionCount: (count: number) => `本回合共 ${count} 題`,","  questionCount: (count: number) => `本回合共 ${count} 題`,\n  /** 004：搶答中每題已送出的組數（E4-3）。 */\n  submittedTitle: '已送出組數',\n  submitted: (count: number) => `已送出 ${count} 組`,\n  resultsTitle: '結果',")
open(p,'w').write(s)
p='web/src/pages/student/StudentPhaseView.tsx'; s=open(p).read()
s=s.replace("import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';","import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';\nimport { StudentResults } from './StudentResults';")
s=s.replace(" * 沒有任何老師控制項；搶答中每題一張作答卡片（003），004 在已結束加入結果。"," * 沒有任何老師控制項；搶答中每題一張作答卡片（003），已結束時顯示結果（004 FR-002）與本組送出的答案。")
s=s.replace("      {snapshot.phase === 'ended' ? <EndedAnswers snapshot={snapshot} /> : null}","      {snapshot.phase === 'ended' ? <StudentResults snapshot={snapshot} /> : null}\n      {snapshot.phase === 'ended' ? <EndedAnswers snapshot={snapshot} /> : null}")
s=s.replace("/** 已結束：作答區鎖住，只列出本組送出的題目與答案（唯讀；結果由 004 補上，FR-019）。 */","/** 已結束：作答區鎖住，列出本組送出的題目與答案（唯讀，FR-019）；每題的結果在上面的結果區。 */")
open(p,'w').write(s)
p='web/src/pages/screen/ScreenPage.tsx'; s=open(p).read()
s=s.replace("import { PhaseBadge } from '../../components/PhaseBadge';","import { PhaseBadge } from '../../components/PhaseBadge';\nimport { PublicResultList } from '../../components/PublicResultList';")
s=s.replace(""" * 以 `screen:watch` 加入，只收到公開資訊；沒有任何按鈕。代碼不存在時回到輸入畫面並說明。
 */""",""" * 以 `screen:watch` 加入，只收到公開資訊；沒有任何按鈕。代碼不存在時回到輸入畫面並說明。
 * 004：搶答中每題顯示已送出的組數（不含組名與答案，FR-021）；已結束顯示與學生頁相同的結果（FR-022）。
 */""")
s=s.replace("""      <div>
        <h2 className="mb-4 text-3xl font-bold">組別（{snapshot.groups.length} 組）</h2>""","""      {snapshot.phase === 'running' ? <SubmittedCounts snapshot={snapshot} /> : null}
      {snapshot.phase === 'ended' && snapshot.results !== null ? (
        <div>
          <h2 className="mb-4 text-4xl font-bold">{SCREEN_MESSAGES.resultsTitle}</h2>
          <PublicResultList results={snapshot.results} questions={snapshot.round.questions} groups={snapshot.groups} variant="screen" />
        </div>
      ) : null}

      <div>
        <h2 className="mb-4 text-3xl font-bold">組別（{snapshot.groups.length} 組）</h2>""")
s+='''
/** 搶答中：每題已送出的組數（E4-3），任何提交被接受後由伺服器更新。 */
function SubmittedCounts({ snapshot }: { snapshot: ScreenSnapshot }) {
  return (
    <div>
      <h2 className="mb-4 text-3xl font-bold">{SCREEN_MESSAGES.submittedTitle}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={SCREEN_MESSAGES.submittedTitle}>
        {snapshot.submittedCounts.map((item) => (
          <li key={item.questionNumber} className="rounded-lg border-2 border-slate-400 px-5 py-4 text-3xl" aria-l
…（以下省略 1370 字元）
```

結果：
```
     × 以區網位址開啟大螢幕：準備中顯示學生要開的網址；開始後不再顯示 53ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/screen-join-address.test.tsx > 大螢幕的學生加入網址（plan.md「實作補充」、T092） > 以區網位址開啟大螢幕：準備中顯示學生要開的網址；開始後不再顯示
 Test Files  1 failed | 22 passed (23)
      Tests  1 failed | 185 passed (186)
```

### 執行指令：Inspect failing screen join test　2026-11-29 14:31:16

```bash
npx vitest run web/tests/screen-join-address.test.tsx 2>&1 | grep -E "Error|expected|TypeError|at " | head -10; grep -n "screenSnapshot\|serverTime\|function snapshot" web/tests/screen-join-address.test.tsx | head
```

結果：
```
TypeError: Cannot read properties of undefined (reading 'map')
   Start at  06:31:17
46:      serverTime: '2026-11-03T06:00:00.000Z',
```

### 執行指令：Fix screen join fixture　2026-11-29 14:31:21

```bash
sed -i "46s/      serverTime: '2026-11-03T06:00:00.000Z',/      serverTime: '2026-11-03T06:00:00.000Z',\n      submittedCounts: [],\n      results: null,/" web/tests/screen-join-address.test.tsx && sed -n 30,60p web/tests/screen-join-address.test.tsx | head -30 && npx vitest run web/tests/screen-join-address.test.tsx 2>&1 | grep -E "Tests "
```

結果：
```
    render(
      <MemoryRouter initialEntries={['/screen/K7M2QX']}>
        <App />
      </MemoryRouter>,
    );
    const socket = factory.sockets.at(-1);
    if (socket === undefined) throw new Error('應該建立連線');
    const snapshot = {
      activityId: ACTIVITY_ID,
      code: 'K7M2QX',
      name: '計算機概論學習單',
      phase: 'preparing' as const,
      groups: [{ id: 'g1', order: 1, name: '第 1 組' }],
      round: { id: 'r1', questions: [{ number: 1, type: 'single' as const, subQuestionCount: 1 }] },
      rankingRule: { id: 'speed', cap: null },
      revision: 1,
      serverTime: '2026-11-03T06:00:00.000Z',
      submittedCounts: [],
      results: null,
    };
    socket.respond = async () => ({ ok: true, snapshot });
    await act(async () => {
      socket.fire('connect');
    });

    expect(screen.getByText(/學生：開啟這個網址/)).toBeTruthy();
    expect(screen.getByText('http://192.168.1.20:3000')).toBeTruthy();

    act(() => socket.fire('screen:snapshot', { ...snapshot, phase: 'running', revision: 2 }));
    expect(screen.queryByText('http://192.168.1.20:3000')).toBeNull();
      Tests  2 passed (2)
```

### 執行指令：Read web test helpers　2026-11-29 14:31:26

```bash
cat web/tests/helpers/activity-sample.ts web/tests/helpers/fetch-stub.ts | head -90; grep -n "it(" web/tests/screen-page.test.tsx | head
```

結果：
```
import type { ActivitySummary, TeacherSnapshot } from '@buzzer/shared';

export const ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

export function activitySummary(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: ACTIVITY_ID,
    name: '計算機概論學習單',
    code: 'K7M2QX',
    phase: 'preparing',
    createdAt: '2026-11-03T06:00:00.000Z',
    groupCount: 4,
    questionCount: 4,
    ...overrides,
  };
}

export function teacherSnapshot(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: {
      id: 'r1',
      questions: [
        { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null], description: '電腦的中央處理器英文縮寫是什麼？' },
        { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: null },
      ],
    },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    createdAt: '2026-11-03T06:00:00.000Z',
    transitions: [],
    questionSetName: 'T2-group - 學習單',
    presence: { activityId: ACTIVITY_ID, online: { g1: 0, g2: 0, g3: 0, g4: 0 } },
    showQuestionText: false,
    answers: [
      { questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] },
      { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] },
    ],
    ...overrides,
  };
}
import { vi } from 'vitest';

export interface StubRequest {
  method: string;
  /** 路徑加查詢字串，例如 `/api/teacher/imports/google`。 */
  path: string;
  /** JSON 本文已解析；沒有本文為 null。 */
  body: unknown;
  /** `Authorization` 標頭；沒有時為 null。 */
  authorization: string | null;
}

export type StubResponse = { status: number; body?: unknown } | 'network-error';

/**
 * 以假的 fetch 取代瀏覽器的 fetch，前端測試不需要啟動伺服器。
 * `handler` 依請求回傳狀態碼與 JSON 本文；回傳 `'network-error'` 模擬連不到伺服器。
 */
export function stubFetch(handler: (request: StubRequest) => StubResponse | Promise<StubResponse>) {
  const requests: StubRequest[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const isJson = typeof init.body === 'string';
    const request: StubRequest = {
      method: init.method ?? 'GET',
      path: `${url.pathname}${url.search}`,
      body: isJson ? JSON.parse(init.body as string) : (init.body ?? null),
      authorization: new Headers(init.headers).get('Authorization'),
    };
    requests.push(request);
    const response = await handler(request);
    if (response === 'network-error') {
      throw new TypeError('Failed to fetch');
    }
    const body = response.body === undefined ? null : JSON.stringify(response.body);
    return new Response(body, { status: response.status, headers: body === null ? {} : { 'Content-Type': 'application/jso
…（以下省略 772 字元）
```

### 執行指令：Read screen-page test setup　2026-11-29 14:31:28

```bash
sed -n 30,62p web/tests/screen-page.test.tsx && sed -n 93,103p web/tests/screen-page.test.tsx
```

結果：
```
    submittedCounts: [],
    results: null,
    ...overrides,
  };
}

/** 顯示目前網址，確認頁面之間的導向。 */
function CurrentPath() {
  return <p aria-label="目前網址">{useLocation().pathname}</p>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );
}

async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

const currentPath = () => screen.getByLabelText('目前網址').textContent;

describe('大螢幕（User Story 5、FR-029）', () => {
  it('廣播的快照更新階段：搶答中顯示題數，已結束顯示「搶答已結束」', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 2 })));
    expect(screen.getByText('搶答中')).toBeTruthy();
    expect(screen.getByText('本回合共 2 題')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'ended', revision: 3 })));
    expect(screen.getByText('搶答已結束')).toBeTruthy();
  });

  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {
```

### Claude　2026-11-29 14:31:30

Now web component tests.

### 執行指令：Extend screen page tests　2026-11-29 14:31:38

```bash
python3 - <<'EOF'
p='web/tests/screen-page.test.tsx'; s=open(p).read()
anchor="  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {"
add="""  it('搶答中每題顯示已送出組數，收到新的快照時更新；沒有組名與答案（004 FR-021）', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot({ phase: 'running', revision: 2, submittedCounts: [{ questionNumber: 1, count: 0 }, { questionNumber: 2, count: 0 }] }) }));
    const first = () => within(screen.getByRole('list', { name: '已送出組數' })).getByLabelText('第 1 題');
    expect(first().textContent).toContain('已送出 0 組');
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 4, submittedCounts: [{ questionNumber: 1, count: 2 }, { questionNumber: 2, count: 1 }] })));
    expect(first().textContent).toContain('已送出 2 組');
  });

  it('已結束顯示每題的成功組與答案、其他組的順位、沒有組別送出（004 FR-022）', async () => {
    renderAt('/screen/K7M2QX');
    const results = [
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['CPU'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: null, ranking: [], noWinnerNote: null },
    ];
    await connect(async () => ({ ok: true, snapshot: screenSnapshot({ phase: 'ended', revision: 5, results }) }));
    const list = screen.getByRole('list', { name: '每題結果' });
    const first = within(list).getByLabelText('第 1 題');
    expect(first.textContent).toContain('成功組：第 2 組');
    expect(first.textContent).toContain('CPU');
    expect(first.textContent).toContain('第 2 位：第 1 組');
    expect(within(list).getByLabelText('第 2 題').textContent).toContain('沒有組別送出');
    expect(screen.queryByRole('list', { name: '已送出組數' })).toBeNull();
  });

"""
s=s.replace(anchor, add+anchor,1)
if "within" not in s.split("\n",5)[0:5].__str__():
    s=s.replace("import { act, render, screen", "import { act, render, screen, within",1)
open(p,'w').write(s)
EOF
head -8 web/tests/screen-page.test.tsx | grep testing-library; npx vitest run web/tests/screen-page.test.tsx 2>&1 | grep -E "×|Tests |Error" | head
```

結果：
```
import { act, fireEvent, render, screen, within } from '@testing-library/react';
      Tests  9 passed (9)
```

### 執行指令：Check web test patterns　2026-11-29 14:31:43

```bash
cat web/tests/helpers/teacher.ts | head -30; grep -n "render\|import" web/tests/answer-matrix.test.tsx | head -12
```

結果：
```
import { writeTeacherToken } from '../../src/session/tab-storage';
import { type StubRequest, type StubResponse, stubFetch } from './fetch-stub';

/** 測試用的老師憑證（格式正確即可，不是任何伺服器發的）。 */
export const TEST_TEACHER_TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123-_6';

/**
 * 已通過老師 PIN 的分頁：保存測試憑證，`GET /api/teacher/session` 回 204，其他請求交給 `handler`。
 * 用在經過 `TeacherGate` 的老師頁面測試。
 */
export function stubTeacherFetch(handler: (request: StubRequest) => StubResponse | Promise<StubResponse>) {
  writeTeacherToken(TEST_TEACHER_TOKEN);
  return stubFetch((request) => (request.method === 'GET' && request.path === '/api/teacher/session' ? { status: 204 } : handler(request)));
}
1:import type { TeacherSnapshot } from '@buzzer/shared';
2:import { render, screen, within } from '@testing-library/react';
3:import { describe, expect, it } from 'vitest';
4:import { AnswerMatrix } from '../src/pages/teacher/AnswerMatrix';
5:import { teacherSnapshot } from './helpers/activity-sample';
26:    render(<AnswerMatrix snapshot={running()} />);
34:    render(<AnswerMatrix snapshot={running()} />);
49:    render(<AnswerMatrix snapshot={running()} />);
56:    render(<AnswerMatrix snapshot={running({ answers: [{ questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] }, { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] }] })} />);
63:    render(<AnswerMatrix snapshot={running({ groups })} />);
70:    render(<AnswerMatrix snapshot={running()} />);
102:    render(<AnswerMatrix snapshot={capped()} />);
```

### 執行指令：Write results panel and student results tests　2026-11-29 14:32:04

```bash
cat > web/tests/results-panel.test.tsx <<'EOF'
import type { TeacherAnswerEntry, TeacherSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ResultsPanel } from '../src/pages/teacher/ResultsPanel';
import { teacherSnapshot } from './helpers/activity-sample';

function entry(groupId: string, position: number, answers: string[], overrides: Partial<TeacherAnswerEntry> = {}): TeacherAnswerEntry {
  return { groupId, position, finalPosition: position, skipped: false, note: null, seq: position, answers, submittedAt: '2026-11-03T06:07:01.000Z', ...overrides };
}

function ended(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return teacherSnapshot({
    phase: 'ended',
    answers: [
      { questionNumber: 1, winnerGroupId: 'g2', noWinnerNote: null, entries: [entry('g2', 1, ['CPU']), entry('g1', 2, ['GPU'])] },
      { questionNumber: 2, winnerGroupId: 'g3', noWinnerNote: null, entries: [entry('g3', 1, ['作業系統', '韌體'])] },
    ],
    ...overrides,
  });
}

describe('老師的結果區（004 FR-001）', () => {
  it('每題的成功組與答案，以及所有送出組別的順位、答案與送出時間', () => {
    render(<ResultsPanel snapshot={ended()} />);
    const first = within(screen.getByRole('list', { name: '結果' })).getByLabelText('第 1 題');
    expect(first.textContent).toContain('成功組：第 2 組');
    expect(first.textContent).toContain('第 1 位：第 2 組');
    expect(first.textContent).toContain('第 2 位：第 1 組');
    // 老師看得到所有組的答案。
    expect(first.textContent).toContain('GPU');
    expect(first.textContent).toContain('14:07:01');
  });

  it('題組的答案依小題標籤分行', () => {
    render(<ResultsPanel snapshot={ended()} />);
    const second = within(screen.getByRole('list', { name: '結果' })).getByLabelText('第 2 題');
    const items = within(second).getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toContain('（1）作業系統');
    expect(items).toContain('（2）韌體');
  });

  it('沒有組別送出；有提交但沒有成功組時顯示 005 的原因', () => {
    const snapshot = ended({
      answers: [
        { questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] },
        { questionNumber: 2, winnerGroupId: null, noWinnerNote: '唯一送出的第 3 組已達上限 1 題', entries: [entry('g3', 1, ['a', 'b'], { finalPosition: null, skipped: true, note: '第 3 組已達上限 1 題' })] },
      ],
    });
    render(<ResultsPanel snapshot={snapshot} />);
    const list = screen.getByRole('list', { name: '結果' });
    expect(within(list).getByLabelText('第 1 題').textContent).toContain('沒有組別送出');
    const second = within(list).getByLabelText('第 2 題').textContent ?? '';
    expect(second).toContain('唯一送出的第 3 組已達上限 1 題');
    expect(second).toContain('第 3 組已達上限 1 題');
    expect(second).not.toContain('成功組：');
  });
});
EOF
cat > web/tests/student-results.test.tsx <<'EOF'
import type { StudentSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StudentPhaseView } from 
…（以下省略 3067 字元）
```

結果：
```
      Tests  6 passed (6)
```

### Claude　2026-11-29 14:32:08

Now the ExportPanel test.

### 執行指令：Write ExportPanel tests and run　2026-11-29 14:32:33

```bash
cat > web/tests/export-panel.test.tsx <<'EOF'
import type { ExportPreview, ExportStatus, RestorePreview } from '@buzzer/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExportPanel } from '../src/pages/teacher/ExportPanel';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type StubRequest, type StubResponse, apiError } from './helpers/fetch-stub';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const BASE = `/api/teacher/activities/${ACTIVITY_ID}`;

function status(overrides: Partial<ExportStatus> = {}): ExportStatus {
  return {
    available: true,
    reason: null,
    message: null,
    serviceAccountEmail: '（email 已移除）',
    spreadsheetTitle: '計算機概論基礎 學習單',
    sheetName: '學習單',
    canRestore: false,
    history: [],
    ...overrides,
  };
}

const preview: ExportPreview = {
  planId: 'plan-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', questionNumber: 1, subQuestionOrder: 1, label: '（1）', current: null, next: 'CPU', overwrites: false },
    { a1: 'H6', questionNumber: 1, subQuestionOrder: 2, label: '（2）', current: '老師的筆記', next: '作業系統', overwrites: true },
  ],
  skipped: [{ questionNumber: 4, reason: '沒有組別送出' }],
};

const restorePreview: RestorePreview = {
  planId: 'restore-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', current: 'CPU（改過）', written: 'CPU', original: null, modified: true },
    { a1: 'H6', current: '作業系統', written: '作業系統', original: '老師的筆記', modified: false },
  ],
  modifiedCount: 1,
};

function setup(handler: (request: StubRequest) => StubResponse | undefined) {
  return stubTeacherFetch((request) => handler(request) ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: request.path } } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('老師的匯出區（004 US2、US3）', () => {
  it('匯出預覽列出作答格、目前內容、即將寫入與「會覆蓋」，以及不寫入的題目；確認後顯示寫入的格數', async () => {
    let restorable = false;
    const { requests } = setup((request) => {
      if (request.path === `${BASE}/export`) return { status: 200, body: { status: status({ canRestore: restorable }) } };
      if (request.path === `${BASE}/export/preview`) return { status: 200, body: { preview } };
      if (request.path === `${BASE}/export/confirm`) {
        restorable = true;
        return { status: 200, body: { result: { cellCount: 2, at: '2026-11-29T06:01:00.000Z' } } };
      }
      return undefined;
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '匯出到試算表' }));
    const region = await screen.findByRole('region', { name: '寫入預覽' });
    const rows = within(region).getAllByRole('row').map((row) => row.textContent);
    expect(rows[1]).toContain('H5');
    expect(rows[1]).toCo
…（以下省略 4900 字元）
```

結果：
```
      Tests  5 passed (5)
```

### 執行指令：Typecheck and run all web tests　2026-11-29 14:32:39

```bash
npx tsc --noEmit -p web 2>&1 | head -5; npx vitest run --project web 2>&1 | grep -E "×|FAIL|Test Files|Tests |Unhandled|Error:" | head -20
```

結果：
```
 Test Files  26 passed (26)
      Tests  199 passed (199)
```

### 執行指令：Check control page tests　2026-11-29 14:32:59

```bash
grep -n "ended\|it(" web/tests/activity-control-page.test.tsx | head -20 && sed -n 1,60p web/tests/activity-control-page.test.tsx | grep -n "function\|stub\|render" | head
```

結果：
```
43:  it('以老師憑證連線並送出 teacher:watch；顯示代碼、名稱、階段、組別與題目', async () => {
58:  it('廣播的快照更新畫面', async () => {
67:  it('活動不存在時顯示錯誤與回到活動清單的連結', async () => {
73:  it('伺服器回覆 TEACHER_AUTH_REQUIRED（重新啟動）時清掉憑證並回到 PIN 畫面', async () => {
79:  it('各組線上人數：快照的人數，之後依 teacher:presence 更新；註明多個分頁分別計算', async () => {
103:  it('準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按', async () => {
111:    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 3, phase: 'ended' })));
115:  it('按「開始」先出現確認對話方塊：說明切換到「搶答中」與不能復原，焦點在「取消」；取消時不送出', async () => {
129:  it('按 Esc（對話方塊的 cancel 事件）等於取消', async () => {
140:  it('確定後送出 teacher:change-phase；廣播的快照更新階段與切換時間（台北時間）', async () => {
166:  it('伺服器回覆錯誤時顯示訊息與下一步，階段不變', async () => {
183:  it('沒有收到回應時說明不確定是否已經切換', async () => {
193:  it('回覆 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面', async () => {
202:  it('連線中斷時兩個按鈕都不能按，並說明連線恢復後才能切換', async () => {
222:  it('準備中不顯示矩陣、顯示題目清單；搶答中與已結束顯示矩陣，已結束保留最後的內容', async () => {
241:    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 4, phase: 'ended', answers })));
245:  it('排名規則（005 tasks T018）：準備中可以選，搶答中只顯示目前的規則', async () => {
254:  it('準備中與搶答中顯示「在學生頁顯示題目敘述」開關，已結束時不顯示', async () => {
257:    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'ended' })));
1:import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
9:import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';
21:async function openControlPage(respond: FakeSocket['respond']): Promise<FakeSocket> {
22:  stubTeacherFetch(() => ({ status: 404 }));
23:  render(
```

### 執行指令：Read matrix visibility test　2026-11-29 14:33:02

```bash
sed -n 222,245p web/tests/activity-control-page.test.tsx
```

結果：
```
  it('準備中不顯示矩陣、顯示題目清單；搶答中與已結束顯示矩陣，已結束保留最後的內容', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    await screen.findByText('準備中');
    expect(matrix()).toBeNull();
    expect(screen.getByRole('heading', { name: '題目（2 題）' })).toBeTruthy();

    const answers = [
      { questionNumber: 1, winnerGroupId: 'g2', noWinnerNote: null, entries: [{ groupId: 'g2', position: 1, finalPosition: 1, skipped: false, note: null, seq: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }] },
      { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] },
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

  it('排名規則（005 tasks T018）：準備中可以選，搶答中只顯示目前的規則', async () => {
```

### 執行指令：Extend control page test for ended panels　2026-11-29 14:33:07

```bash
python3 - <<'EOF'
p='web/tests/activity-control-page.test.tsx'; s=open(p).read()
s=s.replace("""    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 4, phase: 'ended', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
  });""","""    expect(screen.queryByRole('heading', { name: '結果' })).toBeNull();
    expect(screen.queryByRole('heading', { name: '匯出' })).toBeNull();

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 4, phase: 'ended', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
    // 004：已結束時顯示結果區與匯出區（research R-11）。
    expect(screen.getByRole('heading', { name: '結果' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '匯出' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });""")
open(p,'w').write(s)
EOF
npx vitest run web/tests/activity-control-page.test.tsx 2>&1 | grep -E "×|Tests |Error" | head -5
```

結果：
```
      Tests  16 passed (16)
```

### 執行指令：Commit web changes　2026-11-29 14:33:15

```bash
git add -A && git commit -q -m "feat(004): 老師結果區與匯出區、學生結果畫面、大螢幕已送出組數與結果

- 老師控制頁在「已結束」時顯示每題成功組、全部順位與答案（FR-001）
- 匯出區：下載 CSV、匯出預覽（會覆蓋提示、不寫入的題目）、版面差異清單、還原預覽（FR-004～FR-014）
- 學生頁與大螢幕共用公開結果清單：只有成功組的答案，其他組只有順位（FR-002、FR-022）
- 大螢幕搶答中顯示每題已送出組數（FR-021）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt" && git log --oneline -1 && TZ=Asia/Taipei date +%H:%M
```

結果：
```
26761c8 feat(004): 老師結果區與匯出區、學生結果畫面、大螢幕已送出組數與結果
14:33
```

### 執行指令：Read e2e helpers and config　2026-11-29 14:33:18

```bash
cat e2e/helpers/activity.ts | head -80 && sed -n 1,60p e2e/buzzing.spec.ts && cat playwright.config.ts
```

結果：
```
import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。

/** 建立活動的選項（005 tasks T037）；沒有帶時是預設的 4 組、純速度。 */
export interface CreateActivityOptions {
  /** 組數（2～4）：從最後一組開始刪掉多出的組別。 */
  groupCount?: number;
  rankingRule?: 'speed' | 'cap';
}

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string, options: CreateActivityOptions = {}): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  for (let count = 4; count > (options.groupCount ?? 4); count -= 1) await page.getByRole('button', { name: `刪除第 ${count} 組` }).click();
  if (options.rankingRule === 'cap') await page.getByRole('group', { name: '排名規則' }).getByRole('radio', { name: /^均分上限/u }).check();
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
export async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

/** 老師在控制頁按「開始」或「結束」並確定，等到按鈕狀態更新。 */
export async function changePhase(page: Page, button: '開始' | '結束'): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(page.getByRole('button', { name: button })).toBeDisabled();
}
import { type Locator, type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/**
 * 讓幾個頁面在同一個時間點按下按鈕。Playwright 的 click 會先等元素穩定，第一筆被接受後另一頁的按鈕可能已經換成
 * 「已送出」，所以先在每個頁面排好同一個時間點，再由瀏覽器自己按下。
 */
async function clickTogether(buttons: Locator[]): Promise<void> {
  const at = Date.now() + 500;
  await Promise.all(
    buttons.map((button) =>
      button.evaluate((element, time) => {
        setTimeout(() => (element as unknown as { click(): void }).click(), time - Date.now());
      }, at),
    ),
  );
}

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole(
…（以下省略 2866 字元）
```

### 執行指令：Write results e2e spec　2026-11-29 14:33:37

```bash
cp /home/user/w005/playwright.local.config.ts . 2>/dev/null; ls playwright.local.config.ts && grep -n "playwright.local" .git/info/exclude 2>/dev/null || (git rev-parse --git-common-dir && cat $(git rev-parse --git-common-dir)/info/exclude | tail -3); cat > e2e/results.spec.ts <<'EOF'
import { readFile } from 'node:fs/promises';
import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 004 結果與匯出（tasks T029）：老師加兩組學生與大螢幕，跨頁面同步（憲章原則六）。

/** 學生頁某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

async function submitSingle(page: Page, questionNumber: number, answer: string): Promise<void> {
  await card(page, questionNumber).getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  await card(page, questionNumber).getByRole('button', { name: '送出' }).click();
  await expect(card(page, questionNumber)).toContainText('已送出');
}

const resultOf = (page: Page, questionNumber: number) => page.getByRole('list', { name: '每題結果' }).getByLabel(`第 ${questionNumber} 題`, { exact: true });

test('大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 結果 ${Date.now()}`, { groupCount: 2 });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  await expect(screen.getByText('等待老師開始')).toBeVisible();
  await changePhase(page, '開始');

  const counts = screen.getByRole('list', { name: '已送出組數' });
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 0 組');
  await submitSingle(second, 3, 'WINNER-ANSWER');
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 1 組', { timeout: 1_000 });
  await submitSingle(first, 3, 'LOSER-ANSWER');
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 2 組', { timeout: 1_000 });
  // 搶答中大螢幕沒有答案（FR-021）。
  await expect(screen.getByText('WINNER-ANSWER')).toHaveCount(0);

  await changePhase(page, '結束');
  // 老師的結果區：成功組與所有組的答案（FR-001）。
  const teacherResult = page.getByRole('list', { name: '結果' }).getByLabel('第 3 題', { exact: true });
  await expect(teacherResult).toContainText('成功組：第 2 組');
  await expect(teacherResult).toContainText('LOSER-ANSWER');
  await expect(page.getByRole('list', { name: '結果' }).getByLabel('第 1 題', { exact: true })).toContainText('沒有組別送出');

  // 學生與大螢幕 1 秒內自動切到結果；第 1 組只看到自己的順位，沒有自己被比下去的答案（FR-002、FR-022）。
  for (const viewer of [first, screen]) {
    await expect(resultOf(viewer, 3)).toContainText('成功組：第 2 組', { timeout: 1_000 });
    await expect(resultOf(viewer, 3)).toContainText('WINNER-ANSWER');
    await expect(resultOf(viewer, 3)).toContainText('第 2 位：第 1 組');
    await
…（以下省略 876 字元）
```

結果：
```
playwright.local.config.ts
/home/user/repo/.git
# *.[oa]
# *~
playwright.local.config.ts
written
```

### 執行指令：Run results e2e test　2026-11-29 14:33:40

```bash
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts 2>&1 | tail -30
```

結果：
```
Running 1 test using 1 worker

[1/1] [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV
  1) [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV ─────

    Error: expect(received).toMatch(expected)

    Expected pattern: /^E2E 結果 \d+-結果\.csv$/u
    Received string:  "download"

      58 |   await expect(page.getByText(/延期/u)).toBeVisible();
      59 |   const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下載 CSV' }).click()]);
    > 60 |   expect(download.suggestedFilename()).toMatch(/^E2E 結果 \d+-結果\.csv$/u);
         |                                        ^
      61 |   const path = await download.path();
      62 |   const text = await readFile(path, 'utf8');
      63 |   expect(text.startsWith('﻿題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明\r\n')).toBe(true);
        at /home/user/w004/e2e/results.spec.ts:60:40

    Error Context: test-results/results-大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載-CSV-chromium/error-context.md


  1 failed
    [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV ──────
```

### 執行指令：Fix blob revoke timing and rerun e2e　2026-11-29 14:34:19

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ExportPanel.tsx'; s=open(p).read()
s=s.replace("""/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）。 */
function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}""","""/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）；瀏覽器開始下載後才釋放網址，太早釋放時檔名會變成「download」。 */
function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}""")
open(p,'w').write(s)
EOF
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts 2>&1 | tail -15
```

結果：
```
      58 |   await expect(page.getByText(/延期/u)).toBeVisible();
      59 |   const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下載 CSV' }).click()]);
    > 60 |   expect(download.suggestedFilename()).toMatch(/^E2E 結果 \d+-結果\.csv$/u);
         |                                        ^
      61 |   const path = await download.path();
      62 |   const text = await readFile(path, 'utf8');
      63 |   expect(text.startsWith('﻿題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明\r\n')).toBe(true);
        at /home/user/w004/e2e/results.spec.ts:60:40

    Error Context: test-results/results-大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載-CSV-chromium/error-context.md


  1 failed
    [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV ──────
```

### 執行指令：Debug download filename in e2e　2026-11-29 14:35:01

```bash
python3 - <<'EOF'
p='e2e/results.spec.ts'; s=open(p).read()
s=s.replace("""  const [download] = await Promise.all([""","""  await page.evaluate(() => {
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      (window as unknown as { __names: string[] }).__names = [...((window as unknown as { __names?: string[] }).__names ?? []), `${this.download}|${this.href}`];
      original.call(this);
    };
  });
  const [download] = await Promise.all([""")
s=s.replace("""  expect(download.suggestedFilename()).toMatch""","""  console.log('DEBUG', await page.evaluate(() => (window as unknown as { __names?: string[] }).__names), download.url());
  expect(download.suggestedFilename()).toMatch""")
open(p,'w').write(s)
EOF
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts 2>&1 | grep -E "DEBUG|passed|failed" | head
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Rerun e2e with log to file　2026-11-29 14:35:14

```bash
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log 2>&1; grep -E "DEBUG|passed|failed|Error" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log | head; tail -5 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log
```

結果：
```
Error: Process from config.webServer was not able to start. Exit code: 2
Error: Process from config.webServer was not able to start. Exit code: 2
```

### 進度清單　2026-11-29 14:35:21

```
今晚完成 SpecKit 版（截止 11/30 00:00）

✓ 拉最新仓库、读 Gmail、整理现况
✓ 002 / 003 / 005 分支更新到 v0.7（合并新版 001，测试全绿，已推送）
✓ 004 spec 依 v0.7 修订
✓ 004 plan 阶段文件（plan、research、data-model、contracts、quickstart、checklist、tasks）
✓ 004 图表更新（三张 .puml 与 PNG）
✓ 004 后端：结果、学生与大屏快照、CSV、写回试算表（定位比对、预览、备份、还原），测试全绿
✓ 004 画面：老师结果区与汇出区、学生结果、大屏组数与结果，元件测试全绿
✱ 004 e2e：结果流程已通过，正在修 CSV 下载的档名
○ converge、追溯表、手动测试文件、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Inspect webServer start failure　2026-11-29 14:35:24

```bash
head -40 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log
```

結果：
```
Error: Process from config.webServer was not able to start. Exit code: 2
```

### 執行指令：Run webServer build steps manually　2026-11-29 14:35:28

```bash
node scripts/clean-e2e-data.mjs && node scripts/seed-question-set.mjs .e2e-data && npm run build 2>&1 | tail -15
```

結果：
```
已放入題目集：T2-group - 學習單（/home/user/w004/.e2e-data/question-sets）

> classroom-buzzer@0.1.0 build
> npm run typecheck && npm run build -w web


> classroom-buzzer@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces

e2e/results.spec.ts(60,22): error TS2304: Cannot find name 'HTMLAnchorElement'.
e2e/results.spec.ts(61,5): error TS2304: Cannot find name 'HTMLAnchorElement'.
e2e/results.spec.ts(61,57): error TS2304: Cannot find name 'HTMLAnchorElement'.
e2e/results.spec.ts(62,8): error TS2304: Cannot find name 'window'.
e2e/results.spec.ts(62,68): error TS2304: Cannot find name 'window'.
e2e/results.spec.ts(67,51): error TS2304: Cannot find name 'window'.
```

### 執行指令：Rerun e2e with string-based debug　2026-11-29 14:35:36

```bash
python3 - <<'EOF'
p='e2e/results.spec.ts'; s=open(p).read()
start=s.index("  await page.evaluate(() => {\n    const original")
end=s.index("  const [download] = await Promise.all([")
s=s[:start]+"""  await page.evaluate(`(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__names = [...(window.__names || []), this.download + '|' + this.href]; o.call(this); }; })()`);
"""+s[end:]
s=s.replace("""  console.log('DEBUG', await page.evaluate(() => (window as unknown as { __names?: string[] }).__names), download.url());""","""  console.log('DEBUG', await page.evaluate('window.__names'), download.url());""")
open(p,'w').write(s)
EOF
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log 2>&1; grep -E "DEBUG|passed|failed|Error" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log | head
```

結果：
```
DEBUG [
    Error: expect(received).toMatch(expected)
      61 |   console.log('DEBUG', await page.evaluate('window.__names'), download.url());
    Error Context: test-results/results-大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載-CSV-chromium/error-context.md
  1 failed
```

### 執行指令：Show debug output　2026-11-29 14:36:07

```bash
grep -A4 "DEBUG" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log | head -8
```

結果：
```
DEBUG [
  'E2E 結果 1795934149756-結果.csv|blob:http://127.0.0.1:3100/ed54cb17-f789-440b-adf0-5dbffcb552e9'
] blob:http://127.0.0.1:3100/ed54cb17-f789-440b-adf0-5dbffcb552e9

  1) [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV ─────
--
      61 |   console.log('DEBUG', await page.evaluate('window.__names'), download.url());
    > 62 |   expect(download.suggestedFilename()).toMatch(/^E2E 結果 \d+-結果\.csv$/u);
```

### 執行指令：Delay link removal and rerun e2e　2026-11-29 14:36:15

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ExportPanel.tsx'; s=open(p).read()
s=s.replace("""  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);""","""  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 60_000);""")
s=s.replace("/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）；瀏覽器開始下載後才釋放網址，太早釋放時檔名會變成「download」。 */","/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）；瀏覽器開始下載後才移除連結並釋放網址，太早移除時檔名會變成「download」。 */")
open(p,'w').write(s)
EOF
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log 2>&1; grep -E "passed|failed|Received string" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log | head
```

結果：
```
    Received string:  "download"
  1 failed
```

### 執行指令：Debug blob download naming in Chromium　2026-11-29 14:36:55

```bash
cat > e2e/zz-debug.spec.ts <<'EOF'
import { expect, test } from '@playwright/test';
test('debug blob download names', async ({ page }) => {
  await page.goto('/');
  for (const name of ['test.csv', '計概-結果.csv', 'E2E 結果 1-結果.csv']) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.evaluate(`(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['x'])); a.download = ${JSON.stringify(name)}; document.body.append(a); a.click(); })()`),
    ]);
    console.log('NAME', name, '=>', download.suggestedFilename());
  }
  expect(1).toBe(1);
});
EOF
timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/zz-debug.spec.ts > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e2.log 2>&1; grep -E "NAME|passed|failed" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e2.log; rm e2e/zz-debug.spec.ts
```

結果：
```
NAME test.csv => test.csv
NAME 計概-結果.csv => download
NAME E2E 結果 1-結果.csv => download
  1 passed (12.9s)
```

### 執行指令：Adjust e2e download assertion and rerun　2026-11-29 14:37:20

```bash
python3 - <<'EOF'
p='e2e/results.spec.ts'; s=open(p).read()
s=s.replace("""  await page.evaluate(`(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__names = [...(window.__names || []), this.download + '|' + this.href]; o.call(this); }; })()`);
""","""  // 記錄畫面交給瀏覽器的檔名：測試用的 headless Chromium 對非 ASCII 的 download 屬性一律回報「download」，
  // 一般的 Chrome、Edge 會使用這個檔名，所以檢查畫面設定的檔名。
  await page.evaluate(`(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__names = [...(window.__names || []), this.download]; o.call(this); }; })()`);
""")
s=s.replace("""  console.log('DEBUG', await page.evaluate('window.__names'), download.url());
  expect(download.suggestedFilename()).toMatch(/^E2E 結果 \\d+-結果\\.csv$/u);""","""  const names = (await page.evaluate('window.__names')) as string[];
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^E2E 結果 \\d+-結果\\.csv$/u);""")
open(p,'w').write(s)
EOF
grep -n "names\|suggested" e2e/results.spec.ts; timeout 600 npx playwright test -c playwright.local.config.ts --trace off --reporter=line e2e/results.spec.ts > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log 2>&1; grep -E "passed|failed|Error|Received" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e.log | head
```

結果：
```
61:  await page.evaluate(`(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__names = [...(window.__names || []), this.download]; o.call(this); }; })()`);
63:  const names = (await page.evaluate('window.__names')) as string[];
64:  expect(names).toHaveLength(1);
65:  expect(names[0]).toMatch(/^E2E 結果 \d+-結果\.csv$/u);
  1 passed (29.9s)
```

