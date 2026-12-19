import type {
  ExcludedPrivacySummary,
  ParsedEntry,
  StoryCard,
  UploadedFileRecord,
} from './types.ts';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeKeywords(keywords: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of keywords) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(trimmed);
  }
  return cleaned;
}

export function textMatchesKeyword(text: string, keyword: string): boolean {
  const cleanKw = keyword.trim();
  if (!cleanKw || !text) return false;
  const escaped = escapeRegex(cleanKw);
  // Match whole word when keyword starts/ends with alphanumeric, otherwise substring
  const startsWord = /^[A-Za-z0-9]/.test(cleanKw);
  const endsWord = /[A-Za-z0-9]$/.test(cleanKw);
  const pattern = `${startsWord ? '\\b' : ''}${escaped}${endsWord ? '\\b' : ''}`;
  const regex = new RegExp(pattern, 'i');
  return regex.test(text);
}

export function entryMatchesKeywords(
  entry: Pick<ParsedEntry, 'title' | 'content' | 'category' | 'source'>,
  keywords: string[],
): string[] {
  const normalized = normalizeKeywords(keywords);
  const combined = `${entry.title}\n${entry.content}\n${entry.category ?? ''}\n${entry.source}`;
  return normalized.filter((kw) => textMatchesKeyword(combined, kw));
}

export function isEntryEffectivelyPrivate(
  entry: ParsedEntry,
  files: UploadedFileRecord[],
  privateKeywords: string[],
): { isPrivate: boolean; reason: 'file' | 'entry' | 'keyword' | null; matchedKeywords: string[] } {
  const file = files.find((f) => f.id === entry.fileId);
  if (file?.isPrivate) {
    return { isPrivate: true, reason: 'file', matchedKeywords: [] };
  }
  if (entry.isPrivate) {
    return { isPrivate: true, reason: 'entry', matchedKeywords: [] };
  }
  const matchedKeywords = entryMatchesKeywords(entry, privateKeywords);
  if (matchedKeywords.length > 0) {
    return { isPrivate: true, reason: 'keyword', matchedKeywords };
  }
  return { isPrivate: false, reason: null, matchedKeywords: [] };
}

export function filterPublicEntries(
  entries: ParsedEntry[],
  files: UploadedFileRecord[],
  privateKeywords: string[],
): ParsedEntry[] {
  return entries.filter(
    (entry) => !isEntryEffectivelyPrivate(entry, files, privateKeywords).isPrivate,
  );
}

export function countPrivateItems(
  entries: ParsedEntry[],
  files: UploadedFileRecord[],
  privateKeywords: string[],
): {
  privateFileCount: number;
  privateFileNames: string[];
  privateEntryCount: number;
  keywordMatchCount: number;
  totalExcludedEntries: number;
} {
  const privateFiles = files.filter((f) => f.isPrivate);
  let privateEntryCount = 0;
  let keywordMatchCount = 0;
  let totalExcludedEntries = 0;

  for (const entry of entries) {
    const status = isEntryEffectivelyPrivate(entry, files, privateKeywords);
    if (status.isPrivate) {
      totalExcludedEntries += 1;
      if (status.reason === 'entry') {
        privateEntryCount += 1;
      } else if (status.reason === 'keyword') {
        keywordMatchCount += 1;
      }
    }
  }

  return {
    privateFileCount: privateFiles.length,
    privateFileNames: privateFiles.map((f) => f.name),
    privateEntryCount,
    keywordMatchCount,
    totalExcludedEntries,
  };
}

/**
 * Extracts distinct sensitive phrases from private entries and private file names
 * to double-check that generated story text never leaks them.
 */
