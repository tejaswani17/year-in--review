import {
  AlertCircle,
  ArrowRight,
  FileText,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { parseUploadedFileContent } from '../shared/parsers.ts';
import {
  countPrivateItems,
  isEntryEffectivelyPrivate,
} from '../shared/privacy.ts';
import type { ParsedEntry, UploadedFileRecord } from '../shared/types.ts';
import { PrivateBadge } from './ui/Badges.tsx';

export function UploadScreen({
  files,
  entries,
  privateKeywords,
  isAnalyzing,
  analysisError,
  onAddParsedFiles,
  onRemoveFile,
  onToggleFilePrivate,
  onToggleEntryPrivate,
  onAddKeyword,
  onRemoveKeyword,
  onRunAnalysis,
  onCancelAnalysis,
  onTrySample,
}: {
  files: UploadedFileRecord[];
  entries: ParsedEntry[];
  privateKeywords: string[];
  isAnalyzing: boolean;
  analysisError: string | null;
  onAddParsedFiles: (newFiles: UploadedFileRecord[], newEntries: ParsedEntry[]) => void;
  onRemoveFile: (fileId: string) => void;
  onToggleFilePrivate: (fileId: string) => void;
  onToggleEntryPrivate: (entryId: string) => void;
  onAddKeyword: (keyword: string) => void;
  onRemoveKeyword: (keyword: string) => void;
  onRunAnalysis: () => void;
  onCancelAnalysis: () => void;
  onTrySample: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [keywordInput, setKeywordInput] = useState('');
  const [previewFilter, setPreviewFilter] = useState<'all' | 'private' | 'public'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFileId, setSelectedFileId] = useState<string>('all');

  const privateStats = countPrivateItems(entries, files, privateKeywords);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const errors: string[] = [];
    const addedFiles: UploadedFileRecord[] = [];
    const addedEntries: ParsedEntry[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const text = await file.text();
        const result = parseUploadedFileContent(file.name, text, file.size);
        if (result.error) {
          errors.push(result.error);
        } else if (result.file) {
          addedFiles.push(result.file);
          addedEntries.push(...result.entries);
        }
      } catch {
        errors.push(`Could not read "${file.name}". Verify the file is plain text and not corrupted.`);
      }
    }

    setUploadErrors(errors);
    if (addedFiles.length > 0) {
      onAddParsedFiles(addedFiles, addedEntries);
      setUploadSuccess(
        `Added ${addedFiles.length} ${addedFiles.length === 1 ? 'file' : 'files'} (${addedEntries.length} dated entries parsed).`,
      );
    } else {
      setUploadSuccess(null);
    }
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleKeywordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keywordInput.trim();
    if (!cleaned) return;
    onAddKeyword(cleaned);
    setKeywordInput('');
  };

  const filteredEntries = entries.filter((entry) => {
    if (selectedFileId !== 'all' && entry.fileId !== selectedFileId) return false;
    const privacy = isEntryEffectivelyPrivate(entry, files, privateKeywords);
    if (previewFilter === 'private' && !privacy.isPrivate) return false;
    if (previewFilter === 'public' && privacy.isPrivate) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.content.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        entry.date.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A1F2B]">
            Upload & Privacy
          </h1>
          <p className="mt-1 text-base text-[#4A5260] reading-width">
            Add files from your year and mark anything sensitive as private. Private items still inform your personal analysis but never appear in shareable stories or exports.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex items-center gap-3 shrink-0">
            {isAnalyzing ? (
              <button
                type="button"
                onClick={onCancelAnalysis}
                className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel analysis
              </button>
            ) : (
              <button
                type="button"
                onClick={onRunAnalysis}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1F5F5B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Analyze my year</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {isAnalyzing && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-[#BFD9D6] bg-[#EBF4F3] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <p className="text-sm font-medium text-[#1F5F5B]">
            Analyzing {entries.length} entries across your uploaded files. This usually takes a few seconds.
          </p>
          <button
            type="button"
            onClick={onCancelAnalysis}
            className="min-h-[40px] self-start sm:self-auto rounded-md border border-[#BFD9D6] bg-white px-3 py-1.5 text-xs font-medium text-[#1F5F5B] hover:bg-[#FAFAF8] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {analysisError && (
        <div
          role="alert"
          className="rounded-lg border border-[#D9B8B8] bg-[#FAF0F0] p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#6E1F1F]" aria-hidden="true" />
            <div className="text-sm text-[#6E1F1F]">
              <p className="font-semibold">Analysis could not finish</p>
              <p className="mt-0.5">{analysisError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRunAnalysis}
            className="min-h-[40px] rounded-md border border-[#D9B8B8] bg-white px-3 py-1.5 text-xs font-medium text-[#6E1F1F] hover:bg-[#FAF0F0] shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Drop Zone */}
      <section aria-labelledby="upload-dropzone-heading">
        <h2 id="upload-dropzone-heading" className="sr-only">
          File upload area
        </h2>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#1F5F5B] bg-[#EBF4F3]'
              : 'border-[#E3E5E8] bg-white hover:border-[#BFD9D6]'
          }`}
        >
          <Upload className="mx-auto h-7 w-7 text-[#1F5F5B]" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-[#1A1F2B]">
            Drag and drop files here, or choose from your device
          </p>
          <p className="mt-1 text-sm text-[#4A5260]">
            Accepted formats: CSV (.csv), Calendar (.ics), Markdown (.md), Plain text (.txt), JSON (.json). Max 5 MB per file.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".csv,.ics,.md,.markdown,.txt,.json"
              onChange={(e) => void handleFiles(e.target.files)}
              className="sr-only"
              id="file-upload-input"
            />
            <label
              htmlFor="file-upload-input"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
            >
              Choose files
            </label>

            {files.length === 0 && (
              <button
                type="button"
                onClick={onTrySample}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white px-5 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
              >
                Load sample year instead
              </button>
            )}
          </div>
        </div>

        {uploadSuccess && (
          <p
            role="status"
            className="mt-3 rounded-md border border-[#BFD9D6] bg-[#EBF4F3] px-4 py-2.5 text-sm text-[#1F5F5B]"
          >
            {uploadSuccess}
          </p>
        )}

        {uploadErrors.length > 0 && (
          <div
            role="alert"
            className="mt-3 space-y-1.5 rounded-md border border-[#D9B8B8] bg-[#FAF0F0] p-4 text-sm text-[#6E1F1F]"
          >
            <p className="font-semibold">Some files could not be added:</p>
            <ul className="list-disc pl-5 space-y-1">
              {uploadErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {files.length > 0 && (
        <>
          {/* Privacy Summary + Keywords */}
          <section
            aria-labelledby="privacy-controls-heading"
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
            <div className="rounded-lg border border-[#E3E5E8] bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 id="privacy-controls-heading" className="text-base font-semibold text-[#1A1F2B]">
                  Uploaded files
                </h2>
                <span className="text-xs text-[#4A5260] tabular-nums">
                  {files.length} {files.length === 1 ? 'file' : 'files'} · {entries.length} entries
                </span>
              </div>

              <ul className="mt-4 divide-y divide-[#E3E5E8]">
                {files.map((file) => (
                  <li
                    key={file.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-[#4A5260]" aria-hidden="true" />
                        <span className="truncate text-sm font-medium text-[#1A1F2B]">
                          {file.name}
                        </span>
                        {file.isPrivate && <PrivateBadge />}
                      </div>
                      <p className="mt-0.5 text-xs text-[#4A5260] tabular-nums">
                        {file.entryCount} rows · {file.dateRange}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFilePrivate(file.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E3E5E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {file.isPrivate ? (
                          <>
                            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Make public</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Mark private</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFile(file.id)}
                        aria-label={`Remove ${file.name}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white text-[#4A5260] hover:bg-[#FAF0F0] hover:text-[#6E1F1F] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#E3E5E8] bg-white p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#1A1F2B]">
                    Private keywords and themes
                  </h2>
                  <PrivateBadge
                    label={`${privateStats.totalExcludedEntries} private ${privateStats.totalExcludedEntries === 1 ? 'entry' : 'entries'}`}
                  />
                </div>
                <p className="mt-1.5 text-sm text-[#4A5260]">
                  Any entry matching a keyword below is automatically withheld from the shareable story and exports—and re-checked on the server before download.
                </p>

                <form onSubmit={handleKeywordSubmit} className="mt-4 flex gap-2">
                  <label htmlFor="private-keyword-input" className="sr-only">
                    Add private keyword or theme
                  </label>
                  <input
                    id="private-keyword-input"
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="e.g. medical, salary, therapy"
                    className="min-h-[44px] flex-1 rounded-md border border-[#E3E5E8] bg-white px-3 text-sm text-[#1A1F2B] placeholder:text-[#6B7280] focus:border-[#1F5F5B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#1F5F5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </form>

                {privateKeywords.length === 0 ? (
                  <p className="mt-3 text-xs text-[#4A5260]">
                    No private keywords added yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {privateKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#D5D9DE] bg-[#EEF0F2] px-2.5 py-1 text-xs font-medium text-[#1A1F2B]"
                      >
                        <Lock className="h-3 w-3 text-[#4A5260]" aria-hidden="true" />
                        <span>{kw}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveKeyword(kw)}
                          aria-label={`Remove private keyword ${kw}`}
                          className="ml-0.5 rounded p-0.5 text-[#4A5260] hover:bg-white hover:text-[#1A1F2B] cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#E3E5E8] pt-3 text-xs text-[#4A5260] tabular-nums">
                Summary: {privateStats.privateFileCount} private files ·{' '}
                {privateStats.privateEntryCount} individually marked rows ·{' '}
                {privateStats.keywordMatchCount} matched by keywords.
              </div>
            </div>
          </section>

          {/* Parsed Entry Preview Table */}
          <section
            aria-labelledby="parsed-preview-heading"
            className="rounded-lg border border-[#E3E5E8] bg-white p-6"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 id="parsed-preview-heading" className="text-base font-semibold text-[#1A1F2B]">
                  Parsed entries preview
                </h2>
                <p className="text-xs text-[#4A5260] tabular-nums">
                  Showing {filteredEntries.length} of {entries.length} entries. Toggle privacy per row as needed.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-0.5">
                  {(['all', 'public', 'private'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPreviewFilter(tab)}
                      className={`min-h-[36px] rounded px-3 text-xs font-medium capitalize transition-colors cursor-pointer ${
                        previewFilter === tab
                          ? 'bg-white text-[#1A1F2B] shadow-xs'
                          : 'text-[#4A5260] hover:text-[#1A1F2B]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <label htmlFor="file-filter-select" className="sr-only">
                  Filter by file
                </label>
                <select
                  id="file-filter-select"
                  value={selectedFileId}
                  onChange={(e) => setSelectedFileId(e.target.value)}
                  className="min-h-[40px] rounded-md border border-[#E3E5E8] bg-white px-3 text-xs text-[#1A1F2B]"
                >
                  <option value="all">All files</option>
                  {files.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="entry-search-input" className="sr-only">
                  Search entries
                </label>
                <input
                  id="entry-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search entries"
                  className="min-h-[40px] w-44 rounded-md border border-[#E3E5E8] bg-white px-3 text-xs text-[#1A1F2B] placeholder:text-[#6B7280]"
                />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E3E5E8] text-xs font-medium text-[#4A5260]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Entry</th>
                    <th className="py-2.5 pr-4">Source</th>
                    <th className="py-2.5 pr-4 text-right">Amount</th>
                    <th className="py-2.5 text-right">Privacy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E5E8]">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-[#4A5260]">
                        No entries match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => {
                      const privacy = isEntryEffectivelyPrivate(entry, files, privateKeywords);
                      return (
                        <tr key={entry.id} className="hover:bg-[#FAFAF8]">
                          <td className="py-3 pr-4 align-top text-xs text-[#4A5260] tabular-nums whitespace-nowrap">
                            {entry.date}
                          </td>
                          <td className="py-3 pr-4 align-top">
                            <p className="font-medium text-[#1A1F2B]">{entry.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#4A5260]">
                              {entry.content}
                            </p>
                          </td>
                          <td className="py-3 pr-4 align-top text-xs text-[#4A5260] whitespace-nowrap">
                            {entry.source}
                          </td>
                          <td className="py-3 pr-4 align-top text-right text-xs text-[#1A1F2B] tabular-nums whitespace-nowrap">
                            {typeof entry.amount === 'number'
                              ? `$${entry.amount.toFixed(2)}`
                              : '—'}
                          </td>
                          <td className="py-3 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {privacy.isPrivate && (
                                <PrivateBadge
                                  label={
                                    privacy.reason === 'keyword'
                                      ? `Private (${privacy.matchedKeywords[0]})`
                                      : privacy.reason === 'file'
                                        ? 'Private file'
                                        : 'Private'
                                  }
                                />
                              )}
                              {privacy.reason !== 'file' && (
                                <button
                                  type="button"
                                  onClick={() => onToggleEntryPrivate(entry.id)}
                                  className="min-h-[36px] rounded-md border border-[#E3E5E8] bg-white px-2.5 py-1 text-xs font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                                >
                                  {entry.isPrivate ? 'Unmark' : 'Mark private'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
