import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  History,
  Info,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import ExamResultsBreakdown from '../components/ExamResultsBreakdown.jsx';
import WordMatchingPanel from '../components/WordMatchingPanel.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import {
  DAILY_EXAM_PART1_SECONDS,
  DAILY_EXAM_PART2_SECONDS,
  buildPart2Matching,
  buildTwoPartExam,
  evaluateTwoPartExam,
  formatCountdown,
} from '../utils/examUtils.js';
import {
  clearActiveExamProgress,
  loadActiveExamProgress,
  saveActiveExamProgress,
} from '../utils/practiceStorage.js';
import { getDailyPracticeVocabulary } from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const EXAM_LIMIT = 5;
const PART_1_DURATION_MS = DAILY_EXAM_PART1_SECONDS * 1000;
const PART_2_DURATION_MS = DAILY_EXAM_PART2_SECONDS * 1000;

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
    return 'Excellent work! You mastered both the vocabulary questions and word matching.';
  }
  if (scorePercentage >= 70) {
    return 'Great job! You have a strong grasp of these words across both parts.';
  }
  if (scorePercentage >= 40) {
    return 'Good effort! Review any missed words below to strengthen your recall.';
  }
  return 'Nice try! Every attempt builds familiarity—review the meanings below and retry whenever you are ready.';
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
  onNavigateBack,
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
  }, [
    lockedSessionId,
    practiceSessions,
    pendingExamSession,
    fallbackCompletedSession,
  ]);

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

  const otherSessionWordIds = useMemo(() => {
    const ids = new Set();
    for (const session of practiceSessions) {
      if (targetSession && session.id === targetSession.id) {
        continue;
      }
      for (const wordId of session.wordIds || []) {
        ids.add(wordId);
      }
    }
    return ids;
  }, [practiceSessions, targetSession]);

  const distractorPool = useMemo(() => {
    const nonOtherSession = vocabularyList.filter(
      (entry) => !otherSessionWordIds.has(entry.id)
    );
    const otherSession = vocabularyList.filter((entry) =>
      otherSessionWordIds.has(entry.id)
    );
    return [...nonOtherSession, ...otherSession];
  }, [vocabularyList, otherSessionWordIds]);

  const targetSessionId = targetSession?.id || null;
  const didMatchSavedExam = Boolean(
    initialSavedExam &&
      initialSavedExam.matchingLeft?.length > 0 &&
      ((targetSessionId &&
        initialSavedExam.practiceSessionId === targetSessionId) ||
        (!targetSessionId &&
          !initialSavedExam.practiceSessionId &&
          initialSavedExam.level === effectiveLevel))
  );

  const buildInitialExamBundle = () => {
    if (didMatchSavedExam && initialSavedExam?.questions?.length > 0) {
      return {
        questions: initialSavedExam.questions,
        matchingLeft: initialSavedExam.matchingLeft,
        matchingRight: initialSavedExam.matchingRight,
        wordDetails: targetWordEntries.map((entry) => ({
          wordId: entry.id,
          word: entry.word,
          partOfSpeech: entry.partOfSpeech || '',
          level: entry.level || '',
          definition: entry.definition || '',
          banglaMeaning: entry.banglaMeaning || '',
          example: entry.example || '',
        })),
      };
    }

    if (targetWordEntries.length > 0) {
      const previousAttempt = targetSessionId
        ? examHistory.find((item) => item.practiceSessionId === targetSessionId) ||
          null
        : null;
      return buildTwoPartExam({
        targetEntries: targetWordEntries,
        distractorPool,
        previousAttempt,
      });
    }

    return {
      questions: [],
      matchingLeft: [],
      matchingRight: [],
      wordDetails: [],
    };
  };

  const [initialBundle] = useState(buildInitialExamBundle);
  const [questions, setQuestions] = useState(initialBundle.questions);
  const [matchingLeft, setMatchingLeft] = useState(initialBundle.matchingLeft);
  const [matchingRight, setMatchingRight] = useState(initialBundle.matchingRight);

  const [phase, setPhase] = useState(() => {
    if (didMatchSavedExam) {
      return initialSavedExam.phase === 'part2' ? 'part2' : 'part1';
    }
    return 'part1';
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
  const [matchesByWordId, setMatchesByWordId] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.matchesByWordId || {} : {}
  );
  const [part1EndsAt, setPart1EndsAt] = useState(() => {
    if (didMatchSavedExam && initialSavedExam?.part1EndsAt) {
      return initialSavedExam.part1EndsAt;
    }
    return initialBundle.questions.length > 0
      ? Date.now() + PART_1_DURATION_MS
      : null;
  });
  const [part2EndsAt, setPart2EndsAt] = useState(() =>
    didMatchSavedExam ? initialSavedExam?.part2EndsAt || null : null
  );
  const [part1TimedOut, setPart1TimedOut] = useState(() =>
    didMatchSavedExam ? Boolean(initialSavedExam?.part1TimedOut) : false
  );
  const [completedResult, setCompletedResult] = useState(null);
  const [isSavingResult, setIsSavingResult] = useState(false);
  const [saveResultError, setSaveResultError] = useState('');
  const [pendingAttemptToSave, setPendingAttemptToSave] = useState(null);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const prevExamContextRef = useRef(
    `${targetSessionId || 'none'}::${effectiveLevel || 'none'}`
  );
  const usedSavedExamRef = useRef(didMatchSavedExam);
  const hasSubmittedAttemptRef = useRef(false);
  const isSubmittingRef = useRef(false);

  const wordDetails = useMemo(
    () =>
      targetWordEntries.map((entry) => ({
        wordId: entry.id,
        word: entry.word,
        partOfSpeech: entry.partOfSpeech || '',
        level: entry.level || '',
        definition: entry.definition || '',
        banglaMeaning: entry.banglaMeaning || '',
        example: entry.example || '',
      })),
    [targetWordEntries]
  );

  useEffect(() => {
    const nextContext = `${targetSessionId || 'none'}::${effectiveLevel || 'none'}`;
    if (prevExamContextRef.current === nextContext) {
      return;
    }
    prevExamContextRef.current = nextContext;

    if (
      usedSavedExamRef.current &&
      initialSavedExam &&
      initialSavedExam.matchingLeft?.length > 0 &&
      ((targetSessionId &&
        initialSavedExam.practiceSessionId === targetSessionId) ||
        (!targetSessionId && initialSavedExam.level === effectiveLevel))
    ) {
      return;
    }

    const previousAttempt = targetSessionId
      ? examHistory.find((item) => item.practiceSessionId === targetSessionId) ||
        null
      : null;
    const nextBundle =
      targetWordEntries.length > 0
        ? buildTwoPartExam({
            targetEntries: targetWordEntries,
            distractorPool,
            previousAttempt,
          })
        : {
            questions: [],
            matchingLeft: [],
            matchingRight: [],
          };

    hasSubmittedAttemptRef.current = false;
    isSubmittingRef.current = false;
    setQuestions(nextBundle.questions);
    setMatchingLeft(nextBundle.matchingLeft);
    setMatchingRight(nextBundle.matchingRight);
    setPhase('part1');
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setMatchesByWordId({});
    setPart1EndsAt(
      nextBundle.questions.length > 0 ? Date.now() + PART_1_DURATION_MS : null
    );
    setPart2EndsAt(null);
    setPart1TimedOut(false);
    setCompletedResult(null);
    setIsSavingResult(false);
    setSaveResultError('');
    setPendingAttemptToSave(null);
  }, [
    targetSessionId,
    effectiveLevel,
    targetWordEntries,
    distractorPool,
    examHistory,
    initialSavedExam,
  ]);

  const isFinished = phase === 'results';

  useEffect(() => {
    if (isFinished || !effectiveLevel || questions.length === 0) {
      return;
    }
    saveActiveExamProgress(
      {
        practiceSessionId: targetSessionId,
        level: effectiveLevel,
        phase,
        questions,
        currentIndex,
        selectedChoiceId,
        isSubmitted,
        submittedAnswers,
        submittedChoices,
        matchingLeft,
        matchingRight,
        matchesByWordId,
        part1EndsAt,
        part2EndsAt,
        part1TimedOut,
      },
      storageUid
    );
  }, [
    isFinished,
    targetSessionId,
    effectiveLevel,
    phase,
    questions,
    currentIndex,
    selectedChoiceId,
    isSubmitted,
    submittedAnswers,
    submittedChoices,
    matchingLeft,
    matchingRight,
    matchesByWordId,
    part1EndsAt,
    part2EndsAt,
    part1TimedOut,
    storageUid,
  ]);

  const safeIndex =
    questions.length > 0 ? Math.min(currentIndex, questions.length - 1) : 0;
  const currentQuestion = questions[safeIndex] || null;
  const isLastQuestion = safeIndex >= questions.length - 1;
  const isCorrectSelection =
    isSubmitted &&
    currentQuestion &&
    selectedChoiceId === currentQuestion.correctChoiceId;

  const persistExamAttempt = useCallback(
    async (attemptPayload) => {
      if (!attemptPayload || isSubmittingRef.current) {
        return;
      }

      isSubmittingRef.current = true;
      setIsSavingResult(true);
      setSaveResultError('');

      try {
        let savedAttempt = attemptPayload;
        if (onSaveExamAttempt && effectiveLevel) {
          const result = await onSaveExamAttempt(attemptPayload);
          if (result) {
            savedAttempt = result;
          }
        }

        clearActiveExamProgress(storageUid);
        setPendingAttemptToSave(null);
        setIsLeaveConfirmOpen(false);
        setCompletedResult(savedAttempt);
        setPhase('results');
        setSelectedChoiceId(null);
        setIsSubmitted(false);
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } catch (error) {
        setPendingAttemptToSave(attemptPayload);
        setSaveResultError(
          error instanceof Error
            ? error.message
            : 'Could not save your exam results to Cloud Firestore. Your answers are preserved—please retry.'
        );
      } finally {
        isSubmittingRef.current = false;
        setIsSavingResult(false);
      }
    },
    [effectiveLevel, onSaveExamAttempt, storageUid]
  );

  const finalizeExam = useCallback(
    ({ part2Expired = false, overridePart1TimedOut = null } = {}) => {
      if (
        hasSubmittedAttemptRef.current ||
        isSubmittingRef.current ||
        questions.length === 0
      ) {
        return;
      }
      hasSubmittedAttemptRef.current = true;

      const resolvedPart1TimedOut =
        overridePart1TimedOut !== null ? overridePart1TimedOut : part1TimedOut;

      const evaluation = evaluateTwoPartExam({
        questions,
        submittedChoices,
        matchingLeft,
        matchingRight,
        matchesByWordId,
        wordDetails,
      });

      const timestamp = Date.now();
      const levelSlug = (effectiveLevel || 'general').toLowerCase();
      const randomSuffix = Math.random().toString(36).slice(2, 6);
      const attemptId = `attempt-${levelSlug}-${timestamp}-${randomSuffix}`;
      const examId = targetSession
        ? `exam-${targetSession.id}`
        : `exam-${levelSlug}-${timestamp}`;

      const attemptPayload = {
        id: attemptId,
        examId,
        practiceSessionId: targetSession ? targetSession.id : null,
        wordIds: targetWordEntries.map((word) => word.id),
        level: effectiveLevel,
        completedAt: new Date(timestamp).toISOString(),
        ...evaluation,
        part1TimedOut: resolvedPart1TimedOut,
        part2TimedOut: part2Expired,
      };

      setPendingAttemptToSave(attemptPayload);
      persistExamAttempt(attemptPayload);
    },
    [
      questions,
      submittedChoices,
      matchingLeft,
      matchingRight,
      matchesByWordId,
      wordDetails,
      effectiveLevel,
      targetSession,
      targetWordEntries,
      part1TimedOut,
      persistExamAttempt,
    ]
  );

  // Live countdown ticker
  useEffect(() => {
    if (
      isFinished ||
      questions.length === 0 ||
      !effectiveLevel ||
      isSavingResult ||
      Boolean(pendingAttemptToSave)
    ) {
      return undefined;
    }

    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);

    return () => window.clearInterval(intervalId);
  }, [
    isFinished,
    questions.length,
    effectiveLevel,
    isSavingResult,
    pendingAttemptToSave,
  ]);

  // Automatic Part 1 -> Part 2 timeout handling
  useEffect(() => {
    if (
      phase !== 'part1' ||
      !part1EndsAt ||
      questions.length === 0 ||
      nowMs < part1EndsAt
    ) {
      return;
    }

    if (!isSubmitted && selectedChoiceId && currentQuestion) {
      const isCorrect = selectedChoiceId === currentQuestion.correctChoiceId;
      setSubmittedAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: isCorrect,
      }));
      setSubmittedChoices((prev) => ({
        ...prev,
        [currentQuestion.id]: selectedChoiceId,
      }));
    }

    setPart1TimedOut(true);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setPart2EndsAt((prev) => prev || Date.now() + PART_2_DURATION_MS);
    setPhase('part2');
  }, [
    phase,
    part1EndsAt,
    questions.length,
    nowMs,
    isSubmitted,
    selectedChoiceId,
    currentQuestion,
  ]);

  // Automatic Part 2 timeout submission
  useEffect(() => {
    if (
      phase !== 'part2' ||
      !part2EndsAt ||
      questions.length === 0 ||
      nowMs < part2EndsAt
    ) {
      return;
    }

    finalizeExam({ part2Expired: true });
  }, [phase, part2EndsAt, questions.length, nowMs, finalizeExam]);

  useEffect(() => {
    if (phase !== 'part1' && phase !== 'part2') {
      setIsLeaveConfirmOpen(false);
      return undefined;
    }

    const handleAndroidBack = (event) => {
      if (questions.length === 0 || !effectiveLevel) {
        return;
      }
      event.preventDefault();
      setIsLeaveConfirmOpen(true);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && isLeaveConfirmOpen) {
        setIsLeaveConfirmOpen(false);
      }
    };

    window.addEventListener('app:android-back', handleAndroidBack);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('app:android-back', handleAndroidBack);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [phase, questions.length, effectiveLevel, isLeaveConfirmOpen]);

  const part1RemainingSeconds = part1EndsAt
    ? Math.max(0, Math.ceil((part1EndsAt - nowMs) / 1000))
    : DAILY_EXAM_PART1_SECONDS;
  const part2RemainingSeconds = part2EndsAt
    ? Math.max(0, Math.ceil((part2EndsAt - nowMs) / 1000))
    : DAILY_EXAM_PART2_SECONDS;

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
      const nextMatching =
        matchingLeft.length > 0 && matchingRight.length > 0
          ? { matchingLeft, matchingRight }
          : buildPart2Matching({ targetEntries: targetWordEntries });

      if (matchingLeft.length === 0) {
        setMatchingLeft(nextMatching.matchingLeft);
        setMatchingRight(nextMatching.matchingRight);
      }

      setPhase('part2');
      setPart2EndsAt(Date.now() + PART_2_DURATION_MS);
      setSelectedChoiceId(null);
      setIsSubmitted(false);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

    const previousAttempt = nextSessionId
      ? examHistory.find((item) => item.practiceSessionId === nextSessionId) ||
        null
      : examHistory[0] || null;

    clearActiveExamProgress(storageUid);
    usedSavedExamRef.current = false;
    hasSubmittedAttemptRef.current = false;
    isSubmittingRef.current = false;
    setIsSavingResult(false);
    setSaveResultError('');
    setPendingAttemptToSave(null);
    if (nextSessionId && nextSessionId !== lockedSessionId) {
      setLockedSessionId(nextSessionId);
      prevExamContextRef.current = `${nextSessionId}::${nextLevel || 'none'}`;
    }

    const nextOtherSessionIds = new Set();
    for (const session of practiceSessions) {
      if (nextSessionId && session.id === nextSessionId) {
        continue;
      }
      for (const wordId of session.wordIds || []) {
        nextOtherSessionIds.add(wordId);
      }
    }
    const nextPool = [
      ...vocabularyList.filter((entry) => !nextOtherSessionIds.has(entry.id)),
      ...vocabularyList.filter((entry) => nextOtherSessionIds.has(entry.id)),
    ];

    const refreshedBundle =
      nextEntries.length > 0
        ? buildTwoPartExam({
            targetEntries: nextEntries,
            distractorPool: nextPool,
            previousAttempt,
          })
        : {
            questions: [],
            matchingLeft: [],
            matchingRight: [],
          };

    setQuestions(refreshedBundle.questions);
    setMatchingLeft(refreshedBundle.matchingLeft);
    setMatchingRight(refreshedBundle.matchingRight);
    setPhase('part1');
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setMatchesByWordId({});
    setPart1EndsAt(
      refreshedBundle.questions.length > 0
        ? Date.now() + PART_1_DURATION_MS
        : null
    );
    setPart2EndsAt(null);
    setPart1TimedOut(false);
    setCompletedResult(null);
    setNowMs(Date.now());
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
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 tabular-nums">
              {phase === 'part1' && (
                <span
                  aria-label={`Part 1 time remaining: ${formatCountdown(part1RemainingSeconds)}`}
                  className={joinClasses(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold',
                    part1RemainingSeconds <= 60
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  )}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Part 1 · {formatCountdown(part1RemainingSeconds)}</span>
                </span>
              )}

              {phase === 'part2' && (
                <span
                  aria-label={`Part 2 time remaining: ${formatCountdown(part2RemainingSeconds)}`}
                  className={joinClasses(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold',
                    part2RemainingSeconds <= 30
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  )}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Part 2 · {formatCountdown(part2RemainingSeconds)}</span>
                </span>
              )}

              <span className="font-medium text-slate-700">
                {isFinished
                  ? 'Completed · Part 1 & Part 2'
                  : phase === 'part2'
                    ? `Part 2 of 2 · Matching (${matchingLeft.length} pairs)`
                    : `Part 1 of 2 · Question ${safeIndex + 1} of ${questions.length}`}
              </span>
            </div>
          )}
        </div>

        <h1
          id="exam-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          Daily Vocabulary Exam
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          {phase === 'part2'
            ? 'Part 2: Match each vocabulary word on the left with its English definition on the right.'
            : targetSession
              ? 'Complete Part 1 (vocabulary questions, 5 min) and Part 2 (word matching, 2 min) using the words from your practice session.'
              : 'Complete Part 1 (vocabulary questions, 5 min) and Part 2 (word matching, 2 min) from your selected CEFR level.'}
        </p>

        {effectiveLevel && questions.length > 0 && phase === 'part1' && (
          <div
            aria-label={`Part 1 progress: question ${safeIndex + 1} of ${questions.length}`}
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
                  index <= safeIndex ? 'bg-teal-600' : 'bg-slate-200'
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
                Select a CEFR level first or complete a practice session so we can prepare your two-part vocabulary exam.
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
                  : `At least four unique vocabulary words are needed in the dataset to build valid four-choice questions for level ${effectiveLevel}.`}{' '}
                You can choose another CEFR level to continue.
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
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>
          </div>
        </section>
      ) : isFinished && completedResult ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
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
                {getEncouragingMessage(completedResult.scorePercentage)}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                CEFR level:{' '}
                <span className="font-semibold text-slate-800">
                  {effectiveLevel}
                  {levelInfo ? ` — ${levelInfo.label}` : ''}
                </span>
                {sessionNumber ? ` · Practice Session #${sessionNumber}` : ''}
              </p>
            </div>
          </div>

          <ExamResultsBreakdown attempt={completedResult} />

          {!pendingExamSession && targetSession && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm text-teal-900"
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

          <div className="flex flex-wrap items-center gap-3 pt-2">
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
      ) : phase === 'part2' ? (
        <div className="space-y-6">
          {part1TimedOut && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-950"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <p>
                Part 1 time expired and your Part 1 answers were locked. Now complete Part 2: Word Matching before the 2-minute timer ends.
              </p>
            </div>
          )}

          <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-teal-800 uppercase">
                  Part 2 of 2
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                  Word Matching
                </h2>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800 tabular-nums">
                <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>{formatCountdown(part2RemainingSeconds)}</span>
              </span>
            </div>

            <WordMatchingPanel
              matchingLeft={matchingLeft}
              matchingRight={matchingRight}
              matchesByWordId={matchesByWordId}
              onChangeMatches={setMatchesByWordId}
              disabled={isSavingResult || Boolean(pendingAttemptToSave)}
            />
          </article>

          {saveResultError && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <p>{saveResultError}</p>
              </div>
              {pendingAttemptToSave && (
                <button
                  type="button"
                  disabled={isSavingResult}
                  onClick={() => persistExamAttempt(pendingAttemptToSave)}
                  className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isSavingResult ? 'Retrying...' : 'Retry Save Exam'}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              disabled={isSavingResult}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>

            <button
              type="button"
              disabled={isSavingResult}
              onClick={() =>
                pendingAttemptToSave
                  ? persistExamAttempt(pendingAttemptToSave)
                  : finalizeExam({ part2Expired: false })
              }
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto whitespace-nowrap shrink-0"
            >
              <span>
                {isSavingResult
                  ? 'Saving Exam...'
                  : pendingAttemptToSave
                    ? 'Retry Save Exam'
                    : 'Submit Exam'}
              </span>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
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
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-slate-500 tabular-nums">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700">
                    Part 1 · Question {safeIndex + 1} of {questions.length}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {currentQuestion.questionType === 'fill-in-the-blank'
                      ? 'Fill in the blank'
                      : 'One-word substitution'}
                  </span>
                </div>
                <span className="font-semibold text-teal-800">
                  CEFR {currentQuestion.level}
                </span>
              </div>

              <p className="mt-4 text-sm font-medium text-slate-600">
                {currentQuestion.questionType === 'fill-in-the-blank'
                  ? 'Choose the vocabulary word that best completes the sentence:'
                  : 'Choose the vocabulary word that matches this definition:'}
              </p>

              <blockquote className="mt-3 break-words rounded-xl border border-slate-200 bg-slate-50/70 p-4 font-display text-lg leading-relaxed font-medium text-slate-900 sm:text-xl">
                &ldquo;{currentQuestion.prompt}&rdquo;
              </blockquote>

              <fieldset className="mt-5 space-y-3" disabled={isSubmitted}>
                <legend className="sr-only">
                  Answer choices for question {safeIndex + 1}
                </legend>
                {currentQuestion.choices.map((choice, choiceIndex) => {
                  const isSelected = selectedChoiceId === choice.id;
                  const isCorrectChoice =
                    choice.id === currentQuestion.correctChoiceId;
                  const optionLetter = String.fromCharCode(97 + choiceIndex);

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
                        'flex min-h-12 w-full items-center gap-3 rounded-xl border p-4 text-left text-sm leading-relaxed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-base',
                        isSubmitted ? 'cursor-default' : 'cursor-pointer',
                        choiceStyles
                      )}
                    >
                      <span
                        className={joinClasses(
                          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums',
                          isSelected || (isSubmitted && isCorrectChoice)
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        )}
                      >
                        {optionLetter}
                      </span>

                      <span className="min-w-0 flex-1 break-words font-medium">{choice.text}</span>

                      {isSubmitted && isCorrectChoice && (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-teal-700"
                          aria-hidden="true"
                        />
                      )}

                      {isSubmitted && isSelected && !isCorrectChoice && (
                        <XCircle
                          className="h-5 w-5 shrink-0 text-red-600"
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
                      ? `Correct! "${currentQuestion.word}" matches this question.`
                      : `Not quite. The correct word is "${currentQuestion.word}".`}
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
                  <span>
                    {isLastQuestion ? 'Continue to Part 2' : 'Next Question'}
                  </span>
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
        isSignedIn={Boolean(storageUid)}
        onRetryAttemptSession={(sessionId) => handleRestartExam(sessionId)}
      />

      {isLeaveConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setIsLeaveConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-daily-exam-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="leave-daily-exam-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Leave Daily Exam?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Your current exam answers are saved on this device, and the exam timer will keep running. Do you want to return to the previous screen?
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsLeaveConfirmOpen(false)}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Stay in Exam
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsLeaveConfirmOpen(false);
                  if (onNavigateBack) {
                    onNavigateBack();
                  } else {
                    onNavigate('home');
                  }
                }}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Leave Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExamHistorySection({
  examHistory,
  practiceSessions = [],
  isSignedIn = false,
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
              {isSignedIn
                ? 'Saved daily exam attempts for your account. Open any attempt to review your answers and score.'
                : 'Saved daily exam attempts in this browser. Open any attempt to review your answers and score.'}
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
            No completed daily exam attempts yet. Finish an exam above to save your score and review your answers here.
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
            const hasTwoPart =
              Number.isFinite(attempt.part1Total) &&
              Number.isFinite(attempt.part2Total);

            return (
              <article
                key={attempt.id}
                className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
                      <span className="font-semibold text-teal-800 tabular-nums">
                        CEFR {attempt.level}
                      </span>
                      {Number.isInteger(attempt.attemptNumber) && (
                        <>
                          <span aria-hidden="true">&middot;</span>
                          <span className="tabular-nums">
                            Attempt #{attempt.attemptNumber}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">&middot;</span>
                      <span className="tabular-nums">
                        {formatExamDate(attempt.completedAt)}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="break-all font-mono text-[11px] text-slate-400">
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
                      {hasTwoPart && (
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          Part 1: {attempt.part1Correct}/{attempt.part1Total} &middot; Part 2: {attempt.part2Correct}/{attempt.part2Total}
                        </span>
                      )}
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
                  <div className="mt-5 border-t border-slate-100 pt-5">
                    <ExamResultsBreakdown attempt={attempt} />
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
