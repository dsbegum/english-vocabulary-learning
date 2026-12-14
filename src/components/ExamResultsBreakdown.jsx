import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { joinClasses } from '../utils/navigation.js';

function getQuestionTypeLabel(questionType) {
  if (questionType === 'fill-in-the-blank') {
    return 'Fill in the blank';
  }
  return 'One-word substitution';
}

export default function ExamResultsBreakdown({ attempt }) {
  if (!attempt) {
    return null;
  }

  const hasTwoPartScores =
    Number.isFinite(attempt.part1Total) && Number.isFinite(attempt.part2Total);
  const matchingAnswers = Array.isArray(attempt.matchingAnswers)
    ? attempt.matchingAnswers
    : [];
  const wordsNeedingRevision = Array.isArray(attempt.wordsNeedingRevision)
    ? attempt.wordsNeedingRevision
    : [];

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 border-y border-slate-100 py-5 sm:grid-cols-4">
        <div>
          <dt className="text-xs font-semibold tracking-wide text-slate-500">
            Overall Score
          </dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-teal-800 tabular-nums sm:text-3xl">
            {attempt.scorePercentage}%
          </dd>
        </div>

        <div>
          <dt className="text-xs font-semibold tracking-wide text-slate-500">
            Total Correct
          </dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
            {attempt.correctCount} / {attempt.totalQuestions}
          </dd>
        </div>

        {hasTwoPartScores ? (
          <>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Part 1 (Questions)
              </dt>
              <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums sm:text-2xl">
                {attempt.part1Correct} / {attempt.part1Total}{' '}
                <span className="text-sm font-medium text-teal-800">
                  ({attempt.part1Percentage}%)
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Part 2 (Matching)
              </dt>
              <dd className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums sm:text-2xl">
                {attempt.part2Correct} / {attempt.part2Total}{' '}
                <span className="text-sm font-medium text-teal-800">
                  ({attempt.part2Percentage}%)
                </span>
              </dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Incorrect
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
                {attempt.incorrectCount}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-slate-500">
                Total questions
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums sm:text-3xl">
                {attempt.totalQuestions}
              </dd>
            </div>
          </>
        )}
      </dl>

      {(attempt.part1TimedOut || attempt.part2TimedOut) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            {attempt.part1TimedOut && attempt.part2TimedOut
              ? 'Both Part 1 and Part 2 timers expired and locked your answers automatically.'
              : attempt.part1TimedOut
                ? 'Part 1 timer expired and locked your Part 1 answers automatically.'
                : 'Part 2 timer expired and submitted your matching answers automatically.'}
          </p>
        </div>
      )}

      {wordsNeedingRevision.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Words needing more revision ({wordsNeedingRevision.length})
            </span>
          </div>

          <div className="divide-y divide-amber-200/70">
            {wordsNeedingRevision.map((item) => (
              <div
                key={item.wordId || item.word}
                className="min-w-0 py-3 first:pt-1 last:pb-0 space-y-1"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="break-words font-display text-lg font-semibold text-slate-900">
                    {item.word}
                  </span>
                  {item.level && (
                    <span className="text-xs font-medium text-slate-500">
                      CEFR {item.level}
                    </span>
                  )}
                </div>
                {item.definition && (
                  <p className="break-words text-sm text-slate-700">{item.definition}</p>
                )}
                {item.banglaMeaning && (
                  <p lang="bn" className="break-words text-sm font-medium text-teal-900">
                    {item.banglaMeaning}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(attempt.answers) && attempt.answers.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Part 1 · Vocabulary Questions
          </h3>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {attempt.answers.map((item, index) => (
              <div
                key={`${attempt.id || 'res'}-p1-${item.questionId}-${index}`}
                className="min-w-0 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                    <span className="break-words font-display text-lg font-semibold text-slate-900">
                      {item.word}
                    </span>
                    {item.level && (
                      <span className="text-xs font-medium text-slate-500">
                        CEFR {item.level}
                      </span>
                    )}
                    {item.questionType && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {getQuestionTypeLabel(item.questionType)}
                      </span>
                    )}
                  </div>

                  <span
                    className={joinClasses(
                      'inline-flex items-center gap-1.5 text-xs font-semibold',
                      item.isCorrect ? 'text-teal-800' : 'text-red-700'
                    )}
                  >
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{item.isCorrect ? 'Correct' : 'Incorrect'}</span>
                  </span>
                </div>

                {item.prompt && (
                  <p className="break-words text-sm italic text-slate-600">{item.prompt}</p>
                )}

                <div className="space-y-1 break-words text-sm">
                  <p className="text-slate-700">
                    <span className="font-medium text-slate-500">
                      Your answer:{' '}
                    </span>
                    {item.selectedAnswer || 'No answer recorded'}
                  </p>
                  {!item.isCorrect && item.correctAnswer && (
                    <p className="text-teal-900">
                      <span className="font-medium text-teal-700">
                        Correct answer:{' '}
                      </span>
                      {item.correctAnswer}
                    </p>
                  )}
                  {item.definition && (
                    <p className="text-slate-600">
                      <span className="font-medium text-slate-500">
                        English meaning:{' '}
                      </span>
                      {item.definition}
                    </p>
                  )}
                  {item.banglaMeaning && (
                    <p className="font-medium text-teal-900">
                      <span className="font-medium text-slate-500">
                        Bangla meaning:{' '}
                      </span>
                      <span lang="bn">{item.banglaMeaning}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {matchingAnswers.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Part 2 · Word Matching
          </h3>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {matchingAnswers.map((item, index) => (
              <div
                key={`${attempt.id || 'res'}-p2-${item.wordId || item.word}-${index}`}
                className="min-w-0 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                    <span className="break-words font-display text-lg font-semibold text-slate-900">
                      {item.word}
                    </span>
                    {item.partOfSpeech && (
                      <span className="text-xs font-medium text-slate-500">
                        ({item.partOfSpeech})
                      </span>
                    )}
                    {item.level && (
                      <span className="text-xs font-medium text-slate-500">
                        CEFR {item.level}
                      </span>
                    )}
                  </div>

                  <span
                    className={joinClasses(
                      'inline-flex items-center gap-1.5 text-xs font-semibold',
                      item.isCorrect ? 'text-teal-800' : 'text-red-700'
                    )}
                  >
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{item.isCorrect ? 'Matched correctly' : 'Needs review'}</span>
                  </span>
                </div>

                <div className="space-y-1 break-words text-sm">
                  {!item.isCorrect && (
                    <p className="text-slate-700">
                      <span className="font-medium text-slate-500">
                        Your match:{' '}
                      </span>
                      {item.selectedDefinition || 'Not matched'}
                    </p>
                  )}
                  {item.correctDefinition && (
                    <p className="text-slate-700">
                      <span className="font-medium text-slate-500">
                        Correct English meaning:{' '}
                      </span>
                      {item.correctDefinition}
                    </p>
                  )}
                  {item.correctBanglaMeaning && (
                    <p className="font-medium text-teal-900">
                      <span className="font-medium text-slate-500">
                        Bangla meaning:{' '}
                      </span>
                      <span lang="bn">{item.correctBanglaMeaning}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
