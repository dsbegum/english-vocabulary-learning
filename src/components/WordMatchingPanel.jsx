import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { joinClasses } from '../utils/navigation.js';

function formatPosAbbreviation(partOfSpeech) {
  if (!partOfSpeech) {
    return '';
  }
  const normalized = partOfSpeech.trim().toLowerCase();
  if (normalized === 'noun') return 'n.';
  if (normalized === 'verb') return 'v.';
  if (normalized === 'adjective') return 'adj.';
  if (normalized === 'adverb') return 'adv.';
  return normalized;
}

export default function WordMatchingPanel({
  matchingLeft = [],
  matchingRight = [],
  matchesByWordId = {},
  onChangeMatches,
  disabled = false,
}) {
  const [selectedWordId, setSelectedWordId] = useState(null);

  const matchedCount = matchingLeft.filter(
    (left) => Boolean(matchesByWordId[left.wordId])
  ).length;

  const optionOwnerWord = new Map();
  for (const [wordId, optionId] of Object.entries(matchesByWordId)) {
    if (optionId) {
      const leftItem = matchingLeft.find((item) => item.wordId === wordId);
      if (leftItem) {
        optionOwnerWord.set(optionId, leftItem);
      }
    }
  }

  const handleSelectLeftWord = (wordId) => {
    if (disabled) {
      return;
    }
    setSelectedWordId((prev) => (prev === wordId ? null : wordId));
  };

  const handleSelectRightOption = (optionId) => {
    if (disabled) {
      return;
    }

    if (!selectedWordId) {
      // If no left word is currently selected and this option is already matched,
      // select its paired left word so the user can easily reassign it.
      const owner = optionOwnerWord.get(optionId);
      if (owner) {
        setSelectedWordId(owner.wordId);
      }
      return;
    }

    const updated = { ...matchesByWordId };
    // Enforce 1-to-1 matching: clear any other word previously paired with this optionId.
    for (const [existingWordId, existingOptionId] of Object.entries(updated)) {
      if (existingOptionId === optionId && existingWordId !== selectedWordId) {
        delete updated[existingWordId];
      }
    }

    if (updated[selectedWordId] === optionId) {
      delete updated[selectedWordId];
    } else {
      updated[selectedWordId] = optionId;
    }

    onChangeMatches(updated);
    setSelectedWordId(null);
  };

  const handleClearSingleMatch = (event, wordId) => {
    event.stopPropagation();
    if (disabled) {
      return;
    }
    const updated = { ...matchesByWordId };
    delete updated[wordId];
    onChangeMatches(updated);
    if (selectedWordId === wordId) {
      setSelectedWordId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm">
        <p className="text-slate-700">
          {selectedWordId
            ? 'Now select the matching English definition on the right.'
            : 'Select a word on the left, then select its matching English definition on the right.'}
        </p>

        <span className="font-semibold text-teal-800 tabular-nums whitespace-nowrap">
          {matchedCount} / {matchingLeft.length} Matched
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5" role="group" aria-label="Vocabulary words to match">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Words
          </p>

          {matchingLeft.map((leftItem) => {
            const isSelected = selectedWordId === leftItem.wordId;
            const pairedOptionId = matchesByWordId[leftItem.wordId] || '';
            const pairedOption = pairedOptionId
              ? matchingRight.find((opt) => opt.optionId === pairedOptionId)
              : null;
            const isMatched = Boolean(pairedOption);
            const posAbbr = formatPosAbbreviation(leftItem.partOfSpeech);

            return (
              <div
                key={leftItem.wordId}
                className={joinClasses(
                  'rounded-xl border transition-colors duration-150',
                  isSelected
                    ? 'border-teal-600 bg-teal-50/80 ring-2 ring-teal-600/30'
                    : isMatched
                      ? 'border-teal-300 bg-teal-50/30'
                      : 'border-slate-200 bg-white hover:border-teal-300'
                )}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectLeftWord(leftItem.wordId)}
                  aria-pressed={isSelected}
                  className={joinClasses(
                    'flex w-full items-start justify-between gap-3 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                    disabled ? 'cursor-default' : 'cursor-pointer'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="break-words font-display text-lg font-semibold text-slate-900">
                        {leftItem.word}
                      </span>
                      {posAbbr && (
                        <span className="text-xs font-medium text-slate-500">
                          ({posAbbr})
                        </span>
                      )}
                    </div>

                    {isMatched && pairedOption ? (
                      <p className="mt-1.5 line-clamp-2 break-words text-xs text-teal-800">
                        Matched: {pairedOption.definition}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        {isSelected
                          ? 'Selected — pick an English definition below or on the right'
                          : 'Not matched yet'}
                      </p>
                    )}
                  </div>

                  {isMatched && (
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-teal-700 text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </button>

                {isMatched && !disabled && (
                  <div className="flex justify-end border-t border-teal-100/80 px-3 py-1">
                    <button
                      type="button"
                      onClick={(e) => handleClearSingleMatch(e, leftItem.wordId)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-teal-50 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Clear match</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-3 lg:col-span-7" role="group" aria-label="English definitions">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            English Definitions
          </p>

          {matchingRight.map((rightItem) => {
            const ownerWord = optionOwnerWord.get(rightItem.optionId) || null;
            const isPairedWithSelected = Boolean(
              selectedWordId && ownerWord?.wordId === selectedWordId
            );
            const isMatched = Boolean(ownerWord);

            return (
              <button
                key={rightItem.optionId}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectRightOption(rightItem.optionId)}
                className={joinClasses(
                  'flex w-full flex-col gap-2 rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700',
                  disabled ? 'cursor-default' : 'cursor-pointer',
                  isPairedWithSelected
                    ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-600/30'
                    : isMatched
                      ? 'border-teal-300 bg-teal-50/40'
                      : selectedWordId
                        ? 'border-slate-200 bg-white hover:border-teal-500 hover:bg-teal-50/30'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <p className="min-w-0 break-words text-sm leading-relaxed text-slate-800 sm:text-base">
                    {rightItem.definition}
                  </p>
                  {ownerWord && (
                    <span className="self-start break-words rounded-md border border-teal-200 bg-teal-100/70 px-2 py-0.5 text-xs font-semibold text-teal-900 sm:shrink-0">
                      {ownerWord.word}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
