import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell.tsx';
import { AskScreen } from './components/AskScreen.tsx';
import { InsightsScreen } from './components/InsightsScreen.tsx';
import { OverviewScreen } from './components/OverviewScreen.tsx';
import { PlanScreen } from './components/PlanScreen.tsx';
import { ShareScreen } from './components/ShareScreen.tsx';
import { UploadScreen } from './components/UploadScreen.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import { ChallengeDialog } from './components/ui/ChallengeDialog.tsx';
import { ConfirmDialog } from './components/ui/ConfirmDialog.tsx';
import {
  requestAnalysis,
  requestAsk,
  requestChallenge,
  requestPlan,
  requestStory,
} from './lib/api.ts';
import {
  clearAllSessionData,
  createEmptySession,
  loadSession,
  saveSession,
} from './lib/storage.ts';
import { countPrivateItems, normalizeKeywords } from './shared/privacy.ts';
import { loadSampleYearDataset } from './shared/sampleData.ts';
import type {
  AppScreen,
  ChatMessage,
  ConfidenceLevel,
  InsightItem,
  ParsedEntry,
  PlanGoal,
  RevisionRecord,
  SessionState,
  StoryResult,
  StoryTone,
  UploadedFileRecord,
} from './shared/types.ts';

type ChallengeTarget =
  | { kind: 'insight'; item: InsightItem }
  | { kind: 'message'; item: ChatMessage };

