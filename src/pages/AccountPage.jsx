import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  LogOut,
  RefreshCw,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LEVEL_OPTIONS } from '../data/appConfig.js';

export default function AccountPage({
  selectedLevel,
  onNavigate,
  onSignedOut,
}) {
  const {
    currentUser,
    isAuthLoading,
    userProfile,
    isProfileLoading,
    profileError,
    retryLoadProfile,
    signOut,
  } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');
  const [isSigningOut, setIsSigningOut] = useState(false);

  const activeLevel = userProfile?.selectedLevel || selectedLevel || null;
  const activeLevelInfo = LEVEL_OPTIONS.find(
    (level) => level.code === activeLevel
  );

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
        {(errorMessage || profileError) && (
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

          <div className="flex items-end sm:justify-end">
            <button
              type="button"
              onClick={() => onNavigate('levels')}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>{activeLevelInfo ? 'Change Level' : 'Choose a Level'}</span>
            </button>
          </div>
        </dl>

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
    </div>
  );
}
