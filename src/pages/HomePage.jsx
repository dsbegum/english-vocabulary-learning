import {
  Archive,
  BarChart2,
  BookOpen,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  DAILY_SUMMARY,
  HOME_WELCOME,
  LEARNING_TOOLS,
  LEVEL_OPTIONS,
} from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';

const TOOL_ICONS = {
  archive: Archive,
  revision: RefreshCw,
  progress: BarChart2,
};

export default function HomePage({
  onNavigate,
  selectedLevel,
  onSelectLevel,
}) {
  const selectedLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === selectedLevel
  );

  const handleSelectLevel = (levelCode) => {
    onSelectLevel(levelCode);
  };

  const handleStartLearning = () => {
    onNavigate('lesson');
  };

  return (
    <div className="space-y-12 sm:space-y-14">
      <section
        aria-labelledby="welcome-heading"
        className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8"
      >
        <div className="flex flex-col justify-center lg:col-span-7 xl:col-span-8">
          <h1
            id="welcome-heading"
            className="max-w-2xl font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl lg:text-[2.625rem] lg:leading-[1.15]"
          >
            {HOME_WELCOME.heading}
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {HOME_WELCOME.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleStartLearning}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              {HOME_WELCOME.primaryActionLabel}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('daily-practice')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-teal-700 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Start Practice
            </button>

            <button
              type="button"
              onClick={() => onNavigate('exam')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Take Exam
            </button>

            {selectedLevelInfo && (
              <span className="text-sm text-slate-600">
                Level{' '}
                <span className="font-semibold text-teal-800">
                  {selectedLevelInfo.code}
                </span>{' '}
                &middot; {selectedLevelInfo.label}
              </span>
            )}
          </div>
        </div>

        <aside
          aria-label="Daily learning summary"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 xl:col-span-4"
        >
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              {DAILY_SUMMARY.title}
            </h2>
          </div>

          <dl className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
            {DAILY_SUMMARY.items.map((item) => (
              <div key={item.value} className="py-4 last:pb-0">
                <dt className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {item.value}
                </dt>
                <dd className="mt-1 text-sm text-slate-500">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>

      <section
        aria-labelledby="level-heading"
        className="border-t border-slate-200 pt-10"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h2
            id="level-heading"
            className="font-display text-xl font-semibold text-slate-900 sm:text-2xl"
          >
            Choose your starting level
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-slate-500">
              {selectedLevelInfo
                ? `Selected: ${selectedLevelInfo.code} · ${selectedLevelInfo.label}`
                : 'Select a level to preview'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="cursor-pointer font-medium text-teal-700 underline-offset-4 hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              Explore all levels
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
          {LEVEL_OPTIONS.map((level) => {
            const isSelected = selectedLevel === level.code;
            return (
              <button
                key={level.code}
                type="button"
                onClick={() => handleSelectLevel(level.code)}
                aria-pressed={isSelected}
                className={joinClasses(
                  'flex min-h-24 cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/80'
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={joinClasses(
                      'text-lg font-semibold tracking-tight tabular-nums',
                      isSelected ? 'text-teal-900' : 'text-slate-900'
                    )}
                  >
                    {level.code}
                  </span>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <span
                  className={joinClasses(
                    'mt-2 text-sm leading-snug',
                    isSelected ? 'font-medium text-teal-800' : 'text-slate-600'
                  )}
                >
                  {level.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="tools-heading"
        className="border-t border-slate-200 pt-10"
      >
        <h2
          id="tools-heading"
          className="font-display text-xl font-semibold text-slate-900 sm:text-2xl"
        >
          Learning tools
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {LEARNING_TOOLS.map((tool) => {
            const IconComponent = TOOL_ICONS[tool.id];
            return (
              <article
                key={tool.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
                  <IconComponent className="h-5 w-5" aria-hidden="true" />
                </div>

                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  {tool.title}
                </h3>

                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {tool.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
