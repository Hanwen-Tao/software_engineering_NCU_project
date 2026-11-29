import { describe, expect, it } from 'vitest';
import {
  API_ERROR_STATUS,
  ApiErrorBodySchema,
  CreateQuestionSetRequestSchema,
  HeaderLayoutSchema,
  ImportCapabilitiesSchema,
  ParseResultSchema,
  QuestionSchema,
  QuestionSetSchema,
  SubQuestionSchema,
  cellRef,
  type Question,
  type QuestionSet,
} from '../../src/index';

const SHEET = '學習單';

/** data-model.md 的範例：T2 的第 1 題（題組）與第 3 題（單題）。 */
function groupQuestion(): Question {
  return {
    number: 1,
    rawNumber: 1,
    type: 'group',
    numberCell: cellRef(SHEET, 5, 2),
    description: '根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？',
    subQuestions: [
      {
        order: 1,
        label: '（1）',
        labelNumber: 1,
        labelCell: cellRef(SHEET, 5, 7),
        answerCell: cellRef(SHEET, 5, 8),
        originalValue: null,
        description: '根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？',
      },
      {
        order: 2,
        label: '（2）',
        labelNumber: 2,
        labelCell: cellRef(SHEET, 6, 7),
        answerCell: cellRef(SHEET, 6, 8),
        originalValue: null,
        description: '而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？',
      },
    ],
  };
}

function singleQuestion(number = 3): Question {
  return {
    number,
    rawNumber: number,
    type: 'single',
    numberCell: cellRef(SHEET, 11, 2),
    description: '單題',
    subQuestions: [
      {
        order: 1,
        label: null,
        labelNumber: null,
        labelCell: null,
        answerCell: cellRef(SHEET, 11, 7),
        originalValue: null,
        description: '單題',
      },
    ],
  };
}

function questionSet(): QuestionSet {
  return {
    schemaVersion: 1,
    id: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
    name: 'T2-group - 學習單',
    importedAt: '2026-10-21T06:30:00.000Z',
    source: { kind: 'google', spreadsheetId: 'sample-spreadsheet-id', spreadsheetTitle: 'T2-group', sheetName: SHEET, sheetId: 0 },
    layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
    questions: [groupQuestion(), singleQuestion()],
    stats: { questionCount: 2, singleCount: 1, groupCount: 1, answerCellCount: 3 },
    warnings: [],
  };
}

describe('HeaderLayout', () => {
  it('answerColumnEnd 不可小於 answerColumn', () => {
    const layout = { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: null, answerColumn: 7, answerColumnEnd: 6 };
    expect(HeaderLayoutSchema.safeParse(layout).success).toBe(false);
    expect(HeaderLayoutSchema.safeParse({ ...layout, answerColumnEnd: 7 }).success).toBe(true);
  });
});

describe('Question 與 SubQuestion', () => {
  it('接受 data-model 範例的題組與單題', () => {
    expect(QuestionSchema.safeParse(groupQuestion()).success).toBe(true);
    expect(QuestionSchema.safeParse(singleQuestion()).success).toBe(true);
  });

  it('題型必須和小題數量一致', () => {
    expect(QuestionSchema.safeParse({ ...groupQuestion(), type: 'single' }).success).toBe(false);
    expect(QuestionSchema.safeParse({ ...singleQuestion(), type: 'group' }).success).toBe(false);
  });

  it('至少一個小題，order 從 1 起依序遞增', () => {
    expect(QuestionSchema.safeParse({ ...singleQuestion(), subQuestions: [] }).success).toBe(false);
    const question = groupQuestion();
    const [first, second] = question.subQuestions;
    expect(QuestionSchema.safeParse({ ...question, subQuestions: [second, first] }).success).toBe(false);
  });

  it('有標籤時必須有標籤格；沒有標籤時標籤格與標籤數字都必須為 null', () => {
    const [sub] = groupQuestion().subQuestions;
    expect(SubQuestionSchema.safeParse({ ...sub, labelCell: null }).success).toBe(false);
    expect(SubQuestionSchema.safeParse({ ...sub, label: null }).success).toBe(false);
    expect(SubQuestionSchema.safeParse({ ...sub, label: null, labelCell: null, labelNumber: 1 }).success).toBe(false);
    expect(SubQuestionSchema.safeParse({ ...sub, label: null, labelCell: null, labelNumber: null }).success).toBe(true);
  });

  it('作答格就是標籤格時也接受（標記模式或標籤格右邊沒有作答格）', () => {
    const [sub] = groupQuestion().subQuestions;
    expect(SubQuestionSchema.safeParse({ ...sub, answerCell: sub?.labelCell }).success).toBe(true);
  });
});

describe('ParseResult', () => {
  const issue = { code: 'HEADER_NOT_FOUND', severity: 'error', message: '找不到表頭。', cells: [] } as const;

  it('成功時有題目、統計與警告', () => {
    const set = questionSet();
    const result = { ok: true, layout: set.layout, questions: set.questions, warnings: [], stats: set.stats };
    expect(ParseResultSchema.safeParse(result).success).toBe(true);
  });

  it('成功時至少一題', () => {
    const set = questionSet();
    expect(ParseResultSchema.safeParse({ ok: true, layout: set.layout, questions: [], warnings: [], stats: set.stats }).success).toBe(false);
  });

  it('失敗時沒有題目清單，至少一個錯誤', () => {
    expect(ParseResultSchema.safeParse({ ok: false, layout: null, errors: [issue], warnings: [] }).success).toBe(true);
    expect(ParseResultSchema.safeParse({ ok: false, layout: null, errors: [], warnings: [] }).success).toBe(false);
  });

  it('errors 只能放錯誤，warnings 只能放警告', () => {
    const warning = { ...issue, code: 'NUMBER_GAP', severity: 'warning' } as const;
    expect(ParseResultSchema.safeParse({ ok: false, layout: null, errors: [warning], warnings: [] }).success).toBe(false);
    expect(ParseResultSchema.safeParse({ ok: false, layout: null, errors: [issue], warnings: [issue] }).success).toBe(false);
  });

  it('不接受 data-model 以外的訊息代碼', () => {
    expect(ParseResultSchema.safeParse({ ok: false, layout: null, errors: [{ ...issue, code: 'OOPS' }], warnings: [] }).success).toBe(false);
  });
});

