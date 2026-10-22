import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type QuestionSet, QuestionSetSchema, type QuestionSetSummary } from '@buzzer/shared';
import { z } from 'zod';
import type { Logger } from '../logger';
import { type QuestionSetRepository, toQuestionSetSummary } from './question-set-repository';

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/**
 * 以 JSON 檔保存題目集（research R-14、plan「全專案共用約定」第 4 點）：
 * `<DATA_DIR>/question-sets/<id>.json`，.xlsx 來源另存 `<id>.source.xlsx`。
 * 先寫暫存檔再改名，避免寫到一半的檔案；讀取時以 zod 驗證，損毀的檔案略過並記錄 log。
 */
export class JsonFileQuestionSetRepository implements QuestionSetRepository {
  private readonly dir: string;
  private readonly logger: Logger;

  constructor(dataDir: string, logger: Logger) {
    this.dir = join(dataDir, 'question-sets');
    this.logger = logger;
  }

  async save(set: QuestionSet, sourceFile?: Buffer): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    // 先寫原始檔再寫 JSON：JSON 出現時，它引用的原始檔一定已經存在。
    if (sourceFile !== undefined) {
      await writeAtomically(join(this.dir, `${set.id}.source.xlsx`), sourceFile);
    }
    await writeAtomically(join(this.dir, `${set.id}.json`), `${JSON.stringify(set, null, 2)}\n`);
  }

  async list(): Promise<QuestionSetSummary[]> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (error) {
      if (isNotFound(error)) return [];
      throw error;
    }
    const ids = files.filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -'.json'.length));
    const sets = await Promise.all(ids.map((id) => this.read(id)));
    return sets
      .filter((set) => set !== null)
      .map(toQuestionSetSummary)
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt) || a.id.localeCompare(b.id));
  }

  async get(id: string): Promise<QuestionSet | null> {
    return isUuid(id) ? this.read(id) : null;
  }

  async getSourceFile(id: string): Promise<Buffer | null> {
    if (!isUuid(id)) return null;
    try {
      return await readFile(join(this.dir, `${id}.source.xlsx`));
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  private async read(id: string): Promise<QuestionSet | null> {
    const file = `${id}.json`;
    let text: string;
    try {
      text = await readFile(join(this.dir, file), 'utf8');
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
    let parsed: QuestionSet;
    try {
      parsed = QuestionSetSchema.parse(JSON.parse(text));
    } catch (error) {
      this.logger.warn({ file, err: error }, '題目集檔案格式不正確，已略過');
      return null;
    }
    if (parsed.id !== id) {
      this.logger.warn({ file, id: parsed.id }, '題目集檔名與內容的編號不一致，已略過');
      return null;
    }
    return parsed;
  }
}

async function writeAtomically(path: string, content: string | Buffer): Promise<void> {
  const tmp = `${path}.tmp`;
  await writeFile(tmp, content);
  await rename(tmp, path);
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}
