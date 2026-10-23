import type { ImportCapabilities, ImportPreview as Preview } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, previewGoogle, previewXlsx, selectSheet } from '../../api/client';
import { type LoadState, useLoad } from '../../api/use-load';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { ImportPreview } from './ImportPreview';
import { IMPORT_PAGE_MESSAGES } from './messages';

/** 建立成功後帶到題目集清單的導覽狀態（QuestionSetsPage 讀取並顯示成功訊息）。 */
export const CREATED_STATE_KEY = 'createdQuestionSet';

type Busy = 'reading-google' | 'reading-xlsx' | 'switching' | 'creating' | 'cancelling' | null;

/**
 * 匯入學習單（User Story 1、3）：貼上 Google 試算表網址或上傳 .xlsx → 預覽（可切換工作表）→ 建立題目集或取消。
 * 預覽過期（30 分鐘或系統重新啟動）時回到輸入畫面並說明原因（FR-016）。
 */
export function ImportPage() {
  const navigate = useNavigate();
  const { state: capabilities, reload } = useLoad(getImportCapabilities);
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [sourceError, setSourceError] = useState<DisplayError | null>(null);
  const [previewError, setPreviewError] = useState<DisplayError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(kind: Exclude<Busy, null>, action: () => Promise<void>, onError: (error: unknown) => void) {
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(null);
    }
  }

  /** 預覽已不存在：回到輸入畫面，請老師重新讀取。 */
  function handlePreviewError(error: unknown) {
    if (error instanceof ApiRequestError && error.code === 'PREVIEW_NOT_FOUND') {
      setPreview(null);
      setPreviewError(null);
      setSourceError({ message: IMPORT_PAGE_MESSAGES.previewExpired, hint: error.hint });
      return;
    }
    setPreviewError(toDisplayError(error));
  }

  function read(kind: 'reading-google' | 'reading-xlsx', load: () => Promise<Preview>) {
    setNotice(null);
    setSourceError(null);
    void run(
      kind,
      async () => {
        setPreview(await load());
        setPreviewError(null);
        // 選檔欄位會隨預覽畫面一起清空，所以這裡也清掉；取消後要重新選檔。
        setFile(null);
      },
      (error) => setSourceError(toDisplayError(error)),
    );
  }

  function readGoogle(event: FormEvent) {
    event.preventDefault();
    read('reading-google', () => previewGoogle(url.trim()));
  }

  /** 選檔時先在瀏覽器檢查大小，太大就不上傳（FR-003）。 */
  function chooseFile(chosen: File | null, maxBytes: number) {
    setNotice(null);
    setSourceError(null);
    if (chosen !== null && chosen.size > maxBytes) {
      setFile(null);
      setSourceError(IMPORT_PAGE_MESSAGES.fileTooLarge(chosen.name, chosen.size, maxBytes));
      return;
    }
    setFile(chosen);
  }

  function readXlsx(event: FormEvent) {
    event.preventDefault();
    if (file === null) return;
    read('reading-xlsx', () => previewXlsx(file));
  }

  function changeSheet(sheetName: string) {
    if (preview === null) return;
    const { previewId } = preview;
    setPreviewError(null);
    void run('switching', async () => setPreview(await selectSheet(previewId, sheetName)), handlePreviewError);
  }

  function create(name: string | undefined) {
    if (preview === null) return;
    const { previewId } = preview;
    setPreviewError(null);
    void run(
      'creating',
      async () => {
        const created = await createQuestionSet(previewId, name);
        navigate('/teacher/question-sets', { state: { [CREATED_STATE_KEY]: created } });
      },
      handlePreviewError,
    );
  }

  function cancel() {
    if (preview === null) return;
    const { previewId } = preview;
    void run(
      'cancelling',
      async () => {
        // 取消失敗（例如網路中斷）也不影響老師：預覽 30 分鐘後會自動清除，所以照樣回到輸入畫面。
        await cancelPreview(previewId).catch(() => undefined);
        setPreview(null);
        setPreviewError(null);
        setNotice(IMPORT_PAGE_MESSAGES.cancelled);
      },
      handlePreviewError,
    );
  }

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">匯入學習單</h1>
      {notice === null ? null : <Notice tone="info">{notice}</Notice>}

      {preview === null ? (
        <SourceForms
          capabilities={capabilities}
          reload={reload}
          error={sourceError}
          google={{ url, setUrl, reading: busy === 'reading-google', disabled: busy !== null, onSubmit: readGoogle }}
          xlsx={{ file, chooseFile, reading: busy === 'reading-xlsx', disabled: busy !== null, onSubmit: readXlsx }}
        />
      ) : (
        <ImportPreview
          key={`${preview.previewId}:${preview.selectedSheet}`}
          preview={preview}
          busy={busy !== null}
          error={previewError}
          onSelectSheet={changeSheet}
          onCreate={create}
          onCancel={cancel}
        />
      )}
    </section>
  );
}

