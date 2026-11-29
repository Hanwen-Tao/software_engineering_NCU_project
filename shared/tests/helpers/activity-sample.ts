import { type Activity, cellRef } from '../../src';

const SHEET = '學習單';

/** 一個最小但完整的活動（兩題、兩組、準備中），供 schema 與快照測試使用。 */
export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    schemaVersion: 3,
    id: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    createdAt: '2026-11-03T06:00:00.000Z',
    revision: 1,
    phase: 'preparing',
    transitions: [],
    groups: [
      { id: 'g1', order: 1, name: '第 1 組' },
      { id: 'g2', order: 2, name: '第 2 組' },
    ],
    rounds: [{ id: 'r1', order: 1, questionNumbers: [1, 2] }],
    questionSet: {
      id: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
      name: 'T2-group - 學習單',
      importedAt: '2026-10-21T06:30:00.000Z',
      source: { kind: 'xlsx', fileName: 'T2-group.xlsx', sheetName: SHEET, storedFile: '0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f.source.xlsx' },
      layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
      questions: [
        {
          number: 1,
          rawNumber: 1,
          numberCell: cellRef(SHEET, 5, 2),
          type: 'group',
          description: '題組',
          subQuestions: [
            { order: 1, label: '（1）', labelNumber: 1, labelCell: cellRef(SHEET, 5, 7), answerCell: cellRef(SHEET, 5, 8), originalValue: null, description: '題組' },
            { order: 2, label: '（2）', labelNumber: 2, labelCell: cellRef(SHEET, 6, 7), answerCell: cellRef(SHEET, 6, 8), originalValue: null, description: null },
          ],
        },
        {
          number: 2,
          rawNumber: 2,
          numberCell: cellRef(SHEET, 8, 2),
          type: 'single',
          description: '單題',
          subQuestions: [{ order: 1, label: null, labelNumber: null, labelCell: null, answerCell: cellRef(SHEET, 8, 7), originalValue: null, description: '單題' }],
        },
      ],
    },
    sourceFile: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d.source.xlsx',
    questionTextToggles: [],
    rankingRule: 'speed',
    rankingRuleChanges: [],
    ...overrides,
  };
}

export const TEACHER_SESSION_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
