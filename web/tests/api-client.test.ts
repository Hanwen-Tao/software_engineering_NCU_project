import { describe, expect, it } from 'vitest';
import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, listQuestionSets } from '../src/api/client';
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
});
