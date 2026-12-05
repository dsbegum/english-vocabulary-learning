import { expressions, vocabulary } from '../data/vocabulary.js';

function normalizeLevel(level) {
  if (typeof level !== 'string') {
    return '';
  }
  return level.trim().toUpperCase();
}

export function getVocabularyByLevel(level, entries = vocabulary) {
  const targetLevel = normalizeLevel(level);
  if (!targetLevel) {
    return [];
  }
  return entries.filter((entry) => entry.level === targetLevel);
}

export function getEligiblePracticeVocabulary(
  level,
  entries = vocabulary,
  excludeIds = []
) {
  const levelEntries = getVocabularyByLevel(level, entries);
  if (!Array.isArray(excludeIds) || excludeIds.length === 0) {
    return levelEntries;
  }
  const excludedSet = new Set(excludeIds);
  return levelEntries.filter((entry) => !excludedSet.has(entry.id));
}

export function getDailyPracticeVocabulary(
  level,
  entries = vocabulary,
  limit = 5,
  excludeIds = []
) {
  return getEligiblePracticeVocabulary(level, entries, excludeIds).slice(
    0,
    limit
  );
}

export function getReviewVocabulary({
  entries = vocabulary,
  learnedIds = [],
  excludeIds = [],
  preferredLevel = '',
  limit = 5,
} = {}) {
  if (!Array.isArray(learnedIds) || learnedIds.length === 0) {
    return [];
  }

  const learnedSet = new Set(learnedIds);
  const excludedSet = new Set(excludeIds);
  const normalizedPreferred = normalizeLevel(preferredLevel);

  const eligibleEntries = entries.filter(
    (entry) => learnedSet.has(entry.id) && !excludedSet.has(entry.id)
  );

  if (!normalizedPreferred) {
    return eligibleEntries.slice(0, limit);
  }

  const sameLevel = eligibleEntries.filter(
    (entry) => entry.level === normalizedPreferred
  );
  const otherLevels = eligibleEntries.filter(
    (entry) => entry.level !== normalizedPreferred
  );

  return [...sameLevel, ...otherLevels].slice(0, limit);
}

export function getLearnedVocabulary(entries = vocabulary, learnedIds = []) {
  if (!Array.isArray(learnedIds) || learnedIds.length === 0) {
    return [];
  }
  const learnedSet = new Set(learnedIds);
  return entries.filter((entry) => learnedSet.has(entry.id));
}

