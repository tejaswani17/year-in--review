import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_SIZE_BYTES,
  normalizeDateString,
  parseUploadedFileContent,
} from '../src/shared/parsers.ts';

describe('normalizeDateString', () => {
  it('parses ISO, ICS, and written month date formats', () => {
    expect(normalizeDateString('2026-04-14')).toBe('2026-04-14');
    expect(normalizeDateString('20260708T093000Z')).toBe('2026-07-08');
    expect(normalizeDateString('Mar 14, 2026')).toBe('2026-03-14');
    expect(normalizeDateString('14 January 2026')).toBe('2026-01-14');
  });

  it('returns null for invalid dates', () => {
    expect(normalizeDateString('2026-02-31')).toBeNull();
    expect(normalizeDateString('no date here')).toBeNull();
  });
});

describe('parseUploadedFileContent', () => {
  it('parses valid CSV files with dates and amounts', () => {
    const csv = `Date,Description,Category,Amount,Private\n2026-04-08,Takeout dinner,Takeout,$54.20,false\n2026-05-19,Clinic copay,Health,72.00,true\n`;
    const res = parseUploadedFileContent('expenses.csv', csv, csv.length);
    expect(res.error).toBeUndefined();
    expect(res.file?.entryCount).toBe(2);
    expect(res.file?.dateRange).toBe('2026-04-08 to 2026-05-19');
    expect(res.entries[0]?.amount).toBe(54.2);
    expect(res.entries[1]?.isPrivate).toBe(true);
  });

  it('parses valid .ics calendar exports including folded lines', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART:20260908T103000Z',
      'SUMMARY:Scope alignment with manager',
      'DESCRIPTION:Declined side-project and capped',
      ' active work to two tracks',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const res = parseUploadedFileContent('calendar.ics', ics, ics.length);
    expect(res.error).toBeUndefined();
    expect(res.entries).toHaveLength(1);
    expect(res.entries[0]?.date).toBe('2026-09-08');
    expect(res.entries[0]?.content).toContain('cappedactive work');
  });

  it('parses Markdown journal notes with dated headings', () => {
    const md = `## 2026-01-12 Quiet reset\nStarted the year slowly with clear priorities.\n\n## 2026-09-08 Turning point\nDeclined extra scope.\n`;
    const res = parseUploadedFileContent('journal.md', md, md.length);
    expect(res.error).toBeUndefined();
    expect(res.entries).toHaveLength(2);
    expect(res.entries[0]?.title).toBe('Quiet reset');
    expect(res.entries[1]?.month).toBe('2026-09');
  });

  it('parses JSON arrays of dated records', () => {
    const json = JSON.stringify([
      { date: '2026-06-15', title: 'Midyear review', content: 'Cleared backlog.', amount: 0 },
    ]);
    const res = parseUploadedFileContent('logs.json', json, json.length);
    expect(res.error).toBeUndefined();
    expect(res.entries).toHaveLength(1);
    expect(res.entries[0]?.date).toBe('2026-06-15');
  });

  it('returns plain-language errors for invalid inputs', () => {
    expect(parseUploadedFileContent('notes.pdf', 'abc', 10).error).toMatch(/Unsupported file type/);
    expect(parseUploadedFileContent('empty.csv', '   ', 3).error).toMatch(/empty/);
    expect(
      parseUploadedFileContent('big.txt', '2026-01-01 hi', MAX_FILE_SIZE_BYTES + 1).error,
    ).toMatch(/too large/);
    expect(parseUploadedFileContent('nodates.csv', 'Name,Value\nAlpha,10\n', 22).error).toMatch(
      /No dates found/,
    );
    expect(parseUploadedFileContent('broken.json', '{bad json', 9).error).toMatch(
      /not valid JSON/,
    );
  });
});
