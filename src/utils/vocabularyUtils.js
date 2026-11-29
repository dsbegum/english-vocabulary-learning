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
