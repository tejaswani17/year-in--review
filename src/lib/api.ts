import type {
  AnalysisResult,
  ConfidenceLevel,
  EvidenceRef,
  ExcludedPrivacySummary,
  ParsedEntry,
  PlanGoal,
  StoryCard,
  StoryResult,
  StoryTone,
  UploadedFileRecord,
} from '../shared/types.ts';

export const CLIENT_USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

async function postJson<T>(
  url: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, ...(CLIENT_USE_MOCKS ? { useMocks: true } : {}) }),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}). Please retry.`);
  }
  return data;
}

export async function fetchHealth(): Promise<{ ok: boolean; mode: 'live' | 'mock'; hasApiKey: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, mode: 'mock', hasApiKey: false };
    return (await res.json()) as { ok: boolean; mode: 'live' | 'mock'; hasApiKey: boolean };
  } catch {
    return { ok: false, mode: 'mock', hasApiKey: false };
  }
}

export function requestAnalysis(
  entries: ParsedEntry[],
  signal?: AbortSignal,
): Promise<AnalysisResult> {
  return postJson<AnalysisResult>('/api/analyze', { entries }, signal);
}

export function requestAsk(
  question: string,
  entries: ParsedEntry[],
  signal?: AbortSignal,
): Promise<{
  answer: string;
  confidence: ConfidenceLevel;
  evidence: EvidenceRef[];
  caveat: string;
  mode: 'live' | 'mock';
}> {
  return postJson('/api/ask', { question, entries }, signal);
}

export function requestChallenge(
  params: {
    claim: string;
    currentConfidence: ConfidenceLevel;
    challengeText: string;
    entries: ParsedEntry[];
  },
  signal?: AbortSignal,
): Promise<{
  outcome: 'revised' | 'defended';
  newClaim: string;
  newConfidence: ConfidenceLevel;
  rationale: string;
  evidence: EvidenceRef[];
  mode: 'live' | 'mock';
}> {
  return postJson('/api/challenge', params, signal);
}

export function requestPlan(
  params: {
    analysis: AnalysisResult;
    ambition: 'balanced' | 'less' | 'more';
    existingGoals?: PlanGoal[];
  },
  signal?: AbortSignal,
): Promise<{ goals: PlanGoal[]; mode: 'live' | 'mock' }> {
  return postJson('/api/plan', params, signal);
}

export function requestStory(
  params: {
    entries: ParsedEntry[];
    files: UploadedFileRecord[];
    privateKeywords: string[];
    tone: StoryTone;
    analysis: AnalysisResult | null;
  },
  signal?: AbortSignal,
): Promise<StoryResult> {
  return postJson('/api/story', params, signal);
}

export function requestStoryPrivacyCheck(params: {
  headline: string;
  cards: StoryCard[];
  entries: ParsedEntry[];
  files: UploadedFileRecord[];
  privateKeywords: string[];
}): Promise<{
  headline: string;
  cards: StoryCard[];
  audit: ExcludedPrivacySummary;
}> {
  return postJson('/api/story/privacy-check', params);
}
