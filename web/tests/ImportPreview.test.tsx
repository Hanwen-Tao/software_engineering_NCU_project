import type { ImportPreview as Preview } from '@buzzer/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImportPreview, type ImportPreviewProps } from '../src/pages/teacher/ImportPreview';
import { T2_Q4, noHeaderPreview, t2Preview } from './helpers/preview-sample';

function renderPreview(preview: Preview, props: Partial<ImportPreviewProps> = {}) {
  const handlers = { onSelectSheet: vi.fn(), onCreate: vi.fn(), onCancel: vi.fn() };
  render(<ImportPreview preview={preview} busy={false} error={null} {...handlers} {...props} />);
  return handlers;
}

const createButton = () => screen.getByRole('button', { name: '建立題目集' });

describe('ImportPreview', () => {
  it('顯示來源、表頭位置與統計數字', () => {
    renderPreview(t2Preview());
    expect(screen.getByText('Google 試算表「計算機概論基礎 學習單」')).toBeTruthy();
    expect(screen.getByText('第 4 列：題號 B 欄、題目 C 欄、作答 G～H 欄')).toBeTruthy();
    expect(screen.getByText(/共 4 題（單題 2 題、題組 2 題），作答格\s*6 格/)).toBeTruthy();
    expect((screen.getByRole('combobox', { name: '工作表' }) as HTMLSelectElement).value).toBe('學習單');
  });

  it('題目表格依序列出題號、類型、小題數、作答格與標籤格', () => {
    renderPreview(t2Preview());
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    const first = rows[0]!;
    expect(within(first).getByText('題組')).toBeTruthy();
    expect(first.textContent).toContain('（1） H5（標籤格 G5）');
    expect(first.textContent).toContain('（2） H6（標籤格 G6）');
    expect(rows[2]!.textContent).toContain('單題');
    expect(rows[2]!.textContent).toContain('G11');
    expect(rows[2]!.textContent).not.toContain('標籤格');
  });

  it('題目摘要截到 50 字並加上「…」', () => {
    renderPreview(t2Preview());
    const expected = `${Array.from(T2_Q4).slice(0, 50).join('')}…`;
    expect(screen.getByText(expected)).toBeTruthy();
    expect(screen.queryByText(T2_Q4)).toBeNull();
  });

  it('顯示警告，仍可建立題目集', () => {
    const preview = t2Preview();
    if (!preview.result.ok) throw new Error('樣本應為成功結果');
    preview.result.warnings = [
      { code: 'NUMBER_GAP', severity: 'warning', message: '題號不連續，缺少第 5 題。', cells: [] },
      { code: 'ANSWER_HAS_CONTENT', severity: 'warning', message: '第 3 題的作答格原本已有內容。', cells: [preview.result.questions[2]!.subQuestions[0]!.answerCell] },
    ];
    renderPreview(preview);
    expect(screen.getByText('有 2 則警告（仍可建立題目集）')).toBeTruthy();
    expect(screen.getByText('題號不連續，缺少第 5 題。')).toBeTruthy();
    expect(screen.getByText('（位置：G11）')).toBeTruthy();
    expect((createButton() as HTMLButtonElement).disabled).toBe(false);
  });

  it('解析失敗時顯示錯誤，「建立題目集」停用，仍可取消與切換工作表', () => {
    const handlers = renderPreview(noHeaderPreview());
    expect(screen.getByRole('alert').textContent).toContain('找不到表頭');
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('沒有找到表頭')).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '學習單' } });
    expect(handlers.onSelectSheet).toHaveBeenCalledWith('學習單');
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(handlers.onCancel).toHaveBeenCalledOnce();
  });

  it('工作表選單標示找得到表頭的工作表', () => {
    renderPreview(t2Preview());
    const options = within(screen.getByRole('combobox', { name: '工作表' })).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['學習單（找得到表頭）', '說明（找不到表頭）']);
  });

  it('提示辨識結果不能修改（FR-020）', () => {
    renderPreview(t2Preview());
    expect(screen.getByText(/辨識結果不能在這裡修改。結果有誤時，請修改試算表後重新讀取，或在作答格填入「\{\{答\}\}」標記/)).toBeTruthy();
  });

  it('沿用建議名稱時不送名稱；修改後送出去除前後空白的名稱', () => {
    const handlers = renderPreview(t2Preview());
    const input = screen.getByRole('textbox', { name: '題目集名稱' }) as HTMLInputElement;
    expect(input.value).toBe('計算機概論基礎 學習單 - 學習單');

    fireEvent.click(createButton());
    expect(handlers.onCreate).toHaveBeenLastCalledWith(undefined);

    fireEvent.change(input, { target: { value: '  第三週學習單  ' } });
    fireEvent.click(createButton());
    expect(handlers.onCreate).toHaveBeenLastCalledWith('第三週學習單');
  });

  it('名稱空白或超過 100 字時顯示原因並停用建立', () => {
    const handlers = renderPreview(t2Preview());
    const input = screen.getByRole('textbox', { name: '題目集名稱' });

    fireEvent.change(input, { target: { value: '   ' } });
    expect(screen.getByText('名稱不可空白')).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: '題'.repeat(101) } });
    expect(screen.getByText('名稱最多 100 字')).toBeTruthy();

    fireEvent.change(input, { target: { value: '題'.repeat(100) } });
    expect((createButton() as HTMLButtonElement).disabled).toBe(false);
    expect(handlers.onCreate).not.toHaveBeenCalled();
  });

  it('處理中時所有按鈕與選單停用；顯示父元件傳入的錯誤', () => {
    renderPreview(t2Preview(), { busy: true, error: { message: '系統沒有正常回應（HTTP 502）。', hint: '請確認系統仍在執行。' } });
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '取消' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('combobox', { name: '工作表' }) as HTMLSelectElement).disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('請確認系統仍在執行。');
  });

  it('顯示預覽保留到的台北時間', () => {
    renderPreview(t2Preview());
    expect(screen.getByText('這份預覽保留到 14:30，超過時間請重新讀取。')).toBeTruthy();
  });

  it('題號原文與正規化結果不同時一併顯示', () => {
    const preview = t2Preview();
    if (!preview.result.ok) throw new Error('樣本應為成功結果');
    preview.result.questions[3]!.rawNumber = '第4題';
    renderPreview(preview);
    expect(screen.getByText('原文「第4題」')).toBeTruthy();
  });

  it('標記模式顯示「標記模式」標籤與說明（T074）', () => {
    const preview = t2Preview();
    if (!preview.result.ok) throw new Error('樣本應為成功結果');
    preview.result.layout = { ...preview.result.layout, mode: 'marker' };
    renderPreview(preview);
    expect(screen.getByText('標記模式')).toBeTruthy();
    expect(screen.getByText(/作答格是有標記的格子，題號仍依表頭的題號欄；沒有標記的題目不會匯入/)).toBeTruthy();
    expect(screen.getByText('第 4 列：題號 B 欄、題目 C 欄、作答 G～H 欄（作答格改由 {{答}} 標記決定）')).toBeTruthy();
  });

  it('表頭模式顯示依表頭作答欄辨識', () => {
    renderPreview(t2Preview());
    expect(screen.getByText('表頭模式（依表頭的「作答」欄找作答格）')).toBeTruthy();
    expect(screen.queryByText('標記模式')).toBeNull();
  });
});
