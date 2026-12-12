import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Info,
  LogOut,
  RefreshCw,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { joinClasses } from '../utils/navigation.js';

export default function AccountPage({
  selectedLevel,
  onSelectLevel,
  onNavigate,
  onSignedOut,
}) {
  const {
    currentUser,
    isAuthLoading,
    userProfile,
    isProfileLoading,
    isSavingLevel,
    profileError,
    retryLoadProfile,
    signOut,
  } = useAuth();

  const [errorMessage, setErrorMessage] = useState('');
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isLevelEditorOpen, setIsLevelEditorOpen] = useState(false);
  const [pendingLevelCode, setPendingLevelCode] = useState(null);
  const [isSavingChange, setIsSavingChange] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [levelFeedback, setLevelFeedback] = useState(null);

  const activeLevel = userProfile?.selectedLevel ?? selectedLevel ?? null;
  const activeLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === activeLevel
  );
  const pendingLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === pendingLevelCode
  );

  useEffect(() => {
    if (!pendingLevelCode) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSavingChange) {
        setPendingLevelCode(null);
        setConfirmError('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingLevelCode, isSavingChange]);

  const handleSignOut = async () => {
    setErrorMessage('');
    setIsSigningOut(true);
    try {
      await signOut();
      if (onSignedOut) {
        onSignedOut();
      } else {
        onNavigate('sign-in');
      }
    } catch (error) {
      setErrorMessage(error.message || 'Unable to sign out right now.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const applyAccountLevelChange = async (levelCode) => {
    if (!onSelectLevel || isSavingChange) {
      return;
    }

    setIsSavingChange(true);
    setConfirmError('');
    setErrorMessage('');

    try {
      const result = await onSelectLevel(levelCode);
      const targetInfo = LEVEL_OPTIONS.find((item) => item.code === levelCode);

      if (result && result.ok === false) {
        const message =
          result.error || 'Could not update your selected CEFR level.';
        setConfirmError(message);
        setLevelFeedback({ type: 'error', message });
        return;
      }

      const confirmedCode = result?.level || levelCode;
      const confirmedInfo =
        LEVEL_OPTIONS.find((item) => item.code === confirmedCode) || targetInfo;

      setPendingLevelCode(null);
      setIsLevelEditorOpen(false);
      setConfirmError('');
      setLevelFeedback({
        type: 'success',
        message: `Saved CEFR level updated to ${confirmedCode}${confirmedInfo ? ` — ${confirmedInfo.label}` : ''}. Your learned words, practice sessions, and exam history remain intact.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not update your selected CEFR level.';
      setConfirmError(message);
      setLevelFeedback({ type: 'error', message });
    } finally {
      setIsSavingChange(false);
    }
  };

  const handleChooseLevel = (levelCode) => {
    if (isSavingChange || isSavingLevel) {
      return;
    }

    if (levelCode === activeLevel) {
      setLevelFeedback({
        type: 'info',
        message: `Level ${levelCode} is already your saved CEFR level.`,
      });
      return;
    }

    setLevelFeedback(null);
    setConfirmError('');

    if (activeLevel) {
      setPendingLevelCode(levelCode);
      return;
    }

    applyAccountLevelChange(levelCode);
  };

  if (isAuthLoading) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
        <p className="text-sm font-medium text-slate-600">
          Loading account information...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <section
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <User className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                Account
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                You are not signed in yet. Sign in or create an account with your email address and password.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sign-in')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create-account')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Create Account
            </button>
          </div>
        </section>
      </div>
    );
  }

  const isBusy = isSavingChange || isSavingLevel;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <section aria-labelledby="account-heading" className="space-y-2">
        <h1
          id="account-heading"
          className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
        >
          Account
        </h1>
        <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
          Your Firebase Authentication status and saved participant profile.
        </p>
      </section>

      <section
        aria-label="Signed-in account details"
        className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        {(errorMessage || (profileError && levelFeedback?.type !== 'error')) && (
          <div
            role="alert"
            className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <p>{errorMessage || profileError}</p>
            </div>
            {profileError && (
              <button
                type="button"
                onClick={retryLoadProfile}
                className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {levelFeedback && (
          <div
            role={levelFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={joinClasses(
              'mb-5 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm',
              levelFeedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : levelFeedback.type === 'success'
                  ? 'border-teal-200 bg-teal-50/80 text-teal-950'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
            )}
          >
            {levelFeedback.type === 'error' ? (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
            ) : levelFeedback.type === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-600"
                aria-hidden="true"
              />
            )}
            <p>{levelFeedback.message}</p>
          </div>
        )}

        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>

            <div>
              <p className="text-xs font-semibold tracking-wide text-teal-800">
                Signed in
              </p>
              <p className="mt-1 font-display text-xl font-semibold break-all text-slate-900">
                {currentUser.email}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your session stays signed in on this browser when you refresh the page. Your learned vocabulary, daily practice sessions, and exam results are saved to your account in Cloud Firestore.
              </p>
            </div>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-slate-500">
              Saved CEFR level
            </dt>
            <dd className="mt-1 text-base font-semibold text-slate-900">
              {isProfileLoading ? (
                <span className="text-sm font-medium text-slate-500">
                  Loading profile...
                </span>
              ) : activeLevelInfo ? (
                <span className="text-teal-800">
                  {activeLevelInfo.code} &mdash; {activeLevelInfo.label}
                </span>
              ) : (
                <span className="text-sm font-medium text-slate-600">
                  Not selected yet
                </span>
              )}
            </dd>
          </div>

          <div className="flex flex-wrap items-end gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setIsLevelEditorOpen((prev) => !prev);
                setLevelFeedback(null);
              }}
              disabled={isProfileLoading || isBusy}
              aria-expanded={isLevelEditorOpen}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>
                {isLevelEditorOpen
                  ? 'Close Level Picker'
                  : activeLevelInfo
                    ? 'Change Level'
                    : 'Choose a Level'}
              </span>
            </button>
          </div>
        </dl>

        {isLevelEditorOpen && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Select a CEFR Learning Level
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Changing your level only updates your preference for future practice sessions. Existing progress stays intact.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className="cursor-pointer text-xs font-semibold text-teal-800 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                Explore level guide
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {LEVEL_OPTIONS.map((level) => {
                const isSelected = activeLevel === level.code;
                return (
                  <button
                    key={level.code}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleChooseLevel(level.code)}
                    aria-pressed={isSelected}
                    className={joinClasses(
                      'flex min-h-16 cursor-pointer flex-col justify-between rounded-lg border p-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60',
                      isSelected
                        ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600'
                        : 'border-slate-200 bg-white hover:border-teal-400 hover:bg-slate-50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-semibold text-slate-900 tabular-nums">
                        {level.code}
                      </span>
                      {isSelected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-teal-700"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className="mt-1 text-xs font-medium text-slate-600">
                      {level.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('daily-practice')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <span>Daily Practice</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('archive')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Vocabulary Archive
            </button>

            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Progress
            </button>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{isSigningOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </section>

      {pendingLevelInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => {
            if (!isSavingChange) {
              setPendingLevelCode(null);
              setConfirmError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-confirm-level-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space-y-2">
              <h2
                id="account-confirm-level-title"
                className="font-display text-xl font-semibold text-slate-900"
              >
                Change saved level to {pendingLevelInfo.code}?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {activeLevelInfo ? (
                  <>
                    You are changing your saved CEFR level from{' '}
                    <span className="font-semibold text-slate-900">
                      {activeLevelInfo.code} — {activeLevelInfo.label}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-teal-800">
                      {pendingLevelInfo.code} — {pendingLevelInfo.label}
                    </span>
                    .
                  </>
                ) : (
                  <>
                    You are setting your saved CEFR level to{' '}
                    <span className="font-semibold text-teal-800">
                      {pendingLevelInfo.code} — {pendingLevelInfo.label}
                    </span>
                    .
                  </>
                )}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                All previously learned vocabulary, archive statuses, daily practice sessions, exam results, and placement test results will remain unchanged.
              </p>
            </div>

            {confirmError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <p>{confirmError}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={isSavingChange}
                onClick={() => {
                  setPendingLevelCode(null);
                  setConfirmError('');
                }}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSavingChange}
                onClick={() => applyAccountLevelChange(pendingLevelInfo.code)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSavingChange
                    ? 'Saving...'
                    : confirmError
                      ? 'Retry Save'
                      : `Confirm ${pendingLevelInfo.code}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

