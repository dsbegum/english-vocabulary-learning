import { vocabulary as defaultVocabulary } from '../data/vocabulary.js';

export const DAILY_EXAM_PART1_SECONDS = 5 * 60;
export const DAILY_EXAM_PART2_SECONDS = 2 * 60;

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function shuffleArray(items = []) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function blankWordInSentence(sentence, word) {
  const rawSentence = String(sentence || '').trim();
  const rawWord = String(word || '').trim();

  if (!rawSentence || !rawWord) {
    return null;
  }

  const exactRegex = new RegExp(`\\b${escapeRegExp(rawWord)}\\b`, 'gi');
  if (exactRegex.test(rawSentence)) {
    const blanked = rawSentence.replace(
      new RegExp(`\\b${escapeRegExp(rawWord)}\\b`, 'gi'),
      '__________'
    );
    if (blanked !== rawSentence) {
      return blanked;
    }
  }

  if (rawWord.length >= 4) {
    const stem = rawWord.slice(0, Math.max(4, rawWord.length - 2));
    const stemRegex = new RegExp(`\\b${escapeRegExp(stem)}[a-z]*\\b`, 'i');
    if (stemRegex.test(rawSentence)) {
      const blanked = rawSentence.replace(stemRegex, '__________');
      if (blanked !== rawSentence) {
        return blanked;
      }
    }
  }

  return null;
}

