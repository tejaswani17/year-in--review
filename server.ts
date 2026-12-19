import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  generateMockAnalysis,
  generateMockAnswer,
  generateMockChallenge,
  generateMockPlan,
  generateMockStory,
} from './src/shared/mocks.ts';
import { auditAndSanitizeStory, filterPublicEntries } from './src/shared/privacy.ts';
import {
  analyzeWithGemini,
  askWithGemini,
  challengeWithGemini,
  hasLiveGeminiKey,
  planWithGemini,
  storyWithGemini,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EntryInputSchema = z.object({
  id: z.string(),
  fileId: z.string(),
  source: z.string(),
  kind: z.enum(['csv', 'ics', 'text', 'json']),
  date: z.string(),
  month: z.string(),
  title: z.string(),
  content: z.string(),
  amount: z.number().optional(),
  category: z.string().optional(),
  isPrivate: z.boolean(),
});

const FileInputSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['csv', 'ics', 'text', 'json']),
  sizeBytes: z.number(),
  entryCount: z.number(),
  dateRange: z.string(),
  isPrivate: z.boolean(),
  uploadedAt: z.string(),
});

const KeywordsInputSchema = z.array(z.string()).default([]);

const AnalyzeRequestSchema = z.object({
  entries: z.array(EntryInputSchema).min(1),
  useMocks: z.boolean().optional(),
});

const AskRequestSchema = z.object({
  question: z.string().min(2).max(1000),
  entries: z.array(EntryInputSchema).min(1),
  useMocks: z.boolean().optional(),
});

const ChallengeRequestSchema = z.object({
  claim: z.string().min(3).max(2000),
  currentConfidence: z.enum(['strong', 'moderate', 'thin']),
  challengeText: z.string().min(3).max(1500),
  entries: z.array(EntryInputSchema).min(1),
  useMocks: z.boolean().optional(),
});

const PlanRequestSchema = z.object({
  analysis: z.object({
    headlineSummary: z.string(),
    yearLabel: z.string(),
    distressNote: z.string().nullable().optional(),
    monthlyMetrics: z.array(
      z.object({
        month: z.string(),
        label: z.string(),
        energy: z.number(),
        load: z.number(),
        entryCount: z.number(),
        eventCount: z.number(),
        spendTotal: z.number(),
        summary: z.string(),
      }),
    ),
    insights: z.array(
      z.object({
        id: z.string(),
        type: z.enum(['pattern', 'turning_point', 'blind_spot']),
        claim: z.string(),
        confidence: z.enum(['strong', 'moderate', 'thin']),
        date_range: z.string(),
        evidence: z.array(
          z.object({ source: z.string(), date: z.string(), excerpt: z.string() }),
        ),
        caveat: z.string(),
        additional_data_needed: z.string().optional(),
      }),
    ),
    generatedAt: z.string(),
    mode: z.enum(['live', 'mock']),
  }),
  ambition: z.enum(['balanced', 'less', 'more']).default('balanced'),
  existingGoals: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        linkedInsightId: z.string(),
        linkedInsightClaim: z.string(),
        firstStep: z.string(),
        cadence: z.string(),
        riskWatchOut: z.string(),
        measureOfProgress: z.string(),
        targetMonths: z.string().optional(),
        conflictWarning: z.string().nullable().optional(),
      }),
    )
    .optional(),
  useMocks: z.boolean().optional(),
});

const StoryRequestSchema = z.object({
  entries: z.array(EntryInputSchema).min(1),
  files: z.array(FileInputSchema),
  privateKeywords: KeywordsInputSchema,
  tone: z.enum(['reflective', 'professional', 'upbeat']),
  analysis: PlanRequestSchema.shape.analysis.nullable().optional(),
  useMocks: z.boolean().optional(),
});

const PrivacyCheckRequestSchema = z.object({
  headline: z.string(),
  cards: z.array(
    z.object({
      id: z.string(),
      order: z.number(),
      kicker: z.string(),
      title: z.string(),
      body: z.string(),
      statLabel: z.string().optional(),
      statValue: z.string().optional(),
    }),
  ),
  entries: z.array(EntryInputSchema),
  files: z.array(FileInputSchema),
  privateKeywords: KeywordsInputSchema,
});

function shouldUseMocks(clientFlag?: boolean): boolean {
  if (clientFlag === true) return true;
  if (process.env.VITE_USE_MOCKS === 'true') return true;
  if (process.env.USE_MOCKS === 'true') return true;
  return !hasLiveGeminiKey();
}

function attachAbortSignal(req: Request, res: Response): AbortController {
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });
  return controller;
}

function friendlyErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  if (/API_KEY_INVALID|API key not valid/i.test(msg)) {
    return 'The configured Gemini API key was rejected. Check your server environment variable GEMINI_API_KEY, or enable VITE_USE_MOCKS=true to test in mock mode.';
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
    return 'The Gemini API quota was temporarily exceeded. Please wait a moment and retry.';
  }
  if (/cancelled/i.test(msg)) {
    return 'Request cancelled.';
  }
  return msg;
}

