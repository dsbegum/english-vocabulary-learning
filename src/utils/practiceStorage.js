const PRACTICE_STORAGE_KEY = 'english_vocab_practice_progress_v1';
const EXAM_HISTORY_STORAGE_KEY = 'english_vocab_exam_history_v1';
const ARCHIVE_EXAM_HISTORY_STORAGE_KEY = 'english_vocab_archive_exam_history_v1';
const ACTIVE_EXAM_STORAGE_KEY = 'english_vocab_active_exam_v1';
const PLACEMENT_RESULTS_STORAGE_KEY = 'english_vocab_placement_results_v1';
const ACTIVE_PLACEMENT_VIEW_STORAGE_KEY = 'english_vocab_active_placement_view_v1';
const TAB_STATE_STORAGE_KEY = 'english_vocab_tab_state_v1';
const FIRESTORE_MIGRATION_STORAGE_KEY = 'english_vocab_firestore_migrated_v1';
const PLACEMENT_INVITATION_STORAGE_KEY = 'english_vocab_placement_invitation_v1';

const VALID_WORD_STATUSES = new Set(['learned', 'difficult', 'mastered']);
const VALID_SESSION_STATUSES = new Set(['in_progress', 'completed']);
const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export function getScopedStorageKey(baseKey, uid = null) {
  const normalizedUid = typeof uid === 'string' ? uid.trim() : '';
  return normalizedUid ? `${baseKey}::user::${normalizedUid}` : baseKey;
}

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

function sanitizePracticeSession(session) {
  if (!session || typeof session !== 'object' || Array.isArray(session)) {
    return null;
  }

  const id = typeof session.id === 'string' ? session.id.trim() : '';
  const level =
    typeof session.level === 'string' ? session.level.trim().toUpperCase() : '';
  const wordIds = sanitizeIdList(session.wordIds);
  const status =
    typeof session.status === 'string' ? session.status.trim().toLowerCase() : '';

  if (!id || !level || wordIds.length === 0 || !VALID_SESSION_STATUSES.has(status)) {
    return null;
  }

  const rawIndex = Number(session.currentIndex);
  const currentIndex =
    Number.isInteger(rawIndex) && rawIndex >= 0
      ? Math.min(rawIndex, wordIds.length - 1)
      : 0;

  const createdAt =
    typeof session.createdAt === 'string' && session.createdAt.trim()
      ? session.createdAt.trim()
      : new Date().toISOString();
  const updatedAt =
    typeof session.updatedAt === 'string' && session.updatedAt.trim()
      ? session.updatedAt.trim()
      : createdAt;
  const completedAt =
    status === 'completed' &&
    typeof session.completedAt === 'string' &&
    session.completedAt.trim()
      ? session.completedAt.trim()
      : null;

  return {
    id,
    level,
    wordIds,
    currentIndex,
    status,
    isPartial: Boolean(session.isPartial) || wordIds.length < 5,
    examSubmitted: Boolean(session.examSubmitted),
    examAttemptIds: sanitizeIdList(session.examAttemptIds),
    createdAt,
    updatedAt,
    completedAt,
  };
}

function sanitizePracticeSessions(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const seenIds = new Set();
  const sessions = [];

  for (const item of value) {
    const sanitized = sanitizePracticeSession(item);
    if (!sanitized || seenIds.has(sanitized.id)) {
      continue;
    }
    seenIds.add(sanitized.id);
    sessions.push(sanitized);
  }

  return sessions;
}

export function createPracticeSessionId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `session-${crypto.randomUUID()}`;
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getAllAssignedWordIds({
  assignedWordIds = [],
  learnedWordIds = [],
  practiceSessions = [],
} = {}) {
  const sessionWordIds = Array.isArray(practiceSessions)
    ? practiceSessions.flatMap((session) =>
        Array.isArray(session?.wordIds) ? session.wordIds : []
      )
    : [];

  return sanitizeIdList([
    ...(assignedWordIds || []),
    ...(learnedWordIds || []),
    ...sessionWordIds,
  ]);
}

