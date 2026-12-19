import { ArrowRight, FileUp, Lock, PlayCircle } from 'lucide-react';

export function WelcomeScreen({
  isLoadingSample,
  onUploadClick,
  onTrySample,
}: {
  isLoadingSample: boolean;
  onUploadClick: () => void;
  onTrySample: () => void;
}) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:py-20">
      <section className="max-w-2xl">
        <p className="text-sm font-medium text-[#1F5F5B]">
          Evidence-based annual reflection
        </p>
        <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1F2B] leading-[1.2]">
          Turn raw notes, calendars, and logs from your year into an honest review
        </h1>
        <p className="mt-5 text-base sm:text-lg text-[#4A5260] leading-relaxed reading-width">
          Upload your own material to surface recurring patterns, turning points, and blind spots backed by exact citations—then challenge any conclusion, plan next year, and share a privacy-checked summary.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={onUploadClick}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#1F5F5B] px-6 py-3 text-base font-medium text-white hover:bg-[#174A47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload my data</span>
          </button>

          <button
            type="button"
            onClick={onTrySample}
            disabled={isLoadingSample}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-6 py-3 text-base font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlayCircle className="h-4 w-4 shrink-0 text-[#1F5F5B]" aria-hidden="true" />
            <span>{isLoadingSample ? 'Loading sample year...' : 'Try with a sample year'}</span>
          </button>
        </div>

        <p className="mt-5 flex items-start gap-2 text-sm text-[#4A5260]">
          <Lock className="mt-1 h-4 w-4 shrink-0 text-[#4A5260]" aria-hidden="true" />
          <span>
            Privacy note: your data is processed only to produce this analysis and stored locally in your browser. Items you mark private are excluded from shareable stories and exports.
          </span>
        </p>
      </section>

      <section
        aria-labelledby="how-it-works-heading"
        className="mt-16 border-t border-[#E3E5E8] pt-10"
      >
        <h2 id="how-it-works-heading" className="text-lg font-semibold text-[#1A1F2B]">
          How it works
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-lg border border-[#E3E5E8] bg-white p-6">
            <p className="text-sm font-medium text-[#1F5F5B] tabular-nums">01</p>
            <h3 className="mt-2 text-base font-semibold text-[#1A1F2B]">Upload</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5260]">
              Bring CSV logs, calendar exports (.ics), Markdown or text notes, and JSON records. Mark files, individual rows, or sensitive themes private before generating anything shareable.
            </p>
          </div>

          <div className="rounded-lg border border-[#E3E5E8] bg-white p-6">
            <p className="text-sm font-medium text-[#1F5F5B] tabular-nums">02</p>
            <h3 className="mt-2 text-base font-semibold text-[#1A1F2B]">Review</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5260]">
              Inspect monthly energy and load trends alongside cited insights. Every claim includes a confidence level and exact source excerpts—and you can challenge any conclusion directly.
            </p>
          </div>

          <div className="rounded-lg border border-[#E3E5E8] bg-white p-6">
            <p className="text-sm font-medium text-[#1F5F5B] tabular-nums">03</p>
            <h3 className="mt-2 text-base font-semibold text-[#1A1F2B]">Plan</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5260]">
              Convert findings into three to five realistic goals linked back to evidence, check for overload conflicts, and export a privacy-checked story as PDF or Markdown.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-10 rounded-lg border border-[#E3E5E8] bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-base font-semibold text-[#1A1F2B]">
            Explore with a realistic 12-month sample
          </h2>
          <p className="mt-1 text-sm text-[#4A5260]">
            Loads journal entries, calendar events, and an expense CSV spanning January through December—with busy crunch months, a low-energy dip, a turning point, and pre-marked private notes.
          </p>
        </div>
        <button
          type="button"
          onClick={onTrySample}
          disabled={isLoadingSample}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#1F5F5B] hover:text-[#174A47] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Load sample year</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
