import { auditAndSanitizeStory, filterPublicEntries } from './privacy.ts';
import type {
  AnalysisResult,
  ConfidenceLevel,
  EvidenceRef,
  InsightItem,
  MonthlyMetric,
  ParsedEntry,
  PlanGoal,
  StoryCard,
  StoryResult,
  StoryTone,
  UploadedFileRecord,
} from './types.ts';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_LABELS[idx] ?? m} ${y}`;
}

function excerptFrom(entry: ParsedEntry): string {
  const text = entry.content.trim();
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

function toEvidence(entries: ParsedEntry[], limit = 3): EvidenceRef[] {
  return entries.slice(0, limit).map((e) => ({
    source: e.source,
    date: e.date,
    excerpt: excerptFrom(e),
  }));
}

export function buildMonthlyMetricsFromEntries(entries: ParsedEntry[]): MonthlyMetric[] {
  const byMonth = new Map<string, ParsedEntry[]>();
  for (const e of entries) {
    const list = byMonth.get(e.month) ?? [];
    list.push(e);
    byMonth.set(e.month, list);
  }

  const months = Array.from(byMonth.keys()).sort();
  if (months.length === 0) return [];

  const avgCount = entries.length / months.length;

  return months.map((month) => {
    const list = byMonth.get(month) ?? [];
    const entryCount = list.length;
    const eventCount = list.filter((e) => e.kind === 'ics').length;
    const spendTotal = Math.round(
      list.reduce((sum, e) => sum + (e.amount ?? 0), 0) * 100,
    ) / 100;

    const textCombined = list.map((e) => `${e.title} ${e.content}`).join(' ').toLowerCase();

    const stressHits = (
      textCombined.match(
        /\b(overload|late|foggy|fatigue|urgent|war room|cutover|takeout|scare|drained|frustration|dipped|backlog|cancelled|ad-hoc|escalation|overlapping|rehearsal)\b/g,
      ) ?? []
    ).length;

    const restorativeHits = (
      textCombined.match(
        /\b(calm|quiet|restorative|rest|offline|reset|steady|protected|relief|focus|clear|mentor|strong|async|buffer|unhurried)\b/g,
      ) ?? []
    ).length;

    const volumePressure = avgCount > 0 ? (entryCount / avgCount) * 4.2 : 4;
    const load = Math.max(2, Math.min(10, Math.round(volumePressure + stressHits * 0.7 - restorativeHits * 0.3)));
    const energy = Math.max(2, Math.min(10, Math.round(5.6 + restorativeHits * 0.75 - stressHits * 0.65)));

    const topEntry = list.find((e) => e.kind === 'text') ?? list[0];
    const summary = topEntry
      ? `${entryCount} recorded items. Primary note: "${topEntry.title}".`
      : `${entryCount} recorded items.`;

    return {
      month,
      label: formatMonthLabel(month),
      energy,
      load,
      entryCount,
      eventCount,
      spendTotal,
      summary,
    };
  });
}

export function generateMockAnalysis(entries: ParsedEntry[]): AnalysisResult {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const monthlyMetrics = buildMonthlyMetricsFromEntries(sorted);
  const yearLabel = sorted[0]?.date.slice(0, 4) ?? '2026';

  const takeoutEntries = sorted.filter((e) =>
    /takeout|delivery|late/i.test(`${e.title} ${e.content}`),
  );
  const overloadEntries = sorted.filter((e) =>
    /overload|war room|cutover|urgent|rehearsal|summit|escalation/i.test(
      `${e.title} ${e.content}`,
    ),
  );
  const boundaryEntries = sorted.filter((e) =>
    /boundar|decline|async|buffer|protected|offline week|mentor/i.test(
      `${e.title} ${e.content}`,
    ),
  );
  const lowEnergyEntries = sorted.filter((e) =>
    /low energy|fatigue|dipped|foggy|scare|frustration/i.test(
      `${e.title} ${e.content}`,
    ),
  );
  const docEntries = sorted.filter((e) =>
    /documentation|handoff|rushed|scope drift|side-project|ad-hoc/i.test(
      `${e.title} ${e.content}`,
    ),
  );
  const restEntries = sorted.filter((e) =>
    /coast|leave|offline|restorative|read two books/i.test(`${e.title} ${e.content}`),
  );

  const insights: InsightItem[] = [];

  if (overloadEntries.length >= 2 || takeoutEntries.length >= 2) {
    const combined = [...takeoutEntries, ...overloadEntries];
    const unique = Array.from(new Map(combined.map((e) => [e.id, e])).values()).slice(0, 4);
    insights.push({
      id: 'insight-crunch-spending',
      type: 'pattern',
      claim:
        'Convenience spending and late work hours clustered during high-load launch windows, especially in April and early May.',
      confidence: unique.length >= 3 ? 'strong' : 'moderate',
      date_range: `${unique[0]?.date ?? `${yearLabel}-04-01`} to ${unique[unique.length - 1]?.date ?? `${yearLabel}-05-15`}`,
      evidence: toEvidence(unique, 4),
      caveat:
        'Timestamps show correlation between launch events and takeout orders, though not every high-spend row includes a note explaining the cause.',
    });
  } else {
    insights.push({
      id: 'insight-activity-rhythm',
      type: 'pattern',
      claim: `Activity across ${monthlyMetrics.length} tracked months stayed unevenly distributed, with noticeable concentration in a few peak periods.`,
      confidence: sorted.length >= 12 ? 'moderate' : 'thin',
      date_range: `${sorted[0]?.date ?? yearLabel} to ${sorted[sorted.length - 1]?.date ?? yearLabel}`,
      evidence: toEvidence(sorted, 3),
      caveat: 'Only record counts and titles are available for several months.',
      additional_data_needed:
        'Weekly energy ratings or brief reflection notes would separate busy-and-energizing weeks from draining ones.',
    });
  }

  if (boundaryEntries.length >= 2) {
    insights.push({
      id: 'insight-sep-turning-point',
      type: 'turning_point',
      claim:
        'September marked a clear shift in pacing: declining side-projects, capping active initiatives, and moving meetings async changed how the heavy October launch felt.',
      confidence: 'strong',
      date_range: `${boundaryEntries[0].date} to ${boundaryEntries[boundaryEntries.length - 1].date}`,
      evidence: toEvidence(boundaryEntries, 4),
      caveat:
        'This comparison relies on self-reported notes rather than objective hours-worked tracking.',
    });
  } else if (sorted.length >= 2) {
    const mid = sorted[Math.floor(sorted.length / 2)];
    insights.push({
      id: 'insight-midyear-shift',
      type: 'turning_point',
      claim: `A shift in focus appears around ${mid.date}, though available entries do not fully explain what triggered it.`,
      confidence: 'thin',
      date_range: `${mid.date}`,
      evidence: toEvidence([mid], 2),
      caveat: 'Evidence is thin because there are few entries immediately before and after this date.',
      additional_data_needed: 'Short weekly notes around major decisions or transitions.',
    });
  }

  if (docEntries.length >= 2) {
    insights.push({
      id: 'insight-blind-spot-underestimating',
      type: 'blind_spot',
      claim:
        'New commitments are repeatedly accepted under optimistic time estimates, leaving recovery time and documentation underfunded.',
      confidence: docEntries.length >= 3 ? 'moderate' : 'thin',
      date_range: `${docEntries[0].date} to ${docEntries[docEntries.length - 1].date}`,
      evidence: toEvidence(docEntries, 4),
      caveat:
        'Only instances that were written down appear here; smoothly absorbed requests may be missing from the log.',
      additional_data_needed:
        'Planned vs. actual hours per project, or a short log of declined vs. accepted requests.',
    });
  }

  if (lowEnergyEntries.length >= 2) {
    insights.push({
      id: 'insight-august-dip',
      type: 'pattern',
      claim:
        'Energy dropped sharply during mid-year recovery gaps, accompanied by heightened irritation toward minor tasks and fragmented focus.',
      confidence: lowEnergyEntries.length >= 3 ? 'moderate' : 'thin',
      date_range: `${lowEnergyEntries[0].date} to ${lowEnergyEntries[lowEnergyEntries.length - 1].date}`,
      evidence: toEvidence(lowEnergyEntries, 3),
      caveat:
        'The August note explicitly lists multiple possible causes (heat, sleep, backlog), so no single root cause is confirmed.',
      additional_data_needed:
        'Daily sleep hours or a simple 1-to-5 mood tag would clarify which factor drove the dip.',
    });
  }

  if (restEntries.length >= 1) {
    insights.push({
      id: 'insight-rest-evidence',
      type: 'blind_spot',
      claim:
        'Full offline breaks consistently restored perspective, yet multi-day breaks were scheduled only once before October.',
      confidence: 'thin',
      date_range: `${restEntries[0].date} to ${restEntries[restEntries.length - 1].date}`,
      evidence: toEvidence(restEntries, 2),
      caveat:
        'Evidence is thin because only one extended offline trip and one post-launch buffer window are recorded in the dataset.',
      additional_data_needed:
        'Track shorter quarterly breaks or weekend unplug days to see whether smaller rests produce the same reset.',
    });
  }

  const busiest = [...monthlyMetrics].sort((a, b) => b.load - a.load)[0];
  const quietest = [...monthlyMetrics].sort((a, b) => a.load - b.load)[0];

  const headlineSummary =
    busiest && quietest && busiest.month !== quietest.month
      ? `${yearLabel} moved from reactive overcommitment during ${busiest.label} toward more deliberate pacing later in the year, with ${quietest.label} showing the lightest load.`
      : busiest
        ? `${yearLabel} summary covers ${entries.length} records logged during ${busiest.label} (estimated load ${busiest.load}/10).`
        : `Analysis summarizes ${entries.length} records across ${monthlyMetrics.length} months.`;

  const distressNote = entries.some((e) =>
    /\b(hopeless|self-harm|suicidal|crisis|can't go on)\b/i.test(e.content),
  )
    ? 'Some entries reflect serious distress. This tool cannot provide medical or psychological care; please consider speaking with a trusted person or qualified professional.'
    : null;

  return {
    headlineSummary,
    yearLabel,
    distressNote,
    monthlyMetrics,
    insights,
    generatedAt: new Date().toISOString(),
    mode: 'mock',
  };
}

export function generateMockAnswer(
  question: string,
  entries: ParsedEntry[],
): {
  answer: string;
  confidence: ConfidenceLevel;
  evidence: EvidenceRef[];
  caveat: string;
} {
  const qLower = question.toLowerCase();
  const monthlyMetrics = buildMonthlyMetricsFromEntries(entries);
  const terms = qLower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['what', 'which', 'when', 'where', 'with', 'about', 'from', 'that', 'this', 'most', 'year', 'have', 'does'].includes(w));

  if (/drain|hardest|busiest|stress|overload|worst/.test(qLower)) {
    const worst = [...monthlyMetrics].sort((a, b) => b.load - a.load || a.energy - b.energy).slice(0, 2);
    const matching = entries.filter((e) => worst.some((w) => w.month === e.month));
    const cited = matching.filter((e) =>
      /overload|late|foggy|urgent|takeout|dipped|fatigue|scare/i.test(`${e.title} ${e.content}`),
    );
    const evidence = toEvidence(cited.length > 0 ? cited : matching, 4);
    return {
      answer:
        worst.length > 0
          ? `${worst.map((m) => m.label).join(' and ')} carried the highest estimated load. Entries show overlapping launch deadlines, extended hours, and reduced recovery time—alongside a mid-year low-energy dip in August where minor bugs felt heavier than usual.`
          : 'There is not enough dated information to pinpoint the most draining months.',
      confidence: evidence.length >= 3 ? 'strong' : 'thin',
      evidence,
      caveat:
        'Load scores combine entry volume and stress-related wording. Sleep, physical health, and unrecorded obligations may have amplified or reduced fatigue.',
    };
  }

  if (/energ|best|proud|highlight|joy|calm|focus/.test(qLower)) {
    const best = [...monthlyMetrics].sort((a, b) => b.energy - a.energy).slice(0, 2);
    const matching = entries.filter((e) =>
      /restorative|focus|protected|coast|strong sprint|relief|mentor|calm/i.test(
        `${e.title} ${e.content}`,
      ),
    );
    const evidence = toEvidence(matching.length > 0 ? matching : entries.filter((e) => best.some((b) => b.month === e.month)), 4);
    return {
      answer:
        'Energy peaked during periods with narrow scope, uninterrupted morning focus blocks, and deliberate offline rest—particularly during pairing work in March, leave in July, and the boundary reset in September.',
      confidence: evidence.length >= 3 ? 'moderate' : 'thin',
      evidence,
      caveat:
        'Positive weeks tend to be recorded more concisely than crises, so some quiet wins may be underrepresented.',
    };
  }

  if (/spend|money|cost|expense|budget|takeout/.test(qLower)) {
    const withAmount = entries.filter((e) => typeof e.amount === 'number' && e.amount > 0);
    if (withAmount.length === 0) {
      return {
        answer: 'No expense or numeric cost rows were found in the uploaded data.',
        confidence: 'thin',
        evidence: [],
        caveat: 'Upload a CSV file with an "Amount" column to analyze spending patterns.',
      };
    }
    const total = withAmount.reduce((s, e) => s + (e.amount ?? 0), 0);
    const takeout = withAmount.filter((e) => /takeout|delivery/i.test(`${e.title} ${e.category ?? ''}`));
    const takeoutSum = takeout.reduce((s, e) => s + (e.amount ?? 0), 0);
    return {
      answer: `Total recorded spend across ${withAmount.length} entries is $${total.toFixed(2)}. Takeout and convenience deliveries accounted for $${takeoutSum.toFixed(2)} across ${takeout.length} orders, clustering tightly inside April and May crunch weeks.`,
      confidence: 'strong',
      evidence: toEvidence(takeout.length > 0 ? takeout : withAmount, 4),
      caveat: 'Only logged transactions are included; cash or unexported purchases are excluded.',
    };
  }

  if (/change|turn|shift|different|boundar|september|october/.test(qLower)) {
    const shiftEntries = entries.filter((e) =>
      /boundar|decline|async|buffer|october|september|post-launch/i.test(
        `${e.title} ${e.content}`,
      ),
    );
    return {
      answer:
        'Comparing April against October shows the clearest behavioral shift: in October you still shipped a major launch, yet you capped side commitments in September, delegated notes, replaced a recurring call with a written memo, and booked two buffer days afterward.',
      confidence: shiftEntries.length >= 3 ? 'strong' : 'moderate',
      evidence: toEvidence(shiftEntries, 4),
      caveat: 'The April and October launches differed in nature, so part of the smoother experience could reflect fewer unplanned technical incidents.',
    };
  }

  // Keyword match fallback
  const scored = entries
    .map((e) => {
      const hay = `${e.title} ${e.content} ${e.category ?? ''}`.toLowerCase();
      const score = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);

  if (scored.length === 0) {
    return {
      answer:
        'The uploaded records do not contain clear evidence to answer that question directly. Rephrase the question around months, projects, energy, or spending, or upload additional notes covering that topic.',
      confidence: 'thin',
      evidence: [],
      caveat: 'No matching entries were found in your current dataset; avoiding speculation.',
    };
  }

  return {
    answer: `Found ${scored.length} related records mentioning elements of your question. The strongest evidence points to "${scored[0].title}" (${scored[0].date}) and surrounding entries listed below.`,
    confidence: scored.length >= 3 ? 'moderate' : 'thin',
    evidence: toEvidence(scored, 4),
    caveat: 'Keyword matching reflects only what was explicitly written down in your uploaded files.',
  };
}

export function generateMockChallenge(
  currentClaim: string,
  currentConfidence: ConfidenceLevel,
  challengeText: string,
  entries: ParsedEntry[],
): {
  outcome: 'revised' | 'defended';
  newClaim: string;
  newConfidence: ConfidenceLevel;
  rationale: string;
  evidence: EvidenceRef[];
} {
  const chLower = challengeText.toLowerCase();
  const wantsDowngrade = /too strong|overstat|not true|wrong|disagree|coincidence|missing|different|health|family|context|only one|thin|small sample/.test(
    chLower,
  );
  const related = entries.filter((e) => {
    const words = chLower.split(/[^a-z0-9]+/).filter((w) => w.length >= 5);
    const hay = `${e.title} ${e.content} ${e.month}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });
  const cited = toEvidence(related.length > 0 ? related : entries.slice(0, 3), 3);

  if (wantsDowngrade) {
    const nextConf: ConfidenceLevel =
      currentConfidence === 'strong' ? 'moderate' : 'thin';
    return {
      outcome: 'revised',
      newClaim: `${currentClaim.replace(/\.$/, '')}, though external context you noted may explain a substantial part of the pattern.`,
      newConfidence: nextConf,
      rationale: `After re-checking the evidence against your challenge ("${challengeText.slice(0, 120)}"), the records show correlation rather than a single proven cause. Confidence has been lowered from ${currentConfidence} to ${nextConf} to reflect that missing context.`,
      evidence: cited,
    };
  }

  return {
    outcome: 'defended',
    newClaim: currentClaim,
    newConfidence: currentConfidence === 'thin' ? 'thin' : 'moderate',
    rationale: `Re-checked the source records against your point ("${challengeText.slice(0, 120)}"). The dated entries still point in the same direction, so the core conclusion stands. However, the data alone cannot prove motive or intent—treat this as an observed tendency rather than a permanent rule.`,
    evidence: cited,
  };
}

