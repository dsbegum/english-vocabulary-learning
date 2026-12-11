import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CEFR_LEVELS } from '../data/vocabularySchema.js';
import { joinClasses } from '../utils/navigation.js';
import {
  PLACEMENT_QUESTION_FORMATS,
  PLACEMENT_WORDS_PER_LEVEL,
  buildPlacementTestQuestions,
} from '../utils/placementUtils.js';

export default function PlacementTestPage({
  vocabularyList = [],
  returnPage = 'home',
  onNavigate,
}) {
  const [phase, setPhase] = useState('intro'); // 'intro' | 'active' | 'completed'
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
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState(null);

  const hasSubmittedRef = useRef(false);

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
    if (!isConfirmSubmitOpen && !isConfirmExitOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsConfirmSubmitOpen(false);
        setIsConfirmExitOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmSubmitOpen, isConfirmExitOpen]);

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
    setQuestions(freshQuestions);
    setCurrentIndex(0);
    setAnswersByQuestionId({});
    setIsConfirmSubmitOpen(false);
    setIsConfirmExitOpen(false);
    setIsSubmitted(false);
    setSubmittedSummary(null);
    setPhase('active');
    scrollToTop();
  }, [vocabularyList]);

  const handleSelectChoice = (choiceId) => {
    if (!currentQuestion || isSubmitted || hasSubmittedRef.current) {
      return;
    }
    setAnswersByQuestionId((prev) => ({
      ...prev,
      [currentQuestion.id]: choiceId,
    }));
  };

  const handlePreviousQuestion = () => {
    if (safeIndex <= 0 || isSubmitted) {
      return;
    }
    setCurrentIndex((prev) => Math.max(0, prev - 1));
    scrollToTop();
  };

  const handleNextOrReview = () => {
    if (!selectedChoiceId || isSubmitted) {
      return;
    }
    if (isLastQuestion) {
      setIsConfirmSubmitOpen(true);
      return;
    }
    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
    scrollToTop();
  };

  const handleConfirmSubmit = () => {
    if (hasSubmittedRef.current || isSubmitted || questions.length === 0) {
      return;
    }
    hasSubmittedRef.current = true;
    setIsSubmitted(true);
    setIsConfirmSubmitOpen(false);
    setSubmittedSummary({
      totalQuestions: questions.length,
      answeredCount,
      submittedAt: new Date().toISOString(),
    });
    setPhase('completed');
    scrollToTop();
  };

  const handleRequestExit = () => {
    if (phase === 'active' && answeredCount > 0 && !isSubmitted) {
      setIsConfirmExitOpen(true);
      return;
    }
    onNavigate(returnPage || 'home');
  };

  const handleConfirmExit = () => {
    setIsConfirmExitOpen(false);
    onNavigate(returnPage || 'home');
  };

  const formatLabel =
    currentQuestion?.questionType ===
    PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
      ? 'Sentence completion'
      : 'Definition';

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
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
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
          {phase === 'completed'
            ? 'Placement Test Submitted'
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
              Not enough vocabulary entries are available to build the placement test right now. You can still choose any CEFR level directly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Choose a Level
            </button>
            <button
              type="button"
              onClick={() => onNavigate(returnPage || 'home')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          </div>
        </section>
      ) : phase === 'intro' ? (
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
                You will answer one multiple-choice question at a time. You can exit at any point without affecting your saved level or study history.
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
              <dt className="text-xs font-medium text-slate-500">Progress safety</dt>
              <dd className="mt-1 font-display text-lg font-semibold text-slate-900">
                Fully optional
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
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
                onClick={() => onNavigate('levels')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Choose Level Manually
              </button>
            </div>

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
      ) : phase === 'completed' ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-start gap-4">
            <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Thank you for completing the placement test
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Your answers across all six CEFR levels ({CEFR_LEVELS.join(', ')}) have been submitted.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 border-y border-slate-100 py-5 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Questions completed
              </dt>
              <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums">
                {submittedSummary?.answeredCount ?? answeredCount} of{' '}
                {submittedSummary?.totalQuestions ?? questions.length}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Saved study progress
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <span>Existing level &amp; progress unchanged</span>
              </dd>
            </div>
          </dl>

          <p className="text-sm leading-relaxed text-slate-600">
            Automatic CEFR level placement will be added in the next update. You can choose your starting CEFR level manually or return to the dashboard anytime.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <span>Choose a Level</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={resetAndStartTest}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Retake Test</span>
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

              <fieldset className="mt-5 space-y-3" disabled={isSubmitted}>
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
                      disabled={isSubmitted}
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
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Exit Test</span>
              </button>

              {safeIndex > 0 && (
                <button
                  type="button"
                  onClick={handlePreviousQuestion}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextOrReview}
              disabled={!selectedChoiceId || isSubmitted}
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
          onClick={() => setIsConfirmSubmitOpen(false)}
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

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmSubmitOpen(false)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Review Questions
              </button>

              <button
                type="button"
                disabled={isSubmitted}
                onClick={handleConfirmSubmit}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Confirm &amp; Submit</span>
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
    </div>
  );
}
