import { describe, expect, it, vi } from 'vitest';
import {
  clearStudentIdentity,
  clearTeacherToken,
  readStudentIdentity,
  readTeacherToken,
  writeStudentIdentity,
  writeTeacherToken,
} from '../src/session/tab-storage';

const TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123-_6';
const IDENTITY = { code: 'K7M2QX', activityId: '7d1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b', groupId: 'g2', participantId: '0123456789abcdef0123456789abcdef' };

describe('分頁保存（002 research R-02、R-10）', () => {
  it('老師憑證寫入後讀回相同，清除後為 null', () => {
    expect(readTeacherToken()).toBeNull();
    writeTeacherToken(TOKEN);
    expect(readTeacherToken()).toBe(TOKEN);
    expect(window.sessionStorage.getItem('buzzer.teacherToken')).toBe(TOKEN);
    clearTeacherToken();
    expect(readTeacherToken()).toBeNull();
  });

  it('老師憑證格式不對時刪除並回傳 null', () => {
    window.sessionStorage.setItem('buzzer.teacherToken', 'not-a-token');
    expect(readTeacherToken()).toBeNull();
    expect(window.sessionStorage.getItem('buzzer.teacherToken')).toBeNull();
  });

  it('學生身分寫入後讀回相同，清除後為 null', () => {
    writeStudentIdentity(IDENTITY);
    expect(readStudentIdentity()).toEqual(IDENTITY);
    clearStudentIdentity();
    expect(readStudentIdentity()).toBeNull();
  });

  it.each(['{', '"字串"', JSON.stringify({ ...IDENTITY, groupId: 'g11' }), JSON.stringify({ ...IDENTITY, participantId: 'short' }), JSON.stringify({ ...IDENTITY, code: 'K0M2QX' })])(
    '學生身分不符合格式（%s）時刪除並回傳 null',
    (text) => {
      window.sessionStorage.setItem('buzzer.student', text);
      expect(readStudentIdentity()).toBeNull();
      expect(window.sessionStorage.getItem('buzzer.student')).toBeNull();
    },
  );

  it('無法使用 sessionStorage 時當成沒有資料，寫入與清除也不丟出錯誤', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    try {
      expect(() => writeTeacherToken(TOKEN)).not.toThrow();
      expect(readTeacherToken()).toBeNull();
      expect(() => writeStudentIdentity(IDENTITY)).not.toThrow();
      expect(readStudentIdentity()).toBeNull();
      expect(() => clearTeacherToken()).not.toThrow();
      expect(() => clearStudentIdentity()).not.toThrow();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
