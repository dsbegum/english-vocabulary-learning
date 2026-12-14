import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Eye,
  EyeOff,
  History,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import ExamResultsBreakdown from '../components/ExamResultsBreakdown.jsx';
import VocabularyDetailsList from '../components/VocabularyDetailsList.jsx';
import WordMatchingPanel from '../components/WordMatchingPanel.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import {
  buildTwoPartExam,
  evaluateTwoPartExam,
  pickArchiveExamWords,
} from '../utils/examUtils.js';
import { joinClasses } from '../utils/navigation.js';
import {
  filterVocabulary,
  getLearnedVocabulary,
} from '../utils/vocabularyUtils.js';

const FILTER_LEVELS = ['ALL', ...LEVEL_OPTIONS.map((item) => item.code)];
const ARCHIVE_EXAM_GROUP_SIZE = 5;
const MIN_ARCHIVE_EXAM_WORDS = 4;

function getWordStatus(wordId, wordStatuses) {
  const status = wordStatuses?.[wordId];
  if (status === 'difficult' || status === 'mastered') {
    return status;
  }
  return 'learned';
}

function formatArchiveExamDate(isoString) {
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

function WordStatusBadge({ status, emphasizeDifficult = false }) {
  if (status === 'difficult') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          {emphasizeDifficult ? 'Difficult · Focus word' : 'Difficult'}
        </span>
      </span>
    );
  }

  if (status === 'mastered') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
        <span>Mastered</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
      <Check className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
      <span>Learned</span>
    </span>
  );
}

