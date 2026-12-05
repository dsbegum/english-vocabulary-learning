import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  History,
  Info,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import {
  clearActiveExamProgress,
  loadActiveExamProgress,
  saveActiveExamProgress,
} from '../utils/practiceStorage.js';
import {
  buildExamQuestionsForWords,
  getDailyPracticeVocabulary,
} from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const EXAM_LIMIT = 5;

function formatExamDate(isoString) {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
}

function getEncouragingMessage(scorePercentage) {
  if (scorePercentage === 100) {
    return 'Excellent work! You matched every word accurately.';
  }
  if (scorePercentage >= 70) {
    return 'Great job! You have a strong grasp of these words.';
  }
  if (scorePercentage >= 40) {
    return 'Good effort! A quick review will make these words even more familiar.';
  }
  return 'Nice try! Every practice round builds familiarity—take another round whenever you are ready.';
}

export default function ExamPage({
  storageUid = null,
  selectedLevel,
  vocabularyList,
  practiceSessions = [],
  pendingExamSession = null,
  examHistory = [],
  onSaveExamAttempt,
  onNavigate,
}) {
  const [initialSavedExam] = useState(() => loadActiveExamProgress(storageUid));
  const [lockedSessionId, setLockedSessionId] = useState(() => {
    if (pendingExamSession?.id) {
      return pendingExamSession.id;
    }
    if (initialSavedExam?.practiceSessionId) {
      return initialSavedExam.practiceSessionId;
    }
    return null;
  });
  const prevPendingSessionIdRef = useRef(pendingExamSession?.id || null);

  useEffect(() => {
    const nextPendingId = pendingExamSession?.id || null;
    const prevPendingId = prevPendingSessionIdRef.current;
    prevPendingSessionIdRef.current = nextPendingId;

    if (
      nextPendingId &&
      (nextPendingId !== prevPendingId || !lockedSessionId)
    ) {
      setLockedSessionId(nextPendingId);
    }
  }, [pendingExamSession, lockedSessionId]);

  const fallbackCompletedSession = useMemo(() => {
    const completed = practiceSessions.filter(
      (session) => session.status === 'completed'
    );
    if (completed.length === 0) {
      return null;
    }
    if (selectedLevel) {
      const sameLevel = completed.filter(
        (session) => session.level === selectedLevel
      );
      if (sameLevel.length > 0) {
        return sameLevel[sameLevel.length - 1];
      }
    }
    return completed[completed.length - 1];
  }, [practiceSessions, selectedLevel]);

  const targetSession = useMemo(() => {
    if (lockedSessionId) {
      const matched = practiceSessions.find(
        (session) => session.id === lockedSessionId
      );
      if (matched) {
        return matched;
      }
    }
    return pendingExamSession || fallbackCompletedSession || null;
  }, [lockedSessionId, practiceSessions, pendingExamSession, fallbackCompletedSession]);

  const effectiveLevel =
    targetSession?.level ||
    (!targetSession && initialSavedExam?.level) ||
    selectedLevel ||
    null;

  const levelInfo = LEVEL_OPTIONS.find((item) => item.code === effectiveLevel);

  const targetWordEntries = useMemo(() => {
    if (targetSession) {
      return targetSession.wordIds
        .map((id) => vocabularyList.find((item) => item.id === id))
        .filter(Boolean);
    }
    if (effectiveLevel) {
      return getDailyPracticeVocabulary(
        effectiveLevel,
        vocabularyList,
        EXAM_LIMIT
      );
    }
    return [];
  }, [targetSession, effectiveLevel, vocabularyList]);

  const targetSessionId = targetSession?.id || null;
  const didMatchSavedExam = Boolean(
    initialSavedExam &&
      ((targetSessionId &&
        initialSavedExam.practiceSessionId === targetSessionId) ||
        (!targetSessionId &&
          !initialSavedExam.practiceSessionId &&
          initialSavedExam.level === effectiveLevel))
  );

  const [questions, setQuestions] = useState(() => {
    if (didMatchSavedExam && initialSavedExam?.questions?.length > 0) {
      return initialSavedExam.questions;
    }
    if (targetWordEntries.length > 0) {
      return buildExamQuestionsForWords(
        targetWordEntries,
        vocabularyList,
        effectiveLevel
      );
    }
    return [];
  });

  const [currentIndex, setCurrentIndex] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.currentIndex || 0 : 0
  );
  const [selectedChoiceId, setSelectedChoiceId] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.selectedChoiceId || null : null
  );
  const [isSubmitted, setIsSubmitted] = useState(() =>
    didMatchSavedExam ? Boolean(initialSavedExam?.isSubmitted) : false
  );
  const [submittedAnswers, setSubmittedAnswers] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.submittedAnswers || {} : {}
  );
  const [submittedChoices, setSubmittedChoices] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.submittedChoices || {} : {}
  );
  const [isFinished, setIsFinished] = useState(false);

  const prevExamContextRef = useRef(
    `${targetSessionId || 'none'}::${effectiveLevel || 'none'}`
  );
  const usedSavedExamRef = useRef(didMatchSavedExam);
  const hasSubmittedAttemptRef = useRef(false);

  useEffect(() => {
    const nextContext = `${targetSessionId || 'none'}::${effectiveLevel || 'none'}`;
    if (prevExamContextRef.current === nextContext) {
      return;
    }
    prevExamContextRef.current = nextContext;

    if (
      usedSavedExamRef.current &&
      initialSavedExam &&
      ((targetSessionId &&
        initialSavedExam.practiceSessionId === targetSessionId) ||
        (!targetSessionId && initialSavedExam.level === effectiveLevel))
    ) {
      return;
    }

    const nextQuestions =
      targetWordEntries.length > 0
        ? buildExamQuestionsForWords(
            targetWordEntries,
            vocabularyList,
            effectiveLevel
          )
        : [];
    hasSubmittedAttemptRef.current = false;
    setQuestions(nextQuestions);
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setIsFinished(false);
  }, [
    targetSessionId,
    effectiveLevel,
    targetWordEntries,
    vocabularyList,
    initialSavedExam,
  ]);

  useEffect(() => {
    if (isFinished || !effectiveLevel || questions.length === 0) {
      return;
    }
    saveActiveExamProgress(
      {
        practiceSessionId: targetSessionId,
        level: effectiveLevel,
        questions,
        currentIndex,
        selectedChoiceId,
        isSubmitted,
        submittedAnswers,
        submittedChoices,
      },
      storageUid
    );
  }, [
    isFinished,
    targetSessionId,
    effectiveLevel,
    questions,
    currentIndex,
    selectedChoiceId,
    isSubmitted,
    submittedAnswers,
    submittedChoices,
    storageUid,
  ]);

  const sessionNumber = useMemo(() => {
    if (!targetSession) {
      return null;
    }
    const levelSessions = practiceSessions.filter(
      (session) => session.level === targetSession.level
    );
    const idx = levelSessions.findIndex((s) => s.id === targetSession.id);
    return idx >= 0 ? idx + 1 : null;
  }, [targetSession, practiceSessions]);

  const safeIndex =
    questions.length > 0 ? Math.min(currentIndex, questions.length - 1) : 0;
  const currentQuestion = questions[safeIndex] || null;
  const isLastQuestion = safeIndex >= questions.length - 1;
  const isCorrectSelection =
    isSubmitted &&
    currentQuestion &&
    selectedChoiceId === currentQuestion.correctChoiceId;

  const totalQuestions = questions.length;
  const correctCount = questions.filter(
    (question) => submittedAnswers[question.id] === true
  ).length;
  const incorrectCount = questions.filter(
    (question) => submittedAnswers[question.id] === false
  ).length;
  const scorePercentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const handleSelectChoice = (choiceId) => {
    if (isSubmitted) {
      return;
    }
    setSelectedChoiceId(choiceId);
  };

  const handleSubmitAnswer = () => {
    if (!selectedChoiceId || isSubmitted || !currentQuestion) {
      return;
    }

    const isCorrect = selectedChoiceId === currentQuestion.correctChoiceId;
    setSubmittedAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: isCorrect,
    }));
    setSubmittedChoices((prev) => ({
      ...prev,
      [currentQuestion.id]: selectedChoiceId,
    }));
    setIsSubmitted(true);
  };

  const handleNextQuestion = () => {
    if (!isSubmitted) {
      return;
    }

    if (isLastQuestion) {
      if (hasSubmittedAttemptRef.current) {
        return;
      }
      hasSubmittedAttemptRef.current = true;

      if (onSaveExamAttempt && effectiveLevel && questions.length > 0) {
        const timestamp = Date.now();
        const levelSlug = effectiveLevel.toLowerCase();
        const randomSuffix = Math.random().toString(36).slice(2, 6);
        const attemptId = `attempt-${levelSlug}-${timestamp}-${randomSuffix}`;
        const examId = targetSession
          ? `exam-${targetSession.id}`
          : `exam-${levelSlug}-${timestamp}`;

        const answers = questions.map((question) => {
          const chosenId = submittedChoices[question.id] || '';
          const selectedChoice = question.choices.find(
            (choice) => choice.id === chosenId
          );
          const correctChoice = question.choices.find(
            (choice) => choice.id === question.correctChoiceId
          );
          return {
            questionId: question.id,
            word: question.word,
            level: question.level,
            selectedAnswer: selectedChoice ? selectedChoice.text : '',
            correctAnswer: correctChoice ? correctChoice.text : '',
            isCorrect: chosenId === question.correctChoiceId,
          };
        });

        onSaveExamAttempt({
          id: attemptId,
          examId,
          practiceSessionId: targetSession ? targetSession.id : null,
          wordIds: targetWordEntries.map((word) => word.id),
          level: effectiveLevel,
          completedAt: new Date(timestamp).toISOString(),
          correctCount,
          incorrectCount,
          totalQuestions,
          scorePercentage,
          answers,
        });
      }

      clearActiveExamProgress(storageUid);
      setIsFinished(true);
      setSelectedChoiceId(null);
      setIsSubmitted(false);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
  };

  const handleRestartExam = (overrideSessionId = null) => {
    const nextSessionId =
      typeof overrideSessionId === 'string' && overrideSessionId
        ? overrideSessionId
        : targetSessionId;
    const nextSession = nextSessionId
      ? practiceSessions.find((s) => s.id === nextSessionId) || null
      : null;
    const nextLevel = nextSession?.level || effectiveLevel;
    const nextEntries = nextSession
      ? nextSession.wordIds
          .map((id) => vocabularyList.find((item) => item.id === id))
          .filter(Boolean)
      : nextLevel
        ? getDailyPracticeVocabulary(nextLevel, vocabularyList, EXAM_LIMIT)
        : [];

    clearActiveExamProgress(storageUid);
    usedSavedExamRef.current = false;
    hasSubmittedAttemptRef.current = false;
    if (nextSessionId && nextSessionId !== lockedSessionId) {
      setLockedSessionId(nextSessionId);
      prevExamContextRef.current = `${nextSessionId}::${nextLevel || 'none'}`;
    }

    const refreshedQuestions =
      nextEntries.length > 0
        ? buildExamQuestionsForWords(nextEntries, vocabularyList, nextLevel)
        : [];

    setQuestions(refreshedQuestions);
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setIsFinished(false);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="exam-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Selected level:{' '}
              <span className="font-semibold text-teal-800">
                {effectiveLevel
                  ? `${effectiveLevel}${levelInfo ? ` — ${levelInfo.label}` : ''}`
                  : 'None selected'}
              </span>
            </span>

            {sessionNumber && (
              <span className="text-slate-500 tabular-nums">
                &middot; Practice Session #{sessionNumber}
              </span>
            )}
          </div>

          {effectiveLevel && questions.length > 0 && (
            <span className="font-medium text-slate-700 tabular-nums">
              {isFinished
                ? `Completed · ${questions.length} of ${questions.length}`
                : `Question ${safeIndex + 1} of ${questions.length}`}
            </span>
          )}
        </div>

        <h1
          id="exam-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          Daily Vocabulary Exam
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          {targetSession
            ? 'Choose the English meaning that best matches each word from your practice session.'
            : 'Choose the English meaning that best matches each word from your selected CEFR level.'}
        </p>

        {effectiveLevel && questions.length > 0 && (
          <div
            aria-label={
              isFinished
                ? `Exam finished: ${questions.length} of ${questions.length} questions answered`
                : `Exam progress: question ${safeIndex + 1} of ${questions.length}`
            }
            className="grid gap-2 pt-2"
            style={{
              gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))`,
            }}
          >
            {questions.map((question, index) => (
              <div
                key={question.id}
                className={joinClasses(
                  'h-1.5 rounded-full transition-colors duration-150',
                  isFinished || index <= safeIndex ? 'bg-teal-600' : 'bg-slate-200'
                )}
              />
            ))}
          </div>
        )}
      </section>

      {!effectiveLevel ? (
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
                Select a CEFR level first or complete a practice session so we can prepare multiple-choice questions for your exam.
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
              <span>Back to Dashboard</span>
            </button>
          </div>
        </section>
      ) : questions.length === 0 ? (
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
                Not enough vocabulary entries to build an exam
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                {targetWordEntries.length === 0
                  ? `There are no vocabulary entries for level ${effectiveLevel} in the current dataset.`
                  : `At least four unique English meanings are needed in the vocabulary dataset to build valid four-choice questions for level ${effectiveLevel}.`}{' '}
                You can choose another level or add more words first.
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
      ) : isFinished ? (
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
                Exam Results
              </h2>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-600">
                {getEncouragingMessage(scorePercentage)}
              </p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-100 py-5 sm:grid-cols-4">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Score
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums sm:text-3xl">
                {scorePercentage}%
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Correct
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
                {correctCount}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Incorrect
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
                {incorrectCount}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Total questions
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
                {totalQuestions}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-sm text-slate-600">
            CEFR level:{' '}
            <span className="font-semibold text-slate-800">
              {effectiveLevel}
              {levelInfo ? ` — ${levelInfo.label}` : ''}
            </span>
            {sessionNumber ? ` · Practice Session #${sessionNumber}` : ''}
          </p>

          {!pendingExamSession && targetSession && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p>
                Exam submitted and saved. Your next five-word practice session is now unlocked.
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!pendingExamSession && (
              <button
                type="button"
                onClick={() => onNavigate('daily-practice')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <span>Start Practice</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleRestartExam()}
              className={joinClasses(
                'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                !pendingExamSession
                  ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                  : 'bg-teal-700 text-white hover:bg-teal-800'
              )}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Retry Exam</span>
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
          {questions.length < EXAM_LIMIT && (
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
                {targetSession
                  ? `This exam tests the ${questions.length} ${questions.length === 1 ? 'word' : 'words'} from your recent ${effectiveLevel} practice session.`
                  : `Level ${effectiveLevel} currently has ${questions.length} ${questions.length === 1 ? 'word' : 'words'} in the sample dataset, so this exam includes ${questions.length} ${questions.length === 1 ? 'question' : 'questions'}.`}
              </p>
            </div>
          )}

          {currentQuestion && (
            <article
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-4 text-xs font-medium text-slate-500 tabular-nums">
                <span>
                  Question {safeIndex + 1} of {questions.length}
                </span>
                <span className="font-semibold text-teal-800">
                  CEFR {currentQuestion.level}
                </span>
              </div>

              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                {currentQuestion.word}
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                Select the matching English meaning:
              </p>

              <fieldset className="mt-5 space-y-3" disabled={isSubmitted}>
                <legend className="sr-only">
                  Answer choices for {currentQuestion.word}
                </legend>
                {currentQuestion.choices.map((choice, choiceIndex) => {
                  const isSelected = selectedChoiceId === choice.id;
                  const isCorrectChoice =
                    choice.id === currentQuestion.correctChoiceId;
                  const optionLetter = String.fromCharCode(65 + choiceIndex);

                  let choiceStyles =
                    'border-slate-200 bg-white text-slate-800 hover:border-teal-300 hover:bg-slate-50/80';

                  if (!isSubmitted && isSelected) {
                    choiceStyles =
                      'border-teal-600 bg-teal-50/70 text-slate-900 ring-1 ring-teal-600';
                  } else if (isSubmitted && isCorrectChoice) {
                    choiceStyles =
                      'border-teal-600 bg-teal-50/80 text-teal-950 ring-1 ring-teal-600';
                  } else if (isSubmitted && isSelected && !isCorrectChoice) {
                    choiceStyles =
                      'border-red-300 bg-red-50/80 text-red-950 ring-1 ring-red-300';
                  } else if (isSubmitted) {
                    choiceStyles = 'border-slate-200 bg-slate-50/60 text-slate-500';
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => handleSelectChoice(choice.id)}
                      disabled={isSubmitted}
                      aria-pressed={isSelected}
                      className={joinClasses(
                        'flex min-h-12 w-full items-start gap-3 rounded-xl border p-4 text-left text-sm leading-relaxed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-base',
                        isSubmitted ? 'cursor-default' : 'cursor-pointer',
                        choiceStyles
                      )}
                    >
                      <span
                        className={joinClasses(
                          'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums',
                          isSelected || (isSubmitted && isCorrectChoice)
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        )}
                      >
                        {optionLetter}
                      </span>

                      <span className="flex-1">{choice.text}</span>

                      {isSubmitted && isCorrectChoice && (
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                          aria-hidden="true"
                        />
                      )}

                      {isSubmitted && isSelected && !isCorrectChoice && (
                        <XCircle
                          className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </fieldset>

              {isSubmitted && (
                <div
                  role="status"
                  aria-live="polite"
                  className={joinClasses(
                    'mt-6 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm',
                    isCorrectSelection
                      ? 'border-teal-200 bg-teal-50/80 text-teal-900'
                      : 'border-red-200 bg-red-50/80 text-red-900'
                  )}
                >
                  {isCorrectSelection ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                      aria-hidden="true"
                    />
                  )}
                  <p>
                    {isCorrectSelection
                      ? 'Correct! That matches the meaning of this word.'
                      : 'Not quite. The correct meaning is highlighted above.'}
                  </p>
                </div>
              )}
            </article>
          )}

          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>

            <div className="flex items-center justify-end gap-3">
              {!isSubmitted ? (
                <button
                  type="button"
                  onClick={handleSubmitAnswer}
                  disabled={!selectedChoiceId}
                  className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-700 sm:w-auto whitespace-nowrap shrink-0"
                >
                  Submit Answer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:w-auto whitespace-nowrap shrink-0"
                >
                  <span>{isLastQuestion ? 'View Results' : 'Next Question'}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ExamHistorySection
        examHistory={examHistory}
        practiceSessions={practiceSessions}
        onRetryAttemptSession={(sessionId) => handleRestartExam(sessionId)}
      />
    </div>
  );
}

function ExamHistorySection({
  examHistory,
  practiceSessions = [],
  onRetryAttemptSession,
}) {
  const [openedAttemptId, setOpenedAttemptId] = useState(null);

  const handleToggleAttempt = (attemptId) => {
    setOpenedAttemptId((prev) => (prev === attemptId ? null : attemptId));
  };

  return (
    <section
      aria-labelledby="exam-history-heading"
      className="space-y-5 border-t border-slate-200 pt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="exam-history-heading"
              className="font-display text-2xl font-semibold tracking-tight text-slate-900"
            >
              Exam History
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Saved exam attempts in this browser. Open any attempt to review your answers and score.
            </p>
          </div>
        </div>

        <span className="text-sm font-medium text-slate-600 tabular-nums">
          {examHistory.length}{' '}
          {examHistory.length === 1 ? 'attempt' : 'attempts'}
        </span>
      </div>

      {examHistory.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-sm leading-relaxed text-slate-600">
            No completed exam attempts yet. Finish an exam above to save your score and review your answers here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {examHistory.map((attempt) => {
            const isOpen = openedAttemptId === attempt.id;
            const linkedSessionExists = Boolean(
              attempt.practiceSessionId &&
                practiceSessions.some((s) => s.id === attempt.practiceSessionId)
            );
            return (
              <article
                key={attempt.id}
                className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
                      <span className="font-semibold text-teal-800 tabular-nums">
                        CEFR {attempt.level}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="tabular-nums">
                        {formatExamDate(attempt.completedAt)}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {attempt.examId}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="font-display text-xl font-semibold text-slate-900 tabular-nums">
                        {attempt.correctCount} / {attempt.totalQuestions} correct
                      </span>
                      <span className="text-sm font-semibold text-teal-800 tabular-nums">
                        {attempt.scorePercentage}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedSessionExists && onRetryAttemptSession && (
                      <button
                        type="button"
                        onClick={() =>
                          onRetryAttemptSession(attempt.practiceSessionId)
                        }
                        className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleAttempt(attempt.id)}
                      aria-expanded={isOpen}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                    >
                      <span>{isOpen ? 'Hide Results' : 'View Results'}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-5 border-t border-slate-100 pt-5 space-y-5">
                    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div>
                        <dt className="text-xs font-semibold tracking-wide text-slate-500">
                          Percentage
                        </dt>
                        <dd className="mt-1 font-display text-xl font-semibold text-teal-800 tabular-nums">
                          {attempt.scorePercentage}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold tracking-wide text-slate-500">
                          Correct
                        </dt>
                        <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                          {attempt.correctCount}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold tracking-wide text-slate-500">
                          Incorrect
                        </dt>
                        <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                          {attempt.incorrectCount}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold tracking-wide text-slate-500">
                          Total questions
                        </dt>
                        <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                          {attempt.totalQuestions}
                        </dd>
                      </div>
                    </dl>

                    {attempt.answers && attempt.answers.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                          Question breakdown
                        </h3>

                        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                          {attempt.answers.map((item, index) => (
                            <div
                              key={`${attempt.id}-${item.questionId}-${index}`}
                              className="p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="font-display text-lg font-semibold text-slate-900">
                                    {item.word}
                                  </span>
                                  {item.level && (
                                    <span className="text-xs font-medium text-slate-500">
                                      CEFR {item.level}
                                    </span>
                                  )}
                                </div>

                                <span
                                  className={joinClasses(
                                    'inline-flex items-center gap-1.5 text-xs font-semibold',
                                    item.isCorrect
                                      ? 'text-teal-800'
                                      : 'text-red-700'
                                  )}
                                >
                                  {item.isCorrect ? (
                                    <CheckCircle2
                                      className="h-4 w-4 shrink-0"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <XCircle
                                      className="h-4 w-4 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {item.isCorrect ? 'Correct' : 'Incorrect'}
                                  </span>
                                </span>
                              </div>

                              <div className="space-y-1 text-sm">
                                <p className="text-slate-700">
                                  <span className="font-medium text-slate-500">
                                    Your answer:{' '}
                                  </span>
                                  {item.selectedAnswer || 'No answer recorded'}
                                </p>
                                {!item.isCorrect && item.correctAnswer && (
                                  <p className="text-teal-900">
                                    <span className="font-medium text-teal-700">
                                      Correct answer:{' '}
                                    </span>
                                    {item.correctAnswer}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