export function loadPracticeProgress(uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      assignedWordIds: [],
      learnedWordIds: [],
      wordStatuses: {},
      practiceSessions: [],
    };
  }

  try {
    const storageKey = getScopedStorageKey(PRACTICE_STORAGE_KEY, uid);
    const raw = window.localStorage.getItem(storageKey);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return {
        assignedWordIds: [],
        learnedWordIds: [],
        wordStatuses: {},
        practiceSessions: [],
      };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        assignedWordIds: [],
        learnedWordIds: [],
        wordStatuses: {},
        practiceSessions: [],
      };
    }

    return {
      assignedWordIds: sanitizeIdList(parsed.assignedWordIds),
      learnedWordIds: sanitizeIdList(parsed.learnedWordIds),
      wordStatuses: sanitizeWordStatuses(parsed.wordStatuses),
      practiceSessions: sanitizePracticeSessions(parsed.practiceSessions),
    };
  } catch {
    return {
      assignedWordIds: [],
      learnedWordIds: [],
      wordStatuses: {},
      practiceSessions: [],
    };
  }
}

export function savePracticeProgress(
  {
    assignedWordIds,
    learnedWordIds,
    wordStatuses = {},
    practiceSessions = [],
  },
  uid = null
) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(PRACTICE_STORAGE_KEY, uid);
    const payload = {
      assignedWordIds: sanitizeIdList(assignedWordIds),
      learnedWordIds: sanitizeIdList(learnedWordIds),
      wordStatuses: sanitizeWordStatuses(wordStatuses),
      practiceSessions: sanitizePracticeSessions(practiceSessions),
    };
    window.localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}

export function loadTabNavigationState() {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { page: '', level: null, uid: null };
  }

  try {
    const raw = window.sessionStorage.getItem(TAB_STATE_STORAGE_KEY);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return { page: '', level: null, uid: null };
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { page: '', level: null, uid: null };
    }

    return {
      page: typeof parsed.page === 'string' ? parsed.page.trim() : '',
      level:
        typeof parsed.level === 'string' && parsed.level.trim()
          ? parsed.level.trim().toUpperCase()
          : null,
      uid:
        typeof parsed.uid === 'string' && parsed.uid.trim()
          ? parsed.uid.trim()
          : null,
    };
  } catch {
    return { page: '', level: null, uid: null };
  }
}

export function saveTabNavigationState({ page, level, uid }) {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return;
  }

  try {
    window.sessionStorage.setItem(
      TAB_STATE_STORAGE_KEY,
      JSON.stringify({
        page: typeof page === 'string' ? page : '',
        level: typeof level === 'string' && level ? level : null,
        uid: typeof uid === 'string' && uid ? uid : null,
      })
    );
  } catch {
    // Ignore storage errors safely.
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
    wordId: typeof answer.wordId === 'string' ? answer.wordId.trim() : '',
    word,
    level: typeof answer.level === 'string' ? answer.level.trim() : '',
    questionType:
      answer.questionType === 'fill-in-the-blank'
        ? 'fill-in-the-blank'
        : 'one-word-substitution',
    prompt: typeof answer.prompt === 'string' ? answer.prompt : '',
    selectedAnswer:
      typeof answer.selectedAnswer === 'string' ? answer.selectedAnswer : '',
    correctAnswer:
      typeof answer.correctAnswer === 'string' ? answer.correctAnswer : '',
    definition: typeof answer.definition === 'string' ? answer.definition : '',
    banglaMeaning:
      typeof answer.banglaMeaning === 'string' ? answer.banglaMeaning : '',
    isCorrect: Boolean(answer.isCorrect),
  };
}

function sanitizeMatchingAnswer(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }

  const word = typeof item.word === 'string' ? item.word.trim() : '';
  if (!word) {
    return null;
  }

  return {
    wordId: typeof item.wordId === 'string' ? item.wordId.trim() : '',
    word,
    partOfSpeech:
      typeof item.partOfSpeech === 'string' ? item.partOfSpeech.trim() : '',
    level: typeof item.level === 'string' ? item.level.trim() : '',
    selectedDefinition:
      typeof item.selectedDefinition === 'string' ? item.selectedDefinition : '',
    selectedBanglaMeaning:
      typeof item.selectedBanglaMeaning === 'string'
        ? item.selectedBanglaMeaning
        : '',
    correctDefinition:
      typeof item.correctDefinition === 'string' ? item.correctDefinition : '',
    correctBanglaMeaning:
      typeof item.correctBanglaMeaning === 'string'
        ? item.correctBanglaMeaning
        : '',
    isCorrect: Boolean(item.isCorrect),
  };
}

