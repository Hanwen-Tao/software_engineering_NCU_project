import { readFileSync } from 'node:fs';
import { type QuestionSet, QuestionSetSchema, type QuestionSetSummary } from '@buzzer/shared';
import { type QuestionSetRepository, toQuestionSetSummary } from '../../src/question-sets/question-set-repository';
import { fixturePath, questionSetFixturePath } from './fixtures';

/** `tests/fixtures/question-sets/T2-group.json`：4 題（單題 2 題、題組 2 題）。 */
export function t2QuestionSet(): QuestionSet {
  return QuestionSetSchema.parse(JSON.parse(readFileSync(questionSetFixturePath('T2-group.json'), 'utf8')));
}

export const T2_QUESTION_SET_ID = '5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8';

/**
 * 記憶體中的題目集（002 起的活動測試使用）。預設放入 T2 題目集與它的原始 .xlsx，
 * 測試不必先經過 001 的匯入流程。
 */
export class FakeQuestionSetRepository implements QuestionSetRepository {
  readonly #sets = new Map<string, QuestionSet>();
  readonly #files = new Map<string, Buffer>();

  constructor(options: { withT2?: boolean } = {}) {
    if (options.withT2 ?? true) {
      const t2 = t2QuestionSet();
      this.#sets.set(t2.id, t2);
      this.#files.set(t2.id, readFileSync(fixturePath('T2-group.xlsx')));
    }
  }

  async save(set: QuestionSet, sourceFile?: Buffer): Promise<void> {
    this.#sets.set(set.id, structuredClone(set));
    if (sourceFile !== undefined) this.#files.set(set.id, Buffer.from(sourceFile));
  }

  async list(): Promise<QuestionSetSummary[]> {
    return [...this.#sets.values()].sort((a, b) => b.importedAt.localeCompare(a.importedAt)).map(toQuestionSetSummary);
  }

  async get(id: string): Promise<QuestionSet | null> {
    const set = this.#sets.get(id);
    return set === undefined ? null : structuredClone(set);
  }

  async getSourceFile(id: string): Promise<Buffer | null> {
    const file = this.#files.get(id);
    return file === undefined ? null : Buffer.from(file);
  }
}
