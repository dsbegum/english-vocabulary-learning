import { useState } from 'react';
import { LogIn, LogOut, Menu, User, X } from 'lucide-react';
import { APP_INFO, NAV_ITEMS } from '../data/appConfig.js';
import { useAuth } from '../context/AuthContext.jsx';
import { joinClasses } from '../utils/navigation.js';

export default function Navbar({ currentPage, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { currentUser, isAuthLoading, signOut } = useAuth();

  const handleSelectPage = (pageId) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setMobileMenuOpen(false);
      onNavigate('sign-in');
    } catch {
      onNavigate('account');
      setMobileMenuOpen(false);
    }
  };

  const isAuthPageActive =
    currentPage === 'sign-in' ||
    currentPage === 'create-account' ||
    currentPage === 'account';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
        <button
          type="button"
          onClick={() => handleSelectPage('home')}
          className="min-w-0 cursor-pointer truncate text-left font-display text-base font-semibold tracking-tight text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600 sm:text-xl sm:whitespace-nowrap sm:shrink-0"
        >
          {APP_INFO.name}
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-4 lg:flex xl:gap-5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={joinClasses(
                  'cursor-pointer whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600',
                  isActive
                    ? 'border-sky-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex shrink-0">
          {isAuthLoading ? (
            <span className="text-xs font-medium text-slate-400">
              Checking account...
            </span>
          ) : currentUser ? (
            <>
              <button
                type="button"
                onClick={() => handleSelectPage('account')}
                aria-current={currentPage === 'account' ? 'page' : undefined}
                title={currentUser.email || 'Account'}
                className={joinClasses(
                  'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap',
                  currentPage === 'account'
                    ? 'border-teal-600 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50/50 hover:text-slate-900'
                )}
              >
                <User className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                <span className="max-w-[150px] truncate">
                  {currentUser.email}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectPage('sign-in')}
              aria-current={isAuthPageActive ? 'page' : undefined}
              className={joinClasses(
                'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0',
                isAuthPageActive
                  ? 'bg-teal-800 text-white'
                  : 'bg-teal-700 text-white hover:bg-teal-800'
              )}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 lg:hidden"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={joinClasses(
                    'flex min-h-11 w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-sky-50 text-sky-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  {item.label}
                </button>
              );
            })}

            <div className="mt-2 border-t border-slate-100 pt-2">
              {isAuthLoading ? (
                <p className="px-3 py-2 text-xs font-medium text-slate-400">
                  Checking account...
                </p>
              ) : currentUser ? (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleSelectPage('account')}
                    aria-current={currentPage === 'account' ? 'page' : undefined}
                    className={joinClasses(
                      'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-150',
                      currentPage === 'account'
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <User className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span className="truncate">{currentUser.email}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSelectPage('sign-in')}
                  aria-current={isAuthPageActive ? 'page' : undefined}
                  className={joinClasses(
                    'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors duration-150',
                    isAuthPageActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-teal-700 hover:bg-teal-50'
                  )}
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