function waitMs(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Request cancelled by user.'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Request cancelled by user.'));
      },
      { once: true },
    );
  });
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const live = hasLiveGeminiKey();
    const forceMock = process.env.VITE_USE_MOCKS === 'true' || process.env.USE_MOCKS === 'true';
    res.json({
      ok: true,
      mode: live && !forceMock ? 'live' : 'mock',
      hasApiKey: live,
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid analysis request payload. Upload at least one dated entry.' });
      return;
    }

    const controller = attachAbortSignal(req, res);
    try {
      if (shouldUseMocks(parsed.data.useMocks)) {
        await waitMs(450, controller.signal);
        const result = generateMockAnalysis(parsed.data.entries);
        res.json(result);
        return;
      }
      const result = await analyzeWithGemini(parsed.data.entries, controller.signal);
      res.json(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      res.status(502).json({ error: friendlyErrorMessage(err) });
    }
  });

  app.post('/api/ask', async (req: Request, res: Response) => {
    const parsed = AskRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a question and ensure data is loaded before asking.' });
      return;
    }

    const controller = attachAbortSignal(req, res);
    try {
      if (shouldUseMocks(parsed.data.useMocks)) {
        await waitMs(380, controller.signal);
        const result = generateMockAnswer(parsed.data.question, parsed.data.entries);
        res.json({ ...result, mode: 'mock' });
        return;
      }
      const result = await askWithGemini(
        parsed.data.question,
        parsed.data.entries,
        controller.signal,
      );
      res.json({ ...result, mode: 'live' });
    } catch (err) {
      if (controller.signal.aborted) return;
      res.status(502).json({ error: friendlyErrorMessage(err) });
    }
  });

  app.post('/api/challenge', async (req: Request, res: Response) => {
    const parsed = ChallengeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Explain why you disagree before submitting a challenge.' });
      return;
    }

    const controller = attachAbortSignal(req, res);
    try {
      if (shouldUseMocks(parsed.data.useMocks)) {
        await waitMs(420, controller.signal);
        const result = generateMockChallenge(
          parsed.data.claim,
          parsed.data.currentConfidence,
          parsed.data.challengeText,
          parsed.data.entries,
        );
        res.json({ ...result, mode: 'mock' });
        return;
      }
      const result = await challengeWithGemini({
        claim: parsed.data.claim,
        currentConfidence: parsed.data.currentConfidence,
        challengeText: parsed.data.challengeText,
        entries: parsed.data.entries,
        signal: controller.signal,
      });
      res.json({ ...result, mode: 'live' });
    } catch (err) {
      if (controller.signal.aborted) return;
      res.status(502).json({ error: friendlyErrorMessage(err) });
    }
  });

  app.post('/api/plan', async (req: Request, res: Response) => {
    const parsed = PlanRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Complete the analysis step before generating a plan.' });
      return;
    }

    const controller = attachAbortSignal(req, res);
    try {
      if (shouldUseMocks(parsed.data.useMocks)) {
        await waitMs(420, controller.signal);
        const goals = generateMockPlan(parsed.data.analysis, parsed.data.ambition);
        res.json({ goals, mode: 'mock' });
        return;
      }
      const goals = await planWithGemini({
        analysis: parsed.data.analysis,
        ambition: parsed.data.ambition,
        existingGoals: parsed.data.existingGoals,
        signal: controller.signal,
      });
      res.json({ goals, mode: 'live' });
    } catch (err) {
      if (controller.signal.aborted) return;
      res.status(502).json({ error: friendlyErrorMessage(err) });
    }
  });

  app.post('/api/story', async (req: Request, res: Response) => {
    const parsed = StoryRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid story request. Load data before generating a story.' });
      return;
    }

    const controller = attachAbortSignal(req, res);
    try {
      const { entries, files, privateKeywords, tone, analysis, useMocks } = parsed.data;
      // Strict pre-filter: NEVER send private files, entries, or keyword-matched rows to Gemini
      const publicEntries = filterPublicEntries(entries, files, privateKeywords);
      if (publicEntries.length === 0) {
        res.status(400).json({
          error: 'Every entry is currently marked private. Unmark at least one non-private entry or remove a broad keyword before creating a shareable story.',
        });
        return;
      }

      if (shouldUseMocks(useMocks)) {
        await waitMs(400, controller.signal);
        const story = generateMockStory(
          entries,
          files,
          privateKeywords,
          tone,
          analysis ?? null,
        );
        res.json(story);
        return;
      }

      const yearLabel =
        analysis?.yearLabel ?? publicEntries[0]?.date.slice(0, 4) ?? '2026';
      const draft = await storyWithGemini({
        publicEntries,
        tone,
        yearLabel,
        signal: controller.signal,
      });

      // Mandatory server-side privacy re-check & scrub before returning to client
      const audited = auditAndSanitizeStory(
        draft.headline,
        draft.cards,
        entries,
        files,
        privateKeywords,
      );

      res.json({
        tone,
        headline: audited.headline,
        cards: audited.cards,
        generatedAt: new Date().toISOString(),
        mode: 'live',
        privacyAudit: audited.audit,
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      res.status(502).json({ error: friendlyErrorMessage(err) });
    }
  });

  app.post('/api/story/privacy-check', (req: Request, res: Response) => {
    const parsed = PrivacyCheckRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid privacy check payload.' });
      return;
    }
    const { headline, cards, entries, files, privateKeywords } = parsed.data;
    const audited = auditAndSanitizeStory(
      headline,
      cards,
      entries,
      files,
      privateKeywords,
    );
    res.json(audited);
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Year in Review Analyst listening on http://localhost:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
