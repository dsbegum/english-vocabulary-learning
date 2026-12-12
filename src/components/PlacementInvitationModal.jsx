import { useEffect } from 'react';
import { AlertCircle, ArrowRight, GraduationCap, X } from 'lucide-react';

export function shouldShowPlacementInvitation({
  isAuthLoading = false,
  currentUser = null,
  isProfileLoading = false,
  isWorkspaceHydrated = false,
  userProfile = null,
  currentPage = 'home',
} = {}) {
  if (
    isAuthLoading ||
    isProfileLoading ||
    !isWorkspaceHydrated ||
    !currentUser?.uid ||
    !userProfile ||
    userProfile.uid !== currentUser.uid
  ) {
    return false;
  }

  if (currentPage === 'placement-test') {
    return false;
  }

  return userProfile.placementInvitationStatus === 'pending';
}

export default function PlacementInvitationModal({
  isOpen = false,
  isSaving = false,
  errorMessage = '',
  onTakePlacementTest,
  onSkip,
}) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        onSkip?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onSkip]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={() => {
        if (!isSaving) {
          onSkip?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="placement-invitation-title"
        aria-describedby="placement-invitation-message"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg sm:p-7 space-y-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-700">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2
                id="placement-invitation-title"
                className="font-display text-2xl font-semibold tracking-tight text-slate-900"
              >
                Welcome!
              </h2>
              <p
                id="placement-invitation-message"
                className="text-sm leading-relaxed text-slate-600"
              >
                Would you like to take an optional vocabulary placement test to discover your estimated English level?
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSkip?.()}
            aria-label="Close welcome invitation"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <p>{errorMessage}</p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSkip?.()}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap sm:w-auto"
          >
            {isSaving ? 'Saving...' : 'Skip for now'}
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onTakePlacementTest?.()}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-teal-800 active:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap sm:w-auto"
          >
            <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSaving ? 'Starting...' : 'Take Placement Test'}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
