import { parseUploadedFileContent } from './parsers.ts';
import type { ParsedEntry, UploadedFileRecord } from './types.ts';

export const SAMPLE_JOURNAL_MD = `## 2026-01-12 Quiet reset after December
Started the year slowly with clear priorities. Wrote down two product milestones and blocked Tuesday mornings for deep writing. Sleep averaged around seven hours and weekends felt unhurried.

## 2026-01-28 Momentum without rushing
Finished the discovery brief ahead of review. Noticeable difference when I keep meetings clustered in the afternoon instead of scattered across the day.

## 2026-02-14 First scope drift
Agreed to take on the quarterly vendor migration in addition to the roadmap work. Told myself it would only add three hours a week, though the checklist already looks crowded.

## 2026-02-26 Skipping midweek walks
Cancelled three lunch breaks this week to prepare slide decks. Still feeling steady overall, but starting to check messages after 8 pm.

## 2026-03-11 Mixed feedback on Q1 demo
The stakeholder review went fine functionally, yet feedback focused on missing documentation rather than the core workflow. Felt slightly defensive before admitting the handoff docs were rushed.

## 2026-03-27 Strong sprint with Maya
Paired closely with Maya on the onboarding rewrite. High energy all week because the scope was narrow and we shipped daily increments.

## 2026-04-09 Calendar overload begins
Four back-to-back launches landed on the same fortnight. Every morning started with twenty unread threads and I stopped touching the journal for nearly two weeks.

## 2026-04-24 Working late to catch up
Put in two ten-hour days finishing the migration cutover. Ordered takeout four nights in a row. Relief when it launched, but head felt foggy all weekend.

## 2026-05-06 Fatigue lingering from April
Still saying yes to ad-hoc requests out of habit. Had to reschedule a friend dinner twice. Notice that I underestimate how much recovery time a big release requires.

## 2026-05-19 Family health scare check-in
Spent two evenings helping my dad through cardiology appointments and sorting insurance paperwork. Keeping these details private, though it clearly lowered my bandwidth at work this month.

## 2026-06-15 Steady midpoint review
Took a half-day offline to clear my desk and close old tickets. Mood improved as soon as two recurring status meetings moved to async updates.

## 2026-07-10 Restorative week away
Five days by the coast with email turned off. Read two books, slept well, and felt creative again for the first time since March. Proves rest actually resets perspective rather than just pausing fatigue.

## 2026-07-29 Quiet return to focus
Came back from leave and deliberately protected Monday mornings. Output felt higher in four focused hours than in entire reactive weeks earlier in the year.

## 2026-08-13 Low energy and frustration
Energy dipped sharply in mid-August. Small bugs felt disproportionately irritating and my attention fragmented after 2 pm. Not sure if it was the heat, poor sleep, or accumulated backlog.

## 2026-08-26 Counseling session reflection
Talked through perfectionism and the habit of absorbing unowned team work. Helpful reminder that being reliable does not mean being permanently available.

## 2026-09-08 Turning point on boundaries
Had a direct conversation with my manager to decline the October side-project and cap active commitments at two major initiatives. Immediate sense of relief.

## 2026-09-24 Async norms paying off
Replaced the Friday sync with a written weekly memo. Whole team spent fewer hours on calls and decisions were easier to find later.

## 2026-10-14 Heavy launch month but contained
October was still the busiest delivery window of the year with the annual summit and billing release. Unlike April, I kept evenings mostly offline and delegated rehearsal notes.

## 2026-10-29 Post-launch pause scheduled
Built two buffer days into the calendar right after release. No late-night takeout streak this time. Recovery felt faster and steadier.

## 2026-11-18 Mentor conversation and clarity
Met with Priya for coffee and mapped out what next year should look like. Realized I enjoyed architectural planning and mentoring far more than firefighting last-minute requests.

## 2026-12-06 Calm close to the year
Wrapping up documentation cleanly before the break. Looking back, September marked a real shift from reactive overcommitment to deliberate pacing.
`;