function sanitizeRevisionWord(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }
  const word = typeof item.word === 'string' ? item.word.trim() : '';
  if (!word) {
    return null;
  }
  return {
    wordId: typeof item.wordId === 'string' ? item.wordId.trim() : '',
    word,
    level: typeof item.level === 'string' ? item.level.trim() : '',
    definition: typeof item.definition === 'string' ? item.definition : '',
    banglaMeaning:
      typeof item.banglaMeaning === 'string' ? item.banglaMeaning : '',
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
  const matchingAnswers = Array.isArray(attempt.matchingAnswers)
    ? attempt.matchingAnswers.map(sanitizeMatchingAnswer).filter(Boolean)
    : [];
  const wordsNeedingRevision = Array.isArray(attempt.wordsNeedingRevision)
    ? attempt.wordsNeedingRevision.map(sanitizeRevisionWord).filter(Boolean)
    : [];

  const rawAttemptNumber = Number(attempt.attemptNumber);
  const attemptNumber =
    Number.isInteger(rawAttemptNumber) && rawAttemptNumber >= 1
      ? rawAttemptNumber
      : null;

  const examType =
    attempt.examType === 'archive'
      ? 'archive'
      : attempt.examType === 'daily'
        ? 'daily'
        : null;

  const sanitized = {
    id,
    examId:
      typeof attempt.examId === 'string' && attempt.examId.trim()
        ? attempt.examId.trim()
        : id,
    ...(examType ? { examType } : {}),
    ...(attemptNumber ? { attemptNumber } : {}),
    practiceSessionId:
      typeof attempt.practiceSessionId === 'string' &&
      attempt.practiceSessionId.trim()
        ? attempt.practiceSessionId.trim()
        : null,
    wordIds: sanitizeIdList(attempt.wordIds),
    level,
    completedAt,
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    part1TimedOut: Boolean(attempt.part1TimedOut),
    part2TimedOut: Boolean(attempt.part2TimedOut),
    answers,
    matchingAnswers,
    wordsNeedingRevision,
  };

  if (
    Number.isFinite(Number(attempt.part1Total)) &&
    Number(attempt.part1Total) >= 0 &&
    Number.isFinite(Number(attempt.part2Total)) &&
    Number(attempt.part2Total) >= 0
  ) {
    sanitized.part1Correct = Number(attempt.part1Correct) || 0;
    sanitized.part1Total = Number(attempt.part1Total) || 0;
    sanitized.part1Percentage = Number(attempt.part1Percentage) || 0;
    sanitized.part2Correct = Number(attempt.part2Correct) || 0;
    sanitized.part2Total = Number(attempt.part2Total) || 0;
    sanitized.part2Percentage = Number(attempt.part2Percentage) || 0;
  }

  return sanitized;
}

function loadAttemptListByKey(baseKey, uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const storageKey = getScopedStorageKey(baseKey, uid);
    const raw = window.localStorage.getItem(storageKey);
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

function saveAttemptListByKey(baseKey, attempts, uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(baseKey, uid);
    const list = Array.isArray(attempts)
      ? attempts.map(sanitizeExamAttempt).filter(Boolean)
      : [];
    window.localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}

export function loadExamHistory(uid = null) {
  return loadAttemptListByKey(EXAM_HISTORY_STORAGE_KEY, uid);
}

export function saveExamHistory(attempts, uid = null) {
  saveAttemptListByKey(EXAM_HISTORY_STORAGE_KEY, attempts, uid);
}

export function loadArchiveExamHistory(uid = null) {
  return loadAttemptListByKey(ARCHIVE_EXAM_HISTORY_STORAGE_KEY, uid);
}

export function saveArchiveExamHistory(attempts, uid = null) {
  saveAttemptListByKey(ARCHIVE_EXAM_HISTORY_STORAGE_KEY, attempts, uid);
}

export function hasFirestoreMigrationCompleted(uid) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    typeof uid !== 'string' ||
    !uid.trim()
  ) {
    return false;
  }
  try {
    const key = getScopedStorageKey(FIRESTORE_MIGRATION_STORAGE_KEY, uid);
    return Boolean(window.localStorage.getItem(key));
  } catch {
    return false;
  }
}

