import { describe, expect, it } from 'vitest';
import { buildResultsCsv, contentDisposition, guardFormula, resultsCsvFileName } from '../../../src/results/results-csv';
import { formatTaipeiIsoSeconds } from '@buzzer/shared';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

/** 去掉 BOM、以 CRLF 分列；欄位內的換行在引號內，所以只在測試資料沒有換行時使用。 */
const lines = (csv: string) => csv.slice(1).split('\r\n');

describe('結果 CSV（FR-014～FR-017、research R-10）', () => {
  const events = [
    submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'], receivedAt: '2026-11-27T13:47:01.123Z' }),
    submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌, 體'], receivedAt: '2026-11-27T13:47:02.000Z' }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['=SUM(A1)'], receivedAt: '2026-11-27T13:48:00.000Z' }),
  ];

  it('BOM、CRLF、9 個欄位；題組每小題一列，依題號、小題、原始順位；沒有組別送出一列', () => {
    const csv = buildResultsCsv(stateOf(activityInPhase('ended'), events));
    expect(csv.startsWith('﻿題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv.includes('\n') && !/[^\r]\n/.test(csv)).toBe(true);
    expect(lines(csv).slice(0, -1)).toEqual([
      '題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明',
      '1,（1）,第 2 組,CPU,1,1,是,2026-11-27T21:47:01+08:00,',
      '1,（1）,第 1 組,GPU,2,2,否,2026-11-27T21:47:02+08:00,',
      '1,（2）,第 2 組,作業系統,1,1,是,2026-11-27T21:47:01+08:00,',
      '1,（2）,第 1 組,"韌, 體",2,2,否,2026-11-27T21:47:02+08:00,',
      '2,,,,,,,,沒有組別送出',
      "3,,第 1 組,'=SUM(A1),1,1,是,2026-11-27T21:48:00+08:00,",
      '4,,,,,,,,沒有組別送出',
    ]);
    // 列數 = 被接受提交的小題數（2 × 2 + 1）+ 沒有組別送出的題數（2）+ 標題（SC-004）。
    expect(lines(csv).length - 2).toBe(7);
  });

  it('雙引號與換行留在同一格（RFC 4180）', () => {
    const csv = buildResultsCsv(stateOf(activityInPhase('ended'), [submissionEvent({ seq: 1, questionNumber: 3, answers: ['他說"好"\n然後'] })]));
    expect(csv).toContain('"他說""好""\n然後"');
  });

  it('防公式：「=」「+」「-」「@」開頭加單引號，其他不變', () => {
    expect(['=1+1', '+886', '-3', '@SUM', '1-2', 'CPU'].map(guardFormula)).toEqual(["'=1+1", "'+886", "'-3", "'@SUM", '1-2', 'CPU']);
  });

  it('均分上限：被跳過的列最終順位空白、說明是 005 的句子；沒有成功組時是否成功都是「否」', () => {
    // 4 題 4 組上限 1：第 1 組成功第 3 題後，第 4 題被跳過、沒有成功組。
    const capEvents = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3, receivedAt: '2026-11-27T13:47:01.000Z' }),
      submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 4, receivedAt: '2026-11-27T13:47:02.000Z' }),
    ];
    const csv = buildResultsCsv(stateOf(activityInPhase('ended', { rankingRule: 'cap' }), capEvents));
    expect(lines(csv)).toContain('4,,第 1 組,0,1,,否,2026-11-27T21:47:02+08:00,第 1 組已達上限 1 題');

    // 說明欄以組名開頭：組名像公式時說明也加單引號（FR-017）。
    const base = activityInPhase('ended', { rankingRule: 'cap' });
    const renamed = { ...base, groups: base.groups.map((group) => (group.id === 'g1' ? { ...group, name: '=G1' } : group)) };
    const guarded = lines(buildResultsCsv(stateOf(renamed, capEvents)));
    expect(guarded).toContain("4,,'=G1,0,1,,否,2026-11-27T21:47:02+08:00,'=G1已達上限 1 題");
  });

  it('送出時間：台灣時間到秒、不含毫秒', () => {
    expect(formatTaipeiIsoSeconds(new Date('2026-11-27T13:47:01.999Z'))).toBe('2026-11-27T21:47:01+08:00');
    expect(formatTaipeiIsoSeconds(new Date('2026-12-31T16:00:00.000Z'))).toBe('2027-01-01T00:00:00+08:00');
  });

  it('檔名「活動名稱-結果.csv」：不能用的字元改成「_」；Content-Disposition 帶 UTF-8 檔名', () => {
    expect(resultsCsvFileName(activityInPhase('ended', { name: '第三週/計概:小考' }))).toBe('第三週_計概_小考-結果.csv');
    expect(contentDisposition('計概-結果.csv')).toBe(`attachment; filename="results.csv"; filename*=UTF-8''${encodeURIComponent('計概-結果.csv')}`);
  });
});