function buildMcqDistractors(target, primaryPool, fallbackPool = []) {
  const targetWordLower = String(target.word || '').trim().toLowerCase();
  const targetDefLower = String(target.definition || '').trim().toLowerCase();
  const usedWords = new Set([targetWordLower]);
  const usedDefinitions = new Set(targetDefLower ? [targetDefLower] : []);
  const distractors = [];

  const combinedCandidates = [...primaryPool, ...fallbackPool];

  for (const candidate of shuffleArray(combinedCandidates)) {
    if (!candidate || candidate.id === target.id) {
      continue;
    }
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

export function buildPart1McqQuestions({
  targetEntries = [],
  distractorPool = defaultVocabulary,
  previousQuestionTypesByWordId = null,
  preferAlternateTypes = false,
} = {}) {
  if (!Array.isArray(targetEntries) || targetEntries.length === 0) {
    return [];
  }

  const orderedTargets = shuffleArray(targetEntries);
  const questions = [];

  orderedTargets.forEach((target, index) => {
    if (!target || !target.id || !target.word || !target.definition) {
      return;
    }

    const distractors = buildMcqDistractors(target, targetEntries, distractorPool);
    if (distractors.length < 3) {
      return;
    }

    const blankedSentence = blankWordInSentence(target.example, target.word);
    const prevType = previousQuestionTypesByWordId?.[target.id] || null;

    let questionType = 'one-word-substitution';
    if (preferAlternateTypes && prevType) {
      if (prevType === 'one-word-substitution' && blankedSentence) {
        questionType = 'fill-in-the-blank';
      } else {
        questionType = 'one-word-substitution';
      }
    } else if (blankedSentence && index % 2 === 1) {
      questionType = 'fill-in-the-blank';
    }

    const prompt =
      questionType === 'fill-in-the-blank' && blankedSentence
        ? blankedSentence
        : String(target.definition || '').trim();

    const correctChoiceId = `choice-${target.id}`;
    const choices = shuffleArray([
      {
        id: correctChoiceId,
        wordId: target.id,
        text: String(target.word).trim(),
      },
      ...distractors,
    ]);

    questions.push({
      id: `exam-${target.id}-${questionType}`,
      wordId: target.id,
      word: String(target.word).trim(),
      partOfSpeech: target.partOfSpeech || '',
      level: target.level || '',
      questionType,
      prompt,
      definition: String(target.definition || '').trim(),
      banglaMeaning: String(target.banglaMeaning || '').trim(),
      example: String(target.example || '').trim(),
      correctChoiceId,
      choices,
    });
  });

  // Ensure both question types appear when at least 2 words support fill-in-the-blank
  if (questions.length >= 2 && !preferAlternateTypes) {
    const hasSub = questions.some((q) => q.questionType === 'one-word-substitution');
    const hasBlank = questions.some((q) => q.questionType === 'fill-in-the-blank');
    if (!hasBlank) {
      for (let i = 0; i < questions.length; i += 1) {
        const blanked = blankWordInSentence(questions[i].example, questions[i].word);
        if (blanked) {
          questions[i] = {
            ...questions[i],
            id: `exam-${questions[i].wordId}-fill-in-the-blank`,
            questionType: 'fill-in-the-blank',
            prompt: blanked,
          };
          break;
        }
      }
    } else if (!hasSub && questions.length > 0) {
      questions[0] = {
        ...questions[0],
        id: `exam-${questions[0].wordId}-one-word-substitution`,
        questionType: 'one-word-substitution',
        prompt: questions[0].definition,
      };
    }
  }

  return questions;
}

export function buildPart2Matching({ targetEntries = [] } = {}) {
  if (!Array.isArray(targetEntries) || targetEntries.length === 0) {
    return {
      matchingLeft: [],
      matchingRight: [],
      wordDetails: [],
    };
  }

  const validEntries = targetEntries.filter(
    (entry) => entry && entry.id && entry.word && entry.definition
  );

  const matchingLeft = validEntries.map((entry) => ({
    wordId: entry.id,
    word: String(entry.word).trim(),
    partOfSpeech: entry.partOfSpeech || '',
    level: entry.level || '',
  }));

  const matchingRight = shuffleArray(
    validEntries.map((entry) => ({
      optionId: `match-opt-${entry.id}`,
      correctWordId: entry.id,
      definition: String(entry.definition).trim(),
    }))
  );

  const wordDetails = validEntries.map((entry) => ({
    wordId: entry.id,
    word: String(entry.word).trim(),
    partOfSpeech: entry.partOfSpeech || '',
    level: entry.level || '',
    definition: String(entry.definition || '').trim(),
    banglaMeaning: String(entry.banglaMeaning || '').trim(),
    example: String(entry.example || '').trim(),
  }));

  return {
    matchingLeft,
    matchingRight,
    wordDetails,
  };
}

export function buildTwoPartExam({
  targetEntries = [],
  distractorPool = defaultVocabulary,
  previousAttempt = null,
} = {}) {
  const previousQuestionTypesByWordId = {};
  if (previousAttempt && Array.isArray(previousAttempt.answers)) {
    for (const ans of previousAttempt.answers) {
      if (ans?.wordId && ans?.questionType) {
        previousQuestionTypesByWordId[ans.wordId] = ans.questionType;
      } else if (ans?.word && ans?.questionType) {
        const matched = targetEntries.find(
          (entry) => entry.word.toLowerCase() === ans.word.toLowerCase()
        );
        if (matched) {
          previousQuestionTypesByWordId[matched.id] = ans.questionType;
        }
      }
    }
  }

  const preferAlternateTypes = Object.keys(previousQuestionTypesByWordId).length > 0;
  const questions = buildPart1McqQuestions({
    targetEntries,
    distractorPool,
    previousQuestionTypesByWordId,
    preferAlternateTypes,
  });

  const { matchingLeft, matchingRight, wordDetails } = buildPart2Matching({
    targetEntries,
  });

  return {
    questions,
    matchingLeft,
    matchingRight,
    wordDetails,
  };
}

export function pickArchiveExamWords(
  archivedEntries = [],
  count = 5,
  previousWordIds = []
) {
  if (!Array.isArray(archivedEntries) || archivedEntries.length === 0) {
    return [];
  }

  const targetCount = Math.min(count, archivedEntries.length);
  if (archivedEntries.length <= targetCount) {
    return shuffleArray(archivedEntries);
  }

  const prevSet = new Set(previousWordIds || []);
  const freshEntries = shuffleArray(
    archivedEntries.filter((entry) => !prevSet.has(entry.id))
  );
  const olderEntries = shuffleArray(
    archivedEntries.filter((entry) => prevSet.has(entry.id))
  );

  return [...freshEntries, ...olderEntries].slice(0, targetCount);
}

export function evaluateTwoPartExam({
  questions = [],
  submittedChoices = {},
  matchingLeft = [],
  matchingRight = [],
  matchesByWordId = {},
  wordDetails = [],
} = {}) {
  const answers = questions.map((question) => {
    const chosenId = submittedChoices[question.id] || '';
    const selectedChoice = question.choices.find(
      (choice) => choice.id === chosenId
    );
    const correctChoice = question.choices.find(
      (choice) => choice.id === question.correctChoiceId
    );
    const isCorrect = chosenId === question.correctChoiceId;

    return {
      questionId: question.id,
      wordId: question.wordId || '',
      word: question.word,
      level: question.level || '',
      questionType: question.questionType || 'one-word-substitution',
      prompt: question.prompt || '',
      selectedAnswer: selectedChoice ? selectedChoice.text : '',
      correctAnswer: correctChoice ? correctChoice.text : question.word,
      definition: question.definition || '',
      banglaMeaning: question.banglaMeaning || '',
      isCorrect,
    };
  });

  const part1Total = answers.length;
  const part1Correct = answers.filter((item) => item.isCorrect).length;
  const part1Percentage =
    part1Total > 0 ? Math.round((part1Correct / part1Total) * 100) : 0;

  const detailByWordId = new Map(
    wordDetails.map((item) => [item.wordId, item])
  );

  const matchingAnswers = matchingLeft.map((leftItem) => {
    const selectedOptionId = matchesByWordId[leftItem.wordId] || '';
    const selectedRight = matchingRight.find(
      (opt) => opt.optionId === selectedOptionId
    );
    const correctRight = matchingRight.find(
      (opt) => opt.correctWordId === leftItem.wordId
    );
    const wordDetail = detailByWordId.get(leftItem.wordId);
    const isCorrect = Boolean(
      selectedRight &&
        (selectedRight.correctWordId === leftItem.wordId ||
          (correctRight &&
            selectedRight.definition.trim() === correctRight.definition.trim()))
    );

    return {
      wordId: leftItem.wordId,
      word: leftItem.word,
      partOfSpeech: leftItem.partOfSpeech || '',
      level: leftItem.level || '',
      selectedDefinition: selectedRight ? selectedRight.definition : '',
      selectedBanglaMeaning: '',
      correctDefinition: correctRight
        ? correctRight.definition
        : wordDetail?.definition || '',
      correctBanglaMeaning:
        wordDetail?.banglaMeaning || correctRight?.banglaMeaning || '',
      isCorrect,
    };
  });

  const part2Total = matchingAnswers.length;
  const part2Correct = matchingAnswers.filter((item) => item.isCorrect).length;
  const part2Percentage =
    part2Total > 0 ? Math.round((part2Correct / part2Total) * 100) : 0;

  const totalQuestions = part1Total + part2Total;
  const correctCount = part1Correct + part2Correct;
  const incorrectCount = totalQuestions - correctCount;
  const scorePercentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const revisionMap = new Map();

  for (const ans of answers) {
    if (!ans.isCorrect) {
      const detail = detailByWordId.get(ans.wordId);
      revisionMap.set(ans.wordId || ans.word, {
        wordId: ans.wordId || '',
        word: ans.word,
        level: ans.level || detail?.level || '',
        definition: ans.definition || detail?.definition || '',
        banglaMeaning: ans.banglaMeaning || detail?.banglaMeaning || '',
      });
    }
  }

  for (const match of matchingAnswers) {
    if (!match.isCorrect) {
      const detail = detailByWordId.get(match.wordId);
      revisionMap.set(match.wordId || match.word, {
        wordId: match.wordId || '',
        word: match.word,
        level: match.level || detail?.level || '',
        definition: match.correctDefinition || detail?.definition || '',
        banglaMeaning: match.correctBanglaMeaning || detail?.banglaMeaning || '',
      });
    }
  }

  return {
    part1Correct,
    part1Total,
    part1Percentage,
    part2Correct,
    part2Total,
    part2Percentage,
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    answers,
    matchingAnswers,
    wordsNeedingRevision: [...revisionMap.values()],
  };
}

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