export function markFirestoreMigrationCompleted(uid) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    typeof uid !== 'string' ||
    !uid.trim()
  ) {
    return;
  }
  try {
    const key = getScopedStorageKey(FIRESTORE_MIGRATION_STORAGE_KEY, uid);
    window.localStorage.setItem(
      key,
      JSON.stringify({ migratedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage errors safely.
  }
}

function sanitizeActiveExamQuestion(question) {
  if (!question || typeof question !== 'object' || Array.isArray(question)) {
    return null;
  }
  const id = typeof question.id === 'string' ? question.id.trim() : '';
  const word = typeof question.word === 'string' ? question.word.trim() : '';
  const level = typeof question.level === 'string' ? question.level.trim() : '';
  const correctChoiceId =
    typeof question.correctChoiceId === 'string'
      ? question.correctChoiceId.trim()
      : '';
  const choices = Array.isArray(question.choices)
    ? question.choices
        .map((c) =>
          c && typeof c === 'object' && typeof c.id === 'string' && typeof c.text === 'string'
            ? {
                id: c.id,
                wordId: typeof c.wordId === 'string' ? c.wordId : '',
                text: c.text,
              }
            : null
        )
        .filter(Boolean)
    : [];

  if (!id || !word || !correctChoiceId || choices.length < 2) {
    return null;
  }

  return {
    id,
    wordId: typeof question.wordId === 'string' ? question.wordId.trim() : '',
    word,
    partOfSpeech:
      typeof question.partOfSpeech === 'string' ? question.partOfSpeech.trim() : '',
    level,
    questionType:
      question.questionType === 'fill-in-the-blank'
        ? 'fill-in-the-blank'
        : 'one-word-substitution',
    prompt: typeof question.prompt === 'string' ? question.prompt : '',
    definition: typeof question.definition === 'string' ? question.definition : '',
    banglaMeaning:
      typeof question.banglaMeaning === 'string' ? question.banglaMeaning : '',
    example: typeof question.example === 'string' ? question.example : '',
    correctChoiceId,
    choices,
  };
}

function sanitizeMatchingLeftItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }
  const wordId = typeof item.wordId === 'string' ? item.wordId.trim() : '';
  const word = typeof item.word === 'string' ? item.word.trim() : '';
  if (!wordId || !word) {
    return null;
  }
  return {
    wordId,
    word,
    partOfSpeech:
      typeof item.partOfSpeech === 'string' ? item.partOfSpeech.trim() : '',
    level: typeof item.level === 'string' ? item.level.trim() : '',
  };
}

function sanitizeMatchingRightItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }
  const optionId = typeof item.optionId === 'string' ? item.optionId.trim() : '';
  const correctWordId =
    typeof item.correctWordId === 'string' ? item.correctWordId.trim() : '';
  const definition =
    typeof item.definition === 'string' ? item.definition.trim() : '';
  if (!optionId || !correctWordId || !definition) {
    return null;
  }
  return {
    optionId,
    correctWordId,
    definition,
    banglaMeaning:
      typeof item.banglaMeaning === 'string' ? item.banglaMeaning.trim() : '',
  };
}

