import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { getFirestoreErrorMessage } from './userProfile.js';
import { vocabulary as masterVocabulary } from '../data/vocabulary.js';
import {
  hasFirestoreMigrationCompleted,
  loadArchiveExamHistory,
  loadExamHistory,
  loadPlacementResults,
  loadPracticeProgress,
  markFirestoreMigrationCompleted,
  mergeUniqueIds,
} from '../utils/practiceStorage.js';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

const USERS_COLLECTION = 'users';
const LEARNED_VOCAB_SUBCOLLECTION = 'learnedVocabulary';
const PRACTICE_SESSIONS_SUBCOLLECTION = 'practiceSessions';
const EXAM_RESULTS_SUBCOLLECTION = 'examResults';
const PLACEMENT_RESULTS_SUBCOLLECTION = 'placementResults';

const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const VALID_EXAM_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'MIXED']);
const VALID_WORD_STATUSES = new Set(['learned', 'difficult', 'mastered']);
const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_BATCH_OPERATIONS = 350;

const VOCAB_BY_ID = new Map(
  masterVocabulary.map((entry) => [entry.id, entry])
);

function handleFirestoreError(error, operationType, path, fallbackMessage) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    code: error?.code || '',
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(
    getFirestoreErrorMessage(
      error,
      fallbackMessage || 'Could not sync your learning data with Cloud Firestore.'
    )
  );
}

function clampString(value, maxLength, fallback = '') {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.slice(0, maxLength);
}

function normalizeCefrLevel(level, fallback = 'A1') {
  if (typeof level !== 'string') {
    return fallback;
  }
  const normalized = level.trim().toUpperCase();
  return VALID_CEFR_LEVELS.has(normalized) ? normalized : fallback;
}

function normalizeExamLevel(level, fallback = 'A1') {
  if (typeof level !== 'string') {
    return fallback;
  }
  const normalized = level.trim().toUpperCase();
  return VALID_EXAM_LEVELS.has(normalized) ? normalized : fallback;
}

function normalizeWordStatus(status) {
  if (typeof status !== 'string') {
    return 'learned';
  }
  const normalized = status.trim().toLowerCase();
  return VALID_WORD_STATUSES.has(normalized) ? normalized : 'learned';
}

function sanitizeFirestoreId(rawId, prefix = 'rec') {
  const trimmed = typeof rawId === 'string' ? rawId.trim() : '';
  if (VALID_ID_PATTERN.test(trimmed)) {
    return trimmed;
  }
  const cleaned = trimmed
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return cleaned || `${prefix}-${Date.now()}`;
}

function timestampToIso(value, fallback = null) {
  if (!value) {
    return fallback;
  }
  if (typeof value === 'string') {
    return value.trim() || fallback;
  }
  if (typeof value.toDate === 'function') {
    try {
      return value.toDate().toISOString();
    } catch {
      return fallback;
    }
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return fallback;
}

function clampInt(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(num)));
}

function clampNumber(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, num));
}

function sanitizeStringArray(list, maxItems, maxItemLength = 128) {
  if (!Array.isArray(list)) {
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') {
      continue;
    }
    const trimmed = item.trim().slice(0, maxItemLength);
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) {
      break;
    }
  }
  return out;
}

