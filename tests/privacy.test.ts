import { describe, expect, it } from 'vitest';
import {
  auditAndSanitizeStory,
  countPrivateItems,
  filterPublicEntries,
  isEntryEffectivelyPrivate,
} from '../src/shared/privacy.ts';
import type { ParsedEntry, StoryCard, UploadedFileRecord } from '../src/shared/types.ts';

const files: UploadedFileRecord[] = [
  {
    id: 'f-journal',
    name: 'journal.md',
    kind: 'text',
    sizeBytes: 200,
    entryCount: 2,
    dateRange: '2026-01-01 to 2026-05-19',
    isPrivate: false,
    uploadedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'f-secret',
    name: 'private-finances.csv',
    kind: 'csv',
    sizeBytes: 120,
    entryCount: 1,
    dateRange: '2026-04-01',
    isPrivate: true,
    uploadedAt: '2026-01-01T00:00:00Z',
  },
];

const entries: ParsedEntry[] = [
  {
    id: 'e1',
    fileId: 'f-journal',
    source: 'journal.md',
    kind: 'text',
    date: '2026-01-12',
    month: '2026-01',
    title: 'Focused morning block',
    content: 'Protected three hours of quiet writing.',
    isPrivate: false,
  },
  {
    id: 'e2',
    fileId: 'f-journal',
    source: 'journal.md',
    kind: 'text',
    date: '2026-05-19',
    month: '2026-05',
    title: 'Family cardiology visit',
    content: 'Spent the evening handling follow-up clinic paperwork.',
    isPrivate: false,
  },
  {
    id: 'e3',
    fileId: 'f-journal',
    source: 'journal.md',
    kind: 'text',
    date: '2026-08-20',
    month: '2026-08',
    title: 'Personal journal row',
    content: 'Marked private manually by user.',
    isPrivate: true,
  },
  {
    id: 'e4',
    fileId: 'f-secret',
    source: 'private-finances.csv',
    kind: 'csv',
    date: '2026-04-01',
    month: '2026-04',
    title: 'Compensation adjustment',
    content: 'Annual bonus payout record.',
    amount: 5000,
    isPrivate: false,
  },
];

describe('privacy filter', () => {
  it('excludes private files, individually private entries, and keyword matches', () => {
    const keywords = ['cardiology', 'salary'];
    const publicOnly = filterPublicEntries(entries, files, keywords);
    expect(publicOnly.map((e) => e.id)).toEqual(['e1']);

    expect(isEntryEffectivelyPrivate(entries[1], files, keywords).reason).toBe('keyword');
    expect(isEntryEffectivelyPrivate(entries[2], files, keywords).reason).toBe('entry');
    expect(isEntryEffectivelyPrivate(entries[3], files, keywords).reason).toBe('file');

    const counts = countPrivateItems(entries, files, keywords);
    expect(counts.privateFileCount).toBe(1);
    expect(counts.privateEntryCount).toBe(1);
    expect(counts.keywordMatchCount).toBe(1);
    expect(counts.totalExcludedEntries).toBe(3);
  });

  it('scrubs leaked private keywords, filenames, and titles during story audit', () => {
    const cards: StoryCard[] = [
      {
        id: 'c1',
        order: 1,
        kicker: 'Hardest stretch',
        title: 'May brought a cardiology surprise',
        body: 'Data from private-finances.csv and Personal journal row stood out during the spring.',
      },
    ];

    const result = auditAndSanitizeStory(
      'Year review including cardiology notes',
      cards,
      entries,
      files,
      ['cardiology'],
    );

    expect(result.headline).not.toMatch(/cardiology/i);
    expect(result.cards[0]?.title).not.toMatch(/cardiology/i);
    expect(result.cards[0]?.body).not.toContain('private-finances.csv');
    expect(result.cards[0]?.body).not.toContain('Personal journal row');
    expect(result.audit.redactedItems.length).toBeGreaterThanOrEqual(3);
    expect(result.audit.serverCheckPassed).toBe(true);
  });
});
