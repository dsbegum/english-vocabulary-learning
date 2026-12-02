const PRACTICE_STORAGE_KEY = 'english_vocab_practice_progress_v1';
const EXAM_HISTORY_STORAGE_KEY = 'english_vocab_exam_history_v1';

const VALID_WORD_STATUSES = new Set(['learned', 'difficult', 'mastered']);

function sanitizeIdList(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set();
  const result = [];

  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}

function sanitizeWordStatuses(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  const sanitized = {};
  for (const [rawId, rawStatus] of Object.entries(value)) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    const status =
      typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : '';
    if (!id || !VALID_WORD_STATUSES.has(status)) {
      continue;
    }
    if (status !== 'learned') {
      sanitized[id] = status;
    }
  }

  return sanitized;
}

export function loadPracticeProgress() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      assignedWordIds: [],
      learnedWordIds: [],
      wordStatuses: {},
    };
  }

  try {
    const raw = window.localStorage.getItem(PRACTICE_STORAGE_KEY);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return {
        assignedWordIds: [],
        learnedWordIds: [],
        wordStatuses: {},
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        assignedWordIds: [],
        learnedWordIds: [],
        wordStatuses: {},
      };
    }

    return {
      assignedWordIds: sanitizeIdList(parsed.assignedWordIds),
      learnedWordIds: sanitizeIdList(parsed.learnedWordIds),
      wordStatuses: sanitizeWordStatuses(parsed.wordStatuses),
    };
  } catch {
    return {
      assignedWordIds: [],
      learnedWordIds: [],
      wordStatuses: {},
    };
  }
}

export function savePracticeProgress({
  assignedWordIds,
  learnedWordIds,
  wordStatuses = {},
}) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const payload = {
      assignedWordIds: sanitizeIdList(assignedWordIds),
      learnedWordIds: sanitizeIdList(learnedWordIds),
      wordStatuses: sanitizeWordStatuses(wordStatuses),
    };
    window.localStorage.setItem(PRACTICE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}

export function mergeUniqueIds(existingIds = [], incomingIds = []) {
  return sanitizeIdList([...(existingIds || []), ...(incomingIds || [])]);
}

function sanitizeExamAnswer(answer) {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return null;
  }

  const word = typeof answer.word === 'string' ? answer.word.trim() : '';
  if (!word) {
    return null;
  }

  return {
    questionId:
      typeof answer.questionId === 'string' && answer.questionId.trim()
        ? answer.questionId.trim()
        : `q-${word.toLowerCase()}`,
    word,
    level: typeof answer.level === 'string' ? answer.level.trim() : '',
    selectedAnswer:
      typeof answer.selectedAnswer === 'string' ? answer.selectedAnswer : '',
    correctAnswer:
      typeof answer.correctAnswer === 'string' ? answer.correctAnswer : '',
    isCorrect: Boolean(answer.isCorrect),
  };
}

function sanitizeExamAttempt(attempt) {
  if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) {
    return null;
  }

  const id = typeof attempt.id === 'string' ? attempt.id.trim() : '';
  const level = typeof attempt.level === 'string' ? attempt.level.trim() : '';
  const completedAt =
    typeof attempt.completedAt === 'string' ? attempt.completedAt.trim() : '';

  if (!id || !level || !completedAt) {
    return null;
  }

  const totalQuestions = Number(attempt.totalQuestions);
  const correctCount = Number(attempt.correctCount);
  const incorrectCount = Number(attempt.incorrectCount);
  const scorePercentage = Number(attempt.scorePercentage);

  if (
    !Number.isFinite(totalQuestions) ||
    totalQuestions <= 0 ||
    !Number.isFinite(correctCount) ||
    correctCount < 0 ||
    !Number.isFinite(incorrectCount) ||
    incorrectCount < 0 ||
    !Number.isFinite(scorePercentage) ||
    scorePercentage < 0
  ) {
    return null;
  }

  const answers = Array.isArray(attempt.answers)
    ? attempt.answers.map(sanitizeExamAnswer).filter(Boolean)
    : [];

  return {
    id,
    examId:
      typeof attempt.examId === 'string' && attempt.examId.trim()
        ? attempt.examId.trim()
        : id,
    level,
    completedAt,
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    answers,
  };
}

export function loadExamHistory() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(EXAM_HISTORY_STORAGE_KEY);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seenIds = new Set();
    const validAttempts = [];

    for (const item of parsed) {
      const sanitized = sanitizeExamAttempt(item);
      if (!sanitized || seenIds.has(sanitized.id)) {
        continue;
      }
      seenIds.add(sanitized.id);
      validAttempts.push(sanitized);
    }

    return validAttempts;
  } catch {
    return [];
  }
}

export function saveExamHistory(attempts) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const list = Array.isArray(attempts)
      ? attempts.map(sanitizeExamAttempt).filter(Boolean)
      : [];
    window.localStorage.setItem(EXAM_HISTORY_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}