export function generateMockPlan(
  analysis: AnalysisResult,
  ambition: 'balanced' | 'less' | 'more' = 'balanced',
): PlanGoal[] {
  const insights = analysis.insights;
  const pickInsight = (idx: number) =>
    insights[idx % insights.length] ?? {
      id: 'general',
      claim: 'Balance workload across the year with deliberate recovery windows.',
    };

  const busiest = [...analysis.monthlyMetrics].sort((a, b) => b.load - a.load)[0];
  const busyMonthName = busiest?.label.split(' ')[0] ?? 'April';

  const cadenceScale =
    ambition === 'less'
      ? { block: '2 hours once a week', cap: '3 active items max', breaks: '2 long weekends per year', docs: '10 minutes every Friday' }
      : ambition === 'more'
        ? { block: '4 hours twice a week', cap: '2 active items plus a formal quarterly audit', breaks: '1 full offline week every quarter', docs: '30 minutes after every sprint' }
        : { block: '3 hours every Monday morning', cap: '2 major active initiatives per quarter', breaks: '1 offline break each half-year plus 2 buffer days post-launch', docs: '20 minutes every Friday' };

  const i0 = pickInsight(0);
  const i1 = pickInsight(1);
  const i2 = pickInsight(2);
  const i3 = pickInsight(3);

  return [
    {
      id: 'goal-cap-commitments',
      title: 'Cap active major initiatives before accepting new scope',
      linkedInsightId: i2.id,
      linkedInsightClaim: i2.claim,
      firstStep:
        'List every current commitment on one page this week and pause or decline anything beyond the top two tracks.',
      cadence: cadenceScale.cap,
      riskWatchOut:
        'Optimistic estimates make side-projects feel small early on; check calendar capacity before saying yes.',
      measureOfProgress:
        'Count of quarters finished with no unplanned late-night crunch streaks.',
      targetMonths: 'Jan to Dec',
      conflictWarning: null,
    },
    {
      id: 'goal-protected-focus',
      title: 'Protect uninterrupted morning focus blocks',
      linkedInsightId: i1.id,
      linkedInsightClaim: i1.claim,
      firstStep:
        'Block a recurring morning calendar hold for the next 12 weeks and decline non-urgent calls inside it.',
      cadence: cadenceScale.block,
      riskWatchOut:
        'Standing meetings tend to creep into open blocks during busy delivery sprints.',
      measureOfProgress:
        'Percentage of weeks where at least one full focus block stayed uninterrupted.',
      targetMonths: 'Jan to Jun',
      conflictWarning:
        ambition === 'more'
          ? `Adding two four-hour blocks per week during ${busyMonthName} may tighten meeting slots in your historically busiest month.`
          : null,
    },
    {
      id: 'goal-post-launch-buffers',
      title: 'Schedule recovery buffers directly after heavy launches',
      linkedInsightId: i0.id,
      linkedInsightClaim: i0.claim,
      firstStep:
        'Identify your two heaviest upcoming launch windows and place two quiet buffer days on the calendar immediately afterward.',
      cadence: cadenceScale.breaks,
      riskWatchOut:
        'Post-launch relief makes it tempting to skip recovery and jump straight into the next backlog.',
      measureOfProgress:
        'Number of major launches followed by at least one fully offline recovery day and zero convenience-takeout streaks.',
      targetMonths: `${busyMonthName} and October`,
      conflictWarning: null,
    },
    {
      id: 'goal-friday-handoff-note',
      title: 'Keep documentation current in small weekly passes',
      linkedInsightId: i3.id,
      linkedInsightClaim: i3.claim,
      firstStep:
        'Create one shared decision log template and fill in three bullet points at the end of this week.',
      cadence: cadenceScale.docs,
      riskWatchOut:
        'Documentation is the first habit dropped when deadlines compress.',
      measureOfProgress:
        'Number of milestone reviews completed without follow-up feedback about missing handoff notes.',
      targetMonths: 'Ongoing',
      conflictWarning: null,
    },
  ];
}

