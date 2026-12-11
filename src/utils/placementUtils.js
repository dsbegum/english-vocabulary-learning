import { vocabulary as defaultVocabulary } from '../data/vocabulary.js';
import { CEFR_LEVELS } from '../data/vocabularySchema.js';
import { blankWordInSentence, shuffleArray } from './examUtils.js';

export const PLACEMENT_WORDS_PER_LEVEL = 2;

export const PLACEMENT_QUESTION_FORMATS = Object.freeze({
  DEFINITION: 'definition',
  SENTENCE_COMPLETION: 'sentence-completion',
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
