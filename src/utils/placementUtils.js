import { vocabulary as defaultVocabulary } from '../data/vocabulary.js';
import { CEFR_LEVELS } from '../data/vocabularySchema.js';
import { blankWordInSentence, shuffleArray } from './examUtils.js';

export const PLACEMENT_WORDS_PER_LEVEL = 2;

export const PLACEMENT_QUESTION_FORMATS = Object.freeze({
  DEFINITION: 'definition',
  SENTENCE_COMPLETION: 'sentence-completion',
});

/**
 * Documented thresholds for preliminary CEFR vocabulary estimation.
 *
 * Progression moves sequentially from A1 upward through C2. To qualify for a
 * higher level, the participant must:
 * 1. Meet LEVEL_PASS_RATE (>= 50%) at the target level AND at every lower level.
 * 2. Meet CUMULATIVE_SUPPORT_RATE across all levels from A1 up through that level.
 * 3. Meet OVERALL_SCORE_FLOOR across the full placement test.
 * 4. Meet C2_MASTERY_RATE (>= 75%) on C2 items themselves to be placed at C2.
 *
 * All thresholds use ratios (0..1) and per-question assigned levels so the
 * algorithm scales cleanly as the question bank grows beyond 12 items.
 */
export const PLACEMENT_ESTIMATION_THRESHOLDS = Object.freeze({
  LEVEL_PASS_RATE: 0.5,
  C2_MASTERY_RATE: 0.75,
  CUMULATIVE_SUPPORT_RATE: Object.freeze({
    A1: 0,
    A2: 0.65,
    B1: 0.65,
    B2: 0.7,
    C1: 0.75,
    C2: 0.83,
  }),
  OVERALL_SCORE_FLOOR: Object.freeze({
    A1: 0,
    A2: 0.25,
    B1: 0.4,
    B2: 0.55,
    C1: 0.7,
    C2: 0.83,
  }),
});

export const PLACEMENT_LEVEL_DESCRIPTIONS = Object.freeze({
  A1: {
    code: 'A1',
    label: 'Beginner',
    summary:
      'You are building core familiarity with common everyday English words. Starting with foundational vocabulary will give you steady confidence.',
  },
  A2: {
    code: 'A2',
    label: 'Elementary',
    summary:
      'You recognize basic everyday vocabulary and common words used in familiar daily routines and simple situations.',
  },
  B1: {
    code: 'B1',
    label: 'Intermediate',
    summary:
      'You show a solid grasp of everyday vocabulary and can understand practical words used across work, study, and travel topics.',
  },
  B2: {
    code: 'B2',
    label: 'Upper-intermediate',
    summary:
      'You demonstrate strong control of foundational and intermediate vocabulary along with more nuanced words for clear expression.',
  },
  C1: {
    code: 'C1',
    label: 'Advanced',
    summary:
      'You handle a wide range of vocabulary accurately, including precise words used in academic, professional, and complex contexts.',
  },
  C2: {
    code: 'C2',
    label: 'Proficient',
    summary:
      'You demonstrated consistently high accuracy across all levels, including sophisticated vocabulary and subtle differences in meaning.',
  },
});