export default function ArchivePage({
  storageUid = null,
  vocabularyList,
  learnedWordIds = [],
  wordStatuses = {},
  archiveExamHistory = [],
  onSaveArchiveExamAttempt,
  onSetWordStatus,
  initialRevisionMode = false,
  onNavigate,
}) {
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRevisionMode, setIsRevisionMode] = useState(initialRevisionMode);
  const [revisionIndex, setRevisionIndex] = useState(0);
  const [showRevisionDetails, setShowRevisionDetails] = useState(true);

  const [archiveExamSession, setArchiveExamSession] = useState(null);
  const [openedArchiveAttemptId, setOpenedArchiveAttemptId] = useState(null);
  const [isSavingArchiveExam, setIsSavingArchiveExam] = useState(false);
  const [archiveExamSaveError, setArchiveExamSaveError] = useState('');
  const [pendingArchiveAttemptToSave, setPendingArchiveAttemptToSave] =
    useState(null);
  const [archiveStatusError, setArchiveStatusError] = useState('');
  const [isLeaveArchiveExamOpen, setIsLeaveArchiveExamOpen] = useState(false);
  const hasSubmittedArchiveAttemptRef = useRef(false);
  const isSubmittingArchiveRef = useRef(false);

  const scrollArchiveToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const archivedWords = getLearnedVocabulary(vocabularyList, learnedWordIds);
  const suitableArchiveWords = useMemo(() => {
    const seenWord = new Set();
    return archivedWords.filter((entry) => {
      if (!entry || !entry.id || !entry.word || !entry.definition) {
        return false;
      }
      const lower = entry.word.trim().toLowerCase();
      if (seenWord.has(lower)) {
        return false;
      }
      seenWord.add(lower);
      return true;
    });
  }, [archivedWords]);

  const canStartArchiveExam =
    suitableArchiveWords.length >= MIN_ARCHIVE_EXAM_WORDS;

  const filteredWords = filterVocabulary({
    entries: archivedWords,
    level: selectedLevel,
    searchQuery,
  });

  const statusCounts = archivedWords.reduce(
    (counts, entry) => {
      const status = getWordStatus(entry.id, wordStatuses);
      counts[status] += 1;
      return counts;
    },
    { learned: 0, difficult: 0, mastered: 0 }
  );

  const hasActiveFilters = selectedLevel !== 'ALL' || searchQuery.trim() !== '';

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const handleResetFilters = () => {
    setSelectedLevel('ALL');
    setSearchQuery('');
  };

  const handleEnterRevision = () => {
    setArchiveExamSession(null);
    setRevisionIndex(0);
    setShowRevisionDetails(true);
    setIsRevisionMode(true);
  };

  const handleExitRevision = () => {
    setIsRevisionMode(false);
    if (initialRevisionMode && onNavigate) {
      onNavigate('archive');
    }
  };

  const handleStartArchiveExam = () => {
    if (!canStartArchiveExam) {
      return;
    }

    const previousWordIds =
      archiveExamSession?.wordDetails?.map((item) => item.wordId) ||
      archiveExamHistory[0]?.wordIds ||
      [];
    const selectedEntries = pickArchiveExamWords(
      suitableArchiveWords,
      ARCHIVE_EXAM_GROUP_SIZE,
      previousWordIds
    );
    const previousAttempt = archiveExamHistory[0] || null;
    const bundle = buildTwoPartExam({
      targetEntries: selectedEntries,
      distractorPool: suitableArchiveWords,
      previousAttempt,
    });

    if (bundle.questions.length === 0 || bundle.matchingLeft.length === 0) {
      return;
    }

    hasSubmittedArchiveAttemptRef.current = false;
    isSubmittingArchiveRef.current = false;
    setIsSavingArchiveExam(false);
    setArchiveExamSaveError('');
    setPendingArchiveAttemptToSave(null);
    setIsRevisionMode(false);
    setArchiveExamSession({
      phase: 'part1',
      questions: bundle.questions,
      matchingLeft: bundle.matchingLeft,
      matchingRight: bundle.matchingRight,
      wordDetails: bundle.wordDetails,
      currentIndex: 0,
      selectedChoiceId: null,
      isSubmitted: false,
      submittedChoices: {},
      matchesByWordId: {},
      result: null,
    });

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleExitArchiveExam = () => {
    setArchiveExamSession(null);
    setIsLeaveArchiveExamOpen(false);
    setIsSavingArchiveExam(false);
    setArchiveExamSaveError('');
    setPendingArchiveAttemptToSave(null);
    hasSubmittedArchiveAttemptRef.current = false;
    isSubmittingArchiveRef.current = false;
    scrollArchiveToTop();
  };

  const handleSelectArchiveChoice = (choiceId) => {
    setArchiveExamSession((prev) => {
      if (!prev || prev.isSubmitted || prev.phase !== 'part1') {
        return prev;
      }
      return {
        ...prev,
        selectedChoiceId: choiceId,
      };
    });
  };

  const handleSubmitArchiveAnswer = () => {
    setArchiveExamSession((prev) => {
      if (!prev || prev.isSubmitted || !prev.selectedChoiceId || prev.phase !== 'part1') {
        return prev;
      }
      const q = prev.questions[prev.currentIndex];
      if (!q) {
        return prev;
      }
      return {
        ...prev,
        isSubmitted: true,
        submittedChoices: {
          ...prev.submittedChoices,
          [q.id]: prev.selectedChoiceId,
        },
      };
    });
  };

  const handleNextArchiveQuestion = () => {
    setArchiveExamSession((prev) => {
      if (!prev || !prev.isSubmitted || prev.phase !== 'part1') {
        return prev;
      }
      const isLast = prev.currentIndex >= prev.questions.length - 1;
      if (isLast) {
        return {
          ...prev,
          phase: 'part2',
          selectedChoiceId: null,
          isSubmitted: false,
        };
      }
      return {
        ...prev,
        currentIndex: prev.currentIndex + 1,
        selectedChoiceId: null,
        isSubmitted: false,
      };
    });
    scrollArchiveToTop();
  };

  const handleChangeArchiveMatches = (nextMatches) => {
    setArchiveExamSession((prev) => {
      if (!prev || prev.phase !== 'part2') {
        return prev;
      }
      return {
        ...prev,
        matchesByWordId: nextMatches,
      };
    });
  };

  const persistArchiveAttempt = async (attemptPayload) => {
    if (!attemptPayload || isSubmittingArchiveRef.current) {
      return;
    }

    isSubmittingArchiveRef.current = true;
    setIsSavingArchiveExam(true);
    setArchiveExamSaveError('');

    try {
      let savedAttempt = attemptPayload;
      if (onSaveArchiveExamAttempt) {
        const result = await onSaveArchiveExamAttempt(attemptPayload);
        if (result) {
          savedAttempt = result;
        }
      }

      setPendingArchiveAttemptToSave(null);
      setArchiveExamSession((prev) =>
        prev
          ? {
              ...prev,
              phase: 'results',
              result: savedAttempt,
            }
          : prev
      );

      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (error) {
      setPendingArchiveAttemptToSave(attemptPayload);
      setArchiveExamSaveError(
        error instanceof Error
          ? error.message
          : 'Could not save your archive exam result to Cloud Firestore. Please retry.'
      );
    } finally {
      isSubmittingArchiveRef.current = false;
      setIsSavingArchiveExam(false);
    }
  };

  const handleSubmitArchiveExam = () => {
    if (
      !archiveExamSession ||
      hasSubmittedArchiveAttemptRef.current ||
      isSubmittingArchiveRef.current
    ) {
      return;
    }
    hasSubmittedArchiveAttemptRef.current = true;

    const evaluation = evaluateTwoPartExam({
      questions: archiveExamSession.questions,
      submittedChoices: archiveExamSession.submittedChoices,
      matchingLeft: archiveExamSession.matchingLeft,
      matchingRight: archiveExamSession.matchingRight,
      matchesByWordId: archiveExamSession.matchesByWordId,
      wordDetails: archiveExamSession.wordDetails,
    });

    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).slice(2, 6);
    const levels = [
      ...new Set(
        archiveExamSession.wordDetails
          .map((item) => item.level)
          .filter(Boolean)
      ),
    ];
    const levelLabel = levels.length === 1 ? levels[0] : 'MIXED';

    const attemptPayload = {
      id: `archive-attempt-${timestamp}-${randomSuffix}`,
      examId: `archive-exam-${timestamp}`,
      examType: 'archive',
      practiceSessionId: null,
      wordIds: archiveExamSession.wordDetails.map((item) => item.wordId),
      level: levelLabel,
      completedAt: new Date(timestamp).toISOString(),
      ...evaluation,
      part1TimedOut: false,
      part2TimedOut: false,
    };

    setPendingArchiveAttemptToSave(attemptPayload);
    persistArchiveAttempt(attemptPayload);
  };

  const handleWordStatusChange = async (wordId, nextStatus) => {
    if (!onSetWordStatus) {
      return;
    }
    setArchiveStatusError('');
    try {
      await onSetWordStatus(wordId, nextStatus);
    } catch (error) {
      setArchiveStatusError(
        error instanceof Error
          ? error.message
          : 'Could not update word status in Cloud Firestore.'
      );
    }
  };

  useEffect(() => {
    const handleAndroidBack = (event) => {
      if (archiveExamSession) {
        event.preventDefault();
        if (archiveExamSession.phase === 'results') {
          setArchiveExamSession(null);
          setIsLeaveArchiveExamOpen(false);
          scrollArchiveToTop();
          return;
        }
        setIsLeaveArchiveExamOpen(true);
        return;
      }

      if (isRevisionMode && !initialRevisionMode) {
        event.preventDefault();
        setIsRevisionMode(false);
        scrollArchiveToTop();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && isLeaveArchiveExamOpen) {
        setIsLeaveArchiveExamOpen(false);
      }
    };

    window.addEventListener('app:android-back', handleAndroidBack);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('app:android-back', handleAndroidBack);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [archiveExamSession, isRevisionMode, initialRevisionMode, isLeaveArchiveExamOpen]);

  if (archiveExamSession) {
    const { phase, questions, currentIndex, selectedChoiceId, isSubmitted, result } =
      archiveExamSession;
    const safeQuestionIndex =
      questions.length > 0 ? Math.min(currentIndex, questions.length - 1) : 0;
    const currentQuestion = questions[safeQuestionIndex] || null;
    const isLastQuestion = safeQuestionIndex >= questions.length - 1;
    const isCorrectSelection =
      isSubmitted &&
      currentQuestion &&
      selectedChoiceId === currentQuestion.correctChoiceId;

    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <section aria-labelledby="archive-exam-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleExitArchiveExam}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Archive</span>
            </button>

            <span className="text-sm font-medium text-slate-700 tabular-nums">
              {phase === 'results'
                ? 'Completed · Part 1 & Part 2'
                : phase === 'part2'
                  ? `Part 2 of 2 · Matching (${archiveExamSession.matchingLeft.length} pairs)`
                  : `Part 1 of 2 · Question ${safeQuestionIndex + 1} of ${questions.length}`}
            </span>
          </div>

          <h1
            id="archive-exam-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Archive Exam
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Practise previously learned words from your Vocabulary Archive. Archive exams are separate from your daily practice sessions.
          </p>

          {phase === 'part1' && questions.length > 0 && (
            <div
              aria-label={`Archive exam Part 1 progress: question ${safeQuestionIndex + 1} of ${questions.length}`}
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
                    index <= safeQuestionIndex ? 'bg-teal-600' : 'bg-slate-200'
                  )}
                />
              ))}
            </div>
          )}
        </section>

        {phase === 'results' && result ? (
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
                  Archive Exam Results
                </h2>
                <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-600">
                  {result.scorePercentage === 100
                    ? 'Great recall! You answered every learned word question and matching pair correctly.'
                    : 'Your archive exam attempt is saved separately from your daily practice results. Review any missed meanings below.'}
                </p>
              </div>
            </div>

            <ExamResultsBreakdown attempt={result} />

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartArchiveExam}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Start Another Archive Exam</span>
              </button>

              <button
                type="button"
                onClick={handleExitArchiveExam}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Archive</span>
              </button>
            </div>
          </section>
        ) : phase === 'part2' ? (
          <div className="space-y-6">
            <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-teal-800 uppercase">
                  Part 2 of 2
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                  Word Matching
                </h2>
              </div>

              <WordMatchingPanel
                matchingLeft={archiveExamSession.matchingLeft}
                matchingRight={archiveExamSession.matchingRight}
                matchesByWordId={archiveExamSession.matchesByWordId}
                onChangeMatches={handleChangeArchiveMatches}
                disabled={isSavingArchiveExam || Boolean(pendingArchiveAttemptToSave)}
              />
            </article>

            {archiveExamSaveError && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                  <p>{archiveExamSaveError}</p>
                </div>
                {pendingArchiveAttemptToSave && (
                  <button
                    type="button"
                    disabled={isSavingArchiveExam}
                    onClick={() => persistArchiveAttempt(pendingArchiveAttemptToSave)}
                    className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isSavingArchiveExam ? 'Retrying...' : 'Retry Save'}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleExitArchiveExam}
                disabled={isSavingArchiveExam}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Exit Archive Exam</span>
              </button>

              <button
                type="button"
                disabled={isSavingArchiveExam}
                onClick={() =>
                  pendingArchiveAttemptToSave
                    ? persistArchiveAttempt(pendingArchiveAttemptToSave)
                    : handleSubmitArchiveExam()
                }
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto whitespace-nowrap shrink-0"
              >
                <span>
                  {isSavingArchiveExam
                    ? 'Saving Archive Exam...'
                    : pendingArchiveAttemptToSave
                      ? 'Retry Save Archive Exam'
                      : 'Submit Archive Exam'}
                </span>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {currentQuestion && (
              <article
                aria-live="polite"
                className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-slate-500 tabular-nums">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700">
                      Part 1 · Question {safeQuestionIndex + 1} of {questions.length}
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
                    Answer choices for archive question {safeQuestionIndex + 1}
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
                        onClick={() => handleSelectArchiveChoice(choice.id)}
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
                onClick={handleExitArchiveExam}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Exit Archive Exam</span>
              </button>

              <div className="flex items-center justify-end gap-3">
                {!isSubmitted ? (
                  <button
                    type="button"
                    onClick={handleSubmitArchiveAnswer}
                    disabled={!selectedChoiceId}
                    className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-700 sm:w-auto whitespace-nowrap shrink-0"
                  >
                    Submit Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextArchiveQuestion}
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

        {isLeaveArchiveExamOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
            onClick={() => setIsLeaveArchiveExamOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-archive-exam-title"
              className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="space-y-2">
                <h2
                  id="leave-archive-exam-title"
                  className="font-display text-xl font-semibold text-slate-900"
                >
                  Leave Archive Exam?
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Your current archive exam answers have not been submitted yet. Leaving now will return to your Vocabulary Archive without saving this attempt.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsLeaveArchiveExamOpen(false)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                >
                  Stay in Exam
                </button>

                <button
                  type="button"
                  onClick={handleExitArchiveExam}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                >
                  Exit Archive Exam
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (isRevisionMode) {
    const safeIndex =
      archivedWords.length > 0
        ? Math.min(revisionIndex, archivedWords.length - 1)
        : 0;
    const currentWord = archivedWords[safeIndex] || null;
    const isFirstWord = safeIndex === 0;
    const isLastWord = safeIndex >= archivedWords.length - 1;

    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <section aria-labelledby="revision-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleExitRevision}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Archive</span>
            </button>

            {archivedWords.length > 0 && (
              <span className="text-sm font-medium text-slate-700 tabular-nums">
                Word {safeIndex + 1} of {archivedWords.length}
              </span>
            )}
          </div>

          <h1
            id="revision-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Revision Mode
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Practise words from your learned archive one at a time. Revision stays separate from your daily new-word sessions.
          </p>

          {archivedWords.length > 0 &&
            (archivedWords.length <= 15 ? (
              <div
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={archivedWords.length}
                aria-valuenow={safeIndex + 1}
                aria-label={`Revision progress: word ${safeIndex + 1} of ${archivedWords.length}`}
                className="grid gap-1.5 pt-2 sm:gap-2"
                style={{
                  gridTemplateColumns: `repeat(${archivedWords.length}, minmax(0, 1fr))`,
                }}
              >
                {archivedWords.map((item, index) => (
                  <div
                    key={item.id}
                    className={joinClasses(
                      'h-1.5 rounded-full transition-colors duration-150',
                      index <= safeIndex ? 'bg-teal-600' : 'bg-slate-200'
                    )}
                  />
                ))}
              </div>
            ) : (
              <div
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={archivedWords.length}
                aria-valuenow={safeIndex + 1}
                aria-label={`Revision progress: word ${safeIndex + 1} of ${archivedWords.length}`}
                className="pt-2"
              >
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all duration-150"
                    style={{
                      width: `${Math.round(((safeIndex + 1) / archivedWords.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
        </section>

        {archivedWords.length === 0 ? (
          <section
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div className="flex items-start gap-3.5">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  No learned words to revise yet
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                  Your Vocabulary Archive does not have any learned words yet. Complete a Daily Practice session first, then return here to practise them in Revision Mode.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExitRevision}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Archive</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('daily-practice')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <span>Start Daily Practice</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            {currentWord && (() => {
              const currentWordStatus = getWordStatus(
                currentWord.id,
                wordStatuses
              );
              return (
                <article
                  aria-live="polite"
                  className={joinClasses(
                    'rounded-xl border bg-white p-6 sm:p-8',
                    currentWordStatus === 'difficult'
                      ? 'border-amber-300'
                      : 'border-slate-200'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-teal-800 tabular-nums">
                        CEFR {currentWord.level}
                      </span>
                      {currentWord.partOfSpeech && (
                        <span>{currentWord.partOfSpeech}</span>
                      )}
                    </div>

                    <WordStatusBadge
                      status={currentWordStatus}
                      emphasizeDifficult
                    />
                  </div>

                  <h2 className="mt-4 break-words font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                    {currentWord.word}
                  </h2>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => setShowRevisionDetails((prev) => !prev)}
                      aria-expanded={showRevisionDetails}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                    >
                      {showRevisionDetails ? (
                        <>
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                          <span>Hide meaning</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          <span>Show meaning</span>
                        </>
                      )}
                    </button>
                  </div>

                  {showRevisionDetails && (
                    <VocabularyDetailsList entry={currentWord} className="mt-6" />
                  )}
                </article>
              );
            })()}

            <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleExitRevision}
                className={joinClasses(
                  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                  isLastWord
                    ? 'bg-teal-700 text-white hover:bg-teal-800'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{isLastWord ? 'Finish Revision' : 'Exit Revision'}</span>
              </button>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setRevisionIndex((prev) => Math.max(0, prev - 1));
                    scrollArchiveToTop();
                  }}
                  disabled={isFirstWord}
                  className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white sm:flex-initial whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRevisionIndex((prev) =>
                      Math.min(archivedWords.length - 1, prev + 1)
                    );
                    scrollArchiveToTop();
                  }}
                  disabled={isLastWord}
                  className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-700 sm:flex-initial whitespace-nowrap shrink-0"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section aria-labelledby="archive-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1
            id="archive-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Vocabulary Archive
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-slate-600 tabular-nums">
              {hasActiveFilters
                ? `Showing ${filteredWords.length} of ${archivedWords.length} learned ${archivedWords.length === 1 ? 'word' : 'words'}`
                : `${archivedWords.length} ${archivedWords.length === 1 ? 'learned word' : 'learned words'}`}
            </span>

            <button
              type="button"
              onClick={handleEnterRevision}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Revision Mode</span>
            </button>
          </div>
        </div>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          {storageUid
            ? 'Words you have learned through completed daily practice sessions are saved to your account.'
            : 'Words you have learned through completed daily practice sessions are collected here in this browser.'}
        </p>

        {archivedWords.length > 0 && (
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Learned: {statusCounts.learned} &middot; Difficult:{' '}
            {statusCounts.difficult} &middot; Mastered: {statusCounts.mastered}{' '}
            &middot; Unlearned words remain New in Daily Practice
          </p>
        )}

        {archiveStatusError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <p>{archiveStatusError}</p>
          </div>
        )}
      </section>

      <section
        aria-labelledby="archive-exam-section-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="archive-exam-section-heading"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Archive Exam
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
                Practise previously learned vocabulary through one-word substitution, fill-in-the-blank, and word matching. Archive exams never create daily sessions or affect your daily exam status.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartArchiveExam}
            disabled={!canStartArchiveExam}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:bg-slate-200 whitespace-nowrap"
          >
            <span>Start Archive Exam</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!canStartArchiveExam ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <p>
              {suitableArchiveWords.length === 0
                ? 'Complete a Daily Practice session to add learned words to your archive before starting an Archive Exam.'
                : `You currently have ${suitableArchiveWords.length} suitable learned ${suitableArchiveWords.length === 1 ? 'word' : 'words'}. At least ${MIN_ARCHIVE_EXAM_WORDS} learned words (5 for a full matching group) are needed so every multiple-choice question uses four learned options.`}
            </p>
          </div>
        ) : suitableArchiveWords.length < ARCHIVE_EXAM_GROUP_SIZE ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-900"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            <p>
              You currently have {suitableArchiveWords.length} learned words, so this Archive Exam will practise all {suitableArchiveWords.length} words. Groups of 5 words are used automatically once 5 or more words are learned.
            </p>
          </div>
        ) : null}

        {archiveExamHistory.length > 0 && (
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <span className="inline-flex items-center gap-1.5">
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Archive Exam Results</span>
              </span>
              <span className="tabular-nums">
                {archiveExamHistory.length}{' '}
                {archiveExamHistory.length === 1 ? 'attempt' : 'attempts'}
              </span>
            </div>

            <div className="space-y-3">
              {archiveExamHistory.slice(0, 5).map((attempt) => {
                const isOpen = openedArchiveAttemptId === attempt.id;
                const hasTwoPart =
                  Number.isFinite(attempt.part1Total) &&
                  Number.isFinite(attempt.part2Total);

                return (
                  <div
                    key={attempt.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-teal-800">
                            {attempt.level === 'MIXED'
                              ? 'Mixed levels'
                              : `CEFR ${attempt.level}`}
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
                            {formatArchiveExamDate(attempt.completedAt)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="font-display text-lg font-semibold text-slate-900 tabular-nums">
                            {attempt.correctCount} / {attempt.totalQuestions} correct
                          </span>
                          <span className="text-sm font-semibold text-teal-800 tabular-nums">
                            {attempt.scorePercentage}%
                          </span>
                          {hasTwoPart && (
                            <span className="text-xs text-slate-500 tabular-nums">
                              Part 1: {attempt.part1Correct}/{attempt.part1Total} &middot; Part 2: {attempt.part2Correct}/{attempt.part2Total}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenedArchiveAttemptId((prev) =>
                            prev === attempt.id ? null : attempt.id
                          )
                        }
                        aria-expanded={isOpen}
                        className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
                      >
                        <span>{isOpen ? 'Hide Results' : 'View Results'}</span>
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="mt-4 border-t border-slate-200 pt-4">
                        <ExamResultsBreakdown attempt={attempt} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {archivedWords.length === 0 ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <Archive className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                No learned words in your archive yet
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                Learned words will appear here after you complete a Daily Practice session. Select a CEFR level and finish a session to start building your personal archive.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('daily-practice')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <span>Start Daily Practice</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Choose a Level</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          <section
            aria-label="Search and filter archived vocabulary"
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search archived words or meanings..."
                aria-label="Search archived words and meanings"
                className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter archive by CEFR level"
              className="flex flex-wrap items-center gap-2"
            >
              {FILTER_LEVELS.map((level) => {
                const isActive = selectedLevel === level;
                const label = level === 'ALL' ? 'All levels' : level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSelectedLevel(level)}
                    aria-pressed={isActive}
                    className={joinClasses(
                      'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                      isActive
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50/40 hover:text-slate-900'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>

          {filteredWords.length === 0 ? (
            <section
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-8 text-center"
            >
              <h2 className="font-display text-xl font-semibold text-slate-900">
                No matching archived words
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                None of your learned words matched your current search or selected CEFR level. Try clearing your search or resetting the level filter.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {searchQuery.trim() !== '' && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                  >
                    Clear search
                  </button>
                )}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section aria-label="Learned vocabulary words" className="space-y-4">
              {filteredWords.map((entry) => {
                const status = getWordStatus(entry.id, wordStatuses);
                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-semibold text-teal-800 tabular-nums">
                          CEFR {entry.level}
                        </span>
                        {entry.partOfSpeech && <span>{entry.partOfSpeech}</span>}
                      </div>

                      <WordStatusBadge status={status} />
                    </div>

                    <h2 className="mt-3 break-words font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                      {entry.word}
                    </h2>

                    <VocabularyDetailsList entry={entry} className="mt-5" />

                    {onSetWordStatus && (
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <span className="text-xs font-medium text-slate-500">
                          Status
                        </span>

                        <div
                          role="group"
                          aria-label={`Status for ${entry.word}`}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleWordStatusChange(entry.id, 'learned')}
                            aria-pressed={status === 'learned'}
                            className={joinClasses(
                              'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                              status === 'learned'
                                ? 'border-slate-700 bg-slate-800 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                            )}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Learned</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleWordStatusChange(
                                entry.id,
                                status === 'difficult' ? 'learned' : 'difficult'
                              )
                            }
                            aria-pressed={status === 'difficult'}
                            className={joinClasses(
                              'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                              status === 'difficult'
                                ? 'border-amber-600 bg-amber-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900'
                            )}
                          >
                            <AlertCircle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {status === 'difficult'
                                ? 'Difficult'
                                : 'Mark Difficult'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleWordStatusChange(
                                entry.id,
                                status === 'mastered' ? 'learned' : 'mastered'
                              )
                            }
                            aria-pressed={status === 'mastered'}
                            className={joinClasses(
                              'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                              status === 'mastered'
                                ? 'border-teal-700 bg-teal-700 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900'
                            )}
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              {status === 'mastered'
                                ? 'Mastered'
                                : 'Mark Mastered'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}