export function loadActiveExamProgress(uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  try {
    const storageKey = getScopedStorageKey(ACTIVE_EXAM_STORAGE_KEY, uid);
    const raw = window.localStorage.getItem(storageKey);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const level =
      typeof parsed.level === 'string' ? parsed.level.trim().toUpperCase() : '';
    const questions = Array.isArray(parsed.questions)
      ? parsed.questions.map(sanitizeActiveExamQuestion).filter(Boolean)
      : [];

    if (!level || questions.length === 0) {
      return null;
    }

    const rawIndex = Number(parsed.currentIndex);
    const currentIndex =
      Number.isInteger(rawIndex) && rawIndex >= 0
        ? Math.min(rawIndex, questions.length - 1)
        : 0;

    const submittedAnswers = {};
    if (
      parsed.submittedAnswers &&
      typeof parsed.submittedAnswers === 'object' &&
      !Array.isArray(parsed.submittedAnswers)
    ) {
      for (const [k, v] of Object.entries(parsed.submittedAnswers)) {
        if (typeof v === 'boolean') {
          submittedAnswers[k] = v;
        }
      }
    }

    const submittedChoices = {};
    if (
      parsed.submittedChoices &&
      typeof parsed.submittedChoices === 'object' &&
      !Array.isArray(parsed.submittedChoices)
    ) {
      for (const [k, v] of Object.entries(parsed.submittedChoices)) {
        if (typeof v === 'string') {
          submittedChoices[k] = v;
        }
      }
    }

    const matchingLeft = Array.isArray(parsed.matchingLeft)
      ? parsed.matchingLeft.map(sanitizeMatchingLeftItem).filter(Boolean)
      : [];
    const matchingRight = Array.isArray(parsed.matchingRight)
      ? parsed.matchingRight.map(sanitizeMatchingRightItem).filter(Boolean)
      : [];

    const matchesByWordId = {};
    if (
      parsed.matchesByWordId &&
      typeof parsed.matchesByWordId === 'object' &&
      !Array.isArray(parsed.matchesByWordId)
    ) {
      for (const [k, v] of Object.entries(parsed.matchesByWordId)) {
        if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
          matchesByWordId[k] = v.trim();
        }
      }
    }

    const phase = parsed.phase === 'part2' ? 'part2' : 'part1';
    const part1EndsAt =
      Number.isFinite(Number(parsed.part1EndsAt)) && Number(parsed.part1EndsAt) > 0
        ? Number(parsed.part1EndsAt)
        : null;
    const part2EndsAt =
      Number.isFinite(Number(parsed.part2EndsAt)) && Number(parsed.part2EndsAt) > 0
        ? Number(parsed.part2EndsAt)
        : null;

    return {
      practiceSessionId:
        typeof parsed.practiceSessionId === 'string' &&
        parsed.practiceSessionId.trim()
          ? parsed.practiceSessionId.trim()
          : null,
      level,
      phase,
      questions,
      currentIndex,
      selectedChoiceId:
        typeof parsed.selectedChoiceId === 'string' &&
        parsed.selectedChoiceId.trim()
          ? parsed.selectedChoiceId.trim()
          : null,
      isSubmitted: Boolean(parsed.isSubmitted),
      submittedAnswers,
      submittedChoices,
      matchingLeft,
      matchingRight,
      matchesByWordId,
      part1EndsAt,
      part2EndsAt,
      part1TimedOut: Boolean(parsed.part1TimedOut),
    };
  } catch {
    return null;
  }
}

export function saveActiveExamProgress(state, uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(ACTIVE_EXAM_STORAGE_KEY, uid);
    if (
      !state ||
      !state.level ||
      !Array.isArray(state.questions) ||
      state.questions.length === 0
    ) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage errors safely.
  }
}

export function clearActiveExamProgress(uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(ACTIVE_EXAM_STORAGE_KEY, uid);
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage errors safely.
  }
}

function sanitizePlacementBreakdownItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }
  const level =
    typeof item.level === 'string' ? item.level.trim().toUpperCase() : '';
  if (!VALID_CEFR_LEVELS.has(level)) {
    return null;
  }
  const total = Math.max(0, Math.round(Number(item.total) || 0));
  const correct = Math.min(total, Math.max(0, Math.round(Number(item.correct) || 0)));
  const incorrect = Math.max(0, total - correct);
  const percentage =
    total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    level,
    correct,
    total,
    incorrect,
    percentage,
  };
}

function sanitizePlacementAnswer(answer) {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return null;
  }
  const word = typeof answer.word === 'string' ? answer.word.trim() : '';
  const level =
    typeof answer.level === 'string' ? answer.level.trim().toUpperCase() : '';
  if (!word || !VALID_CEFR_LEVELS.has(level)) {
    return null;
  }
  return {
    questionId:
      typeof answer.questionId === 'string' && answer.questionId.trim()
        ? answer.questionId.trim()
        : `placement-${word.toLowerCase()}`,
    wordId: typeof answer.wordId === 'string' ? answer.wordId.trim() : '',
    word,
    level,
    questionType:
      answer.questionType === 'sentence-completion'
        ? 'sentence-completion'
        : 'definition',
    selectedAnswer:
      typeof answer.selectedAnswer === 'string' ? answer.selectedAnswer : '',
    correctAnswer:
      typeof answer.correctAnswer === 'string' ? answer.correctAnswer : word,
    isCorrect: Boolean(answer.isCorrect),
  };
}

