import { useState } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { createVocabularyEntry } from '../utils/vocabularyUtils.js';
import { joinClasses } from '../utils/navigation.js';

const INITIAL_FORM = {
  word: '',
  level: 'A1',
  definition: '',
  banglaMeaning: '',
  example: '',
};

const VALID_LEVELS = new Set(LEVEL_OPTIONS.map((item) => item.code));

export default function AddVocabularyPage({
  vocabularyList,
  onAddVocabulary,
}) {
  const [formValues, setFormValues] = useState(INITIAL_FORM);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setFormValues((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (errorMessage) {
      setErrorMessage('');
    }
    if (successMessage) {
      setSuccessMessage('');
    }
  };

  const validateForm = (values) => {
    const missingFields = [];

    if (!values.word.trim()) {
      missingFields.push('English word');
    }
    if (!VALID_LEVELS.has(values.level.trim().toUpperCase())) {
      missingFields.push('CEFR level');
    }
    if (!values.definition.trim()) {
      missingFields.push('Simple English meaning');
    }
    if (!values.banglaMeaning.trim()) {
      missingFields.push('Bangla meaning');
    }
    if (!values.example.trim()) {
      missingFields.push('Example sentence');
    }

    if (missingFields.length > 0) {
      return `Please complete all required fields: ${missingFields.join(', ')}.`;
    }

    return '';
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setSuccessMessage('');

    const validationError = validateForm(formValues);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const newEntry = createVocabularyEntry(formValues, vocabularyList);
    onAddVocabulary(newEntry);

    setErrorMessage('');
    setSuccessMessage(
      `Added "${newEntry.word}" (${newEntry.level}) with ID ${newEntry.id} to the current session.`
    );
    setFormValues({
      ...INITIAL_FORM,
      level: newEntry.level,
    });
  };

  const handleClear = () => {
    setFormValues(INITIAL_FORM);
    setErrorMessage('');
    setSuccessMessage('');
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <section aria-labelledby="add-vocab-heading" className="max-w-2xl">
        <h1
          id="add-vocab-heading"
          className="font-display text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl"
        >
          Add Vocabulary Entry
        </h1>

        <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
          Add a new English word to the current in-memory vocabulary list using the Phase 2.1 schema.
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section
          aria-label="Add vocabulary form"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7"
        >
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <p>{errorMessage}</p>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mb-6 flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-3.5 text-sm text-teal-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p>{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="vocab-word"
                  className="block text-sm font-medium text-slate-800"
                >
                  English word
                </label>
                <input
                  id="vocab-word"
                  name="word"
                  type="text"
                  value={formValues.word}
                  onChange={handleFieldChange}
                  placeholder="e.g., confident"
                  className="mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="vocab-level"
                  className="block text-sm font-medium text-slate-800"
                >
                  CEFR level
                </label>
                <select
                  id="vocab-level"
                  name="level"
                  value={formValues.level}
                  onChange={handleFieldChange}
                  className="mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {LEVEL_OPTIONS.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} — {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="vocab-definition"
                className="block text-sm font-medium text-slate-800"
              >
                Simple English meaning
              </label>
              <textarea
                id="vocab-definition"
                name="definition"
                rows={2}
                value={formValues.definition}
                onChange={handleFieldChange}
                placeholder="Write a clear, simple definition in English."
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="vocab-bangla"
                className="block text-sm font-medium text-slate-800"
              >
                Bangla meaning
              </label>
              <input
                id="vocab-bangla"
                name="banglaMeaning"
                type="text"
                value={formValues.banglaMeaning}
                onChange={handleFieldChange}
                placeholder="e.g., আত্মবিশ্বাসী"
                className="mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="vocab-example"
                className="block text-sm font-medium text-slate-800"
              >
                Example sentence
              </label>
              <textarea
                id="vocab-example"
                name="example"
                rows={2}
                value={formValues.example}
                onChange={handleFieldChange}
                placeholder="Write one natural sentence using this word."
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Vocabulary</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </div>
          </form>
        </section>

        <aside
          aria-label="Current in-memory vocabulary list"
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Current session entries
            </h2>
            <span className="text-sm font-medium text-teal-800 tabular-nums">
              {vocabularyList.length}{' '}
              {vocabularyList.length === 1 ? 'word' : 'words'}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Stored temporarily in memory for this session only. Refreshing the browser resets the list to the default sample words.
          </p>

          <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {vocabularyList.map((entry, index) => {
              const isNew = index >= 5;
              return (
                <li key={entry.id} className="py-3.5 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-slate-900">
                      {entry.word}
                    </span>
                    <span
                      className={joinClasses(
                        'text-xs font-medium tabular-nums',
                        isNew ? 'text-teal-700' : 'text-slate-500'
                      )}
                    >
                      {entry.level} &middot; {entry.id}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {entry.definition}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-teal-900">
                    {entry.banglaMeaning}
                  </p>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
