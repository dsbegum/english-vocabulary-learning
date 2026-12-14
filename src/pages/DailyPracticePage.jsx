import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import VocabularyDetailsList from '../components/VocabularyDetailsList.jsx';
import { getAllAssignedWordIds } from '../utils/practiceStorage.js';
import {
  getEligiblePracticeVocabulary,
  getReviewVocabulary,
  getVocabularyByLevel,
} from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const DAILY_LIMIT = 5;
const REVIEW_LIMIT = 5;

export default function DailyPracticePage({
  selectedLevel,
  vocabularyList,
  assignedWordIds = [],
  learnedWordIds = [],
  practiceSessions = [],
  pendingExamSession = null,
  practiceSyncError = '',
  onClearPracticeSyncError,
  onStartPracticeSession,
  onUpdateSessionIndex,
  onToggleLearnedWord,
  onCompleteSession,
  onOpenPendingExam,
  onNavigate,
}) {
  const levelInfo = LEVEL_OPTIONS.find((item) => item.code === selectedLevel);
  const prevLevelRef = useRef(selectedLevel);
  const startClickLockRef = useRef(false);
  const isCompletingRef = useRef(false);

  const [completedSessionId, setCompletedSessionId] = useState(null);
  const [isReviewingCompleted, setIsReviewingCompleted] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isCompletingSession, setIsCompletingSession] = useState(false);
  const [completionError, setCompletionError] = useState('');

  useEffect(() => {
    if (prevLevelRef.current === selectedLevel) {
      return;
    }
    prevLevelRef.current = selectedLevel;
    setCompletedSessionId(null);
    setIsReviewingCompleted(false);
    setReviewIndex(0);
    setIsRevealed(false);
  }, [selectedLevel]);

  const activeInProgressSession = useMemo(() => {
    if (!selectedLevel) {
      return null;
    }
    return (
      practiceSessions.find(
        (session) =>
          session.level === selectedLevel &&
          session.status === 'in_progress' &&
          session.wordIds.some((id) =>
            vocabularyList.some((entry) => entry.id === id)
          )
      ) || null
    );
  }, [practiceSessions, selectedLevel, vocabularyList]);

  const completedSession = useMemo(() => {
    if (!completedSessionId || !selectedLevel) {
      return null;
    }
    return (
      practiceSessions.find(
        (session) =>
          session.id === completedSessionId &&
          session.level === selectedLevel &&
          session.status === 'completed'
      ) || null
    );
  }, [practiceSessions, completedSessionId, selectedLevel]);

  const excludedWordIds = useMemo(
    () =>
      getAllAssignedWordIds({
        assignedWordIds,
        learnedWordIds,
        practiceSessions,
      }),
    [assignedWordIds, learnedWordIds, practiceSessions]
  );

  const eligibleWords = useMemo(() => {
    if (!selectedLevel) {
      return [];
    }
    return getEligiblePracticeVocabulary(
      selectedLevel,
      vocabularyList,
      excludedWordIds
    );
  }, [selectedLevel, vocabularyList, excludedWordIds]);

  const completedSessionsForLevelCount = useMemo(() => {
    if (!selectedLevel) {
      return 0;
    }
    return practiceSessions.filter(
      (session) =>
        session.level === selectedLevel && session.status === 'completed'
    ).length;
  }, [practiceSessions, selectedLevel]);

  useEffect(() => {
    if (
      !selectedLevel ||
      pendingExamSession ||
      activeInProgressSession ||
      completedSessionId ||
      practiceSyncError
    ) {
      return;
    }

    if (eligibleWords.length >= DAILY_LIMIT) {
      onStartPracticeSession?.(selectedLevel);
    }
  }, [
    selectedLevel,
    pendingExamSession,
    activeInProgressSession,
    completedSessionId,
    practiceSyncError,
    eligibleWords.length,
    onStartPracticeSession,
  ]);

  const effectiveCompletedSession =
    completedSession ||
    (pendingExamSession && !activeInProgressSession ? pendingExamSession : null);
  const isLockedByPendingExam = Boolean(pendingExamSession);
  const isShowingCompletion = Boolean(
    effectiveCompletedSession && !isReviewingCompleted
  );
  const displayedSession =
    isReviewingCompleted && effectiveCompletedSession
      ? effectiveCompletedSession
      : activeInProgressSession;

  const sessionWords = useMemo(() => {
    if (!displayedSession) {
      return [];
    }
    return displayedSession.wordIds
      .map((id) => vocabularyList.find((item) => item.id === id))
      .filter(Boolean);
  }, [displayedSession, vocabularyList]);

  const completionWords = useMemo(() => {
    if (!effectiveCompletedSession) {
      return [];
    }
    return effectiveCompletedSession.wordIds
      .map((id) => vocabularyList.find((item) => item.id === id))
      .filter(Boolean);
  }, [effectiveCompletedSession, vocabularyList]);

  const activeWordIdsForReviewExclusion = useMemo(() => {
    if (displayedSession) {
      return displayedSession.wordIds;
    }
    if (effectiveCompletedSession) {
      return effectiveCompletedSession.wordIds;
    }
    return [];
  }, [displayedSession, effectiveCompletedSession]);

  const hasSessionWords = Boolean(
    (selectedLevel || effectiveCompletedSession) &&
      (sessionWords.length > 0 ||
        (isShowingCompletion && completionWords.length > 0))
  );
  const progressWords = isShowingCompletion ? completionWords : sessionWords;
  const totalLevelWordsCount = selectedLevel
    ? getVocabularyByLevel(selectedLevel, vocabularyList).length
    : 0;

  const reviewWords = selectedLevel
    ? getReviewVocabulary({
        entries: vocabularyList,
        learnedIds: learnedWordIds,
        excludeIds: activeWordIdsForReviewExclusion,
        preferredLevel: selectedLevel,
        limit: REVIEW_LIMIT,
      })
    : [];

  const rawIndex = isReviewingCompleted
    ? reviewIndex
    : displayedSession?.currentIndex || 0;
  const safeIndex =
    sessionWords.length > 0
      ? Math.min(rawIndex, sessionWords.length - 1)
      : 0;
  const currentWord = sessionWords[safeIndex] || null;
  const isFirstWord = safeIndex === 0;
  const isLastWord = safeIndex >= sessionWords.length - 1;
  const isCurrentWordLearned = Boolean(
    currentWord && learnedWordIds.includes(currentWord.id)
  );

  const completionLevelCode = effectiveCompletedSession?.level || selectedLevel;
  const completionLevelInfo = LEVEL_OPTIONS.find(
    (item) => item.code === completionLevelCode
  );
  const completedSessionsForCompletionLevelCount = useMemo(() => {
    if (!completionLevelCode) {
      return 0;
    }
    return practiceSessions.filter(
      (session) =>
        session.level === completionLevelCode && session.status === 'completed'
    ).length;
  }, [practiceSessions, completionLevelCode]);

  const currentSessionNumber = useMemo(() => {
    const targetSession = displayedSession || effectiveCompletedSession;
    if (!targetSession) {
      return completedSessionsForLevelCount + 1;
    }
    const levelSessions = practiceSessions.filter(
      (session) => session.level === targetSession.level
    );
    const position = levelSessions.findIndex((s) => s.id === targetSession.id);
    return position >= 0 ? position + 1 : completedSessionsForLevelCount + 1;
  }, [
    displayedSession,
    effectiveCompletedSession,
    practiceSessions,
    completedSessionsForLevelCount,
  ]);

  const handleStartNewSession = ({ allowPartial = false } = {}) => {
    if (!selectedLevel || pendingExamSession || startClickLockRef.current) {
      return;
    }
    startClickLockRef.current = true;
    onClearPracticeSyncError?.();
    setCompletionError('');
    setCompletedSessionId(null);
    setIsReviewingCompleted(false);
    setReviewIndex(0);
    setIsRevealed(false);
    onStartPracticeSession?.(selectedLevel, { allowPartial });
    window.setTimeout(() => {
      startClickLockRef.current = false;
    }, 150);
  };

  const scrollPracticeToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevious = () => {
    if (isFirstWord || isCompletingSession) {
      return;
    }
    const prevIndex = Math.max(0, safeIndex - 1);
    if (isReviewingCompleted) {
      setReviewIndex(prevIndex);
    } else if (activeInProgressSession) {
      onUpdateSessionIndex?.(activeInProgressSession.id, prevIndex);
    }
    setIsRevealed(false);
    scrollPracticeToTop();
  };

  const handleNext = async () => {
    if (sessionWords.length === 0 || isCompletingRef.current) {
      return;
    }

    if (isLastWord) {
      if (isReviewingCompleted) {
        setIsReviewingCompleted(false);
        setReviewIndex(0);
        setIsRevealed(false);
        scrollPracticeToTop();
        return;
      }

      if (activeInProgressSession) {
        const finishedId = activeInProgressSession.id;
        isCompletingRef.current = true;
        setIsCompletingSession(true);
        setCompletionError('');
        try {
          if (onCompleteSession) {
            await onCompleteSession(finishedId);
          }
          setCompletedSessionId(finishedId);
          setIsReviewingCompleted(false);
          setIsRevealed(false);
          scrollPracticeToTop();
        } catch (error) {
          setCompletionError(
            error instanceof Error
              ? error.message
              : 'Could not save your completed practice session. Please try again.'
          );
        } finally {
          isCompletingRef.current = false;
          setIsCompletingSession(false);
        }
      }
      return;
    }

    const nextIndex = Math.min(sessionWords.length - 1, safeIndex + 1);
    if (isReviewingCompleted) {
      setReviewIndex(nextIndex);
    } else if (activeInProgressSession) {
      onUpdateSessionIndex?.(activeInProgressSession.id, nextIndex);
    }
    setIsRevealed(false);
    scrollPracticeToTop();
  };

  const handleReviewAgain = () => {
    if (!effectiveCompletedSession) {
      return;
    }
    setIsReviewingCompleted(true);
    setReviewIndex(0);
    setIsRevealed(false);
    scrollPracticeToTop();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="daily-practice-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Selected level:{' '}
              <span className="font-semibold text-teal-800">
                {selectedLevel
                  ? `${selectedLevel}${levelInfo ? ` — ${levelInfo.label}` : ''}`
                  : 'None selected'}
              </span>
            </span>

            {selectedLevel && hasSessionWords && (
              <span className="text-slate-500 tabular-nums">
                &middot; Session #{currentSessionNumber}
              </span>
            )}
          </div>

          {selectedLevel && progressWords.length > 0 && (
            <span className="font-medium text-slate-700 tabular-nums">
              {isShowingCompletion
                ? `Completed · ${progressWords.length} of ${progressWords.length}`
                : `Word ${safeIndex + 1} of ${progressWords.length}`}
            </span>
          )}
        </div>

        <h1
          id="daily-practice-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          Daily Practice Session
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Study each word one card at a time, then reveal its meaning when you are ready.
        </p>

        {hasSessionWords && progressWords.length > 0 && (
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={progressWords.length}
            aria-valuenow={isShowingCompletion ? progressWords.length : safeIndex + 1}
            aria-label={
              isShowingCompletion
                ? `Practice complete: ${progressWords.length} of ${progressWords.length} words reviewed`
                : `Practice progress: word ${safeIndex + 1} of ${progressWords.length}`
            }
            className="grid gap-2 pt-2"
            style={{
              gridTemplateColumns: `repeat(${progressWords.length}, minmax(0, 1fr))`,
            }}
          >
            {progressWords.map((item, index) => (
              <div
                key={item.id}
                className={joinClasses(
                  'h-1.5 rounded-full transition-colors duration-150',
                  isShowingCompletion || index <= safeIndex
                    ? 'bg-teal-600'
                    : 'bg-slate-200'
                )}
              />
            ))}
          </div>
        )}
      </section>

      {(practiceSyncError || completionError) && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <p>{completionError || practiceSyncError}</p>
          </div>
          {practiceSyncError && !activeInProgressSession && selectedLevel && (
            <button
              type="button"
              onClick={() => handleStartNewSession()}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {!selectedLevel && !effectiveCompletedSession ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                No CEFR level selected yet
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                Choose a CEFR level from the dashboard or the Levels page to load vocabulary words for your daily practice session.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Choose a Level
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
          </div>
        </section>
      ) : isShowingCompletion && effectiveCompletedSession ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-start gap-4">
            <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>

            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                Session complete
              </h2>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-600">
                Well done! You completed session #{currentSessionNumber} for level{' '}
                <span className="font-semibold text-slate-800">
                  {completionLevelCode}
                  {completionLevelInfo ? ` — ${completionLevelInfo.label}` : ''}
                </span>
                . These words are now saved in your vocabulary archive and won&apos;t be assigned as new again.
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                New words completed
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                {completionWords.length}{' '}
                {completionWords.length === 1 ? 'word' : 'words'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                CEFR level
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums">
                {completionLevelCode}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Sessions completed ({completionLevelCode})
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                {completedSessionsForCompletionLevelCount}
              </dd>
            </div>
          </dl>

          {isLockedByPendingExam ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p>
                Submit the exam for this practice session before starting your next practice session. Taking the exam unlocks the next session regardless of your score.
              </p>
            </div>
          ) : (
            eligibleWords.length < DAILY_LIMIT && (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <p>
                  {eligibleWords.length === 0 ? (
                    <>
                      No eligible new words remain for level{' '}
                      <span className="font-semibold">{selectedLevel}</span>. All available words at this level have already been learned or assigned.
                    </>
                  ) : (
                    <>
                      Only{' '}
                      <span className="font-semibold tabular-nums">
                        {eligibleWords.length}
                      </span>{' '}
                      eligible new {eligibleWords.length === 1 ? 'word remains' : 'words remain'} at level{' '}
                      <span className="font-semibold">{selectedLevel}</span> (5 words are needed for a full session). Previously learned words will not be assigned again.
                    </>
                  )}
                </p>
              </div>
            )
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onOpenPendingExam ? onOpenPendingExam() : onNavigate('exam')
              }
              className={joinClasses(
                'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                isLockedByPendingExam || eligibleWords.length < DAILY_LIMIT
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
              )}
            >
              Take Exam
            </button>

            {isLockedByPendingExam ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-400 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Start Practice</span>
              </button>
            ) : eligibleWords.length >= DAILY_LIMIT ? (
              <button
                type="button"
                onClick={() => handleStartNewSession()}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Start Practice</span>
              </button>
            ) : (
              eligibleWords.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleStartNewSession({ allowPartial: true })}
                  className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-5 py-2.5 text-center text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-normal sm:whitespace-nowrap"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Practice {eligibleWords.length} Remaining{' '}
                    {eligibleWords.length === 1 ? 'Word' : 'Words'}
                  </span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={handleReviewAgain}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Review Again</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>
          </div>
        </section>
      ) : sessionWords.length === 0 ? (
        <div className="space-y-8">
          <section
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div className="flex items-start gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                <Info className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  {totalLevelWordsCount === 0
                    ? `No vocabulary entries for level ${selectedLevel} yet`
                    : eligibleWords.length === 0
                      ? `No eligible new words left for level ${selectedLevel}`
                      : `Fewer than 5 new words remain for level ${selectedLevel}`}
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                  {totalLevelWordsCount === 0 ? (
                    <>
                      The current dataset does not have any words at level {selectedLevel}
                      {levelInfo ? ` (${levelInfo.label})` : ''}. You can switch to another CEFR level to keep practicing.
                    </>
                  ) : eligibleWords.length === 0 ? (
                    <>
                      You have already learned or been assigned all {totalLevelWordsCount} available{' '}
                      {totalLevelWordsCount === 1 ? 'word' : 'words'} at level {selectedLevel}.
                      {reviewWords.length > 0
                        ? ' Previously learned words are not assigned as new again. You can review them below or switch to another CEFR level.'
                        : ' Previously learned words are not assigned as new again. You can switch to another CEFR level to continue practicing.'}
                    </>
                  ) : (
                    <>
                      Only{' '}
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {eligibleWords.length}
                      </span>{' '}
                      eligible new {eligibleWords.length === 1 ? 'word remains' : 'words remain'} at level{' '}
                      <span className="font-semibold text-slate-800">{selectedLevel}</span> (5 words are needed for a full practice session). Previously learned or assigned words will not be assigned again, and your level will not be changed automatically.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {eligibleWords.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleStartNewSession({ allowPartial: true })}
                  className="inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-center text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-normal sm:whitespace-nowrap"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Practice {eligibleWords.length} Remaining{' '}
                    {eligibleWords.length === 1 ? 'Word' : 'Words'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className={joinClasses(
                  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                  eligibleWords.length > 0
                    ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                    : 'bg-teal-700 text-white hover:bg-teal-800'
                )}
              >
                Change Level
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Dashboard</span>
              </button>
            </div>
          </section>

          <ReviewSection
            reviewWords={reviewWords}
            hasAnyLearnedWords={learnedWordIds.length > 0}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {sessionWords.length < DAILY_LIMIT && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p>
                Practicing the remaining{' '}
                <span className="font-semibold tabular-nums">
                  {sessionWords.length}
                </span>{' '}
                eligible new {sessionWords.length === 1 ? 'word' : 'words'} for level{' '}
                <span className="font-semibold">{selectedLevel}</span>. Previously learned words are not reassigned.
              </p>
            </div>
          )}

          {currentWord && (
            <article
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-4 text-xs font-medium text-slate-500 tabular-nums">
                <span>
                  Word {safeIndex + 1} of {sessionWords.length}
                </span>
                <span className="font-semibold text-teal-800">
                  CEFR {currentWord.level}
                </span>
              </div>

              <h2 className="mt-5 break-words font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                {currentWord.word}
              </h2>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsRevealed((prev) => !prev)}
                  aria-expanded={isRevealed}
                  className={joinClasses(
                    'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                    isRevealed
                      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  )}
                >
                  {isRevealed ? (
                    <>
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                      <span>Hide meaning</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <span>Reveal meaning</span>
                    </>
                  )}
                </button>

                {onToggleLearnedWord && (
                  <button
                    type="button"
                    onClick={() => onToggleLearnedWord(currentWord.id)}
                    aria-pressed={isCurrentWordLearned}
                    className={joinClasses(
                      'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                      isCurrentWordLearned
                        ? 'border-teal-600 bg-teal-50 text-teal-800 hover:bg-teal-100/70'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isCurrentWordLearned ? 'Learned' : 'Mark as Learned'}
                    </span>
                  </button>
                )}
              </div>

              {isRevealed && (
                <VocabularyDetailsList entry={currentWord} className="mt-6" />
              )}
            </article>
          )}

          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Home</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Change Level
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <button
                type="button"
                onClick={handlePrevious}
                disabled={isFirstWord || isCompletingSession}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white sm:flex-initial whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={isCompletingSession}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial whitespace-nowrap shrink-0"
              >
                <span>
                  {isLastWord
                    ? isReviewingCompleted
                      ? 'Finish Review'
                      : isCompletingSession
                        ? 'Saving Session...'
                        : 'Complete Session'
                    : 'Next'}
                </span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <ReviewSection
            reviewWords={reviewWords}
            hasAnyLearnedWords={learnedWordIds.length > 0}
          />
        </div>
      )}
    </div>
  );
}

function ReviewSection({ reviewWords, hasAnyLearnedWords }) {
  return (
    <section
      aria-labelledby="review-heading"
      className="border-t border-slate-200 pt-8 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="review-heading"
              className="font-display text-2xl font-semibold tracking-tight text-slate-900"
            >
              Review
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Previously learned words from earlier practice, separate from today&apos;s new-word progress.
            </p>
          </div>
        </div>

        <span className="text-sm font-medium text-slate-600 tabular-nums">
          {reviewWords.length}{' '}
          {reviewWords.length === 1 ? 'review word' : 'review words'}
        </span>
      </div>

      {reviewWords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-sm leading-relaxed text-slate-600">
            {hasAnyLearnedWords
              ? "No separate words to review in this session yet — the words you marked as learned are already in today's new-word set above. Continue studying new words or switch to another CEFR level to review them."
              : "There are no previously learned words to review yet. Continue studying today's new words above, and mark any word as learned to review it here in another session."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviewWords.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="font-semibold text-teal-800 tabular-nums">
                  CEFR {entry.level}
                </span>
                <span>Previously learned</span>
              </div>

              <h3 className="mt-3 break-words font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {entry.word}
              </h3>

              <VocabularyDetailsList entry={entry} className="mt-5" />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