function buildPlacementDistractors(target, allEntries = []) {
  const targetWordLower = String(target.word || '').trim().toLowerCase();
  const targetDefLower = String(target.definition || '').trim().toLowerCase();
  const targetLevelIndex = CEFR_LEVELS.indexOf(target.level);
  const targetPos = String(target.partOfSpeech || '').trim().toLowerCase();

  const sameLevelSamePos = [];
  const sameLevelOtherPos = [];
  const adjacentLevel = [];
  const otherLevels = [];

  for (const candidate of allEntries) {
    if (!candidate || candidate.id === target.id) {
      continue;
    }
    const candidateLevelIndex = CEFR_LEVELS.indexOf(candidate.level);
    const candidatePos = String(candidate.partOfSpeech || '')
      .trim()
      .toLowerCase();

    if (candidate.level === target.level) {
      if (targetPos && candidatePos === targetPos) {
        sameLevelSamePos.push(candidate);
      } else {
        sameLevelOtherPos.push(candidate);
      }
    } else if (
      targetLevelIndex !== -1 &&
      candidateLevelIndex !== -1 &&
      Math.abs(candidateLevelIndex - targetLevelIndex) === 1
    ) {
      adjacentLevel.push(candidate);
    } else {
      otherLevels.push(candidate);
    }
  }

  const prioritizedCandidates = [
    ...shuffleArray(sameLevelSamePos),
    ...shuffleArray(sameLevelOtherPos),
    ...shuffleArray(adjacentLevel),
    ...shuffleArray(otherLevels),
  ];

  const usedWords = new Set([targetWordLower]);
  const usedDefinitions = new Set(targetDefLower ? [targetDefLower] : []);
  const distractors = [];

  for (const candidate of prioritizedCandidates) {
    const wordText = String(candidate.word || '').trim();
    const wordLower = wordText.toLowerCase();
    const defLower = String(candidate.definition || '').trim().toLowerCase();

    if (!wordText || usedWords.has(wordLower)) {
      continue;
    }
    if (defLower && usedDefinitions.has(defLower)) {
      continue;
    }

    usedWords.add(wordLower);
    if (defLower) {
      usedDefinitions.add(defLower);
    }

    distractors.push({
      id: `choice-${candidate.id}`,
      wordId: candidate.id,
      text: wordText,
    });

    if (distractors.length === 3) {
      break;
    }
  }

  return distractors;
}

export function buildPlacementTestQuestions({
  entries = defaultVocabulary,
  wordsPerLevel = PLACEMENT_WORDS_PER_LEVEL,
} = {}) {
  if (!Array.isArray(entries) || entries.length < 4) {
    return [];
  }

  const validEntries = entries.filter(
    (entry) =>
      entry &&
      entry.id &&
      entry.word &&
      entry.level &&
      entry.definition
  );

  const selectedQuestions = [];

  for (let levelIndex = 0; levelIndex < CEFR_LEVELS.length; levelIndex += 1) {
    const level = CEFR_LEVELS[levelIndex];
    const levelPool = shuffleArray(
      validEntries.filter((entry) => entry.level === level)
    );

    if (levelPool.length === 0) {
      continue;
    }

    const targetCount = Math.min(wordsPerLevel, levelPool.length);
    const chosenIds = new Set();
    const levelAssignments = [];

    // Alternate starting format across levels so odd targetCount stays balanced overall
    const desiredFormats = [];
    for (let slot = 0; slot < targetCount; slot += 1) {
      const useSentenceFirst = (levelIndex + slot) % 2 === 1;
      desiredFormats.push(
        useSentenceFirst
          ? PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
          : PLACEMENT_QUESTION_FORMATS.DEFINITION
      );
    }

    // Assign sentence-completion slots first to entries that cleanly support blanking
    for (const desiredFormat of desiredFormats) {
      if (desiredFormat !== PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION) {
        continue;
      }
      const candidate = levelPool.find(
        (entry) =>
          !chosenIds.has(entry.id) &&
          Boolean(blankWordInSentence(entry.example, entry.word))
      );
      if (candidate) {
        chosenIds.add(candidate.id);
        levelAssignments.push({
          entry: candidate,
          questionType: PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION,
          prompt: blankWordInSentence(candidate.example, candidate.word),
        });
      }
    }

    // Fill remaining slots with definition-based questions (or fallback if no blankable match)
    for (const entry of levelPool) {
      if (levelAssignments.length >= targetCount) {
        break;
      }
      if (chosenIds.has(entry.id)) {
        continue;
      }
      chosenIds.add(entry.id);
      levelAssignments.push({
        entry,
        questionType: PLACEMENT_QUESTION_FORMATS.DEFINITION,
        prompt: String(entry.definition).trim(),
      });
    }

    for (const item of levelAssignments) {
      const distractors = buildPlacementDistractors(item.entry, validEntries);
      if (distractors.length < 3) {
        continue;
      }

      const correctChoiceId = `choice-${item.entry.id}`;
      const choices = shuffleArray([
        {
          id: correctChoiceId,
          wordId: item.entry.id,
          text: String(item.entry.word).trim(),
        },
        ...distractors,
      ]);

      selectedQuestions.push({
        id: `placement-${item.entry.id}-${item.questionType}`,
        wordId: item.entry.id,
        word: String(item.entry.word).trim(),
        level: item.entry.level,
        partOfSpeech: item.entry.partOfSpeech || '',
        questionType: item.questionType,
        prompt: item.prompt,
        correctChoiceId,
        choices,
      });
    }
  }

  return shuffleArray(selectedQuestions);
}

