import { APP_INFO } from '../data/appConfig.js';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="font-medium text-slate-700">{APP_INFO.name}</p>
        <p>
          {APP_INFO.description} &middot; {currentYear}
        </p>
      </div>
    </footer>
  );
}
