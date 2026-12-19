import { CheckCircle2, HelpCircle, Info, Lock, Scale } from 'lucide-react';
import { useState } from 'react';
import type { ConfidenceLevel, InsightCategory } from '../../shared/types.ts';

const CONFIDENCE_COPY: Record<
  ConfidenceLevel,
  { label: string; bg: string; text: string; border: string; explanation: string }
> = {
  strong: {
    label: 'Strong evidence',
    bg: 'bg-[#EBF4F3]',
    text: 'text-[#1F5F5B]',
    border: 'border-[#BFD9D6]',
    explanation:
      'Supported by multiple independent records across different dates or files.',
  },
  moderate: {
    label: 'Moderate evidence',
    bg: 'bg-[#FFF4DC]',
    text: 'text-[#8A5A00]',
    border: 'border-[#EAD2A1]',
    explanation:
      'Supported by a few relevant entries, though other explanations or missing context remain.',
  },
  thin: {
    label: 'Thin evidence',
    bg: 'bg-[#EEF0F2]',
    text: 'text-[#4A5260]',
    border: 'border-[#D5D9DE]',
    explanation:
      'Based on sparse or ambiguous data. Treat this as a tentative signal, not a settled conclusion.',
  },
};

export function ConfidenceBadge({
  level,
  showTooltip = true,
}: {
  level: ConfidenceLevel;
  showTooltip?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const meta = CONFIDENCE_COPY[level];

  const Icon =
    level === 'strong'
      ? CheckCircle2
      : level === 'moderate'
        ? Scale
        : Info;

  return (
    <span className="relative inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${meta.bg} ${meta.text} ${meta.border}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
      {showTooltip && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onBlur={() => setOpen(false)}
          aria-label={`What ${meta.label} means`}
          aria-expanded={open}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#4A5260] hover:bg-[#EEF0F2] hover:text-[#1A1F2B] cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1.5 w-64 rounded-md border border-[#E3E5E8] bg-white p-3 text-xs leading-relaxed text-[#1A1F2B] shadow-md"
        >
          <span className="block font-semibold mb-0.5">{meta.label}</span>
          {meta.explanation}
        </span>
      )}
    </span>
  );
}

export function PrivateBadge({ label = 'Private' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#D5D9DE] bg-[#EEF0F2] px-2 py-0.5 text-xs font-medium text-[#1A1F2B] whitespace-nowrap shrink-0">
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function formatInsightType(type: InsightCategory): string {
  if (type === 'pattern') return 'Pattern';
  if (type === 'turning_point') return 'Turning point';
  return 'Blind spot';
}
