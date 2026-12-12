import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  History,
  Info,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { CEFR_LEVELS } from '../data/vocabularySchema.js';
import { joinClasses } from '../utils/navigation.js';
import {
  loadActivePlacementViewId,
  saveActivePlacementViewId,
} from '../utils/practiceStorage.js';
import {
  PLACEMENT_LEVEL_DESCRIPTIONS,
  PLACEMENT_QUESTION_FORMATS,
  PLACEMENT_WORDS_PER_LEVEL,
  buildPlacementTestQuestions,
  evaluatePlacementTest,
} from '../utils/placementUtils.js';

function createPlacementAttemptId() {
  const timestamp = Date.now();
  const suffix = Math.random().toString(36).slice(2, 6);
  return `placement-${timestamp}-${suffix}`;
}

function formatPlacementDate(isoString) {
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

export default function PlacementTestPage({
  storageUid = null,
  vocabularyList = [],
  selectedLevel = null,
  onSelectLevel = null,
  placementResults = [],
  onSavePlacementResult,
  returnPage = 'home',
  onNavigate,
}) {
  const [initialActiveResult] = useState(() => {
    const savedViewId = loadActivePlacementViewId(storageUid);
    if (!savedViewId) {
      return null;
    }
    return placementResults.find((item) => item.id === savedViewId) || null;
  });

  const [phase, setPhase] = useState(() =>
    initialActiveResult ? 'results' : 'intro'
  );
  const [questions, setQuestions] = useState(() =>
    buildPlacementTestQuestions({
      entries: vocabularyList,
      wordsPerLevel: PLACEMENT_WORDS_PER_LEVEL,
    })
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState({});
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState(false);
  const [isConfirmExitOpen, setIsConfirmExitOpen] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(() =>
    Boolean(initialActiveResult)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [syncWarning, setSyncWarning] = useState('');
  const [pendingResultPayload, setPendingResultPayload] = useState(null);
  const [activeResult, setActiveResult] = useState(initialActiveResult);
  const [showAnswerBreakdown, setShowAnswerBreakdown] = useState(false);
  const [isConfirmApplyOpen, setIsConfirmApplyOpen] = useState(false);
  const [isApplyingLevel, setIsApplyingLevel] = useState(false);
  const [applyLevelError, setApplyLevelError] = useState('');
  const [appliedLevelNotice, setAppliedLevelNotice] = useState('');

  const hasSubmittedRef = useRef(Boolean(initialActiveResult));
  const isSubmittingRef = useRef(false);
  const attemptIdRef = useRef(createPlacementAttemptId());

  const safeIndex =
    questions.length > 0 ? Math.min(currentIndex, questions.length - 1) : 0;
  const currentQuestion = questions[safeIndex] || null;
  const selectedChoiceId = currentQuestion
    ? answersByQuestionId[currentQuestion.id] || null
    : null;
  const isLastQuestion =
    questions.length > 0 && safeIndex === questions.length - 1;

  const answeredCount = useMemo(
    () =>
      questions.reduce(
        (count, q) => (answersByQuestionId[q.id] ? count + 1 : count),
        0
      ),
    [questions, answersByQuestionId]
  );

  const unansweredCount = Math.max(0, questions.length - answeredCount);

  useEffect(() => {
    if (!isConfirmSubmitOpen && !isConfirmExitOpen && !isConfirmApplyOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (
        event.key === 'Escape' &&
        !isSubmittingRef.current &&
        !isApplyingLevel
      ) {
        setIsConfirmSubmitOpen(false);
        setIsConfirmExitOpen(false);
        setIsConfirmApplyOpen(false);
        setApplyLevelError('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmSubmitOpen, isConfirmExitOpen, isConfirmApplyOpen, isApplyingLevel]);

  const scrollToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const resetAndStartTest = useCallback(() => {
    const freshQuestions = buildPlacementTestQuestions({
      entries: vocabularyList,
      wordsPerLevel: PLACEMENT_WORDS_PER_LEVEL,
    });
    hasSubmittedRef.current = false;
    isSubmittingRef.current = false;
    attemptIdRef.current = createPlacementAttemptId();
    saveActivePlacementViewId(null, storageUid);
    setQuestions(freshQuestions);
    setCurrentIndex(0);
    setAnswersByQuestionId({});
    setIsConfirmSubmitOpen(false);
    setIsConfirmExitOpen(false);
    setIsSubmitted(false);
    setIsSubmitting(false);
    setSubmitError('');
    setSyncWarning('');
    setPendingResultPayload(null);
    setActiveResult(null);
    setShowAnswerBreakdown(false);
    setIsConfirmApplyOpen(false);
    setIsApplyingLevel(false);
    setApplyLevelError('');
    setAppliedLevelNotice('');
    setPhase('active');
    scrollToTop();
  }, [vocabularyList, storageUid]);

  const handleSelectChoice = (choiceId) => {
    if (
      !currentQuestion ||
      isSubmitted ||
      hasSubmittedRef.current ||
      isSubmittingRef.current
    ) {
      return;
    }
    setAnswersByQuestionId((prev) => ({
      ...prev,
      [currentQuestion.id]: choiceId,
    }));
  };

  const handlePreviousQuestion = () => {
    if (safeIndex <= 0 || isSubmitted || isSubmittingRef.current) {
      return;
    }
    setCurrentIndex((prev) => Math.max(0, prev - 1));
    scrollToTop();
  };

  const handleNextOrReview = () => {
    if (!selectedChoiceId || isSubmitted || isSubmittingRef.current) {
      return;
    }
    if (isLastQuestion) {
      setIsConfirmSubmitOpen(true);
      return;
    }
    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
    scrollToTop();
  };

  const persistEvaluatedResult = useCallback(
    async (evaluatedPayload) => {
      if (!evaluatedPayload || isSubmittingRef.current) {
        return;
      }

      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setSubmitError('');

      try {
        let finalResult = evaluatedPayload;
        let warning = '';

        if (onSavePlacementResult) {
          const saveResponse = await onSavePlacementResult(evaluatedPayload);
          if (saveResponse?.savedResult) {
            finalResult = saveResponse.savedResult;
          }
          if (saveResponse?.syncWarning) {
            warning = saveResponse.syncWarning;
          }
        }

        hasSubmittedRef.current = true;
        setIsSubmitted(true);
        setIsConfirmSubmitOpen(false);
        setPendingResultPayload(null);
        setSyncWarning(warning);
        setActiveResult(finalResult);
        setShowAnswerBreakdown(false);
        setIsConfirmApplyOpen(false);
        setApplyLevelError('');
        setAppliedLevelNotice('');
        saveActivePlacementViewId(finalResult.id, storageUid);
        setPhase('results');
        scrollToTop();
      } catch (error) {
        setPendingResultPayload(evaluatedPayload);
        setSubmitError(
          error instanceof Error
            ? error.message
            : 'Could not save your placement test result. Your answers are preserved—please retry.'
        );
      } finally {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [onSavePlacementResult, storageUid]
  );

  const handleConfirmSubmit = () => {
    if (
      hasSubmittedRef.current ||
      isSubmitted ||
      isSubmittingRef.current ||
      questions.length === 0
    ) {
      return;
    }

    const payloadToSave =
      pendingResultPayload ||
      evaluatePlacementTest({
        questions,
        answersByQuestionId,
        attemptId: attemptIdRef.current,
      });

    setPendingResultPayload(payloadToSave);
    persistEvaluatedResult(payloadToSave);
  };

  const handleViewSavedResult = (savedResult) => {
    if (!savedResult) {
      return;
    }
    hasSubmittedRef.current = true;
    setIsSubmitted(true);
    setActiveResult(savedResult);
    setShowAnswerBreakdown(false);
    setIsConfirmApplyOpen(false);
    setApplyLevelError('');
    setAppliedLevelNotice('');
    setSyncWarning('');
    setSubmitError('');
    saveActivePlacementViewId(savedResult.id, storageUid);
    setPhase('results');
    scrollToTop();
  };

  const handleRequestExit = () => {
    if (phase === 'active' && answeredCount > 0 && !isSubmitted) {
      setIsConfirmExitOpen(true);
      return;
    }
    saveActivePlacementViewId(null, storageUid);
    onNavigate(returnPage || 'home');
  };

  const handleConfirmExit = () => {
    setIsConfirmExitOpen(false);
    saveActivePlacementViewId(null, storageUid);
    onNavigate(returnPage || 'home');
  };

  const handleReturnHome = () => {
    saveActivePlacementViewId(null, storageUid);
    onNavigate('home');
  };

  const formatLabel =
    currentQuestion?.questionType ===
    PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
      ? 'Sentence completion'
      : 'Definition';

  const activeLevelInfo = activeResult
    ? PLACEMENT_LEVEL_DESCRIPTIONS[activeResult.estimatedLevel] ||
      PLACEMENT_LEVEL_DESCRIPTIONS.A1
    : null;

  const currentSelectedLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === selectedLevel
  );

  const isEstimatedAlreadySelected = Boolean(
    activeResult &&
      selectedLevel &&
      activeResult.estimatedLevel === selectedLevel
  );

  const handleOpenApplyModal = () => {
    if (!activeResult || isEstimatedAlreadySelected || isApplyingLevel) {
      return;
    }
    setApplyLevelError('');
    setIsConfirmApplyOpen(true);
  };

  const handleConfirmApplyEstimatedLevel = async () => {
    if (!activeResult || !onSelectLevel || isApplyingLevel) {
      return;
    }

    const targetLevel = activeResult.estimatedLevel;
    setIsApplyingLevel(true);
    setApplyLevelError('');

    try {
      const result = await onSelectLevel(targetLevel);
      if (result && result.ok === false) {
        setApplyLevelError(
          result.error ||
            'Could not save your selected learning level. Please try again.'
        );
        return;
      }

      const confirmedLevel = result?.level || targetLevel;
      setIsConfirmApplyOpen(false);
      setApplyLevelError('');
      setAppliedLevelNotice(
        `Your selected learning level has been updated to ${confirmedLevel}. Your learned vocabulary, practice sessions, and exam history remain unchanged.`
      );
    } catch (error) {
      setApplyLevelError(
        error instanceof Error
          ? error.message
          : 'Could not save your selected learning level. Please try again.'
      );
    } finally {
      setIsApplyingLevel(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="placement-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span className="font-medium text-teal-800">
            Optional Vocabulary Placement Test
          </span>

          {phase === 'active' && questions.length > 0 && (
            <button
              type="button"
              onClick={handleRequestExit}
              disabled={isSubmitting}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exit Test</span>
            </button>
          )}
        </div>

        <h1
          id="placement-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          {phase === 'results'
            ? 'Placement Test Result'
            : 'Vocabulary Placement Test'}
        </h1>

        {phase === 'intro' && (
          <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Take this short, optional check across all six CEFR levels ({CEFR_LEVELS[0]}–{CEFR_LEVELS[CEFR_LEVELS.length - 1]}). Your existing level selection and learning progress will not be changed.
          </p>
        )}

        {phase === 'active' && questions.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 tabular-nums">
              <span className="font-semibold text-slate-800">
                Question {safeIndex + 1} of {questions.length}
              </span>
              <span>
                {answeredCount} of {questions.length} answered
              </span>
            </div>

            <div
              role="progressbar"
              aria-label={`Placement test progress: question ${safeIndex + 1} of ${questions.length}`}
              aria-valuemin={1}
              aria-valuemax={questions.length}
              aria-valuenow={safeIndex + 1}
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))`,
              }}
            >
              {questions.map((question, index) => {
                const isAnswered = Boolean(answersByQuestionId[question.id]);
                const isCurrent = index === safeIndex;
                return (
                  <div
                    key={question.id}
                    className={joinClasses(
                      'h-1.5 rounded-full transition-colors duration-150',
                      isCurrent
                        ? 'bg-teal-700'
                        : isAnswered
                          ? 'bg-teal-500/70'
                          : index < safeIndex
                            ? 'bg-slate-300'
                            : 'bg-slate-200'
                    )}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>

      {questions.length === 0 ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Placement questions are currently unavailable
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Not enough vocabulary entries are available to build the placement test right now. You can return home anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleReturnHome}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
          </div>
        </section>
      ) : phase === 'intro' ? (
        <div className="space-y-8">
          <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-semibold text-slate-900 sm:text-2xl">
                  Before you begin
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                  You will answer one multiple-choice question at a time. After submission, you will receive a preliminary CEFR vocabulary estimate. You can exit at any point without affecting your saved level or study history.
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-3 border-y border-slate-100 py-5 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Coverage</dt>
                <dd className="mt-1 font-display text-lg font-semibold text-slate-900 tabular-nums">
                  {questions.length} questions · A1–C2
                </dd>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">Formats</dt>
                <dd className="mt-1 font-display text-lg font-semibold text-slate-900">
                  Definitions &amp; sentences
                </dd>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">
                  Progress safety
                </dt>
                <dd className="mt-1 font-display text-lg font-semibold text-slate-900">
                  Fully optional
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleRequestExit}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={resetAndStartTest}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <span>Start Placement Test</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {placementResults.length > 0 && (
            <PlacementHistorySection
              placementResults={placementResults}
              onViewResult={handleViewSavedResult}
            />
          )}
        </div>
      ) : phase === 'results' && activeResult && activeLevelInfo ? (
        <div className="space-y-8">
          <section
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold tracking-wide text-teal-800 uppercase">
                    Preliminary CEFR Estimate
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                    {activeLevelInfo.code} &mdash; {activeLevelInfo.label}
                  </h2>
                  <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                    {activeLevelInfo.summary}
                  </p>
                </div>
              </div>

              <div className="shrink-0 rounded-xl border border-teal-200 bg-teal-50/70 px-5 py-3 text-center">
                <p className="text-xs font-medium text-teal-900">
                  Estimated Level
                </p>
                <p className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-teal-800 tabular-nums">
                  {activeResult.estimatedLevel}
                </p>
              </div>
            </div>

            {activeResult.hasInconsistentLowerLevels && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-950"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <p>
                  You answered some higher-level items correctly, though stronger consistency on foundational levels is needed before estimating a higher CEFR level.
                </p>
              </div>
            )}

            <dl className="grid grid-cols-1 gap-3 border-y border-slate-100 py-5 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">
                  Correct answers
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
                  {activeResult.correctCount} / {activeResult.totalQuestions}
                </dd>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {activeResult.incorrectCount} incorrect
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">
                  Overall score
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums">
                  {activeResult.scorePercentage}%
                </dd>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  Across {CEFR_LEVELS.length} CEFR levels
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-xs font-medium text-slate-500">
                  Selected learning level
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>
                    {currentSelectedLevelInfo
                      ? `${currentSelectedLevelInfo.code} — ${currentSelectedLevelInfo.label}`
                      : 'Not selected yet'}
                  </span>
                </dd>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {formatPlacementDate(activeResult.completedAt)}
                </p>
              </div>
            </dl>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart2
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Six-Level CEFR Performance Breakdown
                  </h3>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {activeResult.totalQuestions} questions total
                </span>
              </div>

              <div className="space-y-3">
                {CEFR_LEVELS.map((levelCode) => {
                  const row = activeResult.levelBreakdown?.find(
                    (item) => item.level === levelCode
                  ) || {
                    level: levelCode,
                    correct: 0,
                    total: 0,
                    percentage: 0,
                  };
                  const levelMeta = PLACEMENT_LEVEL_DESCRIPTIONS[levelCode];
                  const isEstimatedRow =
                    activeResult.estimatedLevel === levelCode;
                  const barColor =
                    row.percentage >= 75
                      ? 'bg-teal-700'
                      : row.percentage >= 50
                        ? 'bg-teal-500'
                        : 'bg-slate-400';

                  const statusLabel =
                    row.total === 0
                      ? 'Not tested'
                      : row.percentage >= 75
                        ? 'Strong'
                        : row.percentage >= 50
                          ? 'Developing'
                          : 'Needs practice';

                  return (
                    <div
                      key={levelCode}
                      className={joinClasses(
                        'rounded-lg border p-3.5 transition-colors',
                        isEstimatedRow
                          ? 'border-teal-300 bg-teal-50/50'
                          : 'border-slate-200 bg-white'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {levelCode}
                          </span>
                          <span className="text-slate-600">
                            {levelMeta?.label}
                          </span>
                          {isEstimatedRow && (
                            <span className="text-xs font-semibold text-teal-800">
                              &middot; Estimated level
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs font-medium tabular-nums">
                          <span className="text-slate-500">{statusLabel}</span>
                          <span className="font-semibold text-slate-900">
                            {row.correct}/{row.total} ({row.percentage}%)
                          </span>
                        </div>
                      </div>

                      <div
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"
                        role="progressbar"
                        aria-label={`${levelCode} accuracy: ${row.correct} of ${row.total} (${row.percentage}%)`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={row.percentage}
                      >
                        <div
                          className={joinClasses(
                            'h-full rounded-full transition-all duration-300',
                            barColor
                          )}
                          style={{ width: `${row.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <p>
                <strong className="font-semibold text-slate-800">
                  Disclaimer:
                </strong>{' '}
                This is a preliminary vocabulary estimate based on a short sample of words, not an official CEFR assessment. Your existing learning data will not be reset if you update your level.
              </p>
            </div>

            {appliedLevelNotice && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-3.5 text-sm text-teal-950"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <p>{appliedLevelNotice}</p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Learning Level Selection
                  </h3>
                  {isEstimatedAlreadySelected ? (
                    <p className="text-sm text-slate-700">
                      Level{' '}
                      <span className="font-semibold text-teal-800">
                        {activeResult.estimatedLevel}
                      </span>{' '}
                      is already your selected learning level.
                    </p>
                  ) : (
                    <p className="text-sm text-slate-600">
                      {currentSelectedLevelInfo ? (
                        <>
                          Your current saved level is{' '}
                          <span className="font-semibold text-slate-900">
                            {currentSelectedLevelInfo.code} —{' '}
                            {currentSelectedLevelInfo.label}
                          </span>
                          . You can apply your estimated{' '}
                          <span className="font-semibold text-teal-800">
                            {activeResult.estimatedLevel}
                          </span>{' '}
                          level or keep your current level unchanged.
                        </>
                      ) : (
                        <>
                          Apply{' '}
                          <span className="font-semibold text-teal-800">
                            {activeResult.estimatedLevel} —{' '}
                            {activeLevelInfo.label}
                          </span>{' '}
                          as your selected learning level, or choose a level manually later.
                        </>
                      )}
                    </p>
                  )}
                </div>

                {!isEstimatedAlreadySelected && onSelectLevel && (
                  <button
                    type="button"
                    onClick={handleOpenApplyModal}
                    disabled={isApplyingLevel}
                    className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <span>
                      Use {activeResult.estimatedLevel} as Selected Level
                    </span>
                  </button>
                )}
              </div>
            </div>

            {syncWarning && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <p>{syncWarning}</p>
              </div>
            )}

            {Array.isArray(activeResult.answers) &&
              activeResult.answers.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAnswerBreakdown((prev) => !prev)}
                    aria-expanded={showAnswerBreakdown}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-sm font-medium text-teal-800 hover:text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    <span>
                      {showAnswerBreakdown
                        ? 'Hide question breakdown'
                        : 'View question breakdown'}
                    </span>
                    {showAnswerBreakdown ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  {showAnswerBreakdown && (
                    <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/40">
                      {activeResult.answers.map((ans, idx) => (
                        <li
                          key={ans.questionId || `${ans.word}-${idx}`}
                          className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div className="flex items-start gap-2.5">
                            {ans.isCorrect ? (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                                aria-hidden="true"
                              />
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">
                                {ans.correctAnswer}{' '}
                                <span className="text-xs font-medium text-slate-500">
                                  ({ans.level})
                                </span>
                              </p>
                              {!ans.isCorrect && ans.selectedAnswer && (
                                <p className="text-xs text-slate-600">
                                  Your answer: {ans.selectedAnswer}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={joinClasses(
                              'text-xs font-semibold whitespace-nowrap',
                              ans.isCorrect ? 'text-teal-800' : 'text-red-700'
                            )}
                          >
                            {ans.isCorrect ? 'Correct' : 'Incorrect'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleReturnHome}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Home</span>
              </button>

              <button
                type="button"
                onClick={resetAndStartTest}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retake Placement Test</span>
              </button>
            </div>
          </section>

          {placementResults.length > 1 && (
            <PlacementHistorySection
              placementResults={placementResults}
              activeResultId={activeResult.id}
              onViewResult={handleViewSavedResult}
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {currentQuestion && (
            <article
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500 tabular-nums">
                <span className="font-semibold text-slate-700">
                  Question {safeIndex + 1} of {questions.length}
                </span>
                <span className="text-slate-600">{formatLabel}</span>
              </div>

              <p className="mt-4 text-sm font-medium text-slate-600">
                {currentQuestion.questionType ===
                PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
                  ? 'Choose the vocabulary word that best completes the sentence:'
                  : 'Choose the vocabulary word that matches this definition:'}
              </p>

              <blockquote className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 font-display text-lg leading-relaxed font-medium text-slate-900 sm:text-xl">
                &ldquo;{currentQuestion.prompt}&rdquo;
              </blockquote>

              <fieldset
                className="mt-5 space-y-3"
                disabled={isSubmitted || isSubmitting}
              >
                <legend className="sr-only">
                  Answer choices for question {safeIndex + 1}
                </legend>
                {currentQuestion.choices.map((choice, choiceIndex) => {
                  const isSelected = selectedChoiceId === choice.id;
                  const optionLetter = String.fromCharCode(97 + choiceIndex);

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => handleSelectChoice(choice.id)}
                      disabled={isSubmitted || isSubmitting}
                      aria-pressed={isSelected}
                      className={joinClasses(
                        'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border p-4 text-left text-sm leading-relaxed transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-base',
                        isSelected
                          ? 'border-teal-600 bg-teal-50/70 text-slate-900 ring-1 ring-teal-600'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-teal-300 hover:bg-slate-50/80'
                      )}
                    >
                      <span
                        className={joinClasses(
                          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums',
                          isSelected
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        )}
                      >
                        {optionLetter}
                      </span>

                      <span className="flex-1 font-medium">{choice.text}</span>
                    </button>
                  );
                })}
              </fieldset>
            </article>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRequestExit}
                disabled={isSubmitting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Exit Test</span>
              </button>

              {safeIndex > 0 && (
                <button
                  type="button"
                  onClick={handlePreviousQuestion}
                  disabled={isSubmitting}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextOrReview}
              disabled={!selectedChoiceId || isSubmitted || isSubmitting}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-700 sm:w-auto whitespace-nowrap shrink-0"
            >
              <span>
                {isLastQuestion ? 'Submit Test' : 'Next Question'}
              </span>
              {isLastQuestion ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}

      {isConfirmSubmitOpen && !isSubmitted && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => {
            if (!isSubmitting) {
              setIsConfirmSubmitOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="placement-confirm-submit-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="placement-confirm-submit-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Submit placement test?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 tabular-nums">
                You have answered {answeredCount} of {questions.length}{' '}
                questions
                {unansweredCount > 0
                  ? ` (${unansweredCount} unanswered)`
                  : ''}
                . Once submitted, you cannot change your answers for this attempt.
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                Your existing CEFR level and learning progress will remain unchanged.
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <p>{submitError}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsConfirmSubmitOpen(false)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Review Questions
              </button>

              <button
                type="button"
                disabled={isSubmitted || isSubmitting}
                onClick={handleConfirmSubmit}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? 'Calculating...'
                    : submitError
                      ? 'Retry Submit'
                      : 'Confirm & Submit'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isConfirmExitOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setIsConfirmExitOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="placement-confirm-exit-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="placement-confirm-exit-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Exit placement test?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Your current placement test answers will be discarded. Your saved CEFR level, practice sessions, and exam history will not be modified.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmExitOpen(false)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Continue Test
              </button>

              <button
                type="button"
                onClick={handleConfirmExit}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Exit Test
              </button>
            </div>
          </div>
        </div>
      )}
      {isConfirmApplyOpen && activeResult && activeLevelInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => {
            if (!isApplyingLevel) {
              setIsConfirmApplyOpen(false);
              setApplyLevelError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="placement-confirm-apply-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="placement-confirm-apply-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Apply estimated level {activeResult.estimatedLevel}?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {currentSelectedLevelInfo ? (
                  <>
                    You are changing your selected CEFR level from{' '}
                    <span className="font-semibold text-slate-900">
                      {currentSelectedLevelInfo.code} —{' '}
                      {currentSelectedLevelInfo.label}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-teal-800">
                      {activeResult.estimatedLevel} — {activeLevelInfo.label}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    You are setting your selected CEFR level to{' '}
                    <span className="font-semibold text-teal-800">
                      {activeResult.estimatedLevel} — {activeLevelInfo.label}
                    </span>
                    .
                  </>
                )}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                Your learned vocabulary, vocabulary archive, difficult or mastered statuses, practice sessions, exam results, and placement test results will stay completely intact. Future practice sessions will use {activeResult.estimatedLevel}.
              </p>
            </div>

            {applyLevelError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <p>{applyLevelError}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isApplyingLevel}
                onClick={() => {
                  setIsConfirmApplyOpen(false);
                  setApplyLevelError('');
                }}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Keep Current Level
              </button>

              <button
                type="button"
                disabled={isApplyingLevel}
                onClick={handleConfirmApplyEstimatedLevel}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isApplyingLevel
                    ? 'Saving...'
                    : applyLevelError
                      ? 'Retry Save'
                      : `Confirm & Use ${activeResult.estimatedLevel}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlacementHistorySection({
  placementResults = [],
  activeResultId = null,
  onViewResult,
}) {
  return (
    <section
      aria-labelledby="placement-history-heading"
      className="space-y-4 border-t border-slate-200 pt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="placement-history-heading"
              className="font-display text-xl font-semibold text-slate-900 sm:text-2xl"
            >
              Previous Placement Results
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Your saved preliminary placement estimates, kept separate from daily exams and learning progress.
            </p>
          </div>
        </div>

        <span className="text-sm font-medium text-slate-600 tabular-nums">
          {placementResults.length}{' '}
          {placementResults.length === 1 ? 'attempt' : 'attempts'}
        </span>
      </div>

      <div className="space-y-3">
        {placementResults.map((item) => {
          const isCurrent = activeResultId === item.id;
          const levelMeta = PLACEMENT_LEVEL_DESCRIPTIONS[item.estimatedLevel];
          return (
            <article
              key={item.id}
              className={joinClasses(
                'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
                isCurrent
                  ? 'border-teal-300 bg-teal-50/40'
                  : 'border-slate-200 bg-white'
              )}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500 tabular-nums">
                  {Number.isInteger(item.attemptNumber) && (
                    <span>Attempt #{item.attemptNumber}</span>
                  )}
                  <span aria-hidden="true">&middot;</span>
                  <span>{formatPlacementDate(item.completedAt)}</span>
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-lg font-semibold text-slate-900">
                    Estimated {item.estimatedLevel}
                    {levelMeta ? ` (${levelMeta.label})` : ''}
                  </span>
                  <span className="text-sm font-semibold text-teal-800 tabular-nums">
                    {item.correctCount}/{item.totalQuestions} (
                    {item.scorePercentage}%)
                  </span>
                </div>
              </div>

              {!isCurrent && (
                <button
                  type="button"
                  onClick={() => onViewResult?.(item)}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                >
                  View Result
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
