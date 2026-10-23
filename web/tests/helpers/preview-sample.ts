import { type ImportPreview, ImportPreviewSchema, type Question, type QuestionSetSummary, QuestionSetSummarySchema, cellRef } from '@buzzer/shared';

const SHEET = '學習單';

/** T2 官方題組範本的第 4 題敘述（58 字），用來測摘要截斷。 */
export const T2_Q4 = '專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？';

function group(number: number, row: number, descriptions: [string, string]): Question {
  return {
    number,
    rawNumber: number,
    numberCell: cellRef(SHEET, row, 2),
    type: 'group',
    description: descriptions[0],
    subQuestions: descriptions.map((description, index) => ({
      order: index + 1,
      label: `（${index + 1}）`,
      labelNumber: index + 1,
      labelCell: cellRef(SHEET, row + index, 7),
      answerCell: cellRef(SHEET, row + index, 8),
      originalValue: null,
      description,
    })),
  };
}

function single(number: number, row: number, description: string): Question {
  return {
    number,
    rawNumber: number,
    numberCell: cellRef(SHEET, row, 2),
    type: 'single',
    description,
    subQuestions: [{ order: 1, label: null, labelNumber: null, labelCell: null, answerCell: cellRef(SHEET, row, 7), originalValue: null, description }],
  };
}

/** 與伺服器解析 T2-group.xlsx 的結果相同（4 題：兩個題組、兩個單題），以 shared 的 schema 驗證。 */
export function t2Preview(overrides: Partial<ImportPreview> = {}): ImportPreview {
  return ImportPreviewSchema.parse({
    previewId: '00000000-0000-4000-8000-000000000001',
    expiresAt: '2026-10-22T06:30:00.000Z',
    source: { kind: 'google', spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', title: '計算機概論基礎 學習單' },
    sheets: [
      { name: '學習單', hidden: false, hasHeader: true },
      { name: '說明', hidden: false, hasHeader: false },
    ],
    selectedSheet: '學習單',
    defaultName: '計算機概論基礎 學習單 - 學習單',
    result: {
      ok: true,
      layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
      questions: [
        group(1, 5, ['根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？', '而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？']),
        group(2, 8, ['為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？', '而他用來實作「上一步／復原」功能，採用了「後進先出」機制的資料結構，中文稱為什麼？']),
        single(3, 11, '無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？'),
        single(4, 13, T2_Q4),
      ],
      warnings: [],
      stats: { questionCount: 4, singleCount: 2, groupCount: 2, answerCellCount: 6 },
    },
    ...overrides,
  });
}

/** 「說明」工作表：找不到表頭的失敗結果。 */
export function noHeaderPreview(): ImportPreview {
  return t2Preview({
    selectedSheet: '說明',
    defaultName: '計算機概論基礎 學習單 - 說明',
    result: {
      ok: false,
      layout: null,
      errors: [{ code: 'HEADER_NOT_FOUND', severity: 'error', message: '在工作表「說明」的前 20 列找不到表頭。請確認表頭有「題號」與「作答」。', cells: [] }],
      warnings: [],
    },
  });
}

export function summarySample(overrides: Partial<QuestionSetSummary> = {}): QuestionSetSummary {
  return QuestionSetSummarySchema.parse({
    id: '00000000-0000-4000-8000-000000000002',
    name: '計算機概論基礎 學習單 - 學習單',
    importedAt: '2026-10-22T06:00:00.000Z',
    sourceKind: 'google',
    sourceTitle: '計算機概論基礎 學習單',
    sheetName: '學習單',
    questionCount: 4,
    groupCount: 2,
    ...overrides,
  });
}
