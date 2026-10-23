import { describe, expect, it } from 'vitest';
import {
  ApiRequestError,
  cancelPreview,
  checkTeacherSession,
  createQuestionSet,
  createTeacherSession,
  getImportCapabilities,
  listQuestionSets,
  onTeacherAuthRequired,
} from '../src/api/client';
import { readTeacherToken, writeTeacherToken } from '../src/session/tab-storage';
import { apiError, stubFetch } from './helpers/fetch-stub';
import { summarySample } from './helpers/preview-sample';

async function caught(promise: Promise<unknown>): Promise<ApiRequestError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiRequestError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

describe('API client', () => {
  it('伺服器錯誤轉成 code、message、hint、details', async () => {
    stubFetch(() => apiError(403, 'SPREADSHEET_NOT_ACCESSIBLE', '無法存取這份試算表。', '請共用給服務帳號。', { serviceAccountEmail: 'a@b.iam.gserviceaccount.com' }));
    const error = await caught(getImportCapabilities());
    expect(error).toMatchObject({ code: 'SPREADSHEET_NOT_ACCESSIBLE', message: '無法存取這份試算表。', hint: '請共用給服務帳號。', status: 403 });
    expect(error.details).toEqual({ serviceAccountEmail: 'a@b.iam.gserviceaccount.com' });
  });

  it('連不到伺服器 → NETWORK_ERROR，說明系統可能沒在執行', async () => {
    stubFetch(() => 'network-error');
    const error = await caught(listQuestionSets());
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toBe('無法連線到系統，請確認系統仍在執行。');
    expect(error.status).toBeNull();
  });

  it('錯誤本文不是約定的格式（例如代理伺服器的錯誤頁）→ BAD_RESPONSE 並附上狀態碼', async () => {
    stubFetch(() => ({ status: 502, body: 'Bad Gateway' }));
    const error = await caught(listQuestionSets());
    expect(error).toMatchObject({ code: 'BAD_RESPONSE', status: 502 });
    expect(error.message).toContain('HTTP 502');
    expect(error.hint).not.toBeNull();
  });

  it('成功回應不符合 schema → BAD_RESPONSE', async () => {
    stubFetch(() => ({ status: 200, body: { items: [{ id: 'not-a-uuid' }] } }));
    expect((await caught(listQuestionSets())).code).toBe('BAD_RESPONSE');
  });

  it('取消預覽接受 204 無本文；預覽編號經過網址編碼', async () => {
    const { requests } = stubFetch(() => ({ status: 204 }));
    await expect(cancelPreview('a/b')).resolves.toBeUndefined();
    expect(requests[0]).toMatchObject({ method: 'DELETE', path: '/api/teacher/imports/a%2Fb' });
  });

  it('建立題目集：沒有名稱時本文不含 name', async () => {
    const { requests } = stubFetch(() => ({ status: 201, body: summarySample() }));
    await createQuestionSet('p1');
    await createQuestionSet('p1', '第三週');
    expect(requests.map((request) => request.body)).toEqual([{ previewId: 'p1' }, { previewId: 'p1', name: '第三週' }]);
  });

  describe('老師憑證（002 research R-01）', () => {
    const TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123-_6';

    it('PIN 正確時保存伺服器發的憑證；之後的老師 API 都附上 Authorization: Bearer', async () => {
      const { requests } = stubFetch((request) => (request.path === '/api/teacher/session' ? { status: 201, body: { token: TOKEN } } : { status: 200, body: { items: [] } }));
      await createTeacherSession('123456');
      expect(requests[0]).toMatchObject({ method: 'POST', body: { pin: '123456' }, authorization: null });
      expect(readTeacherToken()).toBe(TOKEN);

      await listQuestionSets();
      expect(requests[1]?.authorization).toBe(`Bearer ${TOKEN}`);
    });

    it('PIN 錯誤時不保存憑證，錯誤直接交給畫面', async () => {
      stubFetch(() => apiError(401, 'PIN_INCORRECT', 'PIN 不正確。', '請看啟動訊息。'));
      const error = await caught(createTeacherSession('000000'));
      expect(error).toMatchObject({ code: 'PIN_INCORRECT', message: 'PIN 不正確。' });
      expect(readTeacherToken()).toBeNull();
    });

    it('沒有憑證時不附上 Authorization', async () => {
      const { requests } = stubFetch(() => ({ status: 200, body: { items: [] } }));
      await listQuestionSets();
      expect(requests[0]?.authorization).toBeNull();
    });

    it('收到 TEACHER_AUTH_REQUIRED 時清掉憑證並通知訂閱者；取消訂閱後不再通知', async () => {
      writeTeacherToken(TOKEN);
      stubFetch(() => apiError(401, 'TEACHER_AUTH_REQUIRED', '需要老師 PIN。', '請重新輸入老師 PIN。'));
      let notified = 0;
      const unsubscribe = onTeacherAuthRequired(() => {
        notified += 1;
      });
      expect((await caught(checkTeacherSession())).code).toBe('TEACHER_AUTH_REQUIRED');
      expect(readTeacherToken()).toBeNull();
      expect(notified).toBe(1);

      unsubscribe();
      await caught(listQuestionSets());
      expect(notified).toBe(1);
    });

    it('其他錯誤不清掉憑證', async () => {
      writeTeacherToken(TOKEN);
      stubFetch(() => apiError(404, 'QUESTION_SET_NOT_FOUND', '找不到題目集。'));
      await caught(listQuestionSets());
      expect(readTeacherToken()).toBe(TOKEN);
    });

    it('確認憑證有效：204 無本文', async () => {
      writeTeacherToken(TOKEN);
      const { requests } = stubFetch(() => ({ status: 204 }));
      await expect(checkTeacherSession()).resolves.toBeUndefined();
      expect(requests[0]).toMatchObject({ method: 'GET', path: '/api/teacher/session', authorization: `Bearer ${TOKEN}` });
    });
  });
});
