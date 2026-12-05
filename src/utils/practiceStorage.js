const PRACTICE_STORAGE_KEY = 'english_vocab_practice_progress_v1';
const EXAM_HISTORY_STORAGE_KEY = 'english_vocab_exam_history_v1';
const ACTIVE_EXAM_STORAGE_KEY = 'english_vocab_active_exam_v1';
const TAB_STATE_STORAGE_KEY = 'english_vocab_tab_state_v1';

const VALID_WORD_STATUSES = new Set(['learned', 'difficult', 'mastered']);
const VALID_SESSION_STATUSES = new Set(['in_progress', 'completed']);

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
    answers,
  };
}

export function loadExamHistory(uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const storageKey = getScopedStorageKey(EXAM_HISTORY_STORAGE_KEY, uid);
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

export function saveExamHistory(attempts, uid = null) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    const storageKey = getScopedStorageKey(EXAM_HISTORY_STORAGE_KEY, uid);
    const list = Array.isArray(attempts)
      ? attempts.map(sanitizeExamAttempt).filter(Boolean)
      : [];
    window.localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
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
            ? { id: c.id, text: c.text }
            : null
        )
        .filter(Boolean)
    : [];

  if (!id || !word || !correctChoiceId || choices.length < 2) {
    return null;
  }

  return { id, word, level, correctChoiceId, choices };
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

    return {
      practiceSessionId:
        typeof parsed.practiceSessionId === 'string' &&
        parsed.practiceSessionId.trim()
          ? parsed.practiceSessionId.trim()
          : null,
      level,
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
