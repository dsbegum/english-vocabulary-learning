import { useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { filterVocabulary, findVocabularyById } from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const FILTER_LEVELS = ['ALL', ...LEVEL_OPTIONS.map((item) => item.code)];

export default function VocabularyPage({ vocabularyList, onNavigate }) {
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(
    vocabularyList[0]?.id || null
  );

  const filteredEntries = filterVocabulary({
    entries: vocabularyList,
    level: selectedLevel,
    searchQuery,
  });

  const activeEntry =
    findVocabularyById(selectedId, filteredEntries) ||
    filteredEntries[0] ||
    null;

  const hasActiveFilters = selectedLevel !== 'ALL' || searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setSelectedLevel('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="vocabulary-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1
            id="vocabulary-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Vocabulary
          </h1>

          <span className="text-sm font-medium text-slate-600 tabular-nums">
            Showing {filteredEntries.length} of {vocabularyList.length}{' '}
            {vocabularyList.length === 1 ? 'word' : 'words'}
          </span>
        </div>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Browse vocabulary entries by CEFR level or search by English word and meaning. Entries added during this session appear here temporarily.
        </p>
      </section>

      <section
        aria-label="Filter and search vocabulary"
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
            placeholder="Search English words or meanings..."
            aria-label="Search English words and meanings"
            className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter by CEFR level"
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

      {filteredEntries.length === 0 ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-8 text-center"
        >
          <h2 className="font-display text-xl font-semibold text-slate-900">
            No matching vocabulary entries
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            No words matched your current CEFR level filter or search text. Try clearing your filters or add a new word for this level.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('add-vocabulary')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Add a new word
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <section aria-label="Vocabulary list" className="space-y-3 lg:col-span-6">
            {filteredEntries.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  aria-pressed={isSelected}
                  className={joinClasses(
                    'flex w-full cursor-pointer items-start justify-between gap-4 rounded-xl border p-5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                    isSelected
                      ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                      : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/70'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-display text-xl font-semibold text-slate-900">
                        {entry.word}
                      </span>
                      <span className="text-xs font-semibold text-teal-800 tabular-nums">
                        CEFR {entry.level}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {entry.definition}
                    </p>
                  </div>

                  <ChevronRight
                    className={joinClasses(
                      'mt-1 h-4 w-4 shrink-0',
                      isSelected ? 'text-teal-700' : 'text-slate-400'
                    )}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </section>

          {activeEntry && (
            <aside
              aria-label="Selected vocabulary details"
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:sticky lg:top-24 lg:col-span-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="font-semibold text-teal-800 tabular-nums">
                  CEFR {activeEntry.level}
                </span>
                {activeEntry.partOfSpeech && (
                  <span>{activeEntry.partOfSpeech}</span>
                )}
              </div>

              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-900">
                {activeEntry.word}
              </h2>

              <dl className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
                <div className="py-4">
                  <dt className="text-xs font-semibold tracking-wide text-slate-500">
                    Simple English meaning
                  </dt>
                  <dd className="mt-1.5 text-base leading-relaxed text-slate-800">
                    {activeEntry.definition}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="text-xs font-semibold tracking-wide text-slate-500">
                    Bangla meaning
                  </dt>
                  <dd className="mt-1.5 text-lg font-medium leading-relaxed text-teal-900">
                    {activeEntry.banglaMeaning}
                  </dd>
                </div>

                <div className="py-4 last:pb-0">
                  <dt className="text-xs font-semibold tracking-wide text-slate-500">
                    Example sentence
                  </dt>
                  <dd className="mt-1.5 text-base leading-relaxed text-slate-700">
                    &ldquo;{activeEntry.example}&rdquo;
                  </dd>
                </div>

                {activeEntry.usageNote && (
                  <div className="pt-4">
                    <dt className="text-xs font-semibold tracking-wide text-slate-500">
                      Usage note
                    </dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {activeEntry.usageNote}
                    </dd>
                  </div>
                )}
              </dl>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