describe('QuestionSet', () => {
  it('接受 data-model 的範例', () => {
    expect(QuestionSetSchema.safeParse(questionSet()).success).toBe(true);
  });

  it('名稱去除前後空白後 1～100 字（以字元計算）', () => {
    const parsed = QuestionSetSchema.parse({ ...questionSet(), name: '  第三週學習單  ' });
    expect(parsed.name).toBe('第三週學習單');
    expect(QuestionSetSchema.safeParse({ ...questionSet(), name: '   ' }).success).toBe(false);
    expect(QuestionSetSchema.safeParse({ ...questionSet(), name: '題'.repeat(100) }).success).toBe(true);
    expect(QuestionSetSchema.safeParse({ ...questionSet(), name: '題'.repeat(101) }).success).toBe(false);
    expect(QuestionSetSchema.safeParse({ ...questionSet(), name: '😀'.repeat(100) }).success).toBe(true);
  });

  it('題號不可重複', () => {
    const set = questionSet();
    const result = QuestionSetSchema.safeParse({ ...set, questions: [singleQuestion(3), singleQuestion(3)] });
    expect(result.success).toBe(false);
  });

  it('所有儲存格都必須在來源的工作表', () => {
    const set = questionSet();
    const question = singleQuestion();
    const moved = {
      ...question,
      subQuestions: question.subQuestions.map((sub) => ({ ...sub, answerCell: cellRef('第二單元', 11, 7) })),
    };
    expect(QuestionSetSchema.safeParse({ ...set, questions: [moved] }).success).toBe(false);
  });

  it('schemaVersion 必須是 1', () => {
    expect(QuestionSetSchema.safeParse({ ...questionSet(), schemaVersion: 2 }).success).toBe(false);
  });
});

describe('API 型別', () => {
  it('錯誤格式：code 必須是已定義的錯誤代碼', () => {
    const body = { error: { code: 'SPREADSHEET_NOT_ACCESSIBLE', message: '無法存取這份試算表。', hint: '請共享給服務帳號。', details: { serviceAccountEmail: 'x@example.com' } } };
    expect(ApiErrorBodySchema.safeParse(body).success).toBe(true);
    expect(ApiErrorBodySchema.safeParse({ error: { code: 'OOPS', message: 'x' } }).success).toBe(false);
  });

  it('錯誤代碼的 HTTP 狀態碼與 contracts/teacher-api.md 一致', () => {
    expect(API_ERROR_STATUS).toMatchObject({
      VALIDATION_ERROR: 400,
      INVALID_URL: 400,
      GOOGLE_DISABLED: 409,
      SPREADSHEET_NOT_ACCESSIBLE: 403,
      GOOGLE_TIMEOUT: 504,
      GOOGLE_UNAVAILABLE: 502,
      FILE_TOO_LARGE: 413,
      PREVIEW_NOT_FOUND: 404,
      PREVIEW_HAS_ERRORS: 409,
      SHEET_NOT_FOUND: 404,
      QUESTION_SET_NOT_FOUND: 404,
      NOT_FOUND: 404,
      INTERNAL_ERROR: 500,
    });
    // 001 的 13 個、002 的 12 個、003 的 10 個、005 的 1 個、004 的 7 個。
    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);
    expect(API_ERROR_STATUS.RANKING_RULE_LOCKED).toBe(409);
    expect(API_ERROR_STATUS.EXPORT_PERMISSION_DENIED).toBe(403);
    expect(API_ERROR_STATUS.EXPORT_PLAN_NOT_FOUND).toBe(404);
    expect(API_ERROR_STATUS.EXPORT_WRITE_FAILED).toBe(502);
  });

  it('建立題目集：name 可省略，提供時去除前後空白', () => {
    expect(CreateQuestionSetRequestSchema.parse({ previewId: 'p' })).toEqual({ previewId: 'p' });
    expect(CreateQuestionSetRequestSchema.parse({ previewId: 'p', name: ' 第三週 ' })).toEqual({ previewId: 'p', name: '第三週' });
    expect(CreateQuestionSetRequestSchema.safeParse({ previewId: 'p', name: '  ' }).success).toBe(false);
  });

  it('匯入能力：Google 停用時必須說明原因與下一步', () => {
    const enabled = { google: { enabled: true, serviceAccountEmail: 'x@example.com' } };
    const disabled = { google: { enabled: false, reason: 'NO_CREDENTIALS', message: '尚未設定。', hint: '請依 README 設定 Google 憑證。' } };
    expect(ImportCapabilitiesSchema.safeParse(enabled).success).toBe(true);
    expect(ImportCapabilitiesSchema.safeParse(disabled).success).toBe(true);
    expect(ImportCapabilitiesSchema.safeParse({ ...disabled, google: { enabled: false } }).success).toBe(false);
  });
});
