import Papa from 'papaparse';
import type { FileKind, ParseFileResult, ParsedEntry } from './types.ts';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const MONTH_NAMES = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

function makeId(prefix: string, index: number): string {
  return `${prefix}-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

export function detectFileKind(fileName: string): FileKind | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.ics')) return 'ics';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return 'text';
  }
  return null;
}

export function normalizeDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ICS date/time format: YYYYMMDD or YYYYMMDDTHHMMSSZ
  const icsMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?$/);
  if (icsMatch) {
    const [, y, m, d] = icsMatch;
    if (isValidCalendarDate(Number(y), Number(m), Number(d))) {
      return `${y}-${m}-${d}`;
    }
  }

  // ISO format: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = trimmed.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // US/EU slash format: MM/DD/YYYY or DD/MM/YYYY (prefer MM/DD if <= 12)
  const slashMatch = trimmed.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    const m = a <= 12 ? a : b;
    const d = a <= 12 ? b : a;
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Written month format: "Jan 14, 2026" or "14 January 2026"
  const writtenFirst = trimmed.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i,
  );
  if (writtenFirst) {
    const mIdx = MONTH_NAMES.indexOf(writtenFirst[1].slice(0, 3).toLowerCase());
    const d = Number(writtenFirst[2]);
    const y = Number(writtenFirst[3]);
    if (mIdx >= 0 && isValidCalendarDate(y, mIdx + 1, d)) {
      return `${y}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const dayFirst = trimmed.match(
    /\b(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{4})\b/i,
  );
  if (dayFirst) {
    const d = Number(dayFirst[1]);
    const mIdx = MONTH_NAMES.indexOf(dayFirst[2].slice(0, 3).toLowerCase());
    const y = Number(dayFirst[3]);
    if (mIdx >= 0 && isValidCalendarDate(y, mIdx + 1, d)) {
      return `${y}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Year-Month only: 2026-03
  const ymMatch = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const y = Number(ymMatch[1]);
    const m = Number(ymMatch[2]);
    if (y >= 1970 && y <= 2100 && m >= 1 && m <= 12) {
      return `${y}-${String(m).padStart(2, '0')}-01`;
    }
  }

  return null;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function computeDateRange(entries: ParsedEntry[]): string {
  if (entries.length === 0) return 'No dates';
  const sorted = [...entries].map((e) => e.date).sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return first === last ? first : `${first} to ${last}`;
}

function parseAmount(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.abs(raw);
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[$,€£\s]/g, '');
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.abs(num) : undefined;
}

export function parseCsvContent(
  content: string,
  fileId: string,
  fileName: string,
): { entries: ParsedEntry[]; error?: string } {
  const parsed = Papa.parse<Record<string, string>>(content, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      entries: [],
      error: `Could not read CSV rows in "${fileName}". Check that the file uses comma-separated columns with a header row.`,
    };
  }

  const rows = parsed.data.filter((row) =>
    Object.values(row).some((val) => String(val ?? '').trim() !== ''),
  );

  if (rows.length === 0) {
    return { entries: [], error: `"${fileName}" contains no data rows.` };
  }

  const headers = Object.keys(rows[0] ?? {});
  const dateKey =
    headers.find((h) => /^(date|timestamp|day|when|created|start)/i.test(h)) ??
    headers.find((h) => rows.some((r) => normalizeDateString(String(r[h] ?? '')) !== null));

  if (!dateKey) {
    return {
      entries: [],
      error: `No dates found in "${fileName}". Include a column named "Date" using YYYY-MM-DD format.`,
    };
  }

  const titleKey = headers.find((h) =>
    /^(title|description|summary|merchant|item|name|activity|note)/i.test(h),
  );
  const amountKey = headers.find((h) =>
    /^(amount|cost|spend|price|total|value|hours|duration)/i.test(h),
  );
  const categoryKey = headers.find((h) => /^(category|type|tag|group)/i.test(h));
  const privateKey = headers.find((h) => /^private$/i.test(h));

  const entries: ParsedEntry[] = [];
  rows.forEach((row, index) => {
    const rawDate = String(row[dateKey] ?? '');
    const normalized = normalizeDateString(rawDate);
    if (!normalized) return;

    const title = titleKey
      ? String(row[titleKey] ?? '').trim() || `Row ${index + 1}`
      : Object.entries(row)
          .filter(([k]) => k !== dateKey)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')
          .slice(0, 80) || `Row ${index + 1}`;

    const amount = amountKey ? parseAmount(row[amountKey]) : undefined;
    const category = categoryKey ? String(row[categoryKey] ?? '').trim() || undefined : undefined;
    const detailParts = Object.entries(row)
      .filter(([, v]) => String(v ?? '').trim() !== '')
      .map(([k, v]) => `${k}: ${String(v).trim()}`);

    const rawPrivate = privateKey ? String(row[privateKey] ?? '').toLowerCase() : '';
    const isPrivate = rawPrivate === 'true' || rawPrivate === 'yes' || rawPrivate === '1';

    entries.push({
      id: makeId('csv', index),
      fileId,
      source: fileName,
      kind: 'csv',
      date: normalized,
      month: normalized.slice(0, 7),
      title,
      content: detailParts.join(' | '),
      amount,
      category,
      isPrivate,
    });
  });

  if (entries.length === 0) {
    return {
      entries: [],
      error: `No valid dates found in "${fileName}". Check that dates use YYYY-MM-DD or MM/DD/YYYY format.`,
    };
  }

  return { entries };
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

export function parseIcsContent(
  content: string,
  fileId: string,
  fileName: string,
): { entries: ParsedEntry[]; error?: string } {
  // Unfold RFC 5545 folded lines
  const unfolded = content.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);

  if (blocks.length === 0) {
    return {
      entries: [],
      error: `No calendar events found in "${fileName}". Make sure the file is a valid .ics export containing VEVENT entries.`,
    };
  }

  const entries: ParsedEntry[] = [];
  blocks.forEach((block, index) => {
    const endIdx = block.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);

    let dtStart = '';
    let summary = '';
    let description = '';
    let location = '';
    let categories = '';

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).toUpperCase();
      const val = line.slice(colonIdx + 1).trim();

      if (keyPart === 'DTSTART' || keyPart.startsWith('DTSTART;')) {
        dtStart = val;
      } else if (keyPart === 'SUMMARY' || keyPart.startsWith('SUMMARY;')) {
        summary = unescapeIcsText(val);
      } else if (keyPart === 'DESCRIPTION' || keyPart.startsWith('DESCRIPTION;')) {
        description = unescapeIcsText(val);
      } else if (keyPart === 'LOCATION' || keyPart.startsWith('LOCATION;')) {
        location = unescapeIcsText(val);
      } else if (keyPart === 'CATEGORIES' || keyPart.startsWith('CATEGORIES;')) {
        categories = unescapeIcsText(val);
      }
    }

    const normalized = normalizeDateString(dtStart);
    if (!normalized) return;

    const title = summary || 'Calendar event';
    const contentParts = [title];
    if (description) contentParts.push(description);
    if (location) contentParts.push(`Location: ${location}`);

    entries.push({
      id: makeId('ics', index),
      fileId,
      source: fileName,
      kind: 'ics',
      date: normalized,
      month: normalized.slice(0, 7),
      title,
      content: contentParts.join('. '),
      category: categories || 'Event',
      isPrivate: false,
    });
  });

  if (entries.length === 0) {
    return {
      entries: [],
      error: `No valid event dates found in "${fileName}". Check that events include a DTSTART value.`,
    };
  }

  return { entries };
}

export function parseTextContent(
  content: string,
  fileId: string,
  fileName: string,
): { entries: ParsedEntry[]; error?: string } {
  const lines = content.split(/\r?\n/);
  const entries: ParsedEntry[] = [];

  let currentDate: string | null = null;
  let currentTitle = '';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join(' ').replace(/\s+/g, ' ').trim();
    if (currentDate && body) {
      const title =
        currentTitle ||
        body.split(/[.!?]/)[0].slice(0, 70).trim() ||
        `Entry on ${currentDate}`;
      entries.push({
        id: makeId('txt', entries.length),
        fileId,
        source: fileName,
        kind: 'text',
        date: currentDate,
        month: currentDate.slice(0, 7),
        title,
        content: body,
        isPrivate: false,
      });
    }
    buffer = [];
    currentTitle = '';
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check if the line starts with a heading or explicit date marker
    const stripped = line.replace(/^#{1,4}\s+/, '').replace(/^[-*]\s+/, '');
    const detectedDate = normalizeDateString(stripped.slice(0, 32));

    if (detectedDate && (/^#{1,4}\s+/.test(line) || /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(stripped) || /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(stripped))) {
      flush();
      currentDate = detectedDate;
      // Remove the date prefix for a clean title
      const afterDate = stripped
        .replace(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}\s*[-:—–|]?\s*/, '')
        .replace(/^[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\s*[-:—–|]?\s*/, '')
        .trim();
      if (afterDate) {
        if (/^#{1,4}\s+/.test(line)) {
          currentTitle = afterDate;
        } else {
          currentTitle = afterDate.split(/[.!?]/)[0].slice(0, 70).trim();
          buffer.push(afterDate);
        }
      }
    } else if (currentDate) {
      buffer.push(line);
    } else {
      const inlineDate = normalizeDateString(line);
      if (inlineDate) {
        currentDate = inlineDate;
        buffer.push(line);
      }
    }
  }
  flush();

  if (entries.length === 0) {
    return {
      entries: [],
      error: `No dates found in "${fileName}". Start entries with a date such as "2026-03-14" or "Mar 14, 2026".`,
    };
  }

  return { entries };
}

export function parseJsonContent(
  content: string,
  fileId: string,
  fileName: string,
): { entries: ParsedEntry[]; error?: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return {
      entries: [],
      error: `"${fileName}" is not valid JSON. Check for missing commas, quotes, or brackets.`,
    };
  }

  let items: unknown[] = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const candidate = ['entries', 'events', 'items', 'records', 'data', 'logs'].find((k) =>
      Array.isArray(obj[k]),
    );
    if (candidate) {
      items = obj[candidate] as unknown[];
    }
  }

  if (items.length === 0) {
    return {
      entries: [],
      error: `No list of records found in "${fileName}". Provide a JSON array of dated objects or an object with an "entries" array.`,
    };
  }

  const entries: ParsedEntry[] = [];
  items.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const rec = item as Record<string, unknown>;
    const dateVal =
      rec.date ?? rec.timestamp ?? rec.start ?? rec.created_at ?? rec.day ?? rec.when;
    if (typeof dateVal !== 'string') return;
    const normalized = normalizeDateString(dateVal);
    if (!normalized) return;

    const title = String(
      rec.title ?? rec.summary ?? rec.name ?? rec.subject ?? `Entry ${index + 1}`,
    ).trim();
    const contentText = String(
      rec.content ?? rec.body ?? rec.text ?? rec.description ?? rec.note ?? JSON.stringify(rec),
    ).trim();
    const amount = parseAmount(rec.amount ?? rec.cost ?? rec.spend ?? rec.value);
    const category = typeof rec.category === 'string' ? rec.category.trim() : undefined;
    const isPrivate = rec.private === true || rec.isPrivate === true;

    entries.push({
      id: makeId('json', index),
      fileId,
      source: fileName,
      kind: 'json',
      date: normalized,
      month: normalized.slice(0, 7),
      title,
      content: contentText,
      amount,
      category,
      isPrivate,
    });
  });

  if (entries.length === 0) {
    return {
      entries: [],
      error: `No valid dates found in "${fileName}". Each record needs a "date" field in YYYY-MM-DD format.`,
    };
  }

  return { entries };
}

export function parseUploadedFileContent(
  fileName: string,
  content: string,
  sizeBytes: number,
  fileId?: string,
): ParseFileResult {
  const kind = detectFileKind(fileName);
  if (!kind) {
    return {
      entries: [],
      error: `Unsupported file type for "${fileName}". Upload CSV (.csv), calendar (.ics), Markdown (.md), plain text (.txt), or JSON (.json) files.`,
    };
  }

  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      entries: [],
      error: `"${fileName}" is too large (${(sizeBytes / (1024 * 1024)).toFixed(1)} MB). Keep each file under 5 MB.`,
    };
  }

  if (!content.trim()) {
    return {
      entries: [],
      error: `"${fileName}" is empty. Choose a file that contains dated entries.`,
    };
  }

  const id = fileId ?? `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  let result: { entries: ParsedEntry[]; error?: string };
  if (kind === 'csv') {
    result = parseCsvContent(content, id, fileName);
  } else if (kind === 'ics') {
    result = parseIcsContent(content, id, fileName);
  } else if (kind === 'json') {
    result = parseJsonContent(content, id, fileName);
  } else {
    result = parseTextContent(content, id, fileName);
  }

  if (result.error) {
    return { entries: [], error: result.error };
  }

  return {
    file: {
      id,
      name: fileName,
      kind,
      sizeBytes,
      entryCount: result.entries.length,
      dateRange: computeDateRange(result.entries),
      isPrivate: false,
      uploadedAt: new Date().toISOString(),
    },
    entries: result.entries,
  };
}
