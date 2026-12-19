import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { requestStoryPrivacyCheck } from '../lib/api.ts';
import type {
  ParsedEntry,
  StoryResult,
  StoryTone,
  UploadedFileRecord,
} from '../shared/types.ts';

function formatStoryMarkdown(story: StoryResult): string {
  const lines: string[] = [
    `# ${story.headline}`,
    '',
    `Tone: ${story.tone}`,
    '',
  ];
  for (const card of story.cards) {
    lines.push(`## ${card.order}. ${card.kicker}: ${card.title}`);
    lines.push('');
    lines.push(card.body);
    if (card.statLabel && card.statValue) {
      lines.push('');
      lines.push(`- ${card.statLabel}: ${card.statValue}`);
    }
    lines.push('');
  }
  lines.push('---');
  lines.push(
    `Privacy check completed. ${story.privacyAudit.privateFileCount} private files, ${story.privacyAudit.privateEntryCount} marked private entries, and ${story.privacyAudit.keywordMatchCount} keyword-matched items were excluded.`,
  );
  return lines.join('\n');
}

export function ShareScreen({
  entries,
  files,
  privateKeywords,
  story,
  isGenerating,
  storyError,
  onGenerateStory,
  onCancelStory,
  onStoryAudited,
  onGoToUpload,
}: {
  entries: ParsedEntry[];
  files: UploadedFileRecord[];
  privateKeywords: string[];
  story: StoryResult | null;
  isGenerating: boolean;
  storyError: string | null;
  onGenerateStory: (tone: StoryTone) => void;
  onCancelStory: () => void;
  onStoryAudited: (updated: StoryResult) => void;
  onGoToUpload: () => void;
}) {
  const [selectedTone, setSelectedTone] = useState<StoryTone>(story?.tone ?? 'reflective');
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(0);
  }, [story?.generatedAt]);

  useEffect(() => {
    if (!story) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => Math.min(story.cards.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [story]);

  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">No data to build a story</h1>
        <p className="text-sm text-[#4A5260] max-w-md mx-auto">
          Upload your files or load the sample year before creating a shareable story.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  const verifyBeforeExport = async (): Promise<StoryResult | null> => {
    if (!story) return null;
    setExportError(null);
    try {
      const checked = await requestStoryPrivacyCheck({
        headline: story.headline,
        cards: story.cards,
        entries,
        files,
        privateKeywords,
      });
      const updated: StoryResult = {
        ...story,
        headline: checked.headline,
        cards: checked.cards,
        privacyAudit: checked.audit,
      };
      onStoryAudited(updated);
      if (!checked.audit.serverCheckPassed) {
        setExportError(
          'A private keyword or file reference was detected during verification. Review your private keyword settings and regenerate.',
        );
        return null;
      }
      return updated;
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Could not run server privacy check.',
      );
      return null;
    }
  };

  const handleCopyText = async () => {
    const clean = await verifyBeforeExport();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(formatStoryMarkdown(clean));
      setCopied(true);
      setExportStatus('Privacy check passed. Story copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setExportError('Clipboard access was blocked by the browser. Use Markdown export instead.');
    }
  };

  const handleDownloadMarkdown = async () => {
    const clean = await verifyBeforeExport();
    if (!clean) return;
    const blob = new Blob([formatStoryMarkdown(clean)], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `year-in-review-${clean.tone}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportStatus('Privacy check passed. Markdown file downloaded.');
  };

  const handleExportPdf = async () => {
    const clean = await verifyBeforeExport();
    if (!clean) return;
    setExportStatus('Privacy check passed. Opening print view to save as PDF.');
    window.setTimeout(() => window.print(), 150);
  };

  const activeCard = story?.cards[activeIndex];

  return (
    <div className="space-y-8">
      <div className="no-print flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A1F2B]">
            Share Your Story
          </h1>
          <p className="mt-1 text-base text-[#4A5260] reading-width">
            Generate a swipeable summary that automatically excludes every file, row, and keyword marked private—verified again on the server before export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Story tone"
            className="flex items-center rounded-md border border-[#E3E5E8] bg-white p-1"
          >
            {(['reflective', 'professional', 'upbeat'] as const).map((tone) => (
              <button
                key={tone}
                type="button"
                onClick={() => setSelectedTone(tone)}
                className={`min-h-[38px] rounded px-3 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  selectedTone === tone
                    ? 'bg-[#EBF4F3] text-[#1F5F5B]'
                    : 'text-[#4A5260] hover:text-[#1A1F2B]'
                }`}
              >
                {tone}
              </button>
            ))}
          </div>

          {isGenerating ? (
            <button
              type="button"
              onClick={onCancelStory}
              className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onGenerateStory(selectedTone)}
              className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap cursor-pointer"
            >
              {story ? 'Regenerate story' : 'Generate story'}
            </button>
          )}
        </div>
      </div>

      {isGenerating && (
        <div
          role="status"
          aria-live="polite"
          className="no-print rounded-lg border border-[#BFD9D6] bg-[#EBF4F3] p-4 text-sm font-medium text-[#1F5F5B]"
        >
          Building your {selectedTone} story using non-private entries only and running the privacy check...
        </div>
      )}

      {(storyError || exportError) && (
        <div
          role="alert"
          className="no-print flex items-start gap-2 rounded-lg border border-[#D9B8B8] bg-[#FAF0F0] p-4 text-sm text-[#6E1F1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{storyError ?? exportError}</span>
        </div>
      )}

      {exportStatus && !exportError && (
        <p
          role="status"
          className="no-print rounded-md border border-[#BFD9D6] bg-[#EBF4F3] px-4 py-2.5 text-sm text-[#1F5F5B]"
        >
          {exportStatus}
        </p>
      )}

      {!story && !isGenerating && (
        <div className="no-print rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#1A1F2B]">
            Ready to generate your year-in-review story
          </h2>
          <p className="text-sm text-[#4A5260] max-w-md mx-auto">
            Choose Reflective, Professional, or Upbeat above, then generate a swipeable card deck with a full privacy audit.
          </p>
          <button
            type="button"
            onClick={() => onGenerateStory(selectedTone)}
            className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
          >
            Generate {selectedTone} story
          </button>
        </div>
      )}

      {story && activeCard && (
        <>
          <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* Swipeable Story Deck */}
            <section
              aria-label="Shareable story preview"
              className="rounded-lg border border-[#E3E5E8] bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-medium text-[#4A5260]">{story.headline}</p>

                <div
                  tabIndex={0}
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null) return;
                    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                    touchStartX.current = null;
                    if (delta < -40) {
                      setActiveIndex((prev) => Math.min(story.cards.length - 1, prev + 1));
                    } else if (delta > 40) {
                      setActiveIndex((prev) => Math.max(0, prev - 1));
                    }
                  }}
                  aria-live="polite"
                  className="mt-4 min-h-[290px] rounded-lg border border-[#E3E5E8] bg-[#FAFAF8] p-6 sm:p-8 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#4A5260]">
                      <span className="font-medium text-[#1F5F5B]">{activeCard.kicker}</span>
                      <span className="tabular-nums">
                        Card {activeIndex + 1} of {story.cards.length}
                      </span>
                    </div>

                    <h2 className="mt-4 text-2xl font-semibold leading-snug text-[#1A1F2B]">
                      {activeCard.title}
                    </h2>
                    <p className="mt-3 text-base leading-relaxed text-[#4A5260] reading-width">
                      {activeCard.body}
                    </p>
                  </div>

                  {activeCard.statLabel && activeCard.statValue && (
                    <div className="mt-6 border-t border-[#E3E5E8] pt-4">
                      <p className="text-xs text-[#4A5260]">{activeCard.statLabel}</p>
                      <p className="mt-0.5 text-xl font-semibold text-[#1A1F2B] tabular-nums">
                        {activeCard.statValue}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                    aria-label="Previous card"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#E3E5E8] bg-white px-3.5 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex === story.cards.length - 1}
                    onClick={() =>
                      setActiveIndex((prev) => Math.min(story.cards.length - 1, prev + 1))
                    }
                    aria-label="Next card"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#E3E5E8] bg-white px-3.5 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5" aria-label="Card jump controls">
                  {story.cards.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Go to card ${idx + 1}: ${c.kicker}`}
                      aria-current={idx === activeIndex ? 'true' : undefined}
                      className={`h-3 w-3 rounded-full transition-colors cursor-pointer ${
                        idx === activeIndex ? 'bg-[#1F5F5B]' : 'bg-[#D5D9DE] hover:bg-[#9BB6B4]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Export Actions */}
              <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#E3E5E8] pt-5">
                <button
                  type="button"
                  onClick={() => void handleExportPdf()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1F5F5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadMarkdown()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Export Markdown</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-[#1F5F5B]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy text'}</span>
                </button>
              </div>
            </section>

            {/* Privacy Check Sidebar */}
            <aside
              aria-labelledby="privacy-check-heading"
              className="rounded-lg border border-[#E3E5E8] bg-white p-6 space-y-4 h-fit"
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#1F5F5B]"
                  aria-hidden="true"
                />
                <div>
                  <h2 id="privacy-check-heading" className="text-base font-semibold text-[#1A1F2B]">
                    Privacy check
                  </h2>
                  <p className="text-xs text-[#4A5260]">
                    {story.privacyAudit.serverCheckPassed
                      ? 'Verified on server: no private items found in this story.'
                      : 'Review required: a private reference matched.'}
                  </p>
                </div>
              </div>

              <dl className="space-y-2.5 border-t border-[#E3E5E8] pt-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4A5260]">Private files excluded</dt>
                  <dd className="font-semibold text-[#1A1F2B] tabular-nums">
                    {story.privacyAudit.privateFileCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4A5260]">Private entries excluded</dt>
                  <dd className="font-semibold text-[#1A1F2B] tabular-nums">
                    {story.privacyAudit.privateEntryCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#4A5260]">Keyword matches excluded</dt>
                  <dd className="font-semibold text-[#1A1F2B] tabular-nums">
                    {story.privacyAudit.keywordMatchCount}
                  </dd>
                </div>
              </dl>

              {story.privacyAudit.privateFileNames.length > 0 && (
                <div className="border-t border-[#E3E5E8] pt-3">
                  <p className="text-xs font-medium text-[#4A5260]">Excluded files</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#1A1F2B]">
                    {story.privacyAudit.privateFileNames.map((fn) => (
                      <li key={fn} className="flex items-center gap-1.5">
                        <Lock className="h-3 w-3 text-[#4A5260]" aria-hidden="true" />
                        <span className="truncate">{fn}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {story.privacyAudit.activeKeywords.length > 0 && (
                <div className="border-t border-[#E3E5E8] pt-3">
                  <p className="text-xs font-medium text-[#4A5260]">Filtered keywords</p>
                  <p className="mt-1 text-xs text-[#1A1F2B] leading-relaxed">
                    {story.privacyAudit.activeKeywords.join(', ')}
                  </p>
                </div>
              )}

              {story.privacyAudit.redactedItems.length > 0 && (
                <div className="border-t border-[#E3E5E8] pt-3">
                  <p className="text-xs font-medium text-[#8A5A00]">
                    Scrubbed during server re-check
                  </p>
                  <ul className="mt-1 space-y-1 text-xs text-[#4A5260] list-disc pl-4">
                    {story.privacyAudit.redactedItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>

          {/* Clean Print View for PDF Export */}
          <div className="print-only space-y-6">
            <header className="border-b border-[#E3E5E8] pb-4">
              <p className="text-xs text-[#4A5260] capitalize">
                Year in Review · {story.tone} summary
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-[#1A1F2B]">
                {story.headline}
              </h1>
            </header>
            {story.cards.map((card) => (
              <section
                key={card.id}
                className="print-break-inside-avoid border-b border-[#E3E5E8] pb-5"
              >
                <p className="text-xs font-medium text-[#1F5F5B]">
                  {card.order}. {card.kicker}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#1A1F2B]">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5260]">
                  {card.body}
                </p>
                {card.statLabel && card.statValue && (
                  <p className="mt-2 text-xs font-medium text-[#1A1F2B] tabular-nums">
                    {card.statLabel}: {card.statValue}
                  </p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
