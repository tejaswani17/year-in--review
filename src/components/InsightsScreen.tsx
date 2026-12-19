import { AlertTriangle, History, MessageSquareWarning } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AnalysisResult,
  InsightCategory,
  InsightItem,
} from '../shared/types.ts';
import { ConfidenceBadge, formatInsightType } from './ui/Badges.tsx';
import { EvidenceList } from './ui/EvidenceList.tsx';

export function InsightsScreen({
  analysis,
  highlightedInsightId,
  onChallengeInsight,
  onGoToPlan,
  onGoToUpload,
  onRunAnalysis,
}: {
  analysis: AnalysisResult | null;
  highlightedInsightId: string | null;
  onChallengeInsight: (insight: InsightItem) => void;
  onGoToPlan: () => void;
  onGoToUpload: () => void;
  onRunAnalysis: () => void;
}) {
  const [filter, setFilter] = useState<'all' | InsightCategory>('all');
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!highlightedInsightId) return;
    setFilter('all');
    const el = document.getElementById(`insight-card-${highlightedInsightId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedInsightId]);

  if (!analysis) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">No insights yet</h1>
        <p className="text-sm text-[#4A5260] max-w-md mx-auto">
          Upload your files and run the analysis to surface patterns, turning points, and blind spots backed by citations.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onGoToUpload}
            className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
          >
            Go to Upload
          </button>
          <button
            type="button"
            onClick={onRunAnalysis}
            className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
          >
            Run analysis
          </button>
        </div>
      </div>
    );
  }

  const insights = analysis.insights;
  const filtered =
    filter === 'all' ? insights : insights.filter((i) => i.type === filter);

  const counts = {
    all: insights.length,
    pattern: insights.filter((i) => i.type === 'pattern').length,
    turning_point: insights.filter((i) => i.type === 'turning_point').length,
    blind_spot: insights.filter((i) => i.type === 'blind_spot').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A1F2B]">
            Insights
          </h1>
          <p className="mt-1 text-base text-[#4A5260] reading-width">
            Patterns, turning points, and blind spots drawn strictly from your records. Open Evidence to inspect exact excerpts, or challenge any conclusion to re-check it.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToPlan}
          className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Build next-year plan
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter insights by category"
        className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E3E5E8] bg-white p-1.5 w-fit"
      >
        {(
          [
            { id: 'all', label: `All (${counts.all})` },
            { id: 'pattern', label: `Patterns (${counts.pattern})` },
            { id: 'turning_point', label: `Turning points (${counts.turning_point})` },
            { id: 'blind_spot', label: `Blind spots (${counts.blind_spot})` },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                active
                  ? 'bg-[#EBF4F3] text-[#1F5F5B]'
                  : 'text-[#4A5260] hover:bg-[#FAFAF8] hover:text-[#1A1F2B]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Insights List */}
      <div className="space-y-5">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-[#E3E5E8] bg-white p-8 text-center text-sm text-[#4A5260]">
            No insights found in this category.
          </div>
        ) : (
          filtered.map((insight) => {
            const isHighlighted = highlightedInsightId === insight.id;
            const revisions = insight.revisions ?? [];
            const historyOpen = Boolean(expandedHistory[insight.id]);

            return (
              <article
                key={insight.id}
                id={`insight-card-${insight.id}`}
                className={`rounded-lg border bg-white p-6 transition-colors ${
                  isHighlighted
                    ? 'border-[#1F5F5B] ring-2 ring-[#BFD9D6]'
                    : 'border-[#E3E5E8]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5260]">
                    <span className="font-semibold text-[#1A1F2B]">
                      {formatInsightType(insight.type)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{insight.date_range}</span>
                  </div>
                  <ConfidenceBadge level={insight.confidence} />
                </div>

                <h2 className="mt-3 text-lg font-semibold leading-snug text-[#1A1F2B] reading-width">
                  {insight.claim}
                </h2>

                <div className="mt-3 space-y-2 text-sm text-[#4A5260] reading-width">
                  <p>
                    <span className="font-medium text-[#1A1F2B]">Limits and caveat: </span>
                    {insight.caveat}
                  </p>
                  {(insight.confidence === 'thin' || insight.additional_data_needed) && (
                    <div className="flex items-start gap-2 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-3 text-sm text-[#1A1F2B]">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#4A5260]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium">
                          {insight.confidence === 'thin'
                            ? 'Evidence is thin for this observation.'
                            : 'What additional data would sharpen this insight:'}
                        </p>
                        <p className="mt-0.5 text-[#4A5260]">
                          {insight.additional_data_needed ??
                            'Adding weekly energy ratings, time estimates, or fuller journal entries around these dates would clarify whether this pattern holds.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <EvidenceList evidence={insight.evidence} />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E5E8] pt-3">
                  <button
                    type="button"
                    onClick={() => onChallengeInsight(insight)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                  >
                    <MessageSquareWarning className="h-4 w-4 shrink-0 text-[#1F5F5B]" aria-hidden="true" />
                    <span>Challenge this</span>
                  </button>

                  {revisions.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistory((prev) => ({
                          ...prev,
                          [insight.id]: !prev[insight.id],
                        }))
                      }
                      aria-expanded={historyOpen}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#1F5F5B] hover:text-[#174A47] cursor-pointer tabular-nums"
                    >
                      <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {historyOpen ? 'Hide' : 'View'} revision history ({revisions.length})
                      </span>
                    </button>
                  )}
                </div>

                {historyOpen && revisions.length > 0 && (
                  <div className="mt-3 space-y-3 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-4">
                    <h3 className="text-sm font-semibold text-[#1A1F2B]">
                      Revision history
                    </h3>
                    {revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-md border border-[#E3E5E8] bg-white p-3.5 text-sm space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5260]">
                          <span className="font-semibold text-[#1A1F2B]">
                            {rev.outcome === 'revised' ? 'Revised after challenge' : 'Defended after review'}
                          </span>
                          <span className="tabular-nums">
                            Confidence: {rev.previousConfidence} to {rev.newConfidence}
                          </span>
                        </div>
                        <p className="text-[#4A5260]">
                          <span className="font-medium text-[#1A1F2B]">Your challenge: </span>
                          {rev.challengeText}
                        </p>
                        {rev.outcome === 'revised' && (
                          <p className="text-[#4A5260]">
                            <span className="font-medium text-[#1A1F2B]">Previous wording: </span>
                            {rev.previousClaim}
                          </p>
                        )}
                        <p className="text-[#1A1F2B]">
                          <span className="font-medium">Reason: </span>
                          {rev.rationale}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
