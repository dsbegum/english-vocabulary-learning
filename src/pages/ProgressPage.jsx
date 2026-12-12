import { useMemo } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  BarChart2,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Flame,
  LogIn,
  RefreshCw,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';
import { computeProgressDashboardStats } from '../utils/progressUtils.js';

function formatShortDate(isoString) {
  if (!isoString) {
    return '';
  }
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export default function ProgressPage({
  selectedLevel = null,
  vocabularyList = [],
  learnedWordIds = [],
  wordStatuses = {},
  practiceSessions = [],
  examHistory = [],
  onNavigate,
}) {
  const {
    currentUser,
    isAuthLoading,
    userProfile,
    isProfileLoading,
    profileError,
    retryLoadProfile,
  } = useAuth();

  const activeLevel = currentUser
    ? userProfile?.selectedLevel ?? selectedLevel ?? null
    : null;
  const activeLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === activeLevel
  );

  const stats = useMemo(
    () =>
      computeProgressDashboardStats({
        selectedLevel: activeLevel,
        vocabularyList,
        learnedWordIds,
        wordStatuses,
        practiceSessions,
        examHistory,
      }),
    [
      activeLevel,
      vocabularyList,
      learnedWordIds,
      wordStatuses,
      practiceSessions,
      examHistory,
    ]
  );

  if (isAuthLoading) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
        <p className="text-sm font-medium text-slate-600">
          Loading your progress dashboard...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <section aria-labelledby="progress-guest-heading" className="space-y-2">
          <h1
            id="progress-guest-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
          >
            Progress Dashboard
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Sign in to view your saved vocabulary progress, daily learning streak, exam performance, and revision needs.
          </p>
        </section>

        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <BarChart2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Sign in to access your personal dashboard
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Your progress statistics are private to your participant account and stored securely in Cloud Firestore.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sign-in')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('create-account')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Create Account</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const {
    vocabularyProgress,
    dailyCompletion,
    examPerformance,
    revisionSummary,
    streak,
    recentSessions,
  } = stats;

  const isBrandNewParticipant =
    vocabularyProgress.totalUniqueLearned === 0 &&
    dailyCompletion.totalCompletedSessions === 0 &&
    examPerformance.totalAttempts === 0;

  const max7DayWords = dailyCompletion.recent7Days.reduce(
    (maxVal, day) => (day.wordsCount > maxVal ? day.wordsCount : maxVal),
    0
  );

  return (
    <div className="space-y-8 sm:space-y-10">
      <section
        aria-labelledby="progress-heading"
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="max-w-2xl space-y-2">
          <h1
            id="progress-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Progress Dashboard
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            Overview of your saved CEFR level, learned vocabulary, daily study habit, exam scores, and words needing revision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('daily-practice')}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
          >
            <span>Daily Practice</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
          >
            <User className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Account</span>
          </button>
        </div>
      </section>

      {profileError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <p>{profileError}</p>
          </div>

          <button
            type="button"
            onClick={retryLoadProfile}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Profile</span>
          </button>
        </div>
      )}

      {isBrandNewParticipant && (
        <section
          aria-live="polite"
          className="rounded-xl border border-teal-200 bg-teal-50/50 p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-white text-teal-700">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Ready to start your first vocabulary session
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Your dashboard tracks unique words learned, daily sessions, exam performance, and streaks once you complete your first five-word practice session.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate(activeLevel ? 'daily-practice' : 'levels')
              }
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <span>
                {activeLevel ? 'Start First Practice' : 'Choose Your Level'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* 1. Primary 4 KPI cards */}
      <section aria-label="Progress summary metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Selected CEFR Level */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Selected CEFR Level
                </span>
                <BookOpen className="h-4 w-4 text-teal-700" aria-hidden="true" />
              </div>

              {isProfileLoading ? (
                <p className="mt-3 text-sm font-medium text-slate-500">
                  Loading profile...
                </p>
              ) : profileError ? (
                <p className="mt-3 text-sm font-medium text-red-700">
                  Level unavailable right now
                </p>
              ) : activeLevelInfo ? (
                <>
                  <p className="mt-2 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                    {activeLevelInfo.code}{' '}
                    <span className="text-base font-medium text-slate-600">
                      &middot; {activeLevelInfo.label}
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Active profile learning level
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 font-display text-lg font-semibold text-slate-800">
                    Not selected yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Choose a CEFR level to begin daily practice.
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className="cursor-pointer text-xs font-semibold text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                {activeLevelInfo ? 'Change CEFR Level' : 'Select a Level'}
              </button>
            </div>
          </article>

          {/* Unique Words Learned */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Unique Words Learned
                </span>
                <CheckCircle2
                  className="h-4 w-4 text-teal-700"
                  aria-hidden="true"
                />
              </div>

              <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
                {vocabularyProgress.totalUniqueLearned}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                Across {dailyCompletion.totalCompletedSessions} completed{' '}
                {dailyCompletion.totalCompletedSessions === 1
                  ? 'session'
                  : 'sessions'}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('archive')}
                className="cursor-pointer text-xs font-semibold text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                Open Vocabulary Archive
              </button>
            </div>
          </article>

          {/* Learning Streak */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Learning Streak
                </span>
                <Flame className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </div>

              <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
                {streak.currentStreak}{' '}
                <span className="text-base font-medium text-slate-600">
                  {streak.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                Longest streak: {streak.longestStreak}{' '}
                {streak.longestStreak === 1 ? 'day' : 'days'} &middot;{' '}
                {streak.totalLearningDays} active{' '}
                {streak.totalLearningDays === 1 ? 'day' : 'days'}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
              {streak.activeToday ? (
                <span className="font-medium text-teal-800">
                  Completed a session today
                </span>
              ) : streak.retainedFromYesterday ? (
                <span>Complete 1 session today to extend streak</span>
              ) : (
                <span>Complete a 5-word session to start a streak</span>
              )}
            </div>
          </article>

          {/* Words Needing Revision */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Words Needing Revision
                </span>
                <RefreshCw
                  className="h-4 w-4 text-amber-700"
                  aria-hidden="true"
                />
              </div>

              <p className="mt-2 font-display text-3xl font-semibold text-slate-900 tabular-nums">
                {revisionSummary.difficultCount}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {revisionSummary.masteredCount} mastered &middot;{' '}
                {revisionSummary.standardLearnedCount} standard learned
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('revision')}
                className="cursor-pointer text-xs font-semibold text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                Open Revision Mode
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 2. Vocabulary Progress by CEFR Level + Daily Learning Completion */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="vocab-by-level-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="vocab-by-level-heading"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Vocabulary by CEFR Level
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Unique words learned across A1–C2. Repeated reviews or exam retries are not double-counted.
              </p>
            </div>
            <span className="text-sm font-semibold text-teal-800 tabular-nums whitespace-nowrap">
              {vocabularyProgress.totalUniqueLearned} total
            </span>
          </div>

          {vocabularyProgress.totalUniqueLearned === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-600">
              No unique learned words recorded yet. Complete a five-word practice session to start building your vocabulary breakdown.
            </div>
          ) : (
            <div className="space-y-3">
              {vocabularyProgress.byLevel.map((row) => {
                const widthPercent =
                  vocabularyProgress.maxLevelCount > 0 && row.count > 0
                    ? Math.max(
                        8,
                        Math.round(
                          (row.count / vocabularyProgress.maxLevelCount) * 100
                        )
                      )
                    : 0;
                const isActive = activeLevel === row.level;

                return (
                  <div key={row.level} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {row.level}
                        </span>
                        <span className="text-slate-600">{row.label}</span>
                        {isActive && (
                          <span className="text-xs font-semibold text-teal-800">
                            &middot; Current
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {row.count} {row.count === 1 ? 'word' : 'words'}
                      </span>
                    </div>

                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                      aria-label={`${row.level}: ${row.count} unique words learned`}
                    >
                      <div
                        className={joinClasses(
                          'h-full rounded-full transition-all duration-300',
                          row.count > 0
                            ? isActive
                              ? 'bg-teal-700'
                              : 'bg-teal-500'
                            : 'bg-transparent'
                        )}
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          aria-labelledby="daily-completion-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="daily-completion-heading"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Daily Learning Activity
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Completed five-word sessions based on your local calendar date ({dailyCompletion.todayKey || 'Today'}).
              </p>
            </div>
            <CalendarCheck
              className="h-5 w-5 shrink-0 text-teal-700"
              aria-hidden="true"
            />
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Sessions completed today
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                {dailyCompletion.sessionsCompletedToday}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <dt className="text-xs font-medium text-slate-500">
                New words learned today
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums">
                {dailyCompletion.newWordsLearnedToday}
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Last 7 days (words learned per day)
              </span>
              <span>Incomplete sessions excluded</span>
            </div>

            <div className="grid grid-cols-7 gap-2 pt-1">
              {dailyCompletion.recent7Days.map((day) => {
                const barHeight =
                  max7DayWords > 0 && day.wordsCount > 0
                    ? Math.max(
                        18,
                        Math.round((day.wordsCount / max7DayWords) * 100)
                      )
                    : 0;

                return (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center gap-1.5"
                    title={`${day.dateKey}: ${day.sessionsCount} sessions, ${day.wordsCount} words`}
                  >
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {day.wordsCount}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center rounded-md bg-slate-100 p-1">
                      <div
                        className={joinClasses(
                          'w-full rounded-sm transition-all duration-300',
                          day.wordsCount > 0 ? 'bg-teal-600' : 'bg-transparent'
                        )}
                        style={{ height: `${barHeight}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 truncate max-w-full">
                      {day.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 3. Daily Exam Performance + Revision Focus */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="exam-perf-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 lg:col-span-2"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="exam-perf-heading"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Daily Exam Performance
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Tracks submitted daily vocabulary exams only (excludes archive exams and optional placement tests).
              </p>
            </div>
            <ClipboardCheck
              className="h-5 w-5 shrink-0 text-teal-700"
              aria-hidden="true"
            />
          </div>

          {examPerformance.totalAttempts === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-5 space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                No daily exam results yet
              </p>
              <p className="text-sm text-slate-600">
                Complete a five-word daily practice session and submit its daily exam to see your average score and score trend here.
              </p>
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    Daily exam attempts
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                    {examPerformance.totalAttempts}
                  </dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    Average daily score
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums">
                    {examPerformance.averageScore}%
                  </dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    Most recent exam
                  </dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                    {examPerformance.latestAttempt.scorePercentage}%
                  </dd>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {examPerformance.latestAttempt.level} &middot;{' '}
                    {formatShortDate(examPerformance.latestAttempt.completedAt)}
                  </p>
                </div>
              </dl>

              {examPerformance.recentTrend.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      Recent daily exam score trend (oldest to latest)
                    </span>
                    <span className="tabular-nums">
                      Last {examPerformance.recentTrend.length}{' '}
                      {examPerformance.recentTrend.length === 1
                        ? 'attempt'
                        : 'attempts'}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {examPerformance.recentTrend.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex flex-col items-center gap-1.5"
                        title={`${item.level} · ${item.scorePercentage}% (${item.correctCount}/${item.totalQuestions}) · ${formatShortDate(item.completedAt)}`}
                      >
                        <span className="text-xs font-semibold text-slate-800 tabular-nums">
                          {item.scorePercentage}%
                        </span>
                        <div className="flex h-20 w-full items-end justify-center rounded-md bg-slate-100 p-1">
                          <div
                            className={joinClasses(
                              'w-full rounded-sm transition-all duration-300',
                              item.scorePercentage >= 75
                                ? 'bg-teal-700'
                                : item.scorePercentage >= 50
                                  ? 'bg-teal-500'
                                  : 'bg-amber-500'
                            )}
                            style={{
                              height: `${Math.max(12, item.scorePercentage)}%`,
                            }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          {item.level} #{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section
          aria-labelledby="revision-section-heading"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="space-y-4">
            <div>
              <h2
                id="revision-section-heading"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Revision &amp; Word Status
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Reflects your saved difficult and mastered flags from the Vocabulary Archive.
              </p>
            </div>

            <dl className="divide-y divide-slate-100 border-y border-slate-100 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Marked difficult</dt>
                <dd className="font-semibold text-amber-800 tabular-nums">
                  {revisionSummary.difficultCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Marked mastered</dt>
                <dd className="font-semibold text-teal-800 tabular-nums">
                  {revisionSummary.masteredCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Standard learned</dt>
                <dd className="font-semibold text-slate-800 tabular-nums">
                  {revisionSummary.standardLearnedCount}
                </dd>
              </div>
            </dl>

            {revisionSummary.difficultWords.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-600">
                  Difficult words to revisit
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {revisionSummary.difficultWords
                    .slice(0, 6)
                    .map((item) => `${item.word} (${item.level})`)
                    .join(', ')}
                  {revisionSummary.difficultWords.length > 6
                    ? ` +${revisionSummary.difficultWords.length - 6} more`
                    : ''}
                </p>
              </div>
            ) : revisionSummary.latestExamRevisionWords.length > 0 ? (
              <p className="text-xs leading-relaxed text-slate-600">
                Latest daily exam flagged{' '}
                <span className="font-semibold text-slate-800">
                  {revisionSummary.latestExamRevisionWords
                    .map((item) => item.word)
                    .join(', ')}
                </span>{' '}
                for additional review.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-slate-500">
                No words are currently marked as difficult. You can flag any word in your Vocabulary Archive or Revision view.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('revision')}
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Start Revision</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('archive')}
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <Archive className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>View Vocabulary Archive</span>
            </button>
          </div>
        </section>
      </div>

      {/* 4. Recent Learning Activity */}
      <section
        aria-labelledby="recent-activity-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="recent-activity-heading"
              className="font-display text-xl font-semibold text-slate-900"
            >
              Recent Learning Activity
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Completed daily practice sessions keep the CEFR level studied at the time of each session.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {dailyCompletion.totalCompletedSessions} completed{' '}
            {dailyCompletion.totalCompletedSessions === 1
              ? 'session'
              : 'sessions'}
          </span>
        </div>

        {recentSessions.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-600">
            No completed practice sessions yet. In-progress sessions appear here once you finish all cards in the session.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {recentSessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">
                    Level {session.level} Practice Session
                    {session.isPartial ? ' (Partial)' : ''}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Completed {formatShortDate(session.completedAt)} &middot;{' '}
                    {session.examSubmitted
                      ? 'Daily exam submitted'
                      : 'Practice completed'}
                  </p>
                </div>

                <span className="text-sm font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                  {session.wordCount}{' '}
                  {session.wordCount === 1 ? 'word learned' : 'words learned'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="pt-1">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </div>
    </div>
  );
}
