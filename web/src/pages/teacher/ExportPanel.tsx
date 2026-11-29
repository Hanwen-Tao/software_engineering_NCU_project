import { type ExportPreview, type ExportStatus, type RelocationDifference, RelocationDifferenceSchema, type RestorePreview } from '@buzzer/shared';
import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import {
  ApiRequestError,
  confirmExport,
  confirmRestore,
  downloadResultsCsv,
  getExportStatus,
  previewExport,
  previewRestore,
} from '../../api/client';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton } from '../../components/styles';
import { EXPORT_PANEL_MESSAGES as M } from './messages';

type Step = { kind: 'idle' } | { kind: 'export'; preview: ExportPreview } | { kind: 'restore'; preview: RestorePreview };

interface PanelError {
  error: DisplayError;
  differences: RelocationDifference[];
}

const DifferencesSchema = z.array(RelocationDifferenceSchema);

function toPanelError(error: unknown): PanelError {
  const differences = error instanceof ApiRequestError && error.code === 'EXPORT_MISMATCH' ? DifferencesSchema.safeParse(error.details.differences) : null;
  return { error: toDisplayError(error), differences: differences?.success === true ? differences.data : [] };
}

/** 把下載的檔案交給瀏覽器另存（建立暫時的連結再點一下）；瀏覽器開始下載後才移除連結並釋放網址，太早移除時檔名會變成「download」。 */
function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 60_000);
}

/**
 * 老師的匯出區（004 US2、US3、research R-11）：下載 CSV、匯出到試算表（預覽 → 確認）、還原（預覽 → 確認）。
 * 預覽的內容就是要寫入的內容；伺服器發現版面和匯入時不同時，列出每一處差異，試算表不會被改變（Q11）。
 * 題目集來自 `.xlsx` 或伺服器沒有 Google 服務帳號時，只說明原因並保留「下載 CSV」。
 * 006：快照的版本號改變（判錯或取消判錯）時重新讀取狀態；匯出後結果有變更時提醒重新匯出（FR-010）。
 */
