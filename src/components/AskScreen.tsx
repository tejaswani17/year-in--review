import { AlertCircle, History, MessageSquareWarning, Send } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage, ParsedEntry } from '../shared/types.ts';
import { ConfidenceBadge } from './ui/Badges.tsx';
import { EvidenceList } from './ui/EvidenceList.tsx';

const STARTER_QUESTIONS = [
  'Which months drained me most, and why?',
  'When was my energy highest, and what helped?',
  'Where did my spending spike during stressful weeks?',
  'What actually changed between my busiest sprint in April and October?',
];

export function AskScreen({
  entries,
  messages,
  isAsking,
  askError,
  onAsk,
  onCancelAsk,
  onChallengeMessage,
  onGoToUpload,
}: {
  entries: ParsedEntry[];
  messages: ChatMessage[];
  isAsking: boolean;
  askError: string | null;
  onAsk: (question: string) => void;
  onCancelAsk: () => void;
  onChallengeMessage: (message: ChatMessage) => void;
  onGoToUpload: () => void;
}) {
  const [input, setInput] = useState('');
  const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});

  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">Upload data to start asking questions</h1>
        <p className="text-sm text-[#4A5260] max-w-md mx-auto">
          Answers always cite your uploaded files and dates. Load the sample year or upload your own files first.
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isAsking) return;
    onAsk(q);
    setInput('');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A1F2B]">
          Ask & Challenge
        </h1>
        <p className="mt-1 text-base text-[#4A5260] reading-width">
          Ask specific questions about your year. Every answer cites source entries and confidence level—and can be challenged if you disagree or have context that was not logged.
        </p>
      </div>

      {/* Starter Questions */}
      <section aria-labelledby="starter-questions-heading">
        <h2 id="starter-questions-heading" className="text-xs font-medium text-[#4A5260]">
          Suggested starter questions
        </h2>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {STARTER_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              disabled={isAsking}
              onClick={() => onAsk(question)}
              className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2.5 text-left text-sm text-[#1A1F2B] hover:border-[#BFD9D6] hover:bg-[#EBF4F3] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {question}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Thread */}
      <section aria-label="Conversation history" className="space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-lg border border-[#E3E5E8] bg-white p-8 text-center text-sm text-[#4A5260]">
            Select a starter question above or ask your own below.
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-xl rounded-lg bg-[#1F5F5B] px-4 py-3 text-sm text-white">
                    <p className="sr-only">You asked:</p>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>
                </div>
              );
            }

            const revisions = msg.revisions ?? [];
            const historyExpanded = Boolean(openHistory[msg.id]);

            return (
              <article
                key={msg.id}
                className="rounded-lg border border-[#E3E5E8] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A5260]">
                    Analyst answer
                  </span>
                  {msg.confidence && <ConfidenceBadge level={msg.confidence} />}
                </div>

                <p className="text-base leading-relaxed text-[#1A1F2B] reading-width">
                  {msg.text}
                </p>

                {msg.caveat && (
                  <p className="text-sm text-[#4A5260] reading-width">
                    <span className="font-medium text-[#1A1F2B]">Caveat: </span>
                    {msg.caveat}
                  </p>
                )}

                <EvidenceList evidence={msg.evidence ?? []} />

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E5E8] pt-3">
                  <button
                    type="button"
                    onClick={() => onChallengeMessage(msg)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
                  >
                    <MessageSquareWarning className="h-4 w-4 text-[#1F5F5B]" aria-hidden="true" />
                    <span>Challenge this</span>
                  </button>

                  {revisions.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenHistory((prev) => ({
                          ...prev,
                          [msg.id]: !prev[msg.id],
                        }))
                      }
                      aria-expanded={historyExpanded}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#1F5F5B] hover:text-[#174A47] cursor-pointer tabular-nums"
                    >
                      <History className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {historyExpanded ? 'Hide' : 'View'} revisions ({revisions.length})
                      </span>
                    </button>
                  )}
                </div>

                {historyExpanded && revisions.length > 0 && (
                  <div className="space-y-2.5 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-4">
                    <h3 className="text-sm font-semibold text-[#1A1F2B]">
                      Revision history
                    </h3>
                    {revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-md border border-[#E3E5E8] bg-white p-3 text-sm space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5260]">
                          <span className="font-semibold text-[#1A1F2B]">
                            {rev.outcome === 'revised' ? 'Revised' : 'Defended'}
                          </span>
                          <span className="tabular-nums">
                            {rev.previousConfidence} to {rev.newConfidence}
                          </span>
                        </div>
                        <p className="text-[#4A5260]">
                          <span className="font-medium text-[#1A1F2B]">Challenge: </span>
                          {rev.challengeText}
                        </p>
                        {rev.outcome === 'revised' && (
                          <p className="text-[#4A5260]">
                            <span className="font-medium text-[#1A1F2B]">Prior answer: </span>
                            {rev.previousClaim}
                          </p>
                        )}
                        <p className="text-[#1A1F2B]">
                          <span className="font-medium">Reasoning: </span>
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

        {isAsking && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-lg border border-[#BFD9D6] bg-[#EBF4F3] p-4"
          >
            <p className="text-sm font-medium text-[#1F5F5B]">
              Checking your records for supporting evidence...
            </p>
            <button
              type="button"
              onClick={onCancelAsk}
              className="min-h-[40px] rounded-md border border-[#BFD9D6] bg-white px-3 py-1.5 text-xs font-medium text-[#1F5F5B] hover:bg-[#FAFAF8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {askError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#D9B8B8] bg-[#FAF0F0] p-4 text-sm text-[#6E1F1F]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{askError}</span>
          </div>
        )}
      </section>

      {/* Ask Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-[#E3E5E8] bg-white p-4 flex flex-col sm:flex-row gap-3"
      >
        <label htmlFor="ask-question-input" className="sr-only">
          Ask a question about your year
        </label>
        <input
          id="ask-question-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isAsking}
          placeholder="Ask anything about your year..."
          className="min-h-[44px] flex-1 rounded-md border border-[#E3E5E8] bg-[#FAFAF8] px-3.5 text-base text-[#1A1F2B] placeholder:text-[#6B7280] focus:border-[#1F5F5B] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={isAsking || input.trim().length < 2}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
}
