import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { vocabulary as initialVocabulary } from '../data/vocabulary.js';
import { joinClasses } from '../utils/navigation.js';
import { getVocabularyByLevel } from '../utils/vocabularyUtils.js';

export default function LessonPage({
  onNavigate,
  selectedLevel,
  vocabularyList = initialVocabulary,
}) {
  const activeLevel = selectedLevel || 'A1';
  const levelWords = getVocabularyByLevel(activeLevel, vocabularyList);
  const words =
    levelWords.length > 0
      ? levelWords
      : getVocabularyByLevel('A1', vocabularyList);
  const levelInfo = LEVEL_OPTIONS.find((level) => level.code === activeLevel);

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setCurrentIndex(0);
  }, [activeLevel]);

  const safeIndex =
    words.length > 0 ? Math.min(currentIndex, words.length - 1) : 0;
  const currentWord = words[safeIndex] || null;
  const isFirstWord = safeIndex === 0;
  const isLastWord = safeIndex >= words.length - 1;

  const scrollLessonToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevious = () => {
    if (!isFirstWord) {
      setCurrentIndex((prev) => prev - 1);
      scrollLessonToTop();
    }
  };

  const handleNext = () => {
    if (!isLastWord) {
      setCurrentIndex((prev) => prev + 1);
      scrollLessonToTop();
    }
  };

  if (!currentWord) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section aria-labelledby="lesson-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            Level:{' '}
            <span className="font-semibold text-teal-800">
              {activeLevel}
              {levelInfo ? ` — ${levelInfo.label}` : ''}
            </span>
            {!selectedLevel && (
              <span className="text-slate-500"> (default preview)</span>
            )}
          </span>

          <span className="font-medium text-slate-700 tabular-nums">
            Word {safeIndex + 1} of {words.length}
          </span>
        </div>

        <h1
          id="lesson-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          Today&apos;s Vocabulary
        </h1>

        <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
          Learn five new words today.
        </p>

        <div
          aria-label={`Lesson progress: word ${safeIndex + 1} of ${words.length}`}
          className="grid gap-2 pt-2"
          style={{
            gridTemplateColumns: `repeat(${words.length}, minmax(0, 1fr))`,
          }}
        >
          {words.map((item, index) => (
            <div
              key={item.id || item.word}
              className={joinClasses(
                'h-1.5 rounded-full transition-colors duration-150',
                index <= safeIndex ? 'bg-teal-600' : 'bg-slate-200'
              )}
            />
          ))}
        </div>
      </section>

      <article
        aria-live="polite"
        className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="flex items-center justify-between gap-4 text-xs font-medium text-slate-500 tabular-nums">
          <span>
            Word {safeIndex + 1} of {words.length}
          </span>
          <span>CEFR {activeLevel}</span>
        </div>

        <h2 className="mt-4 break-words font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {currentWord.word}
        </h2>

        <dl className="mt-6 min-w-0 divide-y divide-slate-100 border-t border-slate-100">
          <div className="py-5">
            <dt className="text-xs font-semibold tracking-wide text-slate-500">
              English definition
            </dt>
            <dd className="mt-1.5 break-words text-base leading-relaxed text-slate-800 sm:text-lg">
              {currentWord.definition}
            </dd>
          </div>

          <div className="py-5">
            <dt className="text-xs font-semibold tracking-wide text-slate-500">
              Bangla meaning
            </dt>
            <dd
              lang="bn"
              className="mt-1.5 break-words text-lg font-medium leading-relaxed text-teal-900 sm:text-xl"
            >
              {currentWord.banglaMeaning}
            </dd>
          </div>

          <div className="pt-5">
            <dt className="text-xs font-semibold tracking-wide text-slate-500">
              Example sentence
            </dt>
            <dd className="mt-1.5 break-words text-base leading-relaxed text-slate-700">
              &ldquo;{currentWord.example}&rdquo;
            </dd>
          </div>
        </dl>
      </article>

      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => onNavigate('levels')}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Levels</span>
        </button>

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
            disabled={isLastWord}
            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-700 sm:flex-initial whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