/**
 * Estimates preliminary CEFR level (A1-C2) using per-level accuracy, sequential
 * lower-level mastery gating, cumulative accuracy up through each level, and
 * overall score floors.
 */
export function estimateCefrLevel({
  levelBreakdown = [],
  correctCount = 0,
  totalQuestions = 0,
} = {}) {
  const byLevel = new Map(
    (Array.isArray(levelBreakdown) ? levelBreakdown : []).map((item) => [
      item.level,
      item,
    ])
  );

  const normalizedBreakdown = CEFR_LEVELS.map((level) => {
    const item = byLevel.get(level);
    const total = Math.max(0, Number(item?.total) || 0);
    const correct = Math.min(total, Math.max(0, Number(item?.correct) || 0));
    const incorrect = Math.max(0, total - correct);
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      level,
      correct,
      total,
      incorrect,
      percentage,
    };
  });

  const resolvedTotal =
    totalQuestions > 0
      ? totalQuestions
      : normalizedBreakdown.reduce((sum, item) => sum + item.total, 0);
  const resolvedCorrect =
    totalQuestions > 0
      ? Math.min(resolvedTotal, Math.max(0, correctCount))
      : normalizedBreakdown.reduce((sum, item) => sum + item.correct, 0);
  const overallRate = resolvedTotal > 0 ? resolvedCorrect / resolvedTotal : 0;

  let estimatedIndex = 0;
  let runningCorrect = normalizedBreakdown[0].correct;
  let runningTotal = normalizedBreakdown[0].total;

  // Must demonstrate at least LEVEL_PASS_RATE at A1 before advancing past A1.
  const a1Rate =
    normalizedBreakdown[0].total > 0
      ? normalizedBreakdown[0].correct / normalizedBreakdown[0].total
      : 0;

  if (a1Rate >= PLACEMENT_ESTIMATION_THRESHOLDS.LEVEL_PASS_RATE) {
    for (let i = 1; i < CEFR_LEVELS.length; i += 1) {
      const level = CEFR_LEVELS[i];
      const stats = normalizedBreakdown[i];

      runningCorrect += stats.correct;
      runningTotal += stats.total;

      if (stats.total <= 0) {
        break;
      }

      const levelRate = stats.correct / stats.total;
      const cumulativeRate = runningTotal > 0 ? runningCorrect / runningTotal : 0;
      const requiredLevelRate =
        level === 'C2'
          ? PLACEMENT_ESTIMATION_THRESHOLDS.C2_MASTERY_RATE
          : PLACEMENT_ESTIMATION_THRESHOLDS.LEVEL_PASS_RATE;
      const requiredCumulativeRate =
        PLACEMENT_ESTIMATION_THRESHOLDS.CUMULATIVE_SUPPORT_RATE[level] ?? 0.65;
      const requiredOverallFloor =
        PLACEMENT_ESTIMATION_THRESHOLDS.OVERALL_SCORE_FLOOR[level] ?? 0;

      if (
        levelRate >= requiredLevelRate &&
        cumulativeRate >= requiredCumulativeRate &&
        overallRate >= requiredOverallFloor
      ) {
        estimatedIndex = i;
      } else {
        break;
      }
    }
  }

  const estimatedLevel = CEFR_LEVELS[estimatedIndex] || 'A1';

  // Detect whether the participant answered higher-level items correctly despite
  // weak or insufficiently supported lower-level performance that capped the estimate.
  const higherLevelsCorrect = normalizedBreakdown
    .slice(estimatedIndex + 1)
    .reduce((sum, item) => sum + item.correct, 0);
  const nextIndex = estimatedIndex + 1;
  const nextLevel = CEFR_LEVELS[nextIndex] || null;
  const nextCumStats = normalizedBreakdown.slice(0, nextIndex + 1).reduce(
    (acc, item) => ({
      correct: acc.correct + item.correct,
      total: acc.total + item.total,
    }),
    { correct: 0, total: 0 }
  );
  const nextCumulativeRate =
    nextCumStats.total > 0 ? nextCumStats.correct / nextCumStats.total : 0;

  const hasInconsistentLowerLevels =
    Boolean(nextLevel) &&
    higherLevelsCorrect > 0 &&
    (normalizedBreakdown
      .slice(0, Math.min(nextIndex + 1, CEFR_LEVELS.length - 1))
      .some(
        (item) =>
          item.total > 0 &&
          item.correct / item.total < PLACEMENT_ESTIMATION_THRESHOLDS.LEVEL_PASS_RATE
      ) ||
      nextCumulativeRate <
        (PLACEMENT_ESTIMATION_THRESHOLDS.CUMULATIVE_SUPPORT_RATE[nextLevel] ??
          1) ||
      overallRate <
        (PLACEMENT_ESTIMATION_THRESHOLDS.OVERALL_SCORE_FLOOR[nextLevel] ?? 1));

  return {
    estimatedLevel,
    hasInconsistentLowerLevels,
    overallRate,
    levelBreakdown: normalizedBreakdown,
  };
}

