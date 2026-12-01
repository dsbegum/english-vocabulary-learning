import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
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
import { buildExamQuestions, getDailyPracticeVocabulary } from '../utils/vocabularyUtils.js';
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
  selectedLevel,
  vocabularyList,
  examHistory = [],
  onSaveExamAttempt,
  onNavigate,
}) {
  const levelInfo = LEVEL_OPTIONS.find((item) => item.code === selectedLevel);

  const levelWords = useMemo(
    () =>
      selectedLevel
        ? getDailyPracticeVocabulary(selectedLevel, vocabularyList, EXAM_LIMIT)
        : [],
    [selectedLevel, vocabularyList]
  );

  const [examAttempt, setExamAttempt] = useState(0);

  const questions = useMemo(
    () =>
      selectedLevel
        ? buildExamQuestions(selectedLevel, vocabularyList, EXAM_LIMIT)
        : [],
    [selectedLevel, vocabularyList, examAttempt]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedAnswers, setSubmittedAnswers] = useState({});
  const [submittedChoices, setSubmittedChoices] = useState({});
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setIsFinished(false);
  }, [selectedLevel]);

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
      if (onSaveExamAttempt && selectedLevel && questions.length > 0) {
        const timestamp = Date.now();
        const levelSlug = selectedLevel.toLowerCase();
        const randomSuffix = Math.random().toString(36).slice(2, 6);
        const attemptId = `attempt-${levelSlug}-${timestamp}-${randomSuffix}`;
        const examId = `exam-${levelSlug}-${timestamp}`;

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
          level: selectedLevel,
          completedAt: new Date(timestamp).toISOString(),
          correctCount,
          incorrectCount,
          totalQuestions,
          scorePercentage,
          answers,
        });
      }

      setIsFinished(true);
      setSelectedChoiceId(null);
      setIsSubmitted(false);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
  };

  const handleRestartExam = () => {
    setExamAttempt((prev) => prev + 1);
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setIsSubmitted(false);
    setSubmittedAnswers({});
    setSubmittedChoices({});
    setIsFinished(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="exam-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span>
            Selected level:{' '}
            <span className="font-semibold text-teal-800">
              {selectedLevel
                ? `${selectedLevel}${levelInfo ? ` — ${levelInfo.label}` : ''}`
                : 'None selected'}
            </span>
          </span>

          {selectedLevel && questions.length > 0 && (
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
          Choose the English meaning that best matches each word from your selected CEFR level.
        </p>

        {selectedLevel && questions.length > 0 && (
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
                Select a CEFR level first so we can prepare multiple-choice questions for your exam.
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
                {levelWords.length === 0
                  ? `There are no vocabulary entries for level ${selectedLevel} in the current dataset.`
                  : `At least four unique English meanings are needed in the vocabulary dataset to build valid four-choice questions for level ${selectedLevel}.`}{' '}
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
              {selectedLevel}
              {levelInfo ? ` — ${levelInfo.label}` : ''}
            </span>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRestartExam}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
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
                Level <span className="font-semibold">{selectedLevel}</span> currently has{' '}
                <span className="font-semibold tabular-nums">
                  {questions.length}
                </span>{' '}
                {questions.length === 1 ? 'word' : 'words'} in the sample dataset, so this exam includes{' '}
                <span className="font-semibold tabular-nums">
                  {questions.length}
                </span>{' '}
                {questions.length === 1 ? 'question' : 'questions'}.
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

      <ExamHistorySection examHistory={examHistory} />
    </div>
  );
}

function ExamHistorySection({ examHistory }) {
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
