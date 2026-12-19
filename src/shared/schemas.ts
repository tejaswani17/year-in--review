import { z } from 'zod';

export const EvidenceRefSchema = z.object({
  source: z.string().min(1),
  date: z.string().min(1),
  excerpt: z.string().min(1),
});

export const ConfidenceLevelSchema = z.enum(['strong', 'moderate', 'thin']);

export const InsightCategorySchema = z.enum([
  'pattern',
  'turning_point',
  'blind_spot',
]);

export const InsightSchema = z.object({
  id: z.string().min(1),
  type: InsightCategorySchema,
  claim: z.string().min(5),
  confidence: ConfidenceLevelSchema,
  date_range: z.string().min(1),
  evidence: z.array(EvidenceRefSchema).default([]),
  caveat: z.string().min(1),
  additional_data_needed: z.string().optional(),
});

export const MonthlyMetricSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  label: z.string().min(1),
  energy: z.number().min(1).max(10),
  load: z.number().min(1).max(10),
  entryCount: z.number().min(0),
  eventCount: z.number().min(0),
  spendTotal: z.number().min(0),
  summary: z.string().min(1),
});

export const AnalysisResponseSchema = z.object({
  headlineSummary: z.string().min(10),
  yearLabel: z.string().min(4),
  distressNote: z.string().nullable().optional(),
  monthlyMetrics: z.array(MonthlyMetricSchema).min(1),
  insights: z.array(InsightSchema).min(1),
});

export const AskResponseSchema = z.object({
  answer: z.string().min(5),
  confidence: ConfidenceLevelSchema,
  evidence: z.array(EvidenceRefSchema).default([]),
  caveat: z.string().min(1),
});

export const ChallengeResponseSchema = z.object({
  outcome: z.enum(['revised', 'defended']),
  newClaim: z.string().min(5),
  newConfidence: ConfidenceLevelSchema,
  rationale: z.string().min(10),
  evidence: z.array(EvidenceRefSchema).default([]),
});

export const PlanGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  linkedInsightId: z.string().min(1),
  linkedInsightClaim: z.string().min(3),
  firstStep: z.string().min(5),
  cadence: z.string().min(3),
  riskWatchOut: z.string().min(5),
  measureOfProgress: z.string().min(5),
  targetMonths: z.string().optional(),
  conflictWarning: z.string().nullable().optional(),
});

export const PlanResponseSchema = z.object({
  goals: z.array(PlanGoalSchema).min(3).max(5),
});

export const StoryCardSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1),
  kicker: z.string().min(2),
  title: z.string().min(2),
  body: z.string().min(10),
  statLabel: z.string().optional(),
  statValue: z.string().optional(),
});

export const StoryResponseSchema = z.object({
  headline: z.string().min(4),
  cards: z.array(StoryCardSchema).min(6).max(8),
});

export const MonthlyChunkSummarySchema = z.object({
  month: z.string().min(4),
  energyEstimate: z.number().min(1).max(10),
  loadEstimate: z.number().min(1).max(10),
  summary: z.string().min(5),
  notableEvidence: z.array(EvidenceRefSchema).default([]),
});