export function buildLearnedVocabularyPayload(
  uid,
  wordOrEntry,
  {
    status = 'learned',
    sourceSessionId = null,
    learnedAt = null,
    includeCreatedAt = true,
  } = {}
) {
  const rawId =
    typeof wordOrEntry === 'string' ? wordOrEntry : wordOrEntry?.id || wordOrEntry?.wordId;
  const wordId = sanitizeFirestoreId(rawId, 'word');
  const masterEntry = VOCAB_BY_ID.get(wordId);
  const entryObj = typeof wordOrEntry === 'object' && wordOrEntry ? wordOrEntry : {};

  const wordText = clampString(
    entryObj.word || masterEntry?.word || wordId,
    120,
    wordId
  );
  const level = normalizeCefrLevel(entryObj.level || masterEntry?.level, 'A1');
  const normalizedStatus = normalizeWordStatus(status);
  const normalizedSourceSessionId =
    typeof sourceSessionId === 'string' && VALID_ID_PATTERN.test(sourceSessionId.trim())
      ? sourceSessionId.trim()
      : null;
  const isoLearnedAt = clampString(
    learnedAt || new Date().toISOString(),
    64,
    new Date().toISOString()
  );

  const payload = {
    uid,
    wordId,
    word: wordText,
    level,
    status: normalizedStatus,
    sourceSessionId: normalizedSourceSessionId,
    learnedAt: isoLearnedAt,
    updatedAt: serverTimestamp(),
  };

  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export function buildPracticeSessionPayload(
  uid,
  session,
  { includeCreatedAt = true } = {}
) {
  const sessionId = sanitizeFirestoreId(session?.id, 'session');
  const wordIds = sanitizeStringArray(session?.wordIds, 5, 128);
  const status = session?.status === 'completed' ? 'completed' : 'in_progress';
  const nowIso = new Date().toISOString();
  const startedAt = clampString(
    session?.startedAt || session?.createdAt || nowIso,
    64,
    nowIso
  );
  const completedAt =
    status === 'completed'
      ? clampString(session?.completedAt || nowIso, 64, nowIso)
      : null;
  const currentIndex =
    wordIds.length > 0
      ? clampInt(session?.currentIndex, 0, wordIds.length - 1, 0)
      : 0;

  const payload = {
    uid,
    id: sessionId,
    level: normalizeCefrLevel(session?.level, 'A1'),
    wordIds,
    currentIndex,
    status,
    isPartial: Boolean(session?.isPartial) || wordIds.length < 5,
    examSubmitted: Boolean(session?.examSubmitted),
    examAttemptIds: sanitizeStringArray(session?.examAttemptIds, 100, 128),
    startedAt,
    completedAt,
    updatedAt: serverTimestamp(),
  };

  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export function computeNextAttemptNumber(
  existingAttempts = [],
  { examType = 'daily', practiceSessionId = null } = {}
) {
  const relevant = (existingAttempts || []).filter((attempt) => {
    if (!attempt) {
      return false;
    }
    const itemType = attempt.examType === 'archive' ? 'archive' : 'daily';
    if (examType === 'archive') {
      return itemType === 'archive';
    }
    if (practiceSessionId) {
      return itemType === 'daily' && attempt.practiceSessionId === practiceSessionId;
    }
    return itemType === 'daily' && !attempt.practiceSessionId;
  });

  if (relevant.length === 0) {
    return 1;
  }

  const maxAttemptNum = relevant.reduce((max, item) => {
    const num = Number(item.attemptNumber);
    return Number.isInteger(num) && num > max ? num : max;
  }, 0);

  return Math.max(relevant.length, maxAttemptNum) + 1;
}

function sanitizeAnswersForFirestore(answers) {
  if (!Array.isArray(answers)) {
    return [];
  }
  return answers.slice(0, 10).map((item) => ({
    questionId: clampString(item?.questionId || '', 128, 'q'),
    wordId: clampString(item?.wordId || '', 128, ''),
    word: clampString(item?.word || '', 120, ''),
    level: clampString(item?.level || '', 16, ''),
    questionType:
      item?.questionType === 'fill-in-the-blank'
        ? 'fill-in-the-blank'
        : 'one-word-substitution',
    prompt: clampString(item?.prompt || '', 1000, ''),
    selectedAnswer: clampString(item?.selectedAnswer || '', 200, ''),
    correctAnswer: clampString(item?.correctAnswer || '', 200, ''),
    definition: clampString(item?.definition || '', 1000, ''),
    banglaMeaning: clampString(item?.banglaMeaning || '', 500, ''),
    isCorrect: Boolean(item?.isCorrect),
  }));
}

function sanitizeMatchingAnswersForFirestore(matchingAnswers) {
  if (!Array.isArray(matchingAnswers)) {
    return [];
  }
  return matchingAnswers.slice(0, 10).map((item) => ({
    wordId: clampString(item?.wordId || '', 128, ''),
    word: clampString(item?.word || '', 120, ''),
    partOfSpeech: clampString(item?.partOfSpeech || '', 64, ''),
    level: clampString(item?.level || '', 16, ''),
    selectedDefinition: clampString(item?.selectedDefinition || '', 1000, ''),
    selectedBanglaMeaning: clampString(item?.selectedBanglaMeaning || '', 500, ''),
    correctDefinition: clampString(item?.correctDefinition || '', 1000, ''),
    correctBanglaMeaning: clampString(item?.correctBanglaMeaning || '', 500, ''),
    isCorrect: Boolean(item?.isCorrect),
  }));
}

function sanitizeRevisionWordsForFirestore(wordsNeedingRevision) {
  if (!Array.isArray(wordsNeedingRevision)) {
    return [];
  }
  return wordsNeedingRevision.slice(0, 10).map((item) => ({
    wordId: clampString(item?.wordId || '', 128, ''),
    word: clampString(item?.word || '', 120, ''),
    level: clampString(item?.level || '', 16, ''),
    definition: clampString(item?.definition || '', 1000, ''),
    banglaMeaning: clampString(item?.banglaMeaning || '', 500, ''),
  }));
}

export function buildExamResultPayload(
  uid,
  attempt,
  { examType = null, attemptNumber = null } = {}
) {
  const resultId = sanitizeFirestoreId(attempt?.id, 'attempt');
  const resolvedExamType =
    examType === 'archive' || attempt?.examType === 'archive'
      ? 'archive'
      : 'daily';
  const practiceSessionId =
    resolvedExamType === 'archive'
      ? null
      : typeof attempt?.practiceSessionId === 'string' &&
          VALID_ID_PATTERN.test(attempt.practiceSessionId.trim())
        ? attempt.practiceSessionId.trim()
        : null;

  const answers = sanitizeAnswersForFirestore(attempt?.answers);
  const matchingAnswers = sanitizeMatchingAnswersForFirestore(
    attempt?.matchingAnswers
  );
  const wordsNeedingRevision = sanitizeRevisionWordsForFirestore(
    attempt?.wordsNeedingRevision
  );

  const wordIds = sanitizeStringArray(
    attempt?.wordIds?.length
      ? attempt.wordIds
      : answers.map((item) => item.wordId).filter(Boolean),
    10,
    128
  );

  const part1Total = clampInt(
    attempt?.part1Total,
    0,
    10,
    answers.length
  );
  const part1Correct = clampInt(
    attempt?.part1Correct,
    0,
    Math.max(part1Total, 10),
    answers.filter((a) => a.isCorrect).length
  );
  const part1Percentage = clampNumber(
    attempt?.part1Percentage,
    0,
    100,
    part1Total > 0 ? Math.round((part1Correct / part1Total) * 100) : 0
  );

  const part2Total = clampInt(
    attempt?.part2Total,
    0,
    10,
    matchingAnswers.length
  );
  const part2Correct = clampInt(
    attempt?.part2Correct,
    0,
    Math.max(part2Total, 10),
    matchingAnswers.filter((m) => m.isCorrect).length
  );
  const part2Percentage = clampNumber(
    attempt?.part2Percentage,
    0,
    100,
    part2Total > 0 ? Math.round((part2Correct / part2Total) * 100) : 0
  );

  const totalQuestions = clampInt(
    attempt?.totalQuestions,
    1,
    20,
    Math.max(1, part1Total + part2Total)
  );
  const correctCount = clampInt(
    attempt?.correctCount,
    0,
    totalQuestions,
    Math.min(totalQuestions, part1Correct + part2Correct)
  );
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const scorePercentage = clampNumber(
    attempt?.scorePercentage,
    0,
    100,
    Math.round((correctCount / totalQuestions) * 100)
  );

  const resolvedAttemptNumber = clampInt(
    attemptNumber ?? attempt?.attemptNumber,
    1,
    10000,
    1
  );

  const nowIso = new Date().toISOString();

  return {
    uid,
    id: resultId,
    examId: clampString(attempt?.examId || resultId, 128, resultId),
    examType: resolvedExamType,
    practiceSessionId,
    attemptNumber: resolvedAttemptNumber,
    wordIds,
    level: normalizeExamLevel(attempt?.level, 'A1'),
    completedAt: clampString(attempt?.completedAt || nowIso, 64, nowIso),
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    part1Correct,
    part1Total,
    part1Percentage,
    part2Correct,
    part2Total,
    part2Percentage,
    part1TimedOut: Boolean(attempt?.part1TimedOut),
    part2TimedOut: Boolean(attempt?.part2TimedOut),
    answers,
    matchingAnswers,
    wordsNeedingRevision,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function computeNextPlacementAttemptNumber(existingResults = []) {
  const valid = (existingResults || []).filter(Boolean);
  if (valid.length === 0) {
    return 1;
  }
  const maxAttemptNum = valid.reduce((max, item) => {
    const num = Number(item.attemptNumber);
    return Number.isInteger(num) && num > max ? num : max;
  }, 0);
  return Math.max(valid.length, maxAttemptNum) + 1;
}

function sanitizePlacementBreakdownForFirestore(levelBreakdown) {
  if (!Array.isArray(levelBreakdown)) {
    return [];
  }
  return levelBreakdown
    .slice(0, 6)
    .map((item) => {
      const level = normalizeCefrLevel(item?.level, '');
      if (!level) {
        return null;
      }
      const total = clampInt(item?.total, 0, 20, 0);
      const correct = clampInt(item?.correct, 0, total, 0);
      const incorrect = Math.max(0, total - correct);
      const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
      return {
        level,
        correct,
        total,
        incorrect,
        percentage,
      };
    })
    .filter(Boolean);
}

function sanitizePlacementAnswersForFirestore(answers) {
  if (!Array.isArray(answers)) {
    return [];
  }
  return answers.slice(0, 60).map((item) => ({
    questionId: clampString(item?.questionId || '', 128, 'q'),
    wordId: clampString(item?.wordId || '', 128, ''),
    word: clampString(item?.word || '', 120, ''),
    level: normalizeCefrLevel(item?.level, 'A1'),
    questionType:
      item?.questionType === 'sentence-completion'
        ? 'sentence-completion'
        : 'definition',
    selectedAnswer: clampString(item?.selectedAnswer || '', 200, ''),
    correctAnswer: clampString(item?.correctAnswer || '', 200, ''),
    isCorrect: Boolean(item?.isCorrect),
  }));
}

export function buildPlacementResultPayload(
  uid,
  result,
  { attemptNumber = null } = {}
) {
  const resultId = sanitizeFirestoreId(result?.id, 'placement');
  const answers = sanitizePlacementAnswersForFirestore(result?.answers);
  const levelBreakdown = sanitizePlacementBreakdownForFirestore(
    result?.levelBreakdown
  );

  const totalQuestions = clampInt(
    result?.totalQuestions,
    1,
    60,
    Math.max(1, answers.length)
  );
  const correctCount = clampInt(
    result?.correctCount,
    0,
    totalQuestions,
    Math.min(totalQuestions, answers.filter((a) => a.isCorrect).length)
  );
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const scorePercentage = clampNumber(
    result?.scorePercentage,
    0,
    100,
    Math.round((correctCount / totalQuestions) * 100)
  );
  const resolvedAttemptNumber = clampInt(
    attemptNumber ?? result?.attemptNumber,
    1,
    10000,
    1
  );
  const nowIso = new Date().toISOString();

  return {
    uid,
    id: resultId,
    attemptNumber: resolvedAttemptNumber,
    estimatedLevel: normalizeCefrLevel(result?.estimatedLevel, 'A1'),
    hasInconsistentLowerLevels: Boolean(result?.hasInconsistentLowerLevels),
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    levelBreakdown,
    answers,
    completedAt: clampString(result?.completedAt || nowIso, 64, nowIso),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function docToPracticeSession(docData) {
  if (!docData || typeof docData !== 'object') {
    return null;
  }
  const id = clampString(docData.id, 128, '');
  const wordIds = sanitizeStringArray(docData.wordIds, 5, 128);
  if (!id || wordIds.length === 0) {
    return null;
  }
  const status = docData.status === 'completed' ? 'completed' : 'in_progress';
  const createdAt =
    clampString(docData.startedAt, 64, '') ||
    timestampToIso(docData.createdAt, new Date().toISOString());
  const updatedAt =
    timestampToIso(docData.updatedAt, '') || createdAt;
  const completedAt =
    status === 'completed'
      ? clampString(docData.completedAt, 64, '') || updatedAt
      : null;

  return {
    id,
    level: normalizeCefrLevel(docData.level, 'A1'),
    wordIds,
    currentIndex: clampInt(docData.currentIndex, 0, wordIds.length - 1, 0),
    status,
    isPartial: Boolean(docData.isPartial) || wordIds.length < 5,
    examSubmitted: Boolean(docData.examSubmitted),
    examAttemptIds: sanitizeStringArray(docData.examAttemptIds, 100, 128),
    createdAt,
    updatedAt,
    completedAt,
  };
}

function docToExamResult(docData) {
  if (!docData || typeof docData !== 'object') {
    return null;
  }
  const id = clampString(docData.id, 128, '');
  const completedAt =
    clampString(docData.completedAt, 64, '') ||
    timestampToIso(docData.createdAt, '');
  if (!id || !completedAt) {
    return null;
  }
  return {
    id,
    examId: clampString(docData.examId || id, 128, id),
    examType: docData.examType === 'archive' ? 'archive' : 'daily',
    practiceSessionId:
      docData.examType === 'archive'
        ? null
        : clampString(docData.practiceSessionId, 128, '') || null,
    attemptNumber: clampInt(docData.attemptNumber, 1, 10000, 1),
    wordIds: sanitizeStringArray(docData.wordIds, 10, 128),
    level: normalizeExamLevel(docData.level, 'A1'),
    completedAt,
    correctCount: clampInt(docData.correctCount, 0, 20, 0),
    incorrectCount: clampInt(docData.incorrectCount, 0, 20, 0),
    totalQuestions: clampInt(docData.totalQuestions, 1, 20, 1),
    scorePercentage: clampNumber(docData.scorePercentage, 0, 100, 0),
    part1Correct: clampInt(docData.part1Correct, 0, 10, 0),
    part1Total: clampInt(docData.part1Total, 0, 10, 0),
    part1Percentage: clampNumber(docData.part1Percentage, 0, 100, 0),
    part2Correct: clampInt(docData.part2Correct, 0, 10, 0),
    part2Total: clampInt(docData.part2Total, 0, 10, 0),
    part2Percentage: clampNumber(docData.part2Percentage, 0, 100, 0),
    part1TimedOut: Boolean(docData.part1TimedOut),
    part2TimedOut: Boolean(docData.part2TimedOut),
    answers: Array.isArray(docData.answers) ? docData.answers : [],
    matchingAnswers: Array.isArray(docData.matchingAnswers)
      ? docData.matchingAnswers
      : [],
    wordsNeedingRevision: Array.isArray(docData.wordsNeedingRevision)
      ? docData.wordsNeedingRevision
      : [],
  };
}

function docToPlacementResult(docData) {
  if (!docData || typeof docData !== 'object') {
    return null;
  }
  const id = clampString(docData.id, 128, '');
  const completedAt =
    clampString(docData.completedAt, 64, '') ||
    timestampToIso(docData.createdAt, '');
  if (!id || !completedAt) {
    return null;
  }
  const totalQuestions = clampInt(docData.totalQuestions, 1, 60, 12);
  const correctCount = clampInt(docData.correctCount, 0, totalQuestions, 0);
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const scorePercentage = clampNumber(
    docData.scorePercentage,
    0,
    100,
    Math.round((correctCount / totalQuestions) * 100)
  );

  return {
    id,
    attemptNumber: clampInt(docData.attemptNumber, 1, 10000, 1),
    estimatedLevel: normalizeCefrLevel(docData.estimatedLevel, 'A1'),
    hasInconsistentLowerLevels: Boolean(docData.hasInconsistentLowerLevels),
    correctCount,
    incorrectCount,
    totalQuestions,
    scorePercentage,
    levelBreakdown: sanitizePlacementBreakdownForFirestore(
      docData.levelBreakdown
    ),
    answers: Array.isArray(docData.answers) ? docData.answers : [],
    completedAt,
  };
}

export function buildAppLearningState({
  learnedDocs = [],
  sessionDocs = [],
  examResultDocs = [],
  placementResultDocs = [],
} = {}) {
  const learnedWordIds = [];
  const wordStatuses = {};

  for (const item of learnedDocs) {
    const wordId = clampString(item?.wordId, 128, '');
    if (!wordId) {
      continue;
    }
    learnedWordIds.push(wordId);
    const status = normalizeWordStatus(item?.status);
    if (status === 'difficult' || status === 'mastered') {
      wordStatuses[wordId] = status;
    }
  }

  const practiceSessions = sessionDocs
    .map(docToPracticeSession)
    .filter(Boolean)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const completedSessionWordIds = practiceSessions
    .filter((session) => session.status === 'completed')
    .flatMap((session) => session.wordIds);

  const assignedWordIds = mergeUniqueIds(
    completedSessionWordIds,
    learnedWordIds
  );

  const allExamResults = examResultDocs
    .map(docToExamResult)
    .filter(Boolean)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const examHistory = allExamResults.filter(
    (attempt) => attempt.examType !== 'archive'
  );
  const archiveExamHistory = allExamResults.filter(
    (attempt) => attempt.examType === 'archive'
  );

  const placementResults = placementResultDocs
    .map(docToPlacementResult)
    .filter(Boolean)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  return {
    assignedWordIds,
    learnedWordIds: mergeUniqueIds([], learnedWordIds),
    wordStatuses,
    practiceSessions,
    examHistory,
    archiveExamHistory,
    placementResults,
  };
}

export function prepareMigrationOperations({
  uid,
  remoteLearnedDocs = [],
  remoteSessionDocs = [],
  remoteExamResultDocs = [],
  localProgress = null,
  localDailyHistory = [],
  localArchiveHistory = [],
} = {}) {
  if (!uid) {
    return [];
  }

  const remoteLearnedById = new Map(
    remoteLearnedDocs
      .filter((docItem) => docItem?.wordId)
      .map((docItem) => [docItem.wordId, docItem])
  );
  const remoteSessionsById = new Map(
    remoteSessionDocs
      .filter((docItem) => docItem?.id)
      .map((docItem) => [docItem.id, docItem])
  );
  const remoteExamResultsById = new Map(
    remoteExamResultDocs
      .filter((docItem) => docItem?.id)
      .map((docItem) => [docItem.id, docItem])
  );

  const operations = [];

  const localSessions = Array.isArray(localProgress?.practiceSessions)
    ? localProgress.practiceSessions
    : [];
  const sourceSessionByWordId = new Map();
  for (const session of localSessions) {
    if (session?.status === 'completed' && Array.isArray(session.wordIds)) {
      for (const wordId of session.wordIds) {
        if (!sourceSessionByWordId.has(wordId)) {
          sourceSessionByWordId.set(wordId, session.id);
        }
      }
    }
  }

  // 1. Practice sessions
  for (const session of localSessions) {
    const safeId = sanitizeFirestoreId(session?.id, 'session');
    if (remoteSessionsById.has(safeId)) {
      continue;
    }
    const payload = buildPracticeSessionPayload(uid, session, {
      includeCreatedAt: true,
    });
    if (payload.wordIds.length === 0) {
      continue;
    }
    operations.push({
      kind: 'set',
      subcollection: PRACTICE_SESSIONS_SUBCOLLECTION,
      docId: payload.id,
      payload,
    });
    remoteSessionsById.set(payload.id, payload);
  }

  // 2. Learned vocabulary & statuses
  const localLearnedIds = mergeUniqueIds(
    localProgress?.learnedWordIds || [],
    localProgress?.assignedWordIds || []
  );
  const localStatuses = localProgress?.wordStatuses || {};

  for (const wordId of localLearnedIds) {
    const safeWordId = sanitizeFirestoreId(wordId, 'word');
    const localStatus = normalizeWordStatus(localStatuses[wordId]);
    const existingRemote = remoteLearnedById.get(safeWordId);

    if (!existingRemote) {
      const payload = buildLearnedVocabularyPayload(uid, safeWordId, {
        status: localStatus,
        sourceSessionId: sourceSessionByWordId.get(wordId) || null,
        includeCreatedAt: true,
      });
      operations.push({
        kind: 'set',
        subcollection: LEARNED_VOCAB_SUBCOLLECTION,
        docId: payload.wordId,
        payload,
      });
      remoteLearnedById.set(payload.wordId, payload);
    } else if (
      existingRemote.status === 'learned' &&
      (localStatus === 'difficult' || localStatus === 'mastered')
    ) {
      operations.push({
        kind: 'update',
        subcollection: LEARNED_VOCAB_SUBCOLLECTION,
        docId: safeWordId,
        payload: {
          word: existingRemote.word || VOCAB_BY_ID.get(safeWordId)?.word || safeWordId,
          level: normalizeCefrLevel(existingRemote.level, 'A1'),
          status: localStatus,
          sourceSessionId: existingRemote.sourceSessionId || null,
          learnedAt: existingRemote.learnedAt || new Date().toISOString(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  // 3. Daily exam results (oldest to newest for deterministic attemptNumber)
  const existingRemoteResults = [...remoteExamResultsById.values()];
  const sortedLocalDaily = [...(localDailyHistory || [])].sort((a, b) =>
    String(a?.completedAt || '').localeCompare(String(b?.completedAt || ''))
  );
  for (const attempt of sortedLocalDaily) {
    const safeId = sanitizeFirestoreId(attempt?.id, 'attempt');
    if (remoteExamResultsById.has(safeId)) {
      continue;
    }
    const nextNumber = computeNextAttemptNumber(existingRemoteResults, {
      examType: 'daily',
      practiceSessionId: attempt?.practiceSessionId || null,
    });
    const payload = buildExamResultPayload(uid, attempt, {
      examType: 'daily',
      attemptNumber: attempt?.attemptNumber || nextNumber,
    });
    operations.push({
      kind: 'set',
      subcollection: EXAM_RESULTS_SUBCOLLECTION,
      docId: payload.id,
      payload,
    });
    existingRemoteResults.push(payload);
    remoteExamResultsById.set(payload.id, payload);
  }

  // 4. Archive exam results (oldest to newest for deterministic attemptNumber)
  const sortedLocalArchive = [...(localArchiveHistory || [])].sort((a, b) =>
    String(a?.completedAt || '').localeCompare(String(b?.completedAt || ''))
  );
  for (const attempt of sortedLocalArchive) {
    const safeId = sanitizeFirestoreId(attempt?.id, 'archive-attempt');
    if (remoteExamResultsById.has(safeId)) {
      continue;
    }
    const nextNumber = computeNextAttemptNumber(existingRemoteResults, {
      examType: 'archive',
      practiceSessionId: null,
    });
    const payload = buildExamResultPayload(uid, attempt, {
      examType: 'archive',
      attemptNumber: attempt?.attemptNumber || nextNumber,
    });
    operations.push({
      kind: 'set',
      subcollection: EXAM_RESULTS_SUBCOLLECTION,
      docId: payload.id,
      payload,
    });
    existingRemoteResults.push(payload);
    remoteExamResultsById.set(payload.id, payload);
  }

  return operations;
}

export async function loadUserLearningData(uid) {
  if (!uid) {
    return {
      learnedDocs: [],
      sessionDocs: [],
      examResultDocs: [],
      placementResultDocs: [],
      placementSyncAvailable: true,
    };
  }

  const learnedPath = `${USERS_COLLECTION}/${uid}/${LEARNED_VOCAB_SUBCOLLECTION}`;
  const sessionsPath = `${USERS_COLLECTION}/${uid}/${PRACTICE_SESSIONS_SUBCOLLECTION}`;
  const examResultsPath = `${USERS_COLLECTION}/${uid}/${EXAM_RESULTS_SUBCOLLECTION}`;
  const placementResultsPath = `${USERS_COLLECTION}/${uid}/${PLACEMENT_RESULTS_SUBCOLLECTION}`;

  const learnedQuery = query(
    collection(db, USERS_COLLECTION, uid, LEARNED_VOCAB_SUBCOLLECTION),
    limit(1000)
  );
  const sessionsQuery = query(
    collection(db, USERS_COLLECTION, uid, PRACTICE_SESSIONS_SUBCOLLECTION),
    orderBy('startedAt', 'asc'),
    limit(500)
  );
  const examResultsQuery = query(
    collection(db, USERS_COLLECTION, uid, EXAM_RESULTS_SUBCOLLECTION),
    orderBy('completedAt', 'desc'),
    limit(500)
  );
  const placementResultsQuery = query(
    collection(db, USERS_COLLECTION, uid, PLACEMENT_RESULTS_SUBCOLLECTION),
    orderBy('completedAt', 'desc'),
    limit(100)
  );

  let placementSyncAvailable = true;

  const [learnedSnap, sessionsSnap, examResultsSnap, placementSnap] =
    await Promise.all([
      getDocs(learnedQuery).catch((error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          learnedPath,
          'Could not load your learned vocabulary from Cloud Firestore.'
        )
      ),
      getDocs(sessionsQuery).catch((error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          sessionsPath,
          'Could not load your daily practice sessions from Cloud Firestore.'
        )
      ),
      getDocs(examResultsQuery).catch((error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          examResultsPath,
          'Could not load your exam results from Cloud Firestore.'
        )
      ),
      getDocs(placementResultsQuery).catch((error) => {
        if (error?.code === 'permission-denied') {
          placementSyncAvailable = false;
          console.warn(
            `Firestore placementResults read skipped (rules not yet deployed for ${placementResultsPath}). Falling back to browser cache.`
          );
          return null;
        }
        return handleFirestoreError(
          error,
          OperationType.LIST,
          placementResultsPath,
          'Could not load your placement test results from Cloud Firestore.'
        );
      }),
    ]);

  return {
    learnedDocs: learnedSnap.docs.map((d) => d.data()),
    sessionDocs: sessionsSnap.docs.map((d) => d.data()),
    examResultDocs: examResultsSnap.docs.map((d) => d.data()),
    placementResultDocs: placementSnap
      ? placementSnap.docs.map((d) => d.data())
      : [],
    placementSyncAvailable,
  };
}

export function preparePlacementMigrationOperations({
  uid,
  remotePlacementResultDocs = [],
  localPlacementResults = [],
} = {}) {
  if (!uid || !Array.isArray(localPlacementResults) || localPlacementResults.length === 0) {
    return [];
  }

  const remoteById = new Map(
    remotePlacementResultDocs
      .filter((docItem) => docItem?.id)
      .map((docItem) => [docItem.id, docItem])
  );

  const existingRemote = [...remoteById.values()];
  const sortedLocal = [...localPlacementResults].sort((a, b) =>
    String(a?.completedAt || '').localeCompare(String(b?.completedAt || ''))
  );

  const operations = [];
  for (const result of sortedLocal) {
    const safeId = sanitizeFirestoreId(result?.id, 'placement');
    if (remoteById.has(safeId)) {
      continue;
    }
    const nextNumber = computeNextPlacementAttemptNumber(existingRemote);
    const payload = buildPlacementResultPayload(uid, result, {
      attemptNumber: result?.attemptNumber || nextNumber,
    });
    operations.push({
      kind: 'set',
      subcollection: PLACEMENT_RESULTS_SUBCOLLECTION,
      docId: payload.id,
      payload,
    });
    existingRemote.push(payload);
    remoteById.set(payload.id, payload);
  }

  return operations;
}

export async function loadAndMigrateUserLearningData(uid) {
  if (!uid) {
    return buildAppLearningState();
  }

  let {
    learnedDocs,
    sessionDocs,
    examResultDocs,
    placementResultDocs,
    placementSyncAvailable,
  } = await loadUserLearningData(uid);

  const alreadyMigrated = hasFirestoreMigrationCompleted(uid);

  if (!alreadyMigrated) {
    const localProgress = loadPracticeProgress(uid);
    const localDailyHistory = loadExamHistory(uid);
    const localArchiveHistory = loadArchiveExamHistory(uid);

    const operations = prepareMigrationOperations({
      uid,
      remoteLearnedDocs: learnedDocs,
      remoteSessionDocs: sessionDocs,
      remoteExamResultDocs: examResultDocs,
      localProgress,
      localDailyHistory,
      localArchiveHistory,
    });

    if (operations.length > 0) {
      for (let i = 0; i < operations.length; i += MAX_BATCH_OPERATIONS) {
        const chunk = operations.slice(i, i + MAX_BATCH_OPERATIONS);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, USERS_COLLECTION, uid, op.subcollection, op.docId);
          if (op.kind === 'update') {
            batch.update(ref, op.payload);
          } else {
            batch.set(ref, op.payload);
          }
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `${USERS_COLLECTION}/${uid}`,
            'Could not migrate your saved local progress to Cloud Firestore. Your local data has been kept safe.'
          );
        }
      }

      // Reload from Firestore after migration so timestamps and server state match cleanly.
      const refreshed = await loadUserLearningData(uid);
      learnedDocs = refreshed.learnedDocs;
      sessionDocs = refreshed.sessionDocs;
      examResultDocs = refreshed.examResultDocs;
      placementResultDocs = refreshed.placementResultDocs;
      placementSyncAvailable = refreshed.placementSyncAvailable;
    }

    // Only mark migration complete after Firestore confirmation (or when no local records need migration).
    markFirestoreMigrationCompleted(uid);
  }

  const localPlacementResults = loadPlacementResults(uid);
  if (placementSyncAvailable && localPlacementResults.length > 0) {
    const placementOps = preparePlacementMigrationOperations({
      uid,
      remotePlacementResultDocs: placementResultDocs,
      localPlacementResults,
    });
    if (placementOps.length > 0) {
      const batch = writeBatch(db);
      for (const op of placementOps.slice(0, MAX_BATCH_OPERATIONS)) {
        const ref = doc(db, USERS_COLLECTION, uid, op.subcollection, op.docId);
        batch.set(ref, op.payload);
      }
      try {
        await batch.commit();
        const refreshed = await loadUserLearningData(uid);
        placementResultDocs = refreshed.placementResultDocs;
        placementSyncAvailable = refreshed.placementSyncAvailable;
      } catch (error) {
        if (error?.code === 'permission-denied') {
          placementSyncAvailable = false;
        } else {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `${USERS_COLLECTION}/${uid}/${PLACEMENT_RESULTS_SUBCOLLECTION}`,
            'Could not sync your local placement results to Cloud Firestore.'
          );
        }
      }
    }
  }

  const state = buildAppLearningState({
    learnedDocs,
    sessionDocs,
    examResultDocs,
    placementResultDocs,
  });

  // Merge uid-scoped local placement results if Firestore rules for placementResults are not yet deployed
  if (!placementSyncAvailable && localPlacementResults.length > 0) {
    state.placementResults = localPlacementResults;
  }

  return state;
}

export async function createPracticeSessionInFirestore(uid, session) {
  if (!uid || !session?.id) {
    return null;
  }
  const payload = buildPracticeSessionPayload(uid, session, {
    includeCreatedAt: true,
  });
  const path = `${USERS_COLLECTION}/${uid}/${PRACTICE_SESSIONS_SUBCOLLECTION}/${payload.id}`;
  const ref = doc(
    db,
    USERS_COLLECTION,
    uid,
    PRACTICE_SESSIONS_SUBCOLLECTION,
    payload.id
  );

  try {
    await setDoc(ref, payload);
    return payload;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      path,
      'Could not start and save your practice session in Cloud Firestore.'
    );
  }
}

export async function updatePracticeSessionIndexInFirestore(
  uid,
  session,
  nextIndex
) {
  if (!uid || !session?.id) {
    return;
  }
  const sessionId = sanitizeFirestoreId(session.id, 'session');
  const wordIds = sanitizeStringArray(session.wordIds, 5, 128);
  if (wordIds.length === 0) {
    return;
  }
  const clampedIndex = clampInt(nextIndex, 0, wordIds.length - 1, 0);
  const path = `${USERS_COLLECTION}/${uid}/${PRACTICE_SESSIONS_SUBCOLLECTION}/${sessionId}`;
  const ref = doc(
    db,
    USERS_COLLECTION,
    uid,
    PRACTICE_SESSIONS_SUBCOLLECTION,
    sessionId
  );

  try {
    await updateDoc(ref, {
      currentIndex: clampedIndex,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      path,
      'Could not update your practice session progress in Cloud Firestore.'
    );
  }
}

export async function completePracticeSessionInFirestore(
  uid,
  session,
  { existingLearnedIds = [], wordStatuses = {} } = {}
) {
  if (!uid || !session?.id) {
    return null;
  }

  const sessionPayload = buildPracticeSessionPayload(
    uid,
    {
      ...session,
      status: 'completed',
      completedAt: session.completedAt || new Date().toISOString(),
    },
    { includeCreatedAt: false }
  );

  const existingLearnedSet = new Set(existingLearnedIds || []);
  const batch = writeBatch(db);

  const sessionRef = doc(
    db,
    USERS_COLLECTION,
    uid,
    PRACTICE_SESSIONS_SUBCOLLECTION,
    sessionPayload.id
  );
  batch.update(sessionRef, {
    currentIndex: sessionPayload.currentIndex,
    status: 'completed',
    completedAt: sessionPayload.completedAt,
    updatedAt: serverTimestamp(),
  });

  const nowIso = new Date().toISOString();
  for (const rawWordId of sessionPayload.wordIds) {
    const wordId = sanitizeFirestoreId(rawWordId, 'word');
    if (existingLearnedSet.has(wordId)) {
      continue;
    }
    const learnedRef = doc(
      db,
      USERS_COLLECTION,
      uid,
      LEARNED_VOCAB_SUBCOLLECTION,
      wordId
    );
    const learnedPayload = buildLearnedVocabularyPayload(uid, wordId, {
      status: normalizeWordStatus(wordStatuses[wordId]),
      sourceSessionId: sessionPayload.id,
      learnedAt: nowIso,
      includeCreatedAt: true,
    });
    batch.set(learnedRef, learnedPayload);
  }

  const path = `${USERS_COLLECTION}/${uid}/${PRACTICE_SESSIONS_SUBCOLLECTION}/${sessionPayload.id}`;
  try {
    await batch.commit();
    return sessionPayload;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      path,
      'Could not save your completed practice session to Cloud Firestore.'
    );
  }
}

export async function upsertLearnedVocabularyWordInFirestore(
  uid,
  wordId,
  { status = 'learned', sourceSessionId = null, existsAlready = false } = {}
) {
  if (!uid || !wordId) {
    return null;
  }

  const safeWordId = sanitizeFirestoreId(wordId, 'word');
  const path = `${USERS_COLLECTION}/${uid}/${LEARNED_VOCAB_SUBCOLLECTION}/${safeWordId}`;
  const ref = doc(
    db,
    USERS_COLLECTION,
    uid,
    LEARNED_VOCAB_SUBCOLLECTION,
    safeWordId
  );

  if (existsAlready) {
    const payload = buildLearnedVocabularyPayload(uid, safeWordId, {
      status,
      sourceSessionId,
      includeCreatedAt: false,
    });
    try {
      await updateDoc(ref, {
        word: payload.word,
        level: payload.level,
        status: payload.status,
        sourceSessionId: payload.sourceSessionId,
        learnedAt: payload.learnedAt,
        updatedAt: serverTimestamp(),
      });
      return payload;
    } catch (error) {
      if (error?.code !== 'not-found') {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          path,
          'Could not update your learned word status in Cloud Firestore.'
        );
      }
    }
  }

  const createPayload = buildLearnedVocabularyPayload(uid, safeWordId, {
    status,
    sourceSessionId,
    includeCreatedAt: true,
  });
  try {
    await setDoc(ref, createPayload);
    return createPayload;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      path,
      'Could not save this learned word to Cloud Firestore.'
    );
  }
}

export async function removeLearnedVocabularyWordInFirestore(uid, wordId) {
  if (!uid || !wordId) {
    return;
  }

  const safeWordId = sanitizeFirestoreId(wordId, 'word');
  const path = `${USERS_COLLECTION}/${uid}/${LEARNED_VOCAB_SUBCOLLECTION}/${safeWordId}`;
  const ref = doc(
    db,
    USERS_COLLECTION,
    uid,
    LEARNED_VOCAB_SUBCOLLECTION,
    safeWordId
  );

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      path,
      'Could not update learned vocabulary in Cloud Firestore.'
    );
  }
}

export async function saveExamResultInFirestore(
  uid,
  attempt,
  { linkedSession = null, existingAttempts = [] } = {}
) {
  if (!uid || !attempt?.id) {
    return null;
  }

  const examType = attempt.examType === 'archive' ? 'archive' : 'daily';
  const attemptNumber = computeNextAttemptNumber(existingAttempts, {
    examType,
    practiceSessionId:
      examType === 'daily' ? attempt.practiceSessionId || null : null,
  });

  const resultPayload = buildExamResultPayload(uid, attempt, {
    examType,
    attemptNumber,
  });
  const resultPath = `${USERS_COLLECTION}/${uid}/${EXAM_RESULTS_SUBCOLLECTION}/${resultPayload.id}`;
  const resultRef = doc(
    db,
    USERS_COLLECTION,
    uid,
    EXAM_RESULTS_SUBCOLLECTION,
    resultPayload.id
  );

  if (
    examType === 'daily' &&
    resultPayload.practiceSessionId &&
    linkedSession &&
    linkedSession.id === resultPayload.practiceSessionId &&
    linkedSession.status === 'completed'
  ) {
    const batch = writeBatch(db);
    batch.set(resultRef, resultPayload);

    const sessionRef = doc(
      db,
      USERS_COLLECTION,
      uid,
      PRACTICE_SESSIONS_SUBCOLLECTION,
      linkedSession.id
    );
    const nextAttemptIds = sanitizeStringArray(
      [...(linkedSession.examAttemptIds || []), resultPayload.id],
      100,
      128
    );

    batch.update(sessionRef, {
      examSubmitted: true,
      examAttemptIds: nextAttemptIds,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return docToExamResult({
        ...resultPayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        resultPath,
        'Could not save your exam result to Cloud Firestore.'
      );
    }
  }

  try {
    await setDoc(resultRef, resultPayload);
    return docToExamResult({
      ...resultPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      resultPath,
      'Could not save your exam result to Cloud Firestore.'
    );
  }
}

export async function savePlacementResultInFirestore(
  uid,
  result,
  { existingResults = [] } = {}
) {
  if (!uid || !result?.id) {
    return null;
  }

  const attemptNumber =
    result.attemptNumber ||
    computeNextPlacementAttemptNumber(existingResults);
  const resultPayload = buildPlacementResultPayload(uid, result, {
    attemptNumber,
  });
  const resultPath = `${USERS_COLLECTION}/${uid}/${PLACEMENT_RESULTS_SUBCOLLECTION}/${resultPayload.id}`;
  const resultRef = doc(
    db,
    USERS_COLLECTION,
    uid,
    PLACEMENT_RESULTS_SUBCOLLECTION,
    resultPayload.id
  );

  try {
    await setDoc(resultRef, resultPayload);
    return docToPlacementResult({
      ...resultPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      resultPath,
      'Could not save your placement test result to Cloud Firestore.'
    );
  }
}
