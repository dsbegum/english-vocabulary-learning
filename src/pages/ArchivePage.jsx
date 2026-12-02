import { useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import VocabularyDetailsList from '../components/VocabularyDetailsList.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';
import {
  filterVocabulary,
  getLearnedVocabulary,
} from '../utils/vocabularyUtils.js';

const FILTER_LEVELS = ['ALL', ...LEVEL_OPTIONS.map((item) => item.code)];

function getWordStatus(wordId, wordStatuses) {
  const status = wordStatuses?.[wordId];
  if (status === 'difficult' || status === 'mastered') {
    return status;
  }
  return 'learned';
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
  vocabularyList,
  learnedWordIds = [],
  wordStatuses = {},
  onSetWordStatus,
  initialRevisionMode = false,
  onNavigate,
}) {
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRevisionMode, setIsRevisionMode] = useState(initialRevisionMode);
  const [revisionIndex, setRevisionIndex] = useState(0);
  const [showRevisionDetails, setShowRevisionDetails] = useState(true);

  const archivedWords = getLearnedVocabulary(vocabularyList, learnedWordIds);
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

          {archivedWords.length > 0 && (
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={archivedWords.length}
              aria-valuenow={safeIndex + 1}
              aria-label={`Revision progress: word ${safeIndex + 1} of ${archivedWords.length}`}
              className="grid gap-2 pt-2"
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
          )}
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

                  <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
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
                  onClick={() =>
                    setRevisionIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={isFirstWord}
                  className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white sm:flex-initial whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setRevisionIndex((prev) =>
                      Math.min(archivedWords.length - 1, prev + 1)
                    )
                  }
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
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Revision Mode</span>
            </button>
          </div>
        </div>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Words you have learned through completed daily practice sessions are collected here in this browser.
        </p>

        {archivedWords.length > 0 && (
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Learned: {statusCounts.learned} &middot; Difficult:{' '}
            {statusCounts.difficult} &middot; Mastered: {statusCounts.mastered}{' '}
            &middot; Unlearned words remain New in Daily Practice
          </p>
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

                    <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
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
                            onClick={() => onSetWordStatus(entry.id, 'learned')}
                            aria-pressed={status === 'learned'}
                            className={joinClasses(
                              'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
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
                              onSetWordStatus(
                                entry.id,
                                status === 'difficult' ? 'learned' : 'difficult'
                              )
                            }
                            aria-pressed={status === 'difficult'}
                            className={joinClasses(
                              'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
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
                              onSetWordStatus(
                                entry.id,
                                status === 'mastered' ? 'learned' : 'mastered'
                              )
                            }
                            aria-pressed={status === 'mastered'}
                            className={joinClasses(
                              'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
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