export function generateMockStory(
  entries: ParsedEntry[],
  files: UploadedFileRecord[],
  privateKeywords: string[],
  tone: StoryTone,
  analysis: AnalysisResult | null,
): StoryResult {
  const publicEntries = filterPublicEntries(entries, files, privateKeywords);
  const metrics = analysis?.monthlyMetrics ?? buildMonthlyMetricsFromEntries(publicEntries);
  const year = analysis?.yearLabel ?? publicEntries[0]?.date.slice(0, 4) ?? '2026';

  const busiest = [...metrics].sort((a, b) => b.load - a.load)[0];
  const highestEnergy = [...metrics].sort((a, b) => b.energy - a.energy)[0];
  const spendTotal = publicEntries.reduce((s, e) => s + (e.amount ?? 0), 0);

  const headlineByTone: Record<StoryTone, string> = {
    reflective: `${year}: Learning to pace what matters`,
    professional: `${year} Annual Review: Delivery, Scope, and Sustainable Execution`,
    upbeat: `${year}: A year of sharper focus and steadier momentum`,
  };

  const bodyByTone = (reflective: string, professional: string, upbeat: string) => {
    if (tone === 'professional') return professional;
    if (tone === 'upbeat') return upbeat;
    return reflective;
  };

  const rawCards: StoryCard[] = [
    {
      id: 'story-1-theme',
      order: 1,
      kicker: 'Theme of the year',
      title: bodyByTone(
        'From reactive motion to deliberate pacing',
        'Shifting from ad-hoc capacity to focused execution',
        'Finding a rhythm that lasts',
      ),
      body: bodyByTone(
        `Looking across ${publicEntries.length} shared records from ${year}, the defining story was not simply how much got done—it was learning when to close the laptop and say no to extra noise.`,
        `Across ${publicEntries.length} non-private records spanning ${metrics.length} months, ${year} transitioned from overlapping project launches in H1 to structured async planning and capped priorities in H2.`,
        `Across ${publicEntries.length} moments recorded in ${year}, you turned early crunch lessons into calm, repeatable habits that carried you through the finish line.`,
      ),
      statLabel: 'Records included',
      statValue: String(publicEntries.length),
    },
    {
      id: 'story-2-highlights',
      order: 2,
      kicker: 'Key highlights',
      title: 'Narrow scope produced the best work',
      body: bodyByTone(
        'Moments like the March onboarding rewrite and uninterrupted morning focus blocks showed that calm constraints bring out clearer thinking than crowded calendars.',
        'Focused collaboration in March, async workflow changes in June, and coordinated summit and billing releases in October demonstrated strong delivery quality.',
        'Pairing sprints, protected morning blocks, and a smoother October release proved that focused weeks deliver real results without the late-night scramble.',
      ),
      statLabel: 'Strongest energy month',
      statValue: highestEnergy?.label ?? 'Jul 2026',
    },
    {
      id: 'story-3-hardest',
      order: 3,
      kicker: 'Hardest stretch',
      title: `${busiest?.label ?? 'April 2026'} tested every margin`,
      body: bodyByTone(
        'Overlapping launches, late-night catch-up work, and a week of takeout orders left little room to recover. Mid-year fatigue echoed that strain until priorities were reset.',
        `Peak operational load concentrated in ${busiest?.label ?? 'April 2026'}, driven by parallel cutovers and ad-hoc escalations that reduced documentation and recovery margins.`,
        `Even a tough stretch in ${busiest?.label ?? 'April 2026'} left behind clear, practical evidence about how much margin big releases really deserve.`,
      ),
      statLabel: 'Tracked load peak',
      statValue: busiest ? `${busiest.load}/10` : '9/10',
    },
    {
      id: 'story-4-turning',
      order: 4,
      kicker: 'Turning point',
      title: 'September changed the rules',
      body: bodyByTone(
        'Declining a side-project, capping active tracks at two, and switching Friday calls to a written memo created breathing room before the busiest launch of autumn.',
        'In September, formalizing a two-initiative cap and async weekly reporting directly improved October launch resilience and post-release recovery speed.',
        'One honest conversation in September unlocked a noticeably calmer autumn—showing how small boundary shifts compound fast.',
      ),
      statLabel: 'Pivot month',
      statValue: `Sep ${year}`,
    },
    {
      id: 'story-5-learned',
      order: 5,
      kicker: 'What was learned',
      title: 'Rest is part of the work, not an afterthought',
      body: bodyByTone(
        'A single offline week in July and two buffer days in October did more to restore clarity than weeks of powering through fatigue.',
        'Evidence from mid-year leave and October post-launch buffers confirms that scheduled downtime measurably reduces reactive friction.',
        'Protecting quiet days and clear handoff notes kept creative energy intact all the way into December.',
      ),
      statLabel: 'Public spend logged',
      statValue: spendTotal > 0 ? `$${Math.round(spendTotal).toLocaleString()}` : 'Not tracked',
    },
    {
      id: 'story-6-intention',
      order: 6,
      kicker: 'Next-year intention',
      title: 'Fewer commitments, clearer edges',
      body: bodyByTone(
        'Carry forward the discipline learned in September: two major commitments at a time, protected mornings, and scheduled recovery built in before the calendar fills.',
        'Enter next year with capped WIP limits, recurring focus blocks, proactive launch buffers, and lightweight weekly documentation.',
        'Step into next year ready to mentor, build thoughtfully, and keep space for the work that actually energizes you.',
      ),
      statLabel: 'Core habit',
      statValue: '2 major tracks max',
    },
  ];

  // Always audit and sanitize strictly against all private files, entries, and keywords
  const audited = auditAndSanitizeStory(
    headlineByTone[tone],
    rawCards,
    entries,
    files,
    privateKeywords,
  );

  return {
    tone,
    headline: audited.headline,
    cards: audited.cards,
    generatedAt: new Date().toISOString(),
    mode: 'mock',
    privacyAudit: audited.audit,
  };
}