export function sanitizePlacementResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    return null;
  }

  const id = typeof result.id === 'string' ? result.id.trim() : '';
  const completedAt =
    typeof result.completedAt === 'string' ? result.completedAt.trim() : '';
  const estimatedLevel =
    typeof result.estimatedLevel === 'string'
      ? result.estimatedLevel.trim().toUpperCase()
      : '';

  if (!id || !completedAt || !VALID_CEFR_LEVELS.has(estimatedLevel)) {
    return null;
  }

  const totalQuestions = Number(result.totalQuestions);
  const correctCount = Number(result.correctCount);
  const incorrectCount = Number(result.incorrectCount);
  const scorePercentage = Number(result.scorePercentage);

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

  const levelBreakdown = Array.isArray(result.levelBreakdown)
    ? result.levelBreakdown.map(sanitizePlacementBreakdownItem).filter(Boolean)
    : [];
  const answers = Array.isArray(result.answers)
    ? result.answers.map(sanitizePlacementAnswer).filter(Boolean)
    : [];

  const rawAttemptNumber = Number(result.attemptNumber);
  const attemptNumber =
    Number.isInteger(rawAttemptNumber) && rawAttemptNumber >= 1
      ? rawAttemptNumber
      : null;

  return {
    id,
    ...(attemptNumber ? { attemptNumber } : {}),
    completedAt,
    estimatedLevel,
    hasInconsistentLowerLevels: Boolean(result.hasInconsistentLowerLevels),
    correctCount: Math.min(totalQuestions, Math.round(correctCount)),
    incorrectCount: Math.max(0, Math.round(incorrectCount)),
    totalQuestions: Math.round(totalQuestions),
    scorePercentage: Math.min(100, Math.max(0, Math.round(scorePercentage))),
    levelBreakdown,
    answers,
  };
}

export function loadPlacementResults(uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const storageKey = getScopedStorageKey(PLACEMENT_RESULTS_STORAGE_KEY, uid);
    const raw = window.localStorage.getItem(storageKey);
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seenIds = new Set();
    const validResults = [];

    for (const item of parsed) {
      const sanitized = sanitizePlacementResult(item);
      if (!sanitized || seenIds.has(sanitized.id)) {
        continue;
      }
      seenIds.add(sanitized.id);
      validResults.push(sanitized);
    }

    return validResults.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch {
    return [];
  }
}

export function savePlacementResults(results, uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(PLACEMENT_RESULTS_STORAGE_KEY, uid);
    const seenIds = new Set();
    const list = [];
    if (Array.isArray(results)) {
      for (const item of results) {
        const sanitized = sanitizePlacementResult(item);
        if (!sanitized || seenIds.has(sanitized.id)) {
          continue;
        }
        seenIds.add(sanitized.id);
        list.push(sanitized);
      }
    }
    list.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    window.localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    // Ignore storage errors safely.
  }
}

export function loadActivePlacementViewId(uid = null) {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return null;
  }
  try {
    const key = getScopedStorageKey(ACTIVE_PLACEMENT_VIEW_STORAGE_KEY, uid);
    const raw = window.sessionStorage.getItem(key);
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveActivePlacementViewId(resultId, uid = null) {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return;
  }
  try {
    const key = getScopedStorageKey(ACTIVE_PLACEMENT_VIEW_STORAGE_KEY, uid);
    if (typeof resultId === 'string' && resultId.trim()) {
      window.sessionStorage.setItem(key, resultId.trim());
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors safely.
  }
}

export function loadPlacementInvitationFallback(uid = null) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    typeof uid !== 'string' ||
    !uid.trim()
  ) {
    return null;
  }
  try {
    const key = getScopedStorageKey(PLACEMENT_INVITATION_STORAGE_KEY, uid);
    const raw = window.localStorage.getItem(key);
    const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (
      normalized === 'pending' ||
      normalized === 'accepted' ||
      normalized === 'skipped'
    ) {
      return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePlacementInvitationFallback(status, uid = null) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    typeof uid !== 'string' ||
    !uid.trim()
  ) {
    return;
  }
  try {
    const key = getScopedStorageKey(PLACEMENT_INVITATION_STORAGE_KEY, uid);
    if (status === 'pending' || status === 'accepted' || status === 'skipped') {
      window.localStorage.setItem(key, status);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors safely.
  }
}


