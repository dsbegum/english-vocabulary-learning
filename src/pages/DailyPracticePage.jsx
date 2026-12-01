import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Info,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import VocabularyDetailsList from '../components/VocabularyDetailsList.jsx';
import {
  getDailyPracticeVocabulary,
  getReviewVocabulary,
  getVocabularyByLevel,
} from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const DAILY_LIMIT = 5;
const REVIEW_LIMIT = 5;
const SESSION_DURATION_SECONDS = 10 * 60;

function formatSessionTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function DailyPracticePage({
  selectedLevel,
  vocabularyList,
  assignedWordIds = [],
  learnedWordIds = [],
  onToggleLearnedWord,
  onCompleteSession,
  onNavigate,
}) {
  const levelInfo = LEVEL_OPTIONS.find((item) => item.code === selectedLevel);
  const prevLevelRef = useRef(selectedLevel);

  const [sessionWordIds, setSessionWordIds] = useState(() =>
    selectedLevel
      ? getDailyPracticeVocabulary(
          selectedLevel,
          vocabularyList,
          DAILY_LIMIT,
          assignedWordIds
        ).map((word) => word.id)
      : []
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const [remainingSeconds, setRemainingSeconds] = useState(
    SESSION_DURATION_SECONDS
  );
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [hasStartedTimer, setHasStartedTimer] = useState(false);

  useEffect(() => {
    if (prevLevelRef.current === selectedLevel) {
      return;
    }
    prevLevelRef.current = selectedLevel;

    const nextWords = selectedLevel
      ? getDailyPracticeVocabulary(
          selectedLevel,
          vocabularyList,
          DAILY_LIMIT,
          assignedWordIds
        )
      : [];
    setSessionWordIds(nextWords.map((word) => word.id));
    setCurrentIndex(0);
    setIsRevealed(false);
    setIsCompleted(false);
    setRemainingSeconds(SESSION_DURATION_SECONDS);
    setIsTimerRunning(false);
    setHasStartedTimer(false);
  }, [selectedLevel, vocabularyList, assignedWordIds]);

  const sessionWords = sessionWordIds
    .map((id) => vocabularyList.find((item) => item.id === id))
    .filter(Boolean);
  const hasSessionWords = Boolean(selectedLevel && sessionWords.length > 0);
  const totalLevelWordsCount = selectedLevel
    ? getVocabularyByLevel(selectedLevel, vocabularyList).length
    : 0;
  const remainingUnassignedWords = selectedLevel
    ? getDailyPracticeVocabulary(
        selectedLevel,
        vocabularyList,
        DAILY_LIMIT,
        assignedWordIds
      )
    : [];
  const hasRemainingUnassignedWords = remainingUnassignedWords.length > 0;
  const reviewWords = selectedLevel
    ? getReviewVocabulary({
        entries: vocabularyList,
        learnedIds: learnedWordIds,
        excludeIds: sessionWordIds,
        preferredLevel: selectedLevel,
        limit: REVIEW_LIMIT,
      })
    : [];

  useEffect(() => {
    if (!hasSessionWords || !isTimerRunning) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [hasSessionWords, isTimerRunning]);

  const safeIndex =
    sessionWords.length > 0
      ? Math.min(currentIndex, sessionWords.length - 1)
      : 0;
  const currentWord = sessionWords[safeIndex] || null;
  const isFirstWord = safeIndex === 0;
  const isLastWord = safeIndex >= sessionWords.length - 1;
  const isTimerFinished = remainingSeconds === 0;
  const isCurrentWordLearned = Boolean(
    currentWord && learnedWordIds.includes(currentWord.id)
  );

  const handleStartOrResumeTimer = () => {
    if (!hasSessionWords || isTimerFinished) {
      return;
    }
    setHasStartedTimer(true);
    setIsTimerRunning(true);
  };

  const handlePauseTimer = () => {
    setIsTimerRunning(false);
  };

  const handleStartNewSession = () => {
    const nextWords = selectedLevel
      ? getDailyPracticeVocabulary(
          selectedLevel,
          vocabularyList,
          DAILY_LIMIT,
          assignedWordIds
        )
      : [];
    setSessionWordIds(nextWords.map((word) => word.id));
    setCurrentIndex(0);
    setIsRevealed(false);
    setIsCompleted(false);
    setRemainingSeconds(SESSION_DURATION_SECONDS);
    setIsTimerRunning(false);
    setHasStartedTimer(false);
  };

  const handlePrevious = () => {
    if (!isFirstWord) {
      setCurrentIndex((prev) => Math.max(0, prev - 1));
      setIsRevealed(false);
    }
  };

  const handleNext = () => {
    if (sessionWords.length === 0) {
      return;
    }

    if (isLastWord) {
      if (onCompleteSession) {
        onCompleteSession(sessionWords.map((word) => word.id));
      }
      setIsCompleted(true);
      setIsRevealed(false);
      setIsTimerRunning(false);
      return;
    }

    setCurrentIndex((prev) => Math.min(sessionWords.length - 1, prev + 1));
    setIsRevealed(false);
  };

  const handleReviewAgain = () => {
    setIsCompleted(false);
    setCurrentIndex(0);
    setIsRevealed(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="daily-practice-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            Selected level:{' '}
            <span className="font-semibold text-teal-800">
              {selectedLevel
                ? `${selectedLevel}${levelInfo ? ` — ${levelInfo.label}` : ''}`
                : 'None selected'}
            </span>
          </span>

          {selectedLevel && sessionWords.length > 0 && (
            <span className="font-medium text-slate-700 tabular-nums">
              {isCompleted
                ? `Completed · ${sessionWords.length} of ${sessionWords.length}`
                : `Word ${safeIndex + 1} of ${sessionWords.length}`}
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

        {hasSessionWords && (
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={sessionWords.length}
            aria-valuenow={safeIndex + 1}
            aria-label={
              isCompleted
                ? `Practice complete: ${sessionWords.length} of ${sessionWords.length} words reviewed`
                : `Practice progress: word ${safeIndex + 1} of ${sessionWords.length}`
            }
            className="grid gap-2 pt-2"
            style={{
              gridTemplateColumns: `repeat(${sessionWords.length}, minmax(0, 1fr))`,
            }}
          >
            {sessionWords.map((item, index) => (
              <div
                key={item.id}
                className={joinClasses(
                  'h-1.5 rounded-full transition-colors duration-150',
                  isCompleted || index <= safeIndex ? 'bg-teal-600' : 'bg-slate-200'
                )}
              />
            ))}
          </div>
        )}
      </section>

      {hasSessionWords && !isCompleted && (
        <section
          aria-label="Session timer"
          className="rounded-xl border border-slate-200 bg-white p-4 sm:px-6 sm:py-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {formatSessionTime(remainingSeconds)}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {isTimerFinished
                      ? '10-minute guide reached'
                      : isTimerRunning
                        ? 'Running · 10-minute guide'
                        : hasStartedTimer
                          ? 'Paused · 10-minute guide'
                          : 'Ready · 10-minute guide'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isTimerFinished
                    ? 'You can keep studying at your own pace without any time limit.'
                    : 'Optional pacing guide. Studying stays open after the timer reaches 00:00.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isTimerFinished && (
                isTimerRunning ? (
                  <button
                    type="button"
                    onClick={handlePauseTimer}
                    className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                  >
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartOrResumeTimer}
                    className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>{hasStartedTimer ? 'Resume' : 'Start Timer'}</span>
                  </button>
                )
              )}

              <button
                type="button"
                onClick={handleStartNewSession}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>New Session</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {!selectedLevel ? (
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
                    : `No unassigned new words left for level ${selectedLevel}`}
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                  {totalLevelWordsCount === 0 ? (
                    <>
                      The current dataset does not have any words at level {selectedLevel}
                      {levelInfo ? ` (${levelInfo.label})` : ''}. You can switch to another level or add a new word for this level.
                    </>
                  ) : (
                    <>
                      You have already been assigned all {totalLevelWordsCount} available{' '}
                      {totalLevelWordsCount === 1 ? 'word' : 'words'} at level {selectedLevel}.
                      {reviewWords.length > 0
                        ? ' You can review your previously learned words below, switch levels, or add new words.'
                        : ' You can switch to another CEFR level or add new words to practice.'}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Change Level
              </button>
              <button
                type="button"
                onClick={() => onNavigate('add-vocabulary')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Add Word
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
      ) : isCompleted ? (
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
                Well done! You completed today&apos;s new-word session for level{' '}
                <span className="font-semibold text-slate-800">
                  {selectedLevel}
                  {levelInfo ? ` — ${levelInfo.label}` : ''}
                </span>
                . These words are now marked as learned for future review sessions and won&apos;t be assigned as new again.
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                New words completed
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                {sessionWords.length}{' '}
                {sessionWords.length === 1 ? 'word' : 'words'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                CEFR level
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums">
                {selectedLevel}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {hasRemainingUnassignedWords && (
              <button
                type="button"
                onClick={handleStartNewSession}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Start Another Session</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('exam')}
              className={joinClasses(
                'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                hasRemainingUnassignedWords
                  ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                  : 'bg-teal-700 text-white hover:bg-teal-800'
              )}
            >
              Take Exam
            </button>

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
                Fewer than five unassigned new words are available for level{' '}
                <span className="font-semibold">{selectedLevel}</span> (showing{' '}
                <span className="font-semibold tabular-nums">
                  {sessionWords.length}
                </span>{' '}
                available new {sessionWords.length === 1 ? 'word' : 'words'}).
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

              <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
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
                disabled={isFirstWord}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white sm:flex-initial whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:flex-initial whitespace-nowrap shrink-0"
              >
                <span>Next</span>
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

              <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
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
