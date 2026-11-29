import { ArrowLeft } from 'lucide-react';
import { APP_INFO } from '../data/appConfig.js';

export default function AboutPage({ onNavigate }) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-medium text-sky-700">Platform Overview</p>

      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl">
        About {APP_INFO.name}
      </h1>

      <p className="mt-4 text-lg leading-relaxed text-slate-600">
        {APP_INFO.description}
      </p>

      <div className="mt-8 space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Purpose
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            This application is built as a clean, reliable space for English vocabulary study. It begins as a personal learning tool and is structured to grow step by step into a multi-user platform where individual participants can maintain their own learning journey.
          </p>
        </div>

        <div className="border-t border-slate-200 pt-6">
          <h2 className="text-base font-semibold text-slate-900">
            Project Organization
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            The codebase separates shared layout components, page views, configuration data, and helper utilities so each upcoming feature can be added cleanly without cluttering the core entry point.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </div>
    </div>
  );
}