export function ExportPanel({ activityId, revision }: { activityId: string; revision?: number }) {
  const [status, setStatus] = useState<ExportStatus | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<PanelError | null>(null);

  const reload = useCallback(async () => {
    try {
      setStatus(await getExportStatus(activityId));
    } catch (error) {
      setFailure(toPanelError(error));
    }
  }, [activityId]);

  useEffect(() => {
    void reload();
  }, [reload, revision]);

  const run = async (label: string, task: () => Promise<void>) => {
    setBusy(label);
    setFailure(null);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setFailure(toPanelError(error));
    } finally {
      setBusy(null);
    }
  };

  const downloadCsv = () =>
    run(M.downloading, async () => {
      const file = await downloadResultsCsv(activityId);
      saveFile(file.blob, file.fileName);
    });

  const startExport = () =>
    run(M.previewing, async () => {
      setStep({ kind: 'export', preview: await previewExport(activityId) });
    });

  const startRestore = () =>
    run(M.previewing, async () => {
      setStep({ kind: 'restore', preview: await previewRestore(activityId) });
    });

  const confirm = () =>
    run(step.kind === 'restore' ? M.restoring : M.writing, async () => {
      try {
        if (step.kind === 'export' && step.preview.planId !== null) {
          const result = await confirmExport(activityId, step.preview.planId);
          setNotice(M.written(result.cellCount));
        } else if (step.kind === 'restore') {
          const result = await confirmRestore(activityId, step.preview.planId);
          setNotice(M.restored(result.cellCount));
        }
      } finally {
        // 確認失敗時計畫已用掉，回到一開始，請老師重新預覽；
        // 失敗後也重新讀取狀態：寫入途中失敗時要顯示「還原」。
        setStep({ kind: 'idle' });
        await reload();
      }
    });

  const idle = step.kind === 'idle' && busy === null;

  return (
    <section className="space-y-4 rounded-lg border-2 border-slate-900 p-6" aria-labelledby="export-title">
      <h2 id="export-title" className="text-2xl font-bold">
        {M.title}
      </h2>

      <div className="space-y-2">
        <button type="button" className={secondaryButton} onClick={() => void downloadCsv()} disabled={busy !== null}>
          {M.downloadCsv}
        </button>
        <p className="text-slate-700">{M.csvNote}</p>
      </div>

      {status === null ? (
        failure === null ? (
          <p role="status">{M.loadingStatus}</p>
        ) : (
          <button type="button" className={secondaryButton} onClick={() => void run(M.loadingStatus, reload)} disabled={busy !== null}>
            {M.retryStatus}
          </button>
        )
      ) : status.available ? (
        <div className="space-y-2">
          {status.spreadsheetTitle !== null && status.sheetName !== null ? <p>{M.target(status.spreadsheetTitle, status.sheetName)}</p> : null}
          {status.resultsChangedSinceExport === true ? <Notice tone="warning">{M.resultsChanged}</Notice> : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primaryButton} onClick={() => void startExport()} disabled={!idle}>
              {M.exportToSheet}
            </button>
            {status.canRestore ? (
              <button type="button" className={secondaryButton} onClick={() => void startRestore()} disabled={!idle}>
                {M.restore}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <Notice tone="info">{status.message}</Notice>
      )}

      {busy === null ? null : <p role="status">{busy}</p>}
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      {failure === null ? null : (
        <div className="space-y-2">
          <ErrorMessage error={failure.error} {...(failure.differences.length > 0 ? { title: M.mismatchTitle } : {})} />
          {failure.differences.length > 0 ? (
            <ul className="list-disc space-y-1 pl-6" aria-label={M.mismatchTitle}>
              {failure.differences.map((difference, index) => (
                <li key={index}>{difference.message}</li>
              ))}
            </ul>
          ) : null}
        </div>
      )}

      {step.kind === 'export' ? <ExportPreviewView preview={step.preview} busy={busy !== null} onConfirm={() => void confirm()} onCancel={() => setStep({ kind: 'idle' })} /> : null}
      {step.kind === 'restore' ? <RestorePreviewView preview={step.preview} busy={busy !== null} onConfirm={() => void confirm()} onCancel={() => setStep({ kind: 'idle' })} /> : null}
    </section>
  );
}

const cellText = (value: string | null) => (value === null ? M.empty : value);
const th = 'border-2 border-slate-400 px-3 py-2 text-left';
const td = 'border-2 border-slate-400 px-3 py-2 align-top break-words';

function ExportPreviewView({ preview, busy, onConfirm, onCancel }: { preview: ExportPreview; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="space-y-3" aria-label={M.previewTitle} role="region">
      <h3 className="text-xl font-bold">{M.previewTitle}</h3>
      {preview.cells.length === 0 ? (
        <p>{M.noCells}</p>
      ) : (
        <>
          <p>{M.previewNote}</p>
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-lg">
              <thead>
                <tr>
                  <th className={th}>{M.cell}</th>
                  <th className={th}>{M.question}</th>
                  <th className={th}>{M.current}</th>
                  <th className={th}>{M.next}</th>
                </tr>
              </thead>
              <tbody>
                {preview.cells.map((cell) => (
                  <tr key={cell.a1}>
                    <td className={`${td} font-mono`}>{cell.a1}</td>
                    <td className={td}>{M.cellLabel(cell.questionNumber, cell.label)}</td>
                    <td className={td}>
                      {cellText(cell.current)}
                      {cell.overwrites ? <span className="ml-2 rounded border-2 border-amber-800 bg-amber-50 px-1 font-bold text-amber-950">{M.overwrites}</span> : null}
                    </td>
                    <td className={`${td} font-bold`}>{cell.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {preview.skipped.length === 0 ? null : (
        <div>
          <p className="font-bold">{M.skippedTitle}</p>
          <ul className="list-disc pl-6" aria-label={M.skippedTitle}>
            {preview.skipped.map((item) => (
              <li key={item.questionNumber}>{M.skipped(item.questionNumber, item.reason)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex gap-3">
        {preview.planId === null ? null : (
          <button type="button" className={primaryButton} onClick={onConfirm} disabled={busy}>
            {M.confirmWrite}
          </button>
        )}
        <button type="button" className={secondaryButton} onClick={onCancel} disabled={busy}>
          {M.cancel}
        </button>
      </div>
    </div>
  );
}

function RestorePreviewView({ preview, busy, onConfirm, onCancel }: { preview: RestorePreview; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="space-y-3" aria-label={M.restoreTitle} role="region">
      <h3 className="text-xl font-bold">{M.restoreTitle}</h3>
      <p>{M.restoreNote}</p>
      {preview.modifiedCount === 0 ? null : <Notice tone="info">{M.restoreModified(preview.modifiedCount)}</Notice>}
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-lg">
          <thead>
            <tr>
              <th className={th}>{M.cell}</th>
              <th className={th}>{M.current}</th>
              <th className={th}>{M.written_}</th>
              <th className={th}>{M.original}</th>
            </tr>
          </thead>
          <tbody>
            {preview.cells.map((cell) => (
              <tr key={cell.a1} className={cell.modified ? 'bg-amber-50' : ''}>
                <td className={`${td} font-mono`}>{cell.a1}</td>
                <td className={td}>
                  {cellText(cell.current)}
                  {cell.modified ? <span className="ml-2 rounded border-2 border-amber-800 px-1 font-bold text-amber-950">{M.modified}</span> : null}
                </td>
                <td className={td}>{cellText(cell.written)}</td>
                <td className={`${td} font-bold`}>{cellText(cell.original)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-3">
        <button type="button" className={primaryButton} onClick={onConfirm} disabled={busy}>
          {M.confirmRestore}
        </button>
        <button type="button" className={secondaryButton} onClick={onCancel} disabled={busy}>
          {M.cancel}
        </button>
      </div>
    </div>
  );
}
