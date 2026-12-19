import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ConfidenceLevel } from '../../shared/types.ts';
import { ConfidenceBadge } from './Badges.tsx';

export function ChallengeDialog({
  open,
  claim,
  confidence,
  isSubmitting,
  error,
  onClose,
  onCancelRequest,
  onSubmit,
}: {
  open: boolean;
  claim: string;
  confidence: ConfidenceLevel;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onCancelRequest: () => void;
  onSubmit: (challengeText: string) => void;
}) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setText('');
      window.setTimeout(() => textareaRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    onSubmit(text.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1F2B]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-dialog-title"
    >
      <div className="w-full max-w-xl rounded-lg border border-[#E3E5E8] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="challenge-dialog-title" className="text-lg font-semibold text-[#1A1F2B]">
              Challenge this conclusion
            </h2>
            <p className="mt-1 text-sm text-[#4A5260]">
              State what feels inaccurate, overstated, or missing. The analyst will re-check the evidence and either revise or defend the claim.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close challenge dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#4A5260] hover:bg-[#EEF0F2] hover:text-[#1A1F2B] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-4">
          <div className="mb-2">
            <ConfidenceBadge level={confidence} showTooltip={false} />
          </div>
          <p className="text-sm text-[#1A1F2B]">{claim}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="challenge-reason" className="block text-sm font-medium text-[#1A1F2B]">
              Your disagreement or missing context
            </label>
            <textarea
              ref={textareaRef}
              id="challenge-reason"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={isSubmitting}
              placeholder="For example: That month had a family obligation that is not in my calendar, so attributing fatigue solely to work load overstates the evidence."
              className="mt-1.5 w-full rounded-md border border-[#E3E5E8] bg-white p-3 text-base text-[#1A1F2B] placeholder:text-[#6B7280] focus:border-[#1F5F5B] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-md border border-[#D9B8B8] bg-[#FAF0F0] p-3 text-sm text-[#6E1F1F]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            {isSubmitting ? (
              <>
                <span className="text-sm text-[#4A5260]" role="status">
                  Re-checking evidence against your note...
                </span>
                <button
                  type="button"
                  onClick={onCancelRequest}
                  className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                >
                  Cancel request
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={text.trim().length < 3}
                  className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] disabled:opacity-50 cursor-pointer"
                >
                  Re-check evidence
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
