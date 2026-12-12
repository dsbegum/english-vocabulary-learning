import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  BarChart2,
  BookOpen,
  Check,
  RefreshCw,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  DAILY_SUMMARY,
  HOME_WELCOME,
  LEARNING_TOOLS,
  LEVEL_OPTIONS,
} from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';

const TOOL_ICONS = {
  archive: Archive,
  revision: RefreshCw,
  progress: BarChart2,
};

export default function HomePage({
  onNavigate,
  selectedLevel,
  onSelectLevel,
  pendingExamSession = null,
  onOpenPendingExam,
  onStartPracticeSession,
}) {
  const [isLevelChooserOpen, setIsLevelChooserOpen] = useState(false);
  const [pendingLevelSwitch, setPendingLevelSwitch] = useState(null);
  const [isSavingHomeLevel, setIsSavingHomeLevel] = useState(false);
  const [homeLevelError, setHomeLevelError] = useState('');
  const { currentUser, isProfileLoading, isSavingLevel, profileError } = useAuth();
  const isPracticeLockedByExam = Boolean(pendingExamSession);

  const selectedLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === selectedLevel
  );
  const pendingLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === pendingLevelSwitch?.levelCode
  );

  useEffect(() => {
    if (!isLevelChooserOpen && !pendingLevelSwitch) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSavingHomeLevel) {
        if (pendingLevelSwitch) {
          setPendingLevelSwitch(null);
          setHomeLevelError('');
        } else {
          setIsLevelChooserOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLevelChooserOpen, pendingLevelSwitch, isSavingHomeLevel]);

  const executeHomeLevelSave = async (levelCode, { startPractice = false } = {}) => {
    if (isSavingHomeLevel) {
      return;
    }
    setIsSavingHomeLevel(true);
    setHomeLevelError('');
    try {
      const result = await onSelectLevel(levelCode);
      if (result && result.ok === false) {
        setHomeLevelError(
          result.error || 'Could not save your selected level right now.'
        );
        return;
      }
      setPendingLevelSwitch(null);
      setIsLevelChooserOpen(false);
      if (startPractice && !isPracticeLockedByExam) {
        onStartPracticeSession?.(result?.level || levelCode);
        onNavigate('daily-practice');
      }
    } catch (error) {
      setHomeLevelError(
        error instanceof Error
          ? error.message
          : 'Could not save your selected level right now.'
      );
    } finally {
      setIsSavingHomeLevel(false);
    }
  };

  const handleSelectLevel = (levelCode) => {
    if (isSavingHomeLevel || isSavingLevel) {
      return;
    }
    setHomeLevelError('');
    if (levelCode === selectedLevel) {
      return;
    }
    if (selectedLevel) {
      setPendingLevelSwitch({ levelCode, startPractice: false });
      return;
    }
    executeHomeLevelSave(levelCode, { startPractice: false });
  };

  const handleOpenLevelChooser = () => {
    if (isPracticeLockedByExam) {
      return;
    }
    setHomeLevelError('');
    setIsLevelChooserOpen(true);
  };

  const handleCloseLevelChooser = () => {
    if (!isSavingHomeLevel) {
      setIsLevelChooserOpen(false);
    }
  };

  const handleConfirmLevel = (levelCode) => {
    if (isPracticeLockedByExam) {
      setIsLevelChooserOpen(false);
      return;
    }
    if (isSavingHomeLevel || isSavingLevel) {
      return;
    }
    setHomeLevelError('');
    if (levelCode === selectedLevel) {
      onStartPracticeSession?.(levelCode);
      setIsLevelChooserOpen(false);
      onNavigate('daily-practice');
      return;
    }
    if (selectedLevel) {
      setPendingLevelSwitch({ levelCode, startPractice: true });
      return;
    }
    executeHomeLevelSave(levelCode, { startPractice: true });
  };

  return (
    <div className="space-y-12 sm:space-y-14">
      <section
        aria-labelledby="welcome-heading"
        className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8"
      >
        <div className="flex flex-col justify-center lg:col-span-7 xl:col-span-8">
          <h1
            id="welcome-heading"
            className="max-w-2xl font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl lg:text-[2.625rem] lg:leading-[1.15]"
          >
            {HOME_WELCOME.heading}
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {HOME_WELCOME.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleOpenLevelChooser}
              disabled={isPracticeLockedByExam}
              aria-disabled={isPracticeLockedByExam}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:bg-slate-200 whitespace-nowrap shrink-0"
            >
              <span>Start Practice</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            {selectedLevelInfo && (
              <span className="text-sm text-slate-600">
                Level{' '}
                <span className="font-semibold text-teal-800">
                  {selectedLevelInfo.code}
                </span>{' '}
                &middot; {selectedLevelInfo.label}
              </span>
            )}
          </div>

          {pendingExamSession && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 flex flex-col gap-3 rounded-xl border border-teal-200 bg-teal-50/80 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <p className="text-sm leading-relaxed text-teal-950">
                  Complete the exam for your recent{' '}
                  <span className="font-semibold">
                    {pendingExamSession.level}
                  </span>{' '}
                  practice session (
                  <span className="tabular-nums">
                    {pendingExamSession.wordIds.length}{' '}
                    {pendingExamSession.wordIds.length === 1 ? 'word' : 'words'}
                  </span>
                  ) before starting your next session.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenPendingExam}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                <span>Take Exam</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <aside
          aria-label="Daily learning summary"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 xl:col-span-4"
        >
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              {DAILY_SUMMARY.title}
            </h2>
          </div>

          <dl className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
            {DAILY_SUMMARY.items.map((item) => (
              <div key={item.value} className="py-4 last:pb-0">
                <dt className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {item.value}
                </dt>
                <dd className="mt-1 text-sm text-slate-500">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>

      <section
        aria-labelledby="level-heading"
        className="border-t border-slate-200 pt-10"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h2
            id="level-heading"
            className="font-display text-xl font-semibold text-slate-900 sm:text-2xl"
          >
            Choose your starting level
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-slate-500">
              {currentUser && isProfileLoading
                ? 'Loading saved level...'
                : selectedLevelInfo
                  ? `Selected: ${selectedLevelInfo.code} · ${selectedLevelInfo.label}`
                  : 'Select a level to preview'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('placement-test')}
              className="cursor-pointer font-medium text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Take optional placement test
            </button>
            <span className="text-slate-300" aria-hidden="true">
              &middot;
            </span>
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="cursor-pointer font-medium text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Explore all levels
            </button>
          </div>
        </div>

        {(homeLevelError || (currentUser && profileError)) && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <p>{homeLevelError || profileError}</p>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
          {LEVEL_OPTIONS.map((level) => {
            const isSelected = selectedLevel === level.code;
            return (
              <button
                key={level.code}
                type="button"
                onClick={() => handleSelectLevel(level.code)}
                aria-pressed={isSelected}
                className={joinClasses(
                  'flex min-h-24 cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/80'
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={joinClasses(
                      'text-lg font-semibold tracking-tight tabular-nums',
                      isSelected ? 'text-teal-900' : 'text-slate-900'
                    )}
                  >
                    {level.code}
                  </span>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <span
                  className={joinClasses(
                    'mt-2 text-sm leading-snug',
                    isSelected ? 'font-medium text-teal-800' : 'text-slate-600'
                  )}
                >
                  {level.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="tools-heading"
        className="border-t border-slate-200 pt-10"
      >
        <h2
          id="tools-heading"
          className="font-display text-xl font-semibold text-slate-900 sm:text-2xl"
        >
          Learning tools
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {LEARNING_TOOLS.map((tool) => {
            const IconComponent = TOOL_ICONS[tool.id];
            const targetRoute =
              tool.id === 'archive'
                ? 'archive'
                : tool.id === 'revision'
                  ? 'revision'
                  : tool.id === 'progress'
                    ? 'progress'
                    : null;

            if (!targetRoute) {
              return (
                <article
                  key={tool.id}
                  className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500">
                        <IconComponent className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        Coming soon
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-semibold text-slate-900">
                      {tool.title}
                    </h3>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {tool.description}
                    </p>
                  </div>
                </article>
              );
            }

            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(targetRoute)}
                className="flex h-full cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors duration-150 hover:border-teal-300 hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                      <IconComponent className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    {tool.title}
                  </h3>

                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {tool.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {isLevelChooserOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={handleCloseLevelChooser}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="level-chooser-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-lg sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="level-chooser-title"
                  className="font-display text-2xl font-semibold tracking-tight text-slate-900"
                >
                  Choose your level for Daily Practice
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {selectedLevelInfo
                    ? `Your current level is ${selectedLevelInfo.code} (${selectedLevelInfo.label}). Select any level below to continue.`
                    : 'Select one of the six CEFR levels below to get started.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseLevelChooser}
                aria-label="Close level chooser"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {LEVEL_OPTIONS.map((level) => {
                const isSelected = selectedLevel === level.code;
                return (
                  <button
                    key={level.code}
                    type="button"
                    onClick={() => handleConfirmLevel(level.code)}
                    aria-pressed={isSelected}
                    className={joinClasses(
                      'flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600'
                        : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/80'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={joinClasses(
                          'font-display text-lg font-semibold tabular-nums',
                          isSelected ? 'text-teal-900' : 'text-slate-900'
                        )}
                      >
                        {level.code} &mdash; {level.label}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
                          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Current</span>
                        </span>
                      )}
                    </div>

                    <span className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {level.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleCloseLevelChooser}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>

              {selectedLevelInfo && (
                <button
                  type="button"
                  onClick={() => handleConfirmLevel(selectedLevelInfo.code)}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                >
                  <span>
                    Continue with {selectedLevelInfo.code}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {pendingLevelInfo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => {
            if (!isSavingHomeLevel) {
              setPendingLevelSwitch(null);
              setHomeLevelError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-confirm-level-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="home-confirm-level-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Change selected level to {pendingLevelInfo.code}?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {selectedLevelInfo ? (
                  <>
                    You are changing your selected learning level from{' '}
                    <span className="font-semibold text-slate-900">
                      {selectedLevelInfo.code} — {selectedLevelInfo.label}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-teal-800">
                      {pendingLevelInfo.code} — {pendingLevelInfo.label}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    You are setting your selected learning level to{' '}
                    <span className="font-semibold text-teal-800">
                      {pendingLevelInfo.code} — {pendingLevelInfo.label}
                    </span>
                    .
                  </>
                )}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                Your learned vocabulary, archive, difficult or mastered statuses, previous practice sessions, exam results, and placement test results will remain unchanged.
              </p>
            </div>

            {homeLevelError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <p>{homeLevelError}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isSavingHomeLevel}
                onClick={() => {
                  setPendingLevelSwitch(null);
                  setHomeLevelError('');
                }}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSavingHomeLevel}
                onClick={() =>
                  executeHomeLevelSave(pendingLevelInfo.code, {
                    startPractice: Boolean(pendingLevelSwitch?.startPractice),
                  })
                }
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSavingHomeLevel
                    ? 'Saving...'
                    : homeLevelError
                      ? 'Retry Save'
                      : pendingLevelSwitch?.startPractice
                        ? `Confirm & Start ${pendingLevelInfo.code}`
                        : `Confirm ${pendingLevelInfo.code}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