export const SAMPLE_CALENDAR_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Year in Review Analyst//Sample Calendar 2026//EN
BEGIN:VEVENT
DTSTART:20260108T090000Z
SUMMARY:Deep work block - annual planning
DESCRIPTION:Protected three-hour session to draft Q1 goals
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260116T140000Z
SUMMARY:Product roadmap kickoff
DESCRIPTION:Aligned milestones with engineering and design leads
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20260205T150000Z
SUMMARY:Vendor migration scoping call
DESCRIPTION:Added migration tracking to Q1-Q2 workload
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20260219T160000Z
SUMMARY:Stakeholder check-in
DESCRIPTION:Reviewed scope additions and timeline tradeoffs
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260304T100000Z
SUMMARY:Architecture review
DESCRIPTION:System walkthrough with platform team
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20260312T150000Z
SUMMARY:Q1 demo review
DESCRIPTION:Presented progress; action item to tighten documentation
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260324T093000Z
SUMMARY:Pairing session with Maya
DESCRIPTION:Onboarding flow rewrite and copy cleanup
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260402T090000Z
SUMMARY:Emergency triage standup
DESCRIPTION:Unplanned defect review before launch window
CATEGORIES:Urgent
END:VEVENT
BEGIN:VEVENT
DTSTART:20260407T110000Z
SUMMARY:Migration rehearsal meeting
DESCRIPTION:Cross-team dry run and rollback checklist
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260414T130000Z
SUMMARY:Release war room
DESCRIPTION:All-afternoon launch coordination across four teams
CATEGORIES:Urgent
END:VEVENT
BEGIN:VEVENT
DTSTART:20260421T160000Z
SUMMARY:Late evening stakeholder sync
DESCRIPTION:Extended call to resolve cutover dependencies
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260424T083000Z
SUMMARY:Production cutover day
DESCRIPTION:Ten-hour deployment shift with post-launch monitoring
CATEGORIES:Urgent
END:VEVENT
BEGIN:VEVENT
DTSTART:20260505T100000Z
SUMMARY:Ad-hoc support escalation
DESCRIPTION:Pulled into legacy billing incident
CATEGORIES:Urgent
END:VEVENT
BEGIN:VEVENT
DTSTART:20260512T140000Z
SUMMARY:Quarterly planning workshop
DESCRIPTION:Full-day session on H2 priorities
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260519T180000Z
SUMMARY:Cardiology clinic visit with dad
DESCRIPTION:Family appointment and follow-up schedule
CATEGORIES:Personal
END:VEVENT
BEGIN:VEVENT
DTSTART:20260527T150000Z
SUMMARY:Design critique
DESCRIPTION:Reviewed Q2 usability test findings
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20260611T100000Z
SUMMARY:Async workflow retro
DESCRIPTION:Converted two recurring status calls to written updates
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260623T130000Z
SUMMARY:Midyear backlog cleanup
DESCRIPTION:Closed stale issues and archived completed docs
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260708T000000Z
SUMMARY:Coastal leave - offline week
DESCRIPTION:Five days away with work notifications paused
CATEGORIES:Rest
END:VEVENT
BEGIN:VEVENT
DTSTART:20260728T090000Z
SUMMARY:Protected Monday focus block
DESCRIPTION:Four uninterrupted hours on core spec
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260806T140000Z
SUMMARY:Bug backlog triage
DESCRIPTION:Reviewed rising queue of minor defects
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20260818T110000Z
SUMMARY:Overlapping roadmap syncs
DESCRIPTION:Three consecutive meetings with no breaks
CATEGORIES:Meeting
END:VEVENT
BEGIN:VEVENT
DTSTART:20260826T170000Z
SUMMARY:Counseling session
DESCRIPTION:Biweekly reflection on pacing and boundaries
CATEGORIES:Personal
END:VEVENT
BEGIN:VEVENT
DTSTART:20260908T103000Z
SUMMARY:Scope alignment with manager
DESCRIPTION:Declined October side-project and capped active work to two tracks
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20260922T150000Z
SUMMARY:First written weekly memo
DESCRIPTION:Replaced synchronous Friday status meeting
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20261006T100000Z
SUMMARY:Summit rehearsal run
DESCRIPTION:Finalized presentation flow and delegated notes
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20261013T090000Z
SUMMARY:Annual summit keynote day
DESCRIPTION:Full-day external conference and Q&A sessions
CATEGORIES:Event
END:VEVENT
BEGIN:VEVENT
DTSTART:20261020T110000Z
SUMMARY:Billing release coordination
DESCRIPTION:Staged rollout with clear escalation roles
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20261027T140000Z
SUMMARY:Post-launch debrief
DESCRIPTION:Documented lessons while energy remained steady
CATEGORIES:Work
END:VEVENT
BEGIN:VEVENT
DTSTART:20261029T000000Z
SUMMARY:Scheduled buffer recovery day
DESCRIPTION:Two quiet days blocked after October launch
CATEGORIES:Rest
END:VEVENT
BEGIN:VEVENT
DTSTART:20261118T083000Z
SUMMARY:Mentor coffee with Priya
DESCRIPTION:Discussed next year growth toward architecture and mentoring
CATEGORIES:Growth
END:VEVENT
BEGIN:VEVENT
DTSTART:20261209T100000Z
SUMMARY:End-of-year wrap and handoff
DESCRIPTION:Archived docs and planned January start
CATEGORIES:Focus
END:VEVENT
END:VCALENDAR
`;

export const SAMPLE_EXPENSES_CSV = `Date,Description,Category,Amount,Private
2026-01-10,Books on product strategy,Learning,64.00,false
2026-01-22,Neighborhood grocery run,Groceries,118.50,false
2026-02-08,Coffee shop deep work sessions,Workspace,32.40,false
2026-02-25,Late takeout after slide deck work,Takeout,48.90,false
2026-03-14,Team lunch after onboarding rewrite,Dining,86.00,false
2026-03-29,Running shoes replacement,Health,135.00,false
2026-04-08,Weeknight takeout order,Takeout,54.20,false
2026-04-12,Late-night delivery during rehearsal,Takeout,61.80,false
2026-04-18,Weekend coffee and pastries,Dining,41.50,false
2026-04-23,Takeout dinner during migration crunch,Takeout,58.40,false
2026-04-25,Emergency rideshare home after cutover,Transport,44.00,false
2026-05-07,Midweek takeout dinner,Takeout,49.60,false
2026-05-19,Hospital parking and pharmacy copay,Health,72.00,true
2026-05-24,Home desk lamp and cable organizer,Workspace,94.00,false
2026-06-12,Local farmers market groceries,Groceries,89.30,false
2026-06-21,Online writing workshop fee,Learning,120.00,false
2026-07-08,Coastal cabin rental deposit,Travel,620.00,false
2026-07-11,Train tickets for coast trip,Travel,148.00,false
2026-07-24,Groceries and meal prep,Groceries,112.60,false
2026-08-11,Convenience delivery order,Takeout,52.30,false
2026-08-17,Iced coffee and lunch out,Dining,36.80,false
2026-08-26,Counseling session copay,Health,65.00,true
2026-09-10,Notebook and fountain pen refills,Learning,38.00,false
2026-09-25,Groceries home cooking week,Groceries,96.40,false
2026-10-13,Summit travel and hotel,Travel,485.00,false
2026-10-19,Team celebration dinner,Dining,112.00,false
2026-11-18,Coffee with mentor Priya,Growth,18.50,false
2026-12-04,Annual cloud backup subscription,Tools,99.00,false
`;

export const DEFAULT_SAMPLE_PRIVATE_KEYWORDS = ['cardiology', 'counseling', 'pharmacy'];

export function loadSampleYearDataset(): {
  files: UploadedFileRecord[];
  entries: ParsedEntry[];
  privateKeywords: string[];
} {
  const journalRes = parseUploadedFileContent(
    'journal-notes-2026.md',
    SAMPLE_JOURNAL_MD,
    SAMPLE_JOURNAL_MD.length,
    'sample-journal-2026',
  );
  const calendarRes = parseUploadedFileContent(
    'calendar-export-2026.ics',
    SAMPLE_CALENDAR_ICS,
    SAMPLE_CALENDAR_ICS.length,
    'sample-calendar-2026',
  );
  const expenseRes = parseUploadedFileContent(
    'expenses-2026.csv',
    SAMPLE_EXPENSES_CSV,
    SAMPLE_EXPENSES_CSV.length,
    'sample-expenses-2026',
  );

  const files = [journalRes.file, calendarRes.file, expenseRes.file].filter(
    (f): f is UploadedFileRecord => Boolean(f),
  );

  // Mark the sensitive family health entry private by default to demonstrate privacy controls
  const entries = [
    ...journalRes.entries,
    ...calendarRes.entries,
    ...expenseRes.entries,
  ].map((entry) => {
    if (
      entry.title.toLowerCase().includes('family health scare') ||
      entry.title.toLowerCase().includes('cardiology') ||
      entry.title.toLowerCase().includes('counseling')
    ) {
      return { ...entry, isPrivate: true };
    }
    return entry;
  });

  return {
    files,
    entries,
    privateKeywords: [...DEFAULT_SAMPLE_PRIVATE_KEYWORDS],
  };
}
