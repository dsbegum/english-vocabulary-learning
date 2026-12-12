import { LEVEL_OPTIONS } from '../data/appConfig.js';
import { vocabulary as defaultVocabulary } from '../data/vocabulary.js';
import { CEFR_LEVELS } from '../data/vocabularySchema.js';

const MS_PER_DAY = 86400000;
const SHORT_WEEKDAY_FORMATTER = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
});

/**
 * Converts a Date or ISO timestamp into the participant's local calendar date
 * string (`YYYY-MM-DD`). Returns null for invalid inputs.
 */
export function toLocalDateKey(dateInput) {
  if (!dateInput) {
    return null;
  }
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converts a `YYYY-MM-DD` local calendar date key into a DST-safe integer day
 * index so consecutive calendar day differences are always exactly 1.
 */
export function localDateKeyToDayNumber(dateKey) {
  if (typeof dateKey !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  return Math.floor(utcMs / MS_PER_DAY);
}

/**
 * Shifts a `YYYY-MM-DD` local calendar date key by `deltaDays` calendar days.
 */
export function shiftLocalDateKey(dateKey, deltaDays) {
  const dayNumber = localDateKeyToDayNumber(dateKey);
  if (dayNumber === null) {
    return null;
  }
  const shifted = new Date((dayNumber + deltaDays) * MS_PER_DAY);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCompletedSessionTimestamp(session) {
  if (!session || session.status !== 'completed') {
    return null;
  }
  return session.completedAt || session.updatedAt || session.createdAt || null;
}

function getTimeMs(isoString) {
  if (!isoString) {
    return 0;
  }
  const parsed = Date.parse(isoString);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Computes current and longest learning streaks using completed practice
 * session local calendar dates. Multiple completed sessions on the same day
 * count as one learning day. Incomplete sessions and standalone exam attempts
 * do not count.
 */
export function computeLearningStreaks(
  completedSessions = [],
  referenceDate = new Date()
) {
  const learningDaySet = new Set();

  for (const session of Array.isArray(completedSessions) ? completedSessions : []) {
    if (!session || session.status !== 'completed') {
      continue;
    }
    const dateKey = toLocalDateKey(getCompletedSessionTimestamp(session));
    if (dateKey) {
      learningDaySet.add(dateKey);
    }
  }

  const sortedDays = [...learningDaySet].sort((a, b) => a.localeCompare(b));
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDayNumber = null;

  for (const dayKey of sortedDays) {
    const dayNumber = localDateKeyToDayNumber(dayKey);
    if (dayNumber === null) {
      continue;
    }
    if (prevDayNumber !== null && dayNumber === prevDayNumber + 1) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
    prevDayNumber = dayNumber;
  }

  const todayKey = toLocalDateKey(referenceDate);
  const yesterdayKey = todayKey ? shiftLocalDateKey(todayKey, -1) : null;

  const activeToday = Boolean(todayKey && learningDaySet.has(todayKey));
  const retainedFromYesterday = Boolean(
    !activeToday && yesterdayKey && learningDaySet.has(yesterdayKey)
  );

  let currentStreak = 0;
  let cursorKey = activeToday
    ? todayKey
    : retainedFromYesterday
      ? yesterdayKey
      : null;

  while (cursorKey && learningDaySet.has(cursorKey)) {
    currentStreak += 1;
    cursorKey = shiftLocalDateKey(cursorKey, -1);
  }

  return {
    currentStreak,
    longestStreak,
    totalLearningDays: sortedDays.length,
    activeToday,
    retainedFromYesterday,
    learningDayKeys: sortedDays,
  };
}

/**
 * Derives all Progress Dashboard statistics strictly from the participant's
 * saved profile and learning records without mutating any state or creating
 * duplicate counters.
 */
export function computeProgressDashboardStats({
  selectedLevel = null,
  vocabularyList = defaultVocabulary,
  learnedWordIds = [],
  wordStatuses = {},
  practiceSessions = [],
  examHistory = [],
  referenceDate = new Date(),
} = {}) {
  const safeVocab = Array.isArray(vocabularyList) ? vocabularyList : defaultVocabulary;
  const vocabById = new Map(
    safeVocab.filter((entry) => entry && entry.id).map((entry) => [entry.id, entry])
  );

  // 1. Unique vocabulary words learned & breakdown by CEFR level
  const uniqueLearnedIds = [];
  const seenLearnedIds = new Set();
  for (const rawId of Array.isArray(learnedWordIds) ? learnedWordIds : []) {
    if (typeof rawId !== 'string') {
      continue;
    }
    const id = rawId.trim();
    if (!id || seenLearnedIds.has(id)) {
      continue;
    }
    seenLearnedIds.add(id);
    uniqueLearnedIds.push(id);
  }

  const levelCountMap = new Map(CEFR_LEVELS.map((level) => [level, 0]));
  let totalUniqueLearned = 0;

  // 2. Word status breakdown (difficult / mastered / learned)
  let difficultCount = 0;
  let masteredCount = 0;
  let standardLearnedCount = 0;
  const difficultWords = [];

  for (const wordId of uniqueLearnedIds) {
    const entry = vocabById.get(wordId);
    if (!entry) {
      continue;
    }
    totalUniqueLearned += 1;

    if (levelCountMap.has(entry.level)) {
      levelCountMap.set(entry.level, levelCountMap.get(entry.level) + 1);
    }

    const status = wordStatuses?.[wordId];
    if (status === 'difficult') {
      difficultCount += 1;
      difficultWords.push({
        wordId: entry.id,
        word: entry.word,
        level: entry.level,
      });
    } else if (status === 'mastered') {
      masteredCount += 1;
    } else {
      standardLearnedCount += 1;
    }
  }

  const byLevel = CEFR_LEVELS.map((level) => {
    const option = LEVEL_OPTIONS.find((item) => item.code === level);
    return {
      level,
      label: option?.label || level,
      count: levelCountMap.get(level) || 0,
    };
  });

  const maxLevelCount = byLevel.reduce(
    (maxVal, row) => (row.count > maxVal ? row.count : maxVal),
    0
  );

  // 3. Completed daily practice sessions (incomplete sessions excluded)
  const completedSessions = (Array.isArray(practiceSessions) ? practiceSessions : [])
    .filter((session) => session && session.status === 'completed')
    .map((session) => {
      const completedAt = getCompletedSessionTimestamp(session);
      const wordIds = Array.isArray(session.wordIds)
        ? [...new Set(session.wordIds.filter((id) => typeof id === 'string' && id.trim()))]
        : [];
      return {
        id: session.id,
        status: session.status,
        level: CEFR_LEVELS.includes(session.level) ? session.level : 'A1',
        wordIds,
        wordCount: wordIds.length,
        isPartial: Boolean(session.isPartial) || wordIds.length < 5,
        examSubmitted: Boolean(session.examSubmitted),
        completedAt,
        dateKey: toLocalDateKey(completedAt),
      };
    })
    .sort((a, b) => getTimeMs(b.completedAt) - getTimeMs(a.completedAt));

  const todayKey = toLocalDateKey(referenceDate);
  const sessionsToday = completedSessions.filter(
    (session) => session.dateKey === todayKey
  );
  const uniqueWordsTodaySet = new Set();
  for (const session of sessionsToday) {
    for (const wordId of session.wordIds) {
      uniqueWordsTodaySet.add(wordId);
    }
  }

  // Last 7 local calendar days summary (oldest -> newest)
  const dayStatsMap = new Map();
  for (const session of completedSessions) {
    if (!session.dateKey) {
      continue;
    }
    const bucket = dayStatsMap.get(session.dateKey) || {
      sessionsCount: 0,
      wordIds: new Set(),
    };
    bucket.sessionsCount += 1;
    for (const wordId of session.wordIds) {
      bucket.wordIds.add(wordId);
    }
    dayStatsMap.set(session.dateKey, bucket);
  }

  const recent7Days = [];
  if (todayKey) {
    for (let offset = -6; offset <= 0; offset += 1) {
      const dayKey = shiftLocalDateKey(todayKey, offset);
      if (!dayKey) {
        continue;
      }
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
      const localMidday = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
        : new Date();
      const bucket = dayStatsMap.get(dayKey);
      recent7Days.push({
        dateKey: dayKey,
        shortLabel:
          offset === 0
            ? 'Today'
            : SHORT_WEEKDAY_FORMATTER.format(localMidday),
        sessionsCount: bucket ? bucket.sessionsCount : 0,
        wordsCount: bucket ? bucket.wordIds.size : 0,
      });
    }
  }

  // 4. Daily exam performance (strictly daily exams; excludes archive & placement)
  const dailyExams = (Array.isArray(examHistory) ? examHistory : [])
    .filter(
      (attempt) =>
        attempt &&
        attempt.examType !== 'archive' &&
        attempt.examType !== 'placement'
    )
    .sort((a, b) => getTimeMs(b.completedAt) - getTimeMs(a.completedAt));

  const totalExamAttempts = dailyExams.length;
  const averageScore =
    totalExamAttempts > 0
      ? Math.round(
          dailyExams.reduce(
            (sum, attempt) => sum + (Number(attempt.scorePercentage) || 0),
            0
          ) / totalExamAttempts
        )
      : null;

  const latestAttempt = totalExamAttempts > 0 ? dailyExams[0] : null;
  const recentTrend = dailyExams
    .slice(0, 8)
    .reverse()
    .map((attempt, index) => ({
      id: attempt.id || `exam-${index}`,
      attemptNumber: attempt.attemptNumber || null,
      level: attempt.level || 'A1',
      scorePercentage: Math.min(
        100,
        Math.max(0, Math.round(Number(attempt.scorePercentage) || 0))
      ),
      correctCount: Number(attempt.correctCount) || 0,
      totalQuestions: Number(attempt.totalQuestions) || 0,
      completedAt: attempt.completedAt || '',
    }));

  // Additional revision cue from the latest daily exam (words not already marked mastered or difficult)
  const latestExamRevisionWords = [];
  if (latestAttempt && Array.isArray(latestAttempt.wordsNeedingRevision)) {
    const seenRevision = new Set();
    for (const item of latestAttempt.wordsNeedingRevision) {
      const wordId = typeof item?.wordId === 'string' ? item.wordId.trim() : '';
      if (!wordId || seenRevision.has(wordId)) {
        continue;
      }
      seenRevision.add(wordId);
      const status = wordStatuses?.[wordId];
      if (status === 'mastered' || status === 'difficult') {
        continue;
      }
      latestExamRevisionWords.push({
        wordId,
        word: item.word || vocabById.get(wordId)?.word || wordId,
        level: item.level || vocabById.get(wordId)?.level || '',
      });
    }
  }

  // 5. Learning streak
  const streak = computeLearningStreaks(completedSessions, referenceDate);

  return {
    selectedLevel: CEFR_LEVELS.includes(selectedLevel) ? selectedLevel : null,
    vocabularyProgress: {
      totalUniqueLearned,
      byLevel,
      maxLevelCount,
    },
    dailyCompletion: {
      todayKey,
      sessionsCompletedToday: sessionsToday.length,
      newWordsLearnedToday: uniqueWordsTodaySet.size,
      totalCompletedSessions: completedSessions.length,
      recent7Days,
    },
    examPerformance: {
      totalAttempts: totalExamAttempts,
      averageScore,
      latestAttempt,
      recentTrend,
    },
    revisionSummary: {
      difficultCount,
      masteredCount,
      standardLearnedCount,
      difficultWords,
      latestExamRevisionWords,
    },
    streak,
    recentSessions: completedSessions.slice(0, 8),
  };
}
