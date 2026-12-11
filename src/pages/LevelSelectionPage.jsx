import { AlertCircle, ArrowLeft, ArrowRight, Check, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LEVEL_OPTIONS, LEVEL_PAGE_INFO } from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';

export default function LevelSelectionPage({
  onNavigate,
  selectedLevel,
  onSelectLevel,
}) {
  const {
    currentUser,
    isProfileLoading,
    isSavingLevel,
    profileError,
  } = useAuth();

  const selectedLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === selectedLevel
  );

  return (
    <div className="space-y-8 sm:space-y-10">
      <section aria-labelledby="level-page-heading" className="max-w-2xl">
        <h1
          id="level-page-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          {LEVEL_PAGE_INFO.heading}
        </h1>

        <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
          {LEVEL_PAGE_INFO.description}
        </p>
      </section>

      {currentUser && profileError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <p>{profileError}</p>
        </div>
      )}

      {selectedLevelInfo && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-3.5 text-sm text-teal-900"
        >
          <Check
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <p>
            Selected level:{' '}
            <span className="font-semibold">
              {selectedLevelInfo.code} — {selectedLevelInfo.label}
            </span>
            {currentUser
              ? isSavingLevel
                ? ' (saving to your profile...)'
                : isProfileLoading
                  ? ' (loading profile...)'
                  : !profileError
                    ? ' — saved to your participant profile.'
                    : '.'
              : '. You can choose another level anytime or return to the home dashboard.'}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Not sure which CEFR level fits best?
            </p>
            <p className="text-xs leading-relaxed text-slate-600">
              Try the optional placement test covering A1–C2. Taking it will not change your saved level or study progress.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('placement-test')}
          className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-600 bg-white px-4 py-2 text-sm font-semibold text-teal-800 transition-colors duration-150 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
        >
          <span>Take Optional Placement Test</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <section aria-label="English CEFR levels">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
          {LEVEL_OPTIONS.map((level) => {
            const isSelected = selectedLevel === level.code;
            return (
              <article
                key={level.code}
                className={joinClasses(
                  'flex flex-col justify-between rounded-xl border p-6 transition-colors duration-150',
                  isSelected
                    ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-xl font-semibold text-slate-900 tabular-nums">
                      {level.code} &mdash; {level.label}
                    </h2>
                    {isSelected && (
                      <Check
                        className="h-5 w-5 shrink-0 text-teal-700"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {level.description}
                  </p>
                </div>

                <div className="mt-6 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectLevel(level.code)}
                    aria-pressed={isSelected}
                    className={joinClasses(
                      'inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap',
                      isSelected
                        ? 'bg-teal-700 text-white hover:bg-teal-800'
                        : 'border border-slate-200 bg-white text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 hover:text-teal-900'
                    )}
                  >
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isSelected ? `Selected (${level.code})` : `Select ${level.code}`}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </div>
    </div>
  );
}
