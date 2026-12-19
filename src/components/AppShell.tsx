import {
  BarChart3,
  Calendar,
  Compass,
  FileUp,
  Lightbulb,
  MessageSquare,
  Share2,
  Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppScreen } from '../shared/types.ts';

const NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: typeof FileUp }> = [
  { id: 'upload', label: 'Upload & Privacy', icon: FileUp },
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'ask', label: 'Ask & Challenge', icon: MessageSquare },
  { id: 'plan', label: 'Next-Year Plan', icon: Compass },
  { id: 'share', label: 'Share Story', icon: Share2 },
];

const STEPPER_STEPS: Array<{ id: AppScreen; label: string; matches: AppScreen[] }> = [
  { id: 'upload', label: 'Upload', matches: ['upload'] },
  { id: 'overview', label: 'Review', matches: ['overview', 'insights'] },
  { id: 'ask', label: 'Ask', matches: ['ask'] },
  { id: 'plan', label: 'Plan', matches: ['plan'] },
  { id: 'share', label: 'Share', matches: ['share'] },
];

export function AppShell({
  activeScreen,
  hasData,
  hasAnalysis,
  privateCount,
  onNavigate,
  onRequestDeleteAll,
  children,
}: {
  activeScreen: AppScreen;
  hasData: boolean;
  hasAnalysis: boolean;
  privateCount: number;
  onNavigate: (screen: AppScreen) => void;
  onRequestDeleteAll: () => void;
  children: ReactNode;
}) {
  if (activeScreen === 'welcome') {
    return (
      <div className="min-h-screen bg-[#FAFAF8] text-[#1A1F2B]">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <header className="border-b border-[#E3E5E8] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <Calendar className="h-5 w-5 text-[#1F5F5B]" aria-hidden="true" />
              <span className="text-base font-semibold tracking-tight text-[#1A1F2B]">
                Year in Review Analyst
              </span>
            </div>
            {hasData && (
              <button
                type="button"
                onClick={() => onNavigate(hasAnalysis ? 'overview' : 'upload')}
                className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Return to session
              </button>
            )}
          </div>
        </header>
        <main id="main-content">{children}</main>
      </div>
    );
  }

  const activeStepIndex = STEPPER_STEPS.findIndex((s) =>
    s.matches.includes(activeScreen),
  );

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A1F2B] flex flex-col lg:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop Left Navigation */}
      <aside
        aria-label="Primary navigation"
        className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[#E3E5E8] bg-white"
      >
        <div className="flex items-center gap-2.5 border-b border-[#E3E5E8] px-5 py-5">
          <button
            type="button"
            onClick={() => onNavigate('welcome')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <Calendar className="h-5 w-5 shrink-0 text-[#1F5F5B]" aria-hidden="true" />
            <span className="text-base font-semibold tracking-tight text-[#1A1F2B]">
              Year in Review
            </span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EBF4F3] text-[#1F5F5B]'
                    : 'text-[#4A5260] hover:bg-[#FAFAF8] hover:text-[#1A1F2B]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E3E5E8] p-4 space-y-3">
          {privateCount > 0 && (
            <p className="text-xs text-[#4A5260] tabular-nums">
              {privateCount} {privateCount === 1 ? 'item' : 'items'} marked private
            </p>
          )}
          <button
            type="button"
            onClick={onRequestDeleteAll}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-3 py-2 text-sm font-medium text-[#4A5260] hover:border-[#D9B8B8] hover:bg-[#FAF0F0] hover:text-[#6E1F1F] transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Delete all my data</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header + Progress Stepper */}
        <header className="no-print border-b border-[#E3E5E8] bg-white">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => onNavigate('welcome')}
                className="flex items-center gap-2 text-sm font-semibold text-[#1A1F2B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calendar className="h-4 w-4 text-[#1F5F5B]" aria-hidden="true" />
                <span>Year in Review</span>
              </button>
            </div>

            {/* Progress Stepper */}
            <nav
              aria-label="Workflow progress"
              className="hidden sm:flex items-center gap-1 lg:gap-2 overflow-x-auto"
            >
              {STEPPER_STEPS.map((step, index) => {
                const isCurrent = step.matches.includes(activeScreen);
                const isDone = activeStepIndex > index;
                return (
                  <div key={step.id} className="flex items-center gap-1 lg:gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate(step.id)}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={`inline-flex min-h-[36px] items-center gap-2 rounded-md px-2.5 py-1 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isCurrent
                          ? 'bg-[#EBF4F3] font-semibold text-[#1F5F5B]'
                          : isDone
                            ? 'font-medium text-[#1A1F2B] hover:bg-[#FAFAF8]'
                            : 'text-[#4A5260] hover:bg-[#FAFAF8]'
                      }`}
                    >
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs tabular-nums ${
                          isCurrent
                            ? 'bg-[#1F5F5B] text-white'
                            : isDone
                              ? 'bg-[#D6E6E4] text-[#1F5F5B]'
                              : 'bg-[#EEF0F2] text-[#4A5260]'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span>{step.label}</span>
                    </button>
                    {index < STEPPER_STEPS.length - 1 && (
                      <span className="h-px w-4 bg-[#E3E5E8]" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onRequestDeleteAll}
                className="lg:hidden inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E3E5E8] bg-white px-3 py-1.5 text-xs font-medium text-[#4A5260] hover:text-[#6E1F1F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete data</span>
              </button>
            </div>
          </div>

          {/* Mobile Tab Bar */}
          <nav
            aria-label="Mobile navigation"
            className="flex lg:hidden overflow-x-auto border-t border-[#E3E5E8] px-2 py-1 gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EBF4F3] text-[#1F5F5B]'
                      : 'text-[#4A5260] hover:text-[#1A1F2B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main
          id="main-content"
          className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8 max-w-[1160px] w-full mx-auto"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