/**
 * Evaluates a completed placement test submission using the actual CEFR level
 * stored on each question object. Returns complete score metrics, per-level
 * breakdown, and the preliminary CEFR estimate without any Bangla text.
 */
export function evaluatePlacementTest({
  questions = [],
  answersByQuestionId = {},
  attemptId = null,
  completedAt = null,
} = {}) {
  const safeQuestions = Array.isArray(questions) ? questions : [];
  const levelCounts = new Map(
    CEFR_LEVELS.map((level) => [level, { level, correct: 0, total: 0 }])
  );

  const answers = safeQuestions.map((question) => {
    const questionLevel = CEFR_LEVELS.includes(question?.level)
      ? question.level
      : 'A1';
    const selectedChoiceId = answersByQuestionId?.[question.id] || '';
    const selectedChoice = Array.isArray(question?.choices)
      ? question.choices.find((choice) => choice.id === selectedChoiceId)
      : null;
    const correctChoice = Array.isArray(question?.choices)
      ? question.choices.find(
          (choice) => choice.id === question.correctChoiceId
        )
      : null;

    const isCorrect = Boolean(
      selectedChoiceId && selectedChoiceId === question.correctChoiceId
    );

    const bucket = levelCounts.get(questionLevel);
    if (bucket) {
      bucket.total += 1;
      if (isCorrect) {
        bucket.correct += 1;
      }
    }

    return {
      questionId: String(question.id || ''),
      wordId: String(question.wordId || ''),
      word: String(question.word || ''),
      level: questionLevel,
      questionType:
        question.questionType === PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
          ? PLACEMENT_QUESTION_FORMATS.SENTENCE_COMPLETION
          : PLACEMENT_QUESTION_FORMATS.DEFINITION,
      selectedAnswer: selectedChoice ? String(selectedChoice.text || '') : '',
      correctAnswer: correctChoice
        ? String(correctChoice.text || '')
        : String(question.word || ''),
      isCorrect,
    };
  });

  const totalQuestions = answers.length;
  const correctCount = answers.filter((item) => item.isCorrect).length;
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const scorePercentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const rawBreakdown = CEFR_LEVELS.map((level) => {
    const counts = levelCounts.get(level) || { level, correct: 0, total: 0 };
    return {
      level,
      correct: counts.correct,
      total: counts.total,
      incorrect: Math.max(0, counts.total - counts.correct),
      percentage:
        counts.total > 0
          ? Math.round((counts.correct / counts.total) * 100)
          : 0,
    };
  });

  const estimation = estimateCefrLevel({
    levelBreakdown: rawBreakdown,
    correctCount,
    totalQuestions,
  });

  const timestamp = Date.now();
  const resolvedId =
    typeof attemptId === 'string' && attemptId.trim()
      ? attemptId.trim()
      : `placement-${timestamp}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id: resolvedId,
    completedAt:
      typeof completedAt === 'string' && completedAt.trim()
        ? completedAt.trim()
        : new Date(timestamp).toISOString(),
    estimatedLevel: estimation.estimatedLevel,
    hasInconsistentLowerLevels: estimation.hasInconsistentLowerLevels,
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    levelBreakdown: estimation.levelBreakdown,
    answers,
  };
}