function collectForbiddenTerms(
  entries: ParsedEntry[],
  files: UploadedFileRecord[],
  privateKeywords: string[],
): { keywords: string[]; privateFileNames: string[]; privateTitles: string[]; privateSnippets: string[] } {
  const keywords = normalizeKeywords(privateKeywords);
  const privateFileNames = files.filter((f) => f.isPrivate).map((f) => f.name);
  const privateTitles: string[] = [];
  const privateSnippets: string[] = [];

  for (const entry of entries) {
    const status = isEntryEffectivelyPrivate(entry, files, keywords);
    if (!status.isPrivate) continue;
    const cleanTitle = entry.title.trim();
    if (cleanTitle.length >= 6) {
      privateTitles.push(cleanTitle);
    }
    const cleanContent = entry.content.trim();
    // Add meaningful sentence fragments (>= 24 chars) to guard against verbatim quotes
    const fragments = cleanContent
      .split(/[.!?;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24);
    for (const frag of fragments) {
      privateSnippets.push(frag.slice(0, 60));
    }
  }

  return { keywords, privateFileNames, privateTitles, privateSnippets };
}

export function scrubPrivateText(
  text: string,
  keywords: string[],
  privateFileNames: string[],
  privateTitles: string[],
  privateSnippets: string[],
): { cleaned: string; foundItems: string[] } {
  let cleaned = text;
  const found = new Set<string>();

  for (const snippet of privateSnippets) {
    const regex = new RegExp(escapeRegex(snippet), 'gi');
    if (regex.test(cleaned)) {
      found.add(`excerpt matching "${snippet.slice(0, 32)}..."`);
      cleaned = cleaned.replace(regex, '[omitted private detail]');
    }
  }

  for (const title of privateTitles) {
    const regex = new RegExp(escapeRegex(title), 'gi');
    if (regex.test(cleaned)) {
      found.add(`private entry "${title}"`);
      cleaned = cleaned.replace(regex, '[omitted private entry]');
    }
  }

  for (const fileName of privateFileNames) {
    const regex = new RegExp(escapeRegex(fileName), 'gi');
    if (regex.test(cleaned)) {
      found.add(`private file "${fileName}"`);
      cleaned = cleaned.replace(regex, '[private file]');
    }
  }

  for (const kw of keywords) {
    const startsWord = /^[A-Za-z0-9]/.test(kw);
    const endsWord = /[A-Za-z0-9]$/.test(kw);
    const pattern = `${startsWord ? '\\b' : ''}${escapeRegex(kw)}${endsWord ? '\\b' : ''}`;
    const regex = new RegExp(pattern, 'gi');
    if (regex.test(cleaned)) {
      found.add(`keyword "${kw}"`);
      cleaned = cleaned.replace(regex, '[private topic]');
    }
  }

  return { cleaned, foundItems: Array.from(found) };
}

/**
 * Audits and scrubs a story payload (headline + cards) against all private files,
 * private entries, and private keywords.
 */
export function auditAndSanitizeStory(
  headline: string,
  cards: StoryCard[],
  entries: ParsedEntry[],
  files: UploadedFileRecord[],
  privateKeywords: string[],
): {
  headline: string;
  cards: StoryCard[];
  audit: ExcludedPrivacySummary;
} {
  const counts = countPrivateItems(entries, files, privateKeywords);
  const forbidden = collectForbiddenTerms(entries, files, privateKeywords);
  const redactedSet = new Set<string>();

  const headlineRes = scrubPrivateText(
    headline,
    forbidden.keywords,
    forbidden.privateFileNames,
    forbidden.privateTitles,
    forbidden.privateSnippets,
  );
  headlineRes.foundItems.forEach((item) => redactedSet.add(item));

  const cleanCards = cards.map((card) => {
    const titleRes = scrubPrivateText(
      card.title,
      forbidden.keywords,
      forbidden.privateFileNames,
      forbidden.privateTitles,
      forbidden.privateSnippets,
    );
    const bodyRes = scrubPrivateText(
      card.body,
      forbidden.keywords,
      forbidden.privateFileNames,
      forbidden.privateTitles,
      forbidden.privateSnippets,
    );
    const kickerRes = scrubPrivateText(
      card.kicker,
      forbidden.keywords,
      forbidden.privateFileNames,
      forbidden.privateTitles,
      forbidden.privateSnippets,
    );
    titleRes.foundItems.forEach((item) => redactedSet.add(item));
    bodyRes.foundItems.forEach((item) => redactedSet.add(item));
    kickerRes.foundItems.forEach((item) => redactedSet.add(item));

    return {
      ...card,
      kicker: kickerRes.cleaned,
      title: titleRes.cleaned,
      body: bodyRes.cleaned,
    };
  });

  // Final verification pass to ensure zero residual keyword or private file matches
  let serverCheckPassed = true;
  const combinedOut = `${headlineRes.cleaned}\n${cleanCards.map((c) => `${c.kicker} ${c.title} ${c.body}`).join('\n')}`;
  for (const kw of forbidden.keywords) {
    if (textMatchesKeyword(combinedOut, kw)) {
      serverCheckPassed = false;
      break;
    }
  }
  for (const fn of forbidden.privateFileNames) {
    if (combinedOut.toLowerCase().includes(fn.toLowerCase())) {
      serverCheckPassed = false;
      break;
    }
  }

  return {
    headline: headlineRes.cleaned,
    cards: cleanCards,
    audit: {
      privateFileCount: counts.privateFileCount,
      privateFileNames: counts.privateFileNames,
      privateEntryCount: counts.privateEntryCount,
      keywordMatchCount: counts.keywordMatchCount,
      activeKeywords: forbidden.keywords,
      redactedItems: Array.from(redactedSet),
      serverCheckPassed,
      checkedAt: new Date().toISOString(),
    },
  };
}
