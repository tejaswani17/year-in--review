import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { useState } from 'react';
import type { EvidenceRef } from '../../shared/types.ts';

export function EvidenceList({
  evidence,
  defaultOpen = false,
  label = 'Evidence',
}: {
  evidence: EvidenceRef[];
  defaultOpen?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-[#E3E5E8] pt-3 mt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm font-medium text-[#1F5F5B] hover:bg-[#EBF4F3] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {label} ({evidence.length} {evidence.length === 1 ? 'citation' : 'citations'})
          </span>
        </span>
        <span className="text-xs font-normal text-[#4A5260]">
          {open ? 'Hide sources' : 'View sources'}
        </span>
      </button>

      {open && (
        <div className="mt-2 space-y-2.5">
          {evidence.length === 0 ? (
            <p className="rounded-md bg-[#FAFAF8] border border-[#E3E5E8] p-3 text-sm text-[#4A5260]">
              No direct source citations were attached to this statement. Treat it as unverified until more data is uploaded.
            </p>
          ) : (
            evidence.map((item, idx) => (
              <blockquote
                key={`${item.source}-${item.date}-${idx}`}
                className="rounded-md border border-[#E3E5E8] bg-[#FAFAF8] p-3 text-sm text-[#1A1F2B]"
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[#4A5260]">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-medium text-[#1A1F2B]">{item.source}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.date}</span>
                </div>
                <p className="m-0 leading-relaxed text-[#1A1F2B]">{item.excerpt}</p>
              </blockquote>
            ))
          )}
        </div>
      )}
    </div>
  );
}