interface SourceFormsProps {
  capabilities: LoadState<ImportCapabilities>;
  reload: () => void;
  error: DisplayError | null;
  google: Omit<GoogleFormProps, 'serviceAccountEmail'>;
  xlsx: Omit<XlsxFormProps, 'maxBytes' | 'primary'>;
}

/** 兩種來源。Google 停用時把 .xlsx 上傳放在最上方（User Story 3 情境 1）。 */
function SourceForms({ capabilities, reload, error, google, xlsx }: SourceFormsProps) {
  if (capabilities.status === 'loading') {
    return <p role="status">正在載入匯入設定…</p>;
  }
  if (capabilities.status === 'error') {
    return (
      <div className="space-y-4">
        <ErrorMessage error={capabilities.error} />
        <button type="button" onClick={reload} className={secondaryButton}>
          重新載入
        </button>
      </div>
    );
  }

  const { google: status, xlsx: limits } = capabilities.data;
  const xlsxForm = <XlsxForm {...xlsx} maxBytes={limits.maxBytes} primary={!status.enabled} />;
  return (
    <div className="space-y-6">
      {error === null ? null : <ErrorMessage error={error} />}
      {status.enabled ? null : xlsxForm}
      <section className="space-y-4 rounded-md border-2 border-slate-300 p-6">
        <h2 className="text-2xl font-bold">從 Google 試算表匯入</h2>
        {status.enabled ? (
          <GoogleForm {...google} serviceAccountEmail={status.serviceAccountEmail} />
        ) : (
          <Notice tone="warning">
            <p className="font-bold">{status.message}</p>
            <p className="mt-2">{status.hint}</p>
          </Notice>
        )}
      </section>
      {status.enabled ? xlsxForm : null}
    </div>
  );
}

interface GoogleFormProps {
  serviceAccountEmail: string;
  url: string;
  setUrl: (url: string) => void;
  reading: boolean;
  disabled: boolean;
  onSubmit: (event: FormEvent) => void;
}

function GoogleForm({ serviceAccountEmail, url, setUrl, reading, disabled, onSubmit }: GoogleFormProps) {
  const ids = { url: useId(), help: useId() };
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p id={ids.help}>
        請先在 Google 試算表按「共用」，把試算表共用給 <strong className="break-all select-all">{serviceAccountEmail}</strong>
        （權限設為編輯者，之後匯出答案時需要寫入），再貼上試算表的網址。
      </p>
      <div>
        <label htmlFor={ids.url} className="mb-1 block font-bold">
          Google 試算表網址
        </label>
        <input
          id={ids.url}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={url}
          disabled={disabled}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0"
          aria-describedby={ids.help}
          className={textInput}
        />
      </div>
      <button type="submit" disabled={disabled || url.trim() === ''} className={primaryButton}>
        {reading ? '讀取中…' : '讀取'}
      </button>
      {reading ? <p role="status">正在讀取試算表，最多需要 15 秒…</p> : null}
    </form>
  );
}

interface XlsxFormProps {
  maxBytes: number;
  /** Google 停用時 .xlsx 是唯一的方式，標題改為主要說法。 */
  primary: boolean;
  file: File | null;
  chooseFile: (file: File | null, maxBytes: number) => void;
  reading: boolean;
  disabled: boolean;
  onSubmit: (event: FormEvent) => void;
}

function XlsxForm({ maxBytes, primary, file, chooseFile, reading, disabled, onSubmit }: XlsxFormProps) {
  const ids = { file: useId(), help: useId() };
  return (
    <section className="space-y-4 rounded-md border-2 border-slate-300 p-6">
      <h2 className="text-2xl font-bold">{primary ? '上傳 .xlsx 檔案匯入' : '或上傳 .xlsx 檔案'}</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <p id={ids.help}>檔案最大 {maxBytes / 1024 / 1024} MB。Google 試算表可以選「檔案 → 下載 → Microsoft Excel (.xlsx)」取得 .xlsx。</p>
        <div>
          <label htmlFor={ids.file} className="mb-1 block font-bold">
            選擇 .xlsx 檔案
          </label>
          <input
            id={ids.file}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={disabled}
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null, maxBytes)}
            aria-describedby={ids.help}
            className="block w-full rounded-md border-2 border-slate-700 p-2 file:mr-4 file:rounded file:border-0 file:bg-slate-200 file:px-3 file:py-1 file:font-bold"
          />
        </div>
        <button type="submit" disabled={disabled || file === null} className={primaryButton}>
          {reading ? '讀取中…' : '上傳並讀取'}
        </button>
        {reading ? <p role="status">正在讀取檔案…</p> : null}
      </form>
    </section>
  );
}
