export type FileKind = 'csv' | 'ics' | 'text' | 'json';

export type ConfidenceLevel = 'strong' | 'moderate' | 'thin';

export type InsightCategory = 'pattern' | 'turning_point' | 'blind_spot';

export type StoryTone = 'reflective' | 'professional' | 'upbeat';

export type AppScreen =
  | 'welcome'
  | 'upload'
  | 'overview'
  | 'insights'
  | 'ask'
  | 'plan'
  | 'share';

export interface ParsedEntry {
  id: string;
  fileId: string;
  source: string;
  kind: FileKind;
  date: string; // ISO YYYY-MM-DD
  month: string; // YYYY-MM
  title: string;
  content: string;
  amount?: number;
  category?: string;
  isPrivate: boolean;
}

export interface UploadedFileRecord {
  id: string;
  name: string;
  kind: FileKind;
  sizeBytes: number;
  entryCount: number;
  dateRange: string;
  isPrivate: boolean;
  uploadedAt: string;
}

export interface EvidenceRef {
  source: string;
  date: string;
  excerpt: string;
}

export interface RevisionRecord {
  id: string;
  timestamp: string;
  challengeText: string;
  outcome: 'revised' | 'defended';
  previousClaim: string;
  newClaim: string;
  previousConfidence: ConfidenceLevel;
  newConfidence: ConfidenceLevel;
  rationale: string;
  evidence: EvidenceRef[];
}

export interface InsightItem {
  id: string;
  type: InsightCategory;
  claim: string;
  confidence: ConfidenceLevel;
  date_range: string;
  evidence: EvidenceRef[];
  caveat: string;
  additional_data_needed?: string;
  revisions?: RevisionRecord[];
}

export interface MonthlyMetric {
  month: string; // YYYY-MM
  label: string; // e.g. Jan 2026
  energy: number; // 1–10
  load: number; // 1–10
  entryCount: number;
  eventCount: number;
  spendTotal: number;
  summary: string;
}

export interface AnalysisResult {
  headlineSummary: string;
  yearLabel: string;
  distressNote?: string | null;
  monthlyMetrics: MonthlyMetric[];
  insights: InsightItem[];
  generatedAt: string;
  mode: 'live' | 'mock';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  confidence?: ConfidenceLevel;
  evidence?: EvidenceRef[];
  caveat?: string;
  revisions?: RevisionRecord[];
}

export interface PlanGoal {
  id: string;
  title: string;
  linkedInsightId: string;
  linkedInsightClaim: string;
  firstStep: string;
  cadence: string;
  riskWatchOut: string;
  measureOfProgress: string;
  targetMonths?: string;
  conflictWarning?: string | null;
}

export interface StoryCard {
  id: string;
  order: number;
  kicker: string;
  title: string;
  body: string;
  statLabel?: string;
  statValue?: string;
}

export interface ExcludedPrivacySummary {
  privateFileCount: number;
  privateFileNames: string[];
  privateEntryCount: number;
  keywordMatchCount: number;
  activeKeywords: string[];
  redactedItems: string[];
  serverCheckPassed: boolean;
  checkedAt: string;
}

export interface StoryResult {
  tone: StoryTone;
  headline: string;
  cards: StoryCard[];
  generatedAt: string;
  mode: 'live' | 'mock';
  privacyAudit: ExcludedPrivacySummary;
}

export interface SessionState {
  version: number;
  activeScreen: AppScreen;
  files: UploadedFileRecord[];
  entries: ParsedEntry[];
  privateKeywords: string[];
  analysis: AnalysisResult | null;
  chatMessages: ChatMessage[];
  planGoals: PlanGoal[];
  story: StoryResult | null;
  isSampleLoaded: boolean;
  lastUpdated: string;
}

export interface ParseFileResult {
  file?: UploadedFileRecord;
  entries: ParsedEntry[];
  error?: string;
}