export default function App() {
  const [session, setSession] = useState<SessionState>(createEmptySession);
  const [hydrated, setHydrated] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [highlightedInsightId, setHighlightedInsightId] = useState<string | null>(null);

  const [challengeTarget, setChallengeTarget] = useState<ChallengeTarget | null>(null);
  const [isChallenging, setIsChallenging] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const analyzeAbortRef = useRef<AbortController | null>(null);
  const askAbortRef = useRef<AbortController | null>(null);
  const challengeAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);
  const storyAbortRef = useRef<AbortController | null>(null);

  // Restore saved session from IndexedDB / localStorage on first load
  useEffect(() => {
    let active = true;
    void loadSession().then((saved) => {
      if (!active) return;
      if (saved) {
        setSession(saved);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist session changes automatically
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveSession(session);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [session, hydrated]);

  const navigate = useCallback((screen: AppScreen) => {
    setSession((prev) => ({ ...prev, activeScreen: screen }));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const runAnalysis = useCallback(async (overrideEntries?: ParsedEntry[]) => {
    const targetEntries = overrideEntries ?? session.entries;
    if (targetEntries.length === 0) return;

    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const result = await requestAnalysis(targetEntries, controller.signal);
      if (controller.signal.aborted) return;
      setSession((prev) => ({
        ...prev,
        analysis: result,
        activeScreen: 'overview',
      }));
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      if (controller.signal.aborted) return;
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to complete analysis. Please retry.',
      );
    } finally {
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
        setIsAnalyzing(false);
      }
    }
  }, [session.entries]);

  const handleTrySample = useCallback(async () => {
    setIsLoadingSample(true);
    setAnalysisError(null);
    const sample = loadSampleYearDataset();

    setSession((prev) => ({
      ...prev,
      files: sample.files,
      entries: sample.entries,
      privateKeywords: sample.privateKeywords,
      analysis: null,
      chatMessages: [],
      planGoals: [],
      story: null,
      isSampleLoaded: true,
      activeScreen: 'overview',
    }));

    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    setIsAnalyzing(true);

    try {
      const analysis = await requestAnalysis(sample.entries, controller.signal);
      if (controller.signal.aborted) return;
      setSession((prev) => ({
        ...prev,
        analysis,
        activeScreen: 'overview',
      }));
    } catch (err) {
      if (!controller.signal.aborted) {
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'Sample data loaded, but analysis failed. Retry from Overview.',
        );
      }
    } finally {
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
      }
      setIsAnalyzing(false);
      setIsLoadingSample(false);
    }
  }, []);

  const handleAddParsedFiles = useCallback(
    (newFiles: UploadedFileRecord[], newEntries: ParsedEntry[]) => {
      setSession((prev) => ({
        ...prev,
        files: [...prev.files, ...newFiles],
        entries: [...prev.entries, ...newEntries],
        isSampleLoaded: false,
      }));
    },
    [],
  );

  const handleRemoveFile = useCallback((fileId: string) => {
    setSession((prev) => ({
      ...prev,
      files: prev.files.filter((f) => f.id !== fileId),
      entries: prev.entries.filter((e) => e.fileId !== fileId),
      story: null,
    }));
  }, []);

  const handleToggleFilePrivate = useCallback((fileId: string) => {
    setSession((prev) => ({
      ...prev,
      files: prev.files.map((f) =>
        f.id === fileId ? { ...f, isPrivate: !f.isPrivate } : f,
      ),
      story: null,
    }));
  }, []);

  const handleToggleEntryPrivate = useCallback((entryId: string) => {
    setSession((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entryId ? { ...e, isPrivate: !e.isPrivate } : e,
      ),
      story: null,
    }));
  }, []);

  const handleAddKeyword = useCallback((keyword: string) => {
    setSession((prev) => ({
      ...prev,
      privateKeywords: normalizeKeywords([...prev.privateKeywords, keyword]),
      story: null,
    }));
  }, []);

  const handleRemoveKeyword = useCallback((keyword: string) => {
    setSession((prev) => ({
      ...prev,
      privateKeywords: prev.privateKeywords.filter(
        (kw) => kw.toLowerCase() !== keyword.toLowerCase(),
      ),
      story: null,
    }));
  }, []);

  const handleAsk = useCallback(
    async (question: string) => {
      if (session.entries.length === 0) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now().toString(36)}`,
        role: 'user',
        text: question,
        timestamp: new Date().toISOString(),
      };
      setSession((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, userMsg],
      }));

      askAbortRef.current?.abort();
      const controller = new AbortController();
      askAbortRef.current = controller;
      setIsAsking(true);
      setAskError(null);

      try {
        const res = await requestAsk(question, session.entries, controller.signal);
        if (controller.signal.aborted) return;
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now().toString(36)}`,
          role: 'assistant',
          text: res.answer,
          timestamp: new Date().toISOString(),
          confidence: res.confidence,
          evidence: res.evidence,
          caveat: res.caveat,
          revisions: [],
        };
        setSession((prev) => ({
          ...prev,
          chatMessages: [...prev.chatMessages, assistantMsg],
        }));
      } catch (err) {
        if (controller.signal.aborted) return;
        setAskError(err instanceof Error ? err.message : 'Unable to answer right now. Please retry.');
      } finally {
        if (askAbortRef.current === controller) {
          askAbortRef.current = null;
          setIsAsking(false);
        }
      }
    },
    [session.entries],
  );

  const handleSubmitChallenge = useCallback(
    async (challengeText: string) => {
      if (!challengeTarget) return;

      const currentClaim =
        challengeTarget.kind === 'insight'
          ? challengeTarget.item.claim
          : challengeTarget.item.text;
      const currentConfidence: ConfidenceLevel =
        challengeTarget.kind === 'insight'
          ? challengeTarget.item.confidence
          : (challengeTarget.item.confidence ?? 'moderate');

      challengeAbortRef.current?.abort();
      const controller = new AbortController();
      challengeAbortRef.current = controller;
      setIsChallenging(true);
      setChallengeError(null);

      try {
        const res = await requestChallenge(
          {
            claim: currentClaim,
            currentConfidence,
            challengeText,
            entries: session.entries,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;

        const revision: RevisionRecord = {
          id: `rev-${Date.now().toString(36)}`,
          timestamp: new Date().toISOString(),
          challengeText,
          outcome: res.outcome,
          previousClaim: currentClaim,
          newClaim: res.newClaim,
          previousConfidence: currentConfidence,
          newConfidence: res.newConfidence,
          rationale: res.rationale,
          evidence: res.evidence,
        };

        if (challengeTarget.kind === 'insight') {
          setSession((prev) => {
            if (!prev.analysis) return prev;
            return {
              ...prev,
              analysis: {
                ...prev.analysis,
                insights: prev.analysis.insights.map((ins) => {
                  if (ins.id !== challengeTarget.item.id) return ins;
                  return {
                    ...ins,
                    claim: res.outcome === 'revised' ? res.newClaim : ins.claim,
                    confidence: res.newConfidence,
                    evidence: res.evidence.length > 0 ? res.evidence : ins.evidence,
                    revisions: [revision, ...(ins.revisions ?? [])],
                  };
                }),
              },
            };
          });
        } else {
          setSession((prev) => ({
            ...prev,
            chatMessages: prev.chatMessages.map((msg) => {
              if (msg.id !== challengeTarget.item.id) return msg;
              return {
                ...msg,
                text: res.outcome === 'revised' ? res.newClaim : msg.text,
                confidence: res.newConfidence,
                evidence: res.evidence.length > 0 ? res.evidence : msg.evidence,
                revisions: [revision, ...(msg.revisions ?? [])],
              };
            }),
          }));
        }

        setChallengeTarget(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setChallengeError(
          err instanceof Error ? err.message : 'Could not complete review. Please retry.',
        );
      } finally {
        if (challengeAbortRef.current === controller) {
          challengeAbortRef.current = null;
          setIsChallenging(false);
        }
      }
    },
    [challengeTarget, session.entries],
  );

  const handleGeneratePlan = useCallback(
    async (ambition: 'balanced' | 'less' | 'more') => {
      if (!session.analysis) return;

      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;
      setIsPlanning(true);
      setPlanError(null);

      try {
        const res = await requestPlan(
          {
            analysis: session.analysis,
            ambition,
            existingGoals: session.planGoals.length > 0 ? session.planGoals : undefined,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setSession((prev) => ({ ...prev, planGoals: res.goals }));
      } catch (err) {
        if (controller.signal.aborted) return;
        setPlanError(
          err instanceof Error ? err.message : 'Could not generate plan. Please retry.',
        );
      } finally {
        if (planAbortRef.current === controller) {
          planAbortRef.current = null;
          setIsPlanning(false);
        }
      }
    },
    [session.analysis, session.planGoals],
  );

  const handleUpdateGoals = useCallback((nextGoals: PlanGoal[]) => {
    setSession((prev) => ({ ...prev, planGoals: nextGoals }));
  }, []);

  const handleGenerateStory = useCallback(
    async (tone: StoryTone) => {
      if (session.entries.length === 0) return;

      storyAbortRef.current?.abort();
      const controller = new AbortController();
      storyAbortRef.current = controller;
      setIsGeneratingStory(true);
      setStoryError(null);

      try {
        const result = await requestStory(
          {
            entries: session.entries,
            files: session.files,
            privateKeywords: session.privateKeywords,
            tone,
            analysis: session.analysis,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setSession((prev) => ({ ...prev, story: result }));
      } catch (err) {
        if (controller.signal.aborted) return;
        setStoryError(
          err instanceof Error ? err.message : 'Could not generate story. Please retry.',
        );
      } finally {
        if (storyAbortRef.current === controller) {
          storyAbortRef.current = null;
          setIsGeneratingStory(false);
        }
      }
    },
    [session.analysis, session.entries, session.files, session.privateKeywords],
  );

  const handleStoryAudited = useCallback((updated: StoryResult) => {
    setSession((prev) => ({ ...prev, story: updated }));
  }, []);

  const handleDeleteAllConfirm = useCallback(async () => {
    analyzeAbortRef.current?.abort();
    askAbortRef.current?.abort();
    challengeAbortRef.current?.abort();
    planAbortRef.current?.abort();
    storyAbortRef.current?.abort();

    await clearAllSessionData();
    setSession(createEmptySession());
    setAnalysisError(null);
    setAskError(null);
    setPlanError(null);
    setStoryError(null);
    setHighlightedInsightId(null);
    setDeleteDialogOpen(false);
  }, []);

  const privateStats = countPrivateItems(
    session.entries,
    session.files,
    session.privateKeywords,
  );

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAF8] text-sm text-[#4A5260]">
        Loading session...
      </div>
    );
  }

  return (
    <>
      <AppShell
        activeScreen={session.activeScreen}
        hasData={session.entries.length > 0}
        hasAnalysis={Boolean(session.analysis)}
        privateCount={privateStats.totalExcludedEntries}
        onNavigate={navigate}
        onRequestDeleteAll={() => setDeleteDialogOpen(true)}
      >
        {session.activeScreen === 'welcome' && (
          <WelcomeScreen
            isLoadingSample={isLoadingSample}
            onUploadClick={() => navigate('upload')}
            onTrySample={() => void handleTrySample()}
          />
        )}

        {session.activeScreen === 'upload' && (
          <UploadScreen
            files={session.files}
            entries={session.entries}
            privateKeywords={session.privateKeywords}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            onAddParsedFiles={handleAddParsedFiles}
            onRemoveFile={handleRemoveFile}
            onToggleFilePrivate={handleToggleFilePrivate}
            onToggleEntryPrivate={handleToggleEntryPrivate}
            onAddKeyword={handleAddKeyword}
            onRemoveKeyword={handleRemoveKeyword}
            onRunAnalysis={() => void runAnalysis()}
            onCancelAnalysis={() => analyzeAbortRef.current?.abort()}
            onTrySample={() => void handleTrySample()}
          />
        )}

        {session.activeScreen === 'overview' && (
          <OverviewScreen
            entries={session.entries}
            analysis={session.analysis}
            isAnalyzing={isAnalyzing}
            analysisError={analysisError}
            onRunAnalysis={() => void runAnalysis()}
            onCancelAnalysis={() => analyzeAbortRef.current?.abort()}
            onGoToInsights={() => navigate('insights')}
            onGoToUpload={() => navigate('upload')}
          />
        )}

        {session.activeScreen === 'insights' && (
          <InsightsScreen
            analysis={session.analysis}
            highlightedInsightId={highlightedInsightId}
            onChallengeInsight={(item) => {
              setChallengeError(null);
              setChallengeTarget({ kind: 'insight', item });
            }}
            onGoToPlan={() => {
              navigate('plan');
              if (session.planGoals.length === 0 && session.analysis) {
                void handleGeneratePlan('balanced');
              }
            }}
            onGoToUpload={() => navigate('upload')}
            onRunAnalysis={() => void runAnalysis()}
          />
        )}

        {session.activeScreen === 'ask' && (
          <AskScreen
            entries={session.entries}
            messages={session.chatMessages}
            isAsking={isAsking}
            askError={askError}
            onAsk={(q) => void handleAsk(q)}
            onCancelAsk={() => askAbortRef.current?.abort()}
            onChallengeMessage={(item) => {
              setChallengeError(null);
              setChallengeTarget({ kind: 'message', item });
            }}
            onGoToUpload={() => navigate('upload')}
          />
        )}

        {session.activeScreen === 'plan' && (
          <PlanScreen
            analysis={session.analysis}
            goals={session.planGoals}
            isGenerating={isPlanning}
            planError={planError}
            onGeneratePlan={(ambition) => void handleGeneratePlan(ambition)}
            onCancelPlan={() => planAbortRef.current?.abort()}
            onUpdateGoals={handleUpdateGoals}
            onJumpToInsight={(insightId) => {
              setHighlightedInsightId(insightId);
              navigate('insights');
            }}
            onGoToShare={() => navigate('share')}
            onGoToUpload={() => navigate('upload')}
          />
        )}

        {session.activeScreen === 'share' && (
          <ShareScreen
            entries={session.entries}
            files={session.files}
            privateKeywords={session.privateKeywords}
            story={session.story}
            isGenerating={isGeneratingStory}
            storyError={storyError}
            onGenerateStory={(tone) => void handleGenerateStory(tone)}
            onCancelStory={() => storyAbortRef.current?.abort()}
            onStoryAudited={handleStoryAudited}
            onGoToUpload={() => navigate('upload')}
          />
        )}
      </AppShell>

      <ChallengeDialog
        open={Boolean(challengeTarget)}
        claim={
          challengeTarget
            ? challengeTarget.kind === 'insight'
              ? challengeTarget.item.claim
              : challengeTarget.item.text
            : ''
        }
        confidence={
          challengeTarget
            ? challengeTarget.kind === 'insight'
              ? challengeTarget.item.confidence
              : (challengeTarget.item.confidence ?? 'moderate')
            : 'moderate'
        }
        isSubmitting={isChallenging}
        error={challengeError}
        onClose={() => {
          challengeAbortRef.current?.abort();
          setChallengeTarget(null);
          setChallengeError(null);
        }}
        onCancelRequest={() => challengeAbortRef.current?.abort()}
        onSubmit={(text) => void handleSubmitChallenge(text)}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete all local data?"
        description="This permanently removes your uploaded files, privacy rules, analysis, revision history, chat messages, next-year plan, and generated story from this browser."
        confirmLabel="Delete all my data"
        destructive
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleDeleteAllConfirm()}
      />
    </>
  );
}
