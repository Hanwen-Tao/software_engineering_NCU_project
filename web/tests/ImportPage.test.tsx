import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { type StubRequest, type StubResponse, apiError, stubFetch } from './helpers/fetch-stub';
import { noHeaderPreview, summarySample, t2Preview } from './helpers/preview-sample';

const EMAIL = 'quiz-import@example-project.iam.gserviceaccount.com';
const T2_URL = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0';
const PREVIEW_PATH = `/api/teacher/imports/${t2Preview().previewId}`;

const googleEnabled: StubResponse = { status: 200, body: { google: { enabled: true, serviceAccountEmail: EMAIL }, xlsx: { maxBytes: 5 * 1024 * 1024 } } };

/** 模擬伺服器：capabilities 之外的請求交給 `routes`。 */
function server(routes: (request: StubRequest) => StubResponse | undefined) {
  return stubFetch((request) => {
    if (request.path === '/api/teacher/imports/capabilities') return googleEnabled;
    if (request.method === 'GET' && request.path === '/api/teacher/question-sets') return { status: 200, body: { items: [] } };
    return routes(request) ?? apiError(404, 'NOT_FOUND', `測試沒有處理 ${request.method} ${request.path}`);
  });
}

function renderImportPage() {
  render(
    <MemoryRouter initialEntries={['/teacher/import']}>
      <App />
    </MemoryRouter>,
  );
}

async function readSpreadsheet(url = T2_URL) {
  fireEvent.change(await screen.findByRole('textbox', { name: 'Google 試算表網址' }), { target: { value: url } });
  fireEvent.click(screen.getByRole('button', { name: '讀取' }));
}

describe('ImportPage：從 Google 試算表匯入', () => {
  it('Google 可用時顯示要共用的服務帳號 email', async () => {
    server(() => undefined);
    renderImportPage();
    expect(await screen.findByText(EMAIL)).toBeTruthy();
    expect((screen.getByRole('button', { name: '讀取' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('Google 停用時說明原因與設定方式', async () => {
    stubFetch(() => ({
      status: 200,
      body: {
        google: { enabled: false, reason: 'NO_CREDENTIALS', message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。', hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。' },
        xlsx: { maxBytes: 5 * 1024 * 1024 },
      },
    }));
    renderImportPage();
    expect(await screen.findByText('尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。')).toBeTruthy();
    expect(screen.getByText(/GOOGLE_APPLICATION_CREDENTIALS/)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Google 試算表網址' })).toBeNull();
  });

  it('讀取 → 切換工作表 → 建立題目集 → 導向清單並顯示成功訊息', async () => {
    const { requests } = server((request) => {
      if (request.method === 'POST' && request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.method === 'PUT' && request.path === `${PREVIEW_PATH}/selected-sheet`) {
        return { status: 200, body: (request.body as { sheetName: string }).sheetName === '說明' ? noHeaderPreview() : t2Preview() };
      }
      if (request.method === 'POST' && request.path === '/api/teacher/question-sets') return { status: 201, body: summarySample() };
      return undefined;
    });
    renderImportPage();

    await readSpreadsheet(`  ${T2_URL}  `);
    expect(await screen.findByRole('heading', { name: '預覽辨識結果' })).toBeTruthy();
    expect(requests.find((request) => request.path === '/api/teacher/imports/google')?.body).toEqual({ url: T2_URL });

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '說明' } });
    expect(await screen.findByText('沒有找到表頭')).toBeTruthy();
    expect((screen.getByRole('button', { name: '建立題目集' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '學習單' } });
    expect(await screen.findByText(/共 4 題/)).toBeTruthy();
    expect((screen.getByRole('textbox', { name: '題目集名稱' }) as HTMLInputElement).value).toBe('計算機概論基礎 學習單 - 學習單');

    fireEvent.click(screen.getByRole('button', { name: '建立題目集' }));
    expect(await screen.findByRole('heading', { level: 1, name: '題目集' })).toBeTruthy();
    expect(screen.getByText('已建立題目集「計算機概論基礎 學習單 - 學習單」，共 4 題。')).toBeTruthy();
    expect(requests.find((request) => request.path === '/api/teacher/question-sets' && request.method === 'POST')?.body).toEqual({ previewId: t2Preview().previewId });
  });

  it('網址錯誤時顯示伺服器的訊息與下一步，網址保留在輸入框', async () => {
    server(() => apiError(400, 'INVALID_URL', '這不是 Google 試算表的網址。', '請在 Google 試算表的網址列複製完整網址。'));
    renderImportPage();
    await readSpreadsheet('https://example.com');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('這不是 Google 試算表的網址。');
    expect(alert.textContent).toContain('請在 Google 試算表的網址列複製完整網址。');
    expect((screen.getByRole('textbox', { name: 'Google 試算表網址' }) as HTMLInputElement).value).toBe('https://example.com');
  });

  it('沒有共用時顯示要共用的服務帳號', async () => {
    server(() =>
      apiError(403, 'SPREADSHEET_NOT_ACCESSIBLE', '無法存取這份試算表（沒有權限或試算表不存在）。', `請在 Google 試算表按「共用」，把試算表共用給 ${EMAIL}。`, { serviceAccountEmail: EMAIL }),
    );
    renderImportPage();
    await readSpreadsheet();
    expect((await screen.findByRole('alert')).textContent).toContain(`共用給 ${EMAIL}`);
  });

  it('取消：送出 DELETE，回到輸入畫面並說明沒有建立題目集', async () => {
    const { requests } = server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.method === 'DELETE' && request.path === PREVIEW_PATH) return { status: 204 };
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '取消' }));
    expect(await screen.findByText('已取消匯入，沒有建立題目集。')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Google 試算表網址' })).toBeTruthy();
    expect(requests.some((request) => request.method === 'DELETE' && request.path === PREVIEW_PATH)).toBe(true);
    expect(requests.some((request) => request.path === '/api/teacher/question-sets' && request.method === 'POST')).toBe(false);
  });

  it('預覽過期時回到輸入畫面，說明要重新讀取', async () => {
    server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.path === '/api/teacher/question-sets') return apiError(404, 'PREVIEW_NOT_FOUND', '預覽已過期或不存在。', '預覽只保留 30 分鐘，系統重新啟動後也會清除；請重新讀取學習單。');
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '建立題目集' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('預覽已過期，請重新讀取。');
    expect(alert.textContent).toContain('預覽只保留 30 分鐘');
    expect((screen.getByRole('textbox', { name: 'Google 試算表網址' }) as HTMLInputElement).value).toBe(T2_URL);
  });

  it('建立失敗（不是過期）時留在預覽並顯示錯誤', async () => {
    server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.path === '/api/teacher/question-sets') return 'network-error';
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '建立題目集' }));
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統，請確認系統仍在執行。');
    expect(screen.getByRole('heading', { name: '預覽辨識結果' })).toBeTruthy();
  });

  it('連不到伺服器時說明原因，可以重新載入', async () => {
    let online = false;
    stubFetch(() => (online ? googleEnabled : 'network-error'));
    renderImportPage();
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統，請確認系統仍在執行。');
    online = true;
    fireEvent.click(screen.getByRole('button', { name: '重新載入' }));
    expect(await screen.findByText(EMAIL)).toBeTruthy();
  });
});
