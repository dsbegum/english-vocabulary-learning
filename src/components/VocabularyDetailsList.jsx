export default function VocabularyDetailsList({ entry, className = '' }) {
  if (!entry) {
    return null;
  }

  return (
    <dl
      className={`min-w-0 divide-y divide-slate-100 border-t border-slate-100 ${className}`.trim()}
    >
      <div className="py-4">
        <dt className="text-xs font-semibold tracking-wide text-slate-500">
          Simple English meaning
        </dt>
        <dd className="mt-1.5 break-words text-base leading-relaxed text-slate-800 sm:text-lg">
          {entry.definition}
        </dd>
      </div>

      <div className="py-4">
        <dt className="text-xs font-semibold tracking-wide text-slate-500">
          Bangla meaning
        </dt>
        <dd
          lang="bn"
          className="mt-1.5 break-words text-lg font-medium leading-relaxed text-teal-900 sm:text-xl"
        >
          {entry.banglaMeaning}
        </dd>
      </div>

      <div className="pt-4">
        <dt className="text-xs font-semibold tracking-wide text-slate-500">
          Example sentence
        </dt>
        <dd className="mt-1.5 break-words text-base leading-relaxed text-slate-700">
          &ldquo;{entry.example}&rdquo;
        </dd>
      </div>
    </dl>
  );
}
