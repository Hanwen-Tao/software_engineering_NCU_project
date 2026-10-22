import { describe, expect, it } from 'vitest';
import { parseSpreadsheetUrl } from '../../../src/guided-notes/google-sheets-url';

const ID = '1AbC-xyz_0123456789';

describe('Google 試算表網址解析（contracts/guided-notes-source.md）', () => {
  it.each([
    [`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=123`, { spreadsheetId: ID, gid: 123 }],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit?gid=123#gid=123`, { spreadsheetId: ID, gid: 123 }],
    [`https://docs.google.com/spreadsheets/u/1/d/${ID}/edit`, { spreadsheetId: ID, gid: null }],
    [`  https://docs.google.com/spreadsheets/d/${ID}  `, { spreadsheetId: ID, gid: null }],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`, { spreadsheetId: ID, gid: 0 }],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit?usp=sharing`, { spreadsheetId: ID, gid: null }],
  ])('%s', (url, expected) => {
    expect(parseSpreadsheetUrl(url)).toEqual(expected);
  });

  it.each([
    `https://docs.google.com/document/d/${ID}/edit`,
    'https://example.com',
    `https://example.com/spreadsheets/d/${ID}`,
    `http://docs.google.com/spreadsheets/d/${ID}`,
    'https://docs.google.com/spreadsheets/d/含中文/edit',
    'https://docs.google.com/spreadsheets/d/',
    '',
    '   ',
    '不是網址',
  ])('「%s」無效', (url) => {
    expect(parseSpreadsheetUrl(url)).toBeNull();
  });

  it('gid 不是數字時視為沒有指定工作表', () => {
    expect(parseSpreadsheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=abc`)).toEqual({ spreadsheetId: ID, gid: null });
  });
});
