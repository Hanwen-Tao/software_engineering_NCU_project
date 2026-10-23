import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { type StubRequest, type StubResponse, apiError } from './helpers/fetch-stub';
import { noHeaderPreview, summarySample, t2Preview } from './helpers/preview-sample';
import { stubTeacherFetch } from './helpers/teacher';

const EMAIL = 'quiz-import@example-project.iam.gserviceaccount.com';
const T2_URL = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0';
const PREVIEW_PATH = `/api/teacher/imports/${t2Preview().previewId}`;

const googleEnabled: StubResponse = { status: 200, body: { google: { enabled: true, serviceAccountEmail: EMAIL }, xlsx: { maxBytes: 5 * 1024 * 1024 } } };

/** 模擬伺服器：capabilities 之外的請求交給 `routes`。 */
function server(routes: (request: StubRequest) => StubResponse | undefined) {
  return stubTeacherFetch((request) => {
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
    stubTeacherFetch(() => ({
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
    stubTeacherFetch(() => (online ? googleEnabled : 'network-error'));
    renderImportPage();
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統，請確認系統仍在執行。');
    online = true;
    fireEvent.click(screen.getByRole('button', { name: '重新載入' }));
    expect(await screen.findByText(EMAIL)).toBeTruthy();
  });
});

describe('ImportPage：上傳 .xlsx', () => {
  const googleDisabled: StubResponse = {
    status: 200,
    body: {
      google: { enabled: false, reason: 'NO_CREDENTIALS', message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。', hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。' },
      xlsx: { maxBytes: 5 * 1024 * 1024 },
    },
  };
  const xlsxPreview = () => t2Preview({ source: { kind: 'xlsx', fileName: '第三週 學習單.xlsx', title: '第三週 學習單' }, defaultName: '第三週 學習單 - 學習單' });

  function chooseFile(file: File) {
    fireEvent.change(screen.getByLabelText('選擇 .xlsx 檔案'), { target: { files: [file] } });
  }

  it('Google 停用時說明原因，.xlsx 上傳放在最上方且可以使用', async () => {
    stubTeacherFetch(() => googleDisabled);
    renderImportPage();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((heading) => heading.textContent);
    expect(headings).toEqual(['上傳 .xlsx 檔案匯入', '從 Google 試算表匯入']);
    expect(screen.getByText('尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。')).toBeTruthy();
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).accept).toContain('.xlsx');
  });

  it('Google 可用時 .xlsx 上傳放在 Google 之後', async () => {
    server(() => undefined);
    renderImportPage();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((heading) => heading.textContent);
    expect(headings).toEqual(['從 Google 試算表匯入', '或上傳 .xlsx 檔案']);
  });

  it('選擇超過 5 MB 的檔案時直接顯示「檔案太大」，不上傳', async () => {
    const { requests } = stubTeacherFetch(() => googleDisabled);
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    chooseFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], '很大的學習單.xlsx'));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('檔案太大：「很大的學習單.xlsx」有 5.1 MB，上限是 5 MB。');
    expect(alert.textContent).toContain('另存新檔');
    expect((screen.getByRole('button', { name: '上傳並讀取' }) as HTMLButtonElement).disabled).toBe(true);
    expect(requests.filter((request) => request.method === 'POST')).toEqual([]);
  });

  it('上傳 → 預覽 → 建立：檔名經過網址編碼，本文是檔案本身', async () => {
    const { requests } = stubTeacherFetch((request) => {
      if (request.path === '/api/teacher/imports/capabilities') return googleDisabled;
      if (request.method === 'POST' && request.path.startsWith('/api/teacher/imports/xlsx?')) return { status: 200, body: xlsxPreview() };
      if (request.method === 'POST' && request.path === '/api/teacher/question-sets') {
        return { status: 201, body: summarySample({ name: '第三週 學習單 - 學習單', sourceKind: 'xlsx', sourceTitle: '第三週 學習單.xlsx' }) };
      }
      return { status: 200, body: { items: [] } };
    });
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    const file = new File(['PK'], '第三週 學習單.xlsx');
    chooseFile(file);
    fireEvent.click(screen.getByRole('button', { name: '上傳並讀取' }));

    expect(await screen.findByText('.xlsx 檔案「第三週 學習單.xlsx」')).toBeTruthy();
    const upload = requests.find((request) => request.path.startsWith('/api/teacher/imports/xlsx'));
    expect(upload?.path).toBe(`/api/teacher/imports/xlsx?fileName=${encodeURIComponent('第三週 學習單.xlsx')}`);
    expect(upload?.body).toBe(file);

    fireEvent.click(screen.getByRole('button', { name: '建立題目集' }));
    expect(await screen.findByText('已建立題目集「第三週 學習單 - 學習單」，共 4 題。')).toBeTruthy();
  });

  it('伺服器判斷不是 .xlsx 時顯示原因與下一步，可以重新選檔', async () => {
    stubTeacherFetch((request) => {
      if (request.path === '/api/teacher/imports/capabilities') return googleDisabled;
      return apiError(415, 'FILE_NOT_XLSX', '這是舊版 Excel 檔（.xls）或加了密碼的檔案，系統無法讀取。', '請用 Excel 開啟後選「另存新檔」，存成「Excel 活頁簿 (.xlsx)」並移除密碼，再重新上傳。');
    });
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    chooseFile(new File(['old'], 'old.xls'));
    fireEvent.click(screen.getByRole('button', { name: '上傳並讀取' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('舊版 Excel 檔（.xls）');
    expect(alert.textContent).toContain('Excel 活頁簿 (.xlsx)');
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).disabled).toBe(false);
  });
});
