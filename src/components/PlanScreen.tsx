import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { AnalysisResult, PlanGoal } from '../shared/types.ts';

function computeLocalConflict(goal: PlanGoal, analysis: AnalysisResult | null): string | null {
  if (!analysis || !goal.targetMonths) return goal.conflictWarning ?? null;
  const overloaded = analysis.monthlyMetrics.filter((m) => m.load >= 8);
  const targetLower = goal.targetMonths.toLowerCase();
  const hit = overloaded.find((m) => {
    const monthName = m.label.split(' ')[0].toLowerCase();
    return targetLower.includes(monthName);
  });
  if (hit && /daily|twice a week|every day|add|extra|launch|sprint/i.test(`${goal.title} ${goal.cadence}`)) {
    return `Heads up: ${hit.label} was previously overloaded (load ${hit.load}/10). Consider lightening this cadence during ${hit.label.split(' ')[0]}.`;
  }
  return goal.conflictWarning ?? null;
}

export function PlanScreen({
  analysis,
  goals,
  isGenerating,
  planError,
  onGeneratePlan,
  onCancelPlan,
  onUpdateGoals,
  onJumpToInsight,
  onGoToShare,
  onGoToUpload,
}: {
  analysis: AnalysisResult | null;
  goals: PlanGoal[];
  isGenerating: boolean;
  planError: string | null;
  onGeneratePlan: (ambition: 'balanced' | 'less' | 'more') => void;
  onCancelPlan: () => void;
  onUpdateGoals: (nextGoals: PlanGoal[]) => void;
  onJumpToInsight: (insightId: string) => void;
  onGoToShare: () => void;
  onGoToUpload: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlanGoal | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  if (!analysis) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">Analyze your year first</h1>
        <p className="text-sm text-[#4A5260] max-w-md mx-auto">
          Next-year goals link directly back to insights from your analysis. Upload data and run the review first.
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

  const moveGoal = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= goals.length) return;
    const copy = [...goals];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    onUpdateGoals(copy);
  };

  const deleteGoal = (id: string) => {
    onUpdateGoals(goals.filter((g) => g.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setDraft(null);
    }
  };

  const startEdit = (goal: PlanGoal) => {
    setIsAdding(false);
    setEditingId(goal.id);
    setDraft({ ...goal });
  };

  const startAdd = () => {
    const firstInsight = analysis.insights[0];
    setEditingId('__new__');
    setIsAdding(true);
    setDraft({
      id: `goal-custom-${Date.now().toString(36)}`,
      title: '',
      linkedInsightId: firstInsight?.id ?? 'general',
      linkedInsightClaim: firstInsight?.claim ?? 'Custom goal added to plan.',
      firstStep: '',
      cadence: '',
      riskWatchOut: '',
      measureOfProgress: '',
      targetMonths: 'Ongoing',
      conflictWarning: null,
    });
  };

  const saveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.title.trim()) return;
    const checked: PlanGoal = {
      ...draft,
      conflictWarning: computeLocalConflict(draft, analysis),
    };
    if (isAdding) {
      onUpdateGoals([...goals, checked]);
    } else {
      onUpdateGoals(goals.map((g) => (g.id === checked.id ? checked : g)));
    }
    setEditingId(null);
    setDraft(null);
    setIsAdding(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A1F2B]">
            Next-Year Plan
          </h1>
          <p className="mt-1 text-base text-[#4A5260] reading-width">
            Three to five realistic goals tied directly to insights from your year. Edit, reorder, remove, or ask the analyst to adjust ambition.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isGenerating ? (
            <button
              type="button"
              onClick={onCancelPlan}
              className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Cancel request
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onGeneratePlan('less')}
                className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-3.5 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap cursor-pointer"
              >
                Less ambitious
              </button>
              <button
                type="button"
                onClick={() => onGeneratePlan('more')}
                className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-3.5 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap cursor-pointer"
              >
                More ambitious
              </button>
              <button
                type="button"
                onClick={() => onGeneratePlan('balanced')}
                className="min-h-[44px] rounded-md bg-[#1F5F5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap cursor-pointer"
              >
                {goals.length === 0 ? 'Generate plan' : 'Reset balanced'}
              </button>
            </>
          )}
        </div>
      </div>

      {isGenerating && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-[#BFD9D6] bg-[#EBF4F3] p-4 flex items-center justify-between gap-3"
        >
          <p className="text-sm font-medium text-[#1F5F5B]">
            Drafting goals linked to your insights and checking for overloaded months...
          </p>
        </div>
      )}

      {planError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#D9B8B8] bg-[#FAF0F0] p-4 text-sm text-[#6E1F1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{planError}</span>
        </div>
      )}

      {goals.length === 0 && !isGenerating && !isAdding && (
        <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#1A1F2B]">No goals created yet</h2>
          <p className="text-sm text-[#4A5260] max-w-md mx-auto">
            Generate a realistic plan based on your insights, or add your own custom goal.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onGeneratePlan('balanced')}
              className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
            >
              Generate balanced plan
            </button>
            <button
              type="button"
              onClick={startAdd}
              className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Add custom goal
            </button>
          </div>
        </div>
      )}

      {/* Editor Form for Add or Edit */}
      {draft && (
        <form
          onSubmit={saveDraft}
          className="rounded-lg border border-[#1F5F5B] bg-white p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#1A1F2B]">
            {isAdding ? 'Add goal' : 'Edit goal'}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="goal-title" className="block text-sm font-medium text-[#1A1F2B]">
                Goal title
              </label>
              <input
                id="goal-title"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[#E3E5E8] px-3 text-sm text-[#1A1F2B]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="goal-insight" className="block text-sm font-medium text-[#1A1F2B]">
                Linked insight
              </label>
              <select
                id="goal-insight"
                value={draft.linkedInsightId}
                onChange={(e) => {
                  const found = analysis.insights.find((i) => i.id === e.target.value);
                  setDraft({
                    ...draft,
                    linkedInsightId: e.target.value,
                    linkedInsightClaim: found?.claim ?? draft.linkedInsightClaim,
                  });
                }}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[#E3E5E8] bg-white px-3 text-sm text-[#1A1F2B]"
              >
                {analysis.insights.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.claim.slice(0, 90)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="goal-step" className="block text-sm font-medium text-[#1A1F2B]">
                Concrete first step
              </label>
              <textarea
                id="goal-step"
                rows={2}
                value={draft.firstStep}
                onChange={(e) => setDraft({ ...draft, firstStep: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E3E5E8] p-3 text-sm text-[#1A1F2B]"
              />
            </div>

            <div>
              <label htmlFor="goal-cadence" className="block text-sm font-medium text-[#1A1F2B]">
                Cadence or time budget
              </label>
              <input
                id="goal-cadence"
                value={draft.cadence}
                onChange={(e) => setDraft({ ...draft, cadence: e.target.value })}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[#E3E5E8] px-3 text-sm text-[#1A1F2B]"
              />
            </div>

            <div>
              <label htmlFor="goal-months" className="block text-sm font-medium text-[#1A1F2B]">
                Target months
              </label>
              <input
                id="goal-months"
                value={draft.targetMonths ?? ''}
                onChange={(e) => setDraft({ ...draft, targetMonths: e.target.value })}
                placeholder="e.g. Jan to Jun, Ongoing"
                className="mt-1 min-h-[44px] w-full rounded-md border border-[#E3E5E8] px-3 text-sm text-[#1A1F2B]"
              />
            </div>

            <div>
              <label htmlFor="goal-risk" className="block text-sm font-medium text-[#1A1F2B]">
                Risk or watch-out
              </label>
              <textarea
                id="goal-risk"
                rows={2}
                value={draft.riskWatchOut}
                onChange={(e) => setDraft({ ...draft, riskWatchOut: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E3E5E8] p-3 text-sm text-[#1A1F2B]"
              />
            </div>

            <div>
              <label htmlFor="goal-measure" className="block text-sm font-medium text-[#1A1F2B]">
                How to measure progress
              </label>
              <textarea
                id="goal-measure"
                rows={2}
                value={draft.measureOfProgress}
                onChange={(e) => setDraft({ ...draft, measureOfProgress: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E3E5E8] p-3 text-sm text-[#1A1F2B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(null);
                setIsAdding(false);
              }}
              className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
            >
              Save goal
            </button>
          </div>
        </form>
      )}

      {/* Goal Cards */}
      {goals.length > 0 && (
        <div className="space-y-4">
          {goals.map((goal, idx) => {
            const conflict = computeLocalConflict(goal, analysis);
            return (
              <article
                key={goal.id}
                className="rounded-lg border border-[#E3E5E8] bg-white p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#4A5260] tabular-nums">
                      Goal {idx + 1} of {goals.length}
                      {goal.targetMonths ? ` · ${goal.targetMonths}` : ''}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[#1A1F2B]">
                      {goal.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveGoal(idx, -1)}
                      aria-label={`Move ${goal.title} up`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white text-[#4A5260] hover:bg-[#EEF0F2] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === goals.length - 1}
                      onClick={() => moveGoal(idx, 1)}
                      aria-label={`Move ${goal.title} down`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white text-[#4A5260] hover:bg-[#EEF0F2] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white text-[#4A5260] hover:bg-[#EEF0F2] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      aria-label={`Delete ${goal.title}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E3E5E8] bg-white text-[#4A5260] hover:bg-[#FAF0F0] hover:text-[#6E1F1F] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {conflict && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-[#EAD2A1] bg-[#FFF4DC] p-3 text-sm text-[#8A5A00]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">Potential conflict: </span>
                      {conflict}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onJumpToInsight(goal.linkedInsightId)}
                  className="inline-flex items-start gap-2 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] px-3 py-2 text-left text-xs text-[#1F5F5B] hover:bg-[#EBF4F3] transition-colors cursor-pointer max-w-full"
                >
                  <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">Based on insight: </span>
                    <span className="text-[#1A1F2B]">{goal.linkedInsightClaim}</span>
                  </span>
                </button>

                <dl className="grid grid-cols-1 gap-4 border-t border-[#E3E5E8] pt-4 sm:grid-cols-2 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-[#4A5260]">Concrete first step</dt>
                    <dd className="mt-1 text-[#1A1F2B] leading-relaxed">{goal.firstStep}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#4A5260]">Cadence / time budget</dt>
                    <dd className="mt-1 text-[#1A1F2B] leading-relaxed">{goal.cadence}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#4A5260]">Risk / watch-out</dt>
                    <dd className="mt-1 text-[#1A1F2B] leading-relaxed">{goal.riskWatchOut}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#4A5260]">Measure of progress</dt>
                    <dd className="mt-1 text-[#1A1F2B] leading-relaxed">{goal.measureOfProgress}</dd>
                  </div>
                </dl>
              </article>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={startAdd}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add goal</span>
            </button>

            <button
              type="button"
              onClick={onGoToShare}
              className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
            >
              Continue to Share Story
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