function shuffleItems(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildExamQuestionsForWords(
  targetEntries = [],
  allEntries = vocabulary,
  preferredLevel = ''
) {
  if (!Array.isArray(targetEntries) || targetEntries.length === 0) {
    return [];
  }

  const normalizedTargetLevel = normalizeLevel(
    preferredLevel || targetEntries[0]?.level || ''
  );
  const sameLevelPool = normalizedTargetLevel
    ? allEntries.filter((item) => item.level === normalizedTargetLevel)
    : [];
  const otherLevelPool = normalizedTargetLevel
    ? allEntries.filter((item) => item.level !== normalizedTargetLevel)
    : allEntries;
  const orderedPool = [...sameLevelPool, ...otherLevelPool];

  const questions = [];

  for (const target of targetEntries) {
    if (!target || !target.id) {
      continue;
    }

    const correctMeaning = String(target.definition || '').trim();
    if (!correctMeaning) {
      continue;
    }

    const usedMeanings = new Set([correctMeaning.toLowerCase()]);
    const distractors = [];

    for (const candidate of orderedPool) {
      if (candidate.id === target.id) {
        continue;
      }
      const candidateMeaning = String(candidate.definition || '').trim();
      const normalizedMeaning = candidateMeaning.toLowerCase();
      if (!candidateMeaning || usedMeanings.has(normalizedMeaning)) {
        continue;
      }

      usedMeanings.add(normalizedMeaning);
      distractors.push({
        id: `choice-${candidate.id}`,
        text: candidateMeaning,
      });

      if (distractors.length === 3) {
        break;
      }
    }

    if (distractors.length < 3) {
      continue;
    }

    const correctChoiceId = `choice-${target.id}`;
    const choices = shuffleItems([
      { id: correctChoiceId, text: correctMeaning },
      ...distractors,
    ]);

    questions.push({
      id: `exam-${target.id}`,
      word: target.word,
      level: target.level,
      correctChoiceId,
      choices,
    });
  }

  return questions;
}

export function buildExamQuestions(level, entries = vocabulary, limit = 5) {
  const targetEntries = getDailyPracticeVocabulary(level, entries, limit);
  return buildExamQuestionsForWords(targetEntries, entries, level);
}

export function getExpressionsByLevel(level, entries = expressions) {
  const targetLevel = normalizeLevel(level);
  if (!targetLevel) {
    return [];
  }
  return entries.filter((entry) => entry.level === targetLevel);
}

export function findVocabularyById(id, entries = vocabulary) {
  if (typeof id !== 'string' || !id.trim()) {
    return null;
  }
  return entries.find((entry) => entry.id === id) || null;
}

export function findExpressionById(id, entries = expressions) {
  if (typeof id !== 'string' || !id.trim()) {
    return null;
  }
  return entries.find((entry) => entry.id === id) || null;
}

export function generateUniqueVocabularyId(word, level, existingEntries = vocabulary) {
  const safeLevel = normalizeLevel(level).toLowerCase() || 'custom';
  const wordSlug =
    String(word || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'word';

  const baseId = `vocab-${safeLevel}-${wordSlug}`;

  if (
    !findVocabularyById(baseId, existingEntries) &&
    !findVocabularyById(baseId, vocabulary)
  ) {
    return baseId;
  }

  let suffix = 2;
  while (
    findVocabularyById(`${baseId}-${suffix}`, existingEntries) ||
    findVocabularyById(`${baseId}-${suffix}`, vocabulary)
  ) {
    suffix += 1;
  }

  return `${baseId}-${suffix}`;
}

export function filterVocabulary({
  entries = vocabulary,
  level = 'ALL',
  searchQuery = '',
} = {}) {
  const normalizedLevel = normalizeLevel(level);
  const levelFiltered =
    !normalizedLevel || normalizedLevel === 'ALL'
      ? entries
      : getVocabularyByLevel(normalizedLevel, entries);

  const query = String(searchQuery || '').trim().toLowerCase();
  if (!query) {
    return levelFiltered;
  }

  return levelFiltered.filter((entry) => {
    const wordMatch = entry.word.toLowerCase().includes(query);
    const definitionMatch = entry.definition.toLowerCase().includes(query);
    const banglaMatch = entry.banglaMeaning.toLowerCase().includes(query);
    return wordMatch || definitionMatch || banglaMatch;
  });
}

export function filterExpressions({
  entries = expressions,
  level = 'ALL',
  searchQuery = '',
} = {}) {
  const normalizedLevel = normalizeLevel(level);
  const levelFiltered =
    !normalizedLevel || normalizedLevel === 'ALL'
      ? entries
      : getExpressionsByLevel(normalizedLevel, entries);

  const query = String(searchQuery || '').trim().toLowerCase();
  if (!query) {
    return levelFiltered;
  }

  return levelFiltered.filter((entry) => {
    const expressionMatch = entry.expression.toLowerCase().includes(query);
    const meaningMatch = entry.meaning.toLowerCase().includes(query);
    const banglaMatch = (entry.banglaMeaning || '').toLowerCase().includes(query);
    return expressionMatch || meaningMatch || banglaMatch;
  });
}

export function createVocabularyEntry(formValues, existingEntries = vocabulary) {
  const word = String(formValues.word || '').trim();
  const level = normalizeLevel(formValues.level);
  const definition = String(formValues.definition || '').trim();
  const banglaMeaning = String(formValues.banglaMeaning || '').trim();
  const example = String(formValues.example || '').trim();

  return {
    id: generateUniqueVocabularyId(word, level, existingEntries),
    word,
    level,
    partOfSpeech: 'general',
    definition,
    banglaMeaning,
    example,
    topic: 'Personal Vocabulary',
    collocations: [],
    usageNote: '',
  };
}
