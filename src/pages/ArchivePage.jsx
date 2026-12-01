import { Archive, ArrowRight, BookOpen } from 'lucide-react';
import VocabularyDetailsList from '../components/VocabularyDetailsList.jsx';
import { getLearnedVocabulary } from '../utils/vocabularyUtils.js';

export default function ArchivePage({
  vocabularyList,
  learnedWordIds = [],
  onNavigate,
}) {
  const archivedWords = getLearnedVocabulary(vocabularyList, learnedWordIds);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section aria-labelledby="archive-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1
            id="archive-heading"
            className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            Vocabulary Archive
          </h1>

          <span className="text-sm font-medium text-slate-600 tabular-nums">
            {archivedWords.length}{' '}
            {archivedWords.length === 1 ? 'learned word' : 'learned words'}
          </span>
        </div>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Words you have learned through completed daily practice sessions are collected here in this browser.
        </p>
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
        <section aria-label="Learned vocabulary words" className="space-y-4">
          {archivedWords.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="font-semibold text-teal-800 tabular-nums">
                  CEFR {entry.level}
                </span>
                {entry.partOfSpeech && <span>{entry.partOfSpeech}</span>}
              </div>

              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {entry.word}
              </h2>

              <VocabularyDetailsList entry={entry} className="mt-5" />
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
