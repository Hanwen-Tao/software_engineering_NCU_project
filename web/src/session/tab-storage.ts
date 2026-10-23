import { type StudentIdentity, StudentIdentitySchema, TeacherTokenSchema } from '@buzzer/shared';

/**
 * 分頁保存（002 research R-02、R-10）：老師憑證與學生身分都存在該分頁的 sessionStorage，
 * 每個分頁各自一份，關閉分頁就消失。瀏覽器不允許使用 sessionStorage 時（例如隱私設定），當成沒有資料。
 */
const TEACHER_TOKEN_KEY = 'buzzer.teacherToken';
const STUDENT_KEY = 'buzzer.student';

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // 無法保存時，這個分頁重新整理後要重新輸入；不影響目前的畫面。
  }
}

function remove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // 無法使用 sessionStorage 時本來就沒有資料。
  }
}

/** 讀出的值不符合格式（例如被手動修改）時刪除，回傳 `null`。 */
export function readTeacherToken(): string | null {
  const token = read(TEACHER_TOKEN_KEY);
  if (token === null) return null;
  if (!TeacherTokenSchema.safeParse(token).success) {
    remove(TEACHER_TOKEN_KEY);
    return null;
  }
  return token;
}

export function writeTeacherToken(token: string): void {
  write(TEACHER_TOKEN_KEY, token);
}

export function clearTeacherToken(): void {
  remove(TEACHER_TOKEN_KEY);
}

/** 讀出的值不是有效的 JSON 或不符合 `StudentIdentity` 時刪除，回傳 `null`。 */
export function readStudentIdentity(): StudentIdentity | null {
  const text = read(STUDENT_KEY);
  if (text === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    value = undefined;
  }
  const parsed = StudentIdentitySchema.safeParse(value);
  if (!parsed.success) {
    remove(STUDENT_KEY);
    return null;
  }
  return parsed.data;
}

export function writeStudentIdentity(identity: StudentIdentity): void {
  write(STUDENT_KEY, JSON.stringify(identity));
}

export function clearStudentIdentity(): void {
  remove(STUDENT_KEY);
}
