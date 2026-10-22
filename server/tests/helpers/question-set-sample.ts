import { type QuestionSet, cellRef } from '@buzzer/shared';

/** 一份最小但完整的題目集（兩題：一題題組、一題單題），供儲存庫與 API 測試使用。 */
export function sampleQuestionSet(overrides: Partial<QuestionSet> = {}): QuestionSet {
  const sheet = overrides.source?.sheetName ?? '學習單';
  return {
    schemaVersion: 1,
    id: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
    name: 'T2-group - 學習單',
    importedAt: '2026-10-21T06:30:00.000Z',
    source: { kind: 'xlsx', fileName: 'T2-group.xlsx', sheetName: sheet, storedFile: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f.source.xlsx' },
    layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
    questions: [
      {
        number: 1,
        rawNumber: 1,
        numberCell: cellRef(sheet, 5, 2),
        type: 'group',
        description: '題組',
        subQuestions: [
          { order: 1, label: '（1）', labelNumber: 1, labelCell: cellRef(sheet, 5, 7), answerCell: cellRef(sheet, 5, 8), originalValue: null, description: '題組' },
          { order: 2, label: '（2）', labelNumber: 2, labelCell: cellRef(sheet, 6, 7), answerCell: cellRef(sheet, 6, 8), originalValue: null, description: null },
        ],
      },
      {
        number: 2,
        rawNumber: 2,
        numberCell: cellRef(sheet, 8, 2),
        type: 'single',
        description: '單題',
        subQuestions: [{ order: 1, label: null, labelNumber: null, labelCell: null, answerCell: cellRef(sheet, 8, 7), originalValue: null, description: '單題' }],
      },
    ],
    stats: { questionCount: 2, singleCount: 1, groupCount: 1, answerCellCount: 3 },
    warnings: [],
    ...overrides,
  };
}
