import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { AlertCircle, RefreshCw } from 'lucide-react';
import MainLayout from './components/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import LevelSelectionPage from './pages/LevelSelectionPage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import DailyPracticePage from './pages/DailyPracticePage.jsx';
import ExamPage from './pages/ExamPage.jsx';
import VocabularyPage from './pages/VocabularyPage.jsx';
import ExpressionsPage from './pages/ExpressionsPage.jsx';
import ArchivePage from './pages/ArchivePage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import SignInPage from './pages/SignInPage.jsx';
import CreateAccountPage from './pages/CreateAccountPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import PlacementTestPage from './pages/PlacementTestPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import PlacementInvitationModal, {
  shouldShowPlacementInvitation,
} from './components/PlacementInvitationModal.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { vocabulary as initialVocabulary } from './data/vocabulary.js';
import {
  completePracticeSessionInFirestore,
  computeNextAttemptNumber,
  computeNextPlacementAttemptNumber,
  createPracticeSessionInFirestore,
  loadAndMigrateUserLearningData,
  removeLearnedVocabularyWordInFirestore,
  saveExamResultInFirestore,
  savePlacementResultInFirestore,
  updatePracticeSessionIndexInFirestore,
  upsertLearnedVocabularyWordInFirestore,
} from './firebase/learningData.js';
import { normalizeSelectedLevel } from './firebase/userProfile.js';
import {
  DEFAULT_PAGE,
  createInitialNavigationStack,
  getPageTitle,
  popPageFromHistory,
  pushPageToHistory,
  resolveInitialPageId,
} from './utils/navigation.js';
import {
  createPracticeSessionId,
  getAllAssignedWordIds,
  loadArchiveExamHistory,
  loadExamHistory,
  loadPlacementResults,
  loadPracticeProgress,
  loadTabNavigationState,
  mergeUniqueIds,
  saveArchiveExamHistory,
  saveExamHistory,
  savePlacementResults,
  savePracticeProgress,
  saveTabNavigationState,
} from './utils/practiceStorage.js';
import { getEligiblePracticeVocabulary } from './utils/vocabularyUtils.js';

const DAILY_SESSION_LIMIT = 5;

function AppContent() {
  const {
    currentUser,
    isAuthLoading,
    userProfile,
    isProfileLoading,
    isSavingPlacementInvitation,
    saveSelectedLevel,
    savePlacementInvitationDecision,
  } = useAuth();

  const activeUid = currentUser?.uid || null;
  const activeScope = isAuthLoading ? null : activeUid || 'guest';

  const [initialTabState] = useState(() => loadTabNavigationState());
  const [currentPage, setCurrentPage] = useState(() =>
    resolveInitialPageId(initialTabState.page)
  );
  const [placementReturnPage, setPlacementReturnPage] = useState('home');
  const [selectedLevel, setSelectedLevel] = useState(() =>
    initialTabState.uid === null ? initialTabState.level : null
  );
  const vocabularyList = initialVocabulary;
  const [assignedWordIds, setAssignedWordIds] = useState([]);
  const [learnedWordIds, setLearnedWordIds] = useState([]);
  const [wordStatuses, setWordStatuses] = useState({});
  const [practiceSessions, setPracticeSessions] = useState([]);
  const [examHistory, setExamHistory] = useState([]);
  const [archiveExamHistory, setArchiveExamHistory] = useState([]);
  const [placementResults, setPlacementResults] = useState([]);
  const [hydratedScope, setHydratedScope] = useState(null);
  const [isLearningDataLoading, setIsLearningDataLoading] = useState(false);
  const [learningDataError, setLearningDataError] = useState('');
  const [practiceSyncError, setPracticeSyncError] = useState('');
  const [authStatusBanner, setAuthStatusBanner] = useState('');
  const [placementInvitationError, setPlacementInvitationError] = useState('');
  const [hydrationRetryCounter, setHydrationRetryCounter] = useState(0);

  const prevAuthUidRef = useRef(null);
  const syncedProfileRef = useRef(null);
  const activeScopeRef = useRef(activeScope);
  activeScopeRef.current = activeScope;
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;
  const navigationStackRef = useRef(createInitialNavigationStack(currentPage));
  const hydrationRequestIdRef = useRef(0);
  const pendingSessionOpsRef = useRef(new Map());

  const assignedWordIdsRef = useRef(assignedWordIds);
  assignedWordIdsRef.current = assignedWordIds;
  const learnedWordIdsRef = useRef(learnedWordIds);
  learnedWordIdsRef.current = learnedWordIds;
  const wordStatusesRef = useRef(wordStatuses);
  wordStatusesRef.current = wordStatuses;
  const practiceSessionsRef = useRef(practiceSessions);
  practiceSessionsRef.current = practiceSessions;
  const examHistoryRef = useRef(examHistory);
  examHistoryRef.current = examHistory;
  const archiveExamHistoryRef = useRef(archiveExamHistory);
  archiveExamHistoryRef.current = archiveExamHistory;
  const placementResultsRef = useRef(placementResults);
  placementResultsRef.current = placementResults;
  const isCreatingSessionRef = useRef(false);

  const enqueueSessionOp = useCallback((sessionId, taskFn) => {
    if (!sessionId) {
      return taskFn();
    }
    const previous = pendingSessionOpsRef.current.get(sessionId) || Promise.resolve();
    const next = previous.catch(() => undefined).then(() => taskFn());
    pendingSessionOpsRef.current.set(sessionId, next);
    next.finally(() => {
      if (pendingSessionOpsRef.current.get(sessionId) === next) {
        pendingSessionOpsRef.current.delete(sessionId);
      }
    });
    return next;
  }, []);

  const isSessionExamSubmitted = useCallback(
    (session, history = examHistoryRef.current) => {
      if (!session || session.status !== 'completed') {
        return false;
      }
      if (session.examSubmitted) {
        return true;
      }
      return history.some((attempt) => attempt.practiceSessionId === session.id);
    },
    []
  );

  const pendingExamSession = useMemo(() => {
    const pending = practiceSessions.filter(
      (session) =>
        session.status === 'completed' &&
        !isSessionExamSubmitted(session, examHistory)
    );
    return pending.length > 0 ? pending[pending.length - 1] : null;
  }, [practiceSessions, examHistory, isSessionExamSubmitted]);

  useEffect(() => {
    document.title = getPageTitle(currentPage);
  }, [currentPage]);

  // Reset in-memory state immediately whenever auth scope changes (sign-in, sign-out, account switch).
  useEffect(() => {
    if (isAuthLoading || !activeScope) {
      return;
    }

    if (hydratedScope === activeScope) {
      return;
    }

    const requestId = hydrationRequestIdRef.current + 1;
    hydrationRequestIdRef.current = requestId;

    isCreatingSessionRef.current = false;
    pendingSessionOpsRef.current.clear();
    assignedWordIdsRef.current = [];
    learnedWordIdsRef.current = [];
    wordStatusesRef.current = {};
    practiceSessionsRef.current = [];
    examHistoryRef.current = [];
    archiveExamHistoryRef.current = [];
    placementResultsRef.current = [];

    setAssignedWordIds([]);
    setLearnedWordIds([]);
    setWordStatuses({});
    setPracticeSessions([]);
    setExamHistory([]);
    setArchiveExamHistory([]);
    setPlacementResults([]);
    setLearningDataError('');
    setPracticeSyncError('');
    setPlacementInvitationError('');

    if (!activeUid) {
      const nextProgress = loadPracticeProgress(null);
      const nextHistory = loadExamHistory(null);
      const nextArchiveHistory = loadArchiveExamHistory(null);
      const nextPlacementResults = loadPlacementResults(null);
      const nextSessions = nextProgress.practiceSessions || [];

      assignedWordIdsRef.current = nextProgress.assignedWordIds;
      learnedWordIdsRef.current = nextProgress.learnedWordIds;
      wordStatusesRef.current = nextProgress.wordStatuses || {};
      practiceSessionsRef.current = nextSessions;
      examHistoryRef.current = nextHistory;
      archiveExamHistoryRef.current = nextArchiveHistory;
      placementResultsRef.current = nextPlacementResults;

      setAssignedWordIds(nextProgress.assignedWordIds);
      setLearnedWordIds(nextProgress.learnedWordIds);
      setWordStatuses(nextProgress.wordStatuses || {});
      setPracticeSessions(nextSessions);
      setExamHistory(nextHistory);
      setArchiveExamHistory(nextArchiveHistory);
      setPlacementResults(nextPlacementResults);
      setIsLearningDataLoading(false);
      setHydratedScope(activeScope);
      return;
    }

    let cancelled = false;
    setIsLearningDataLoading(true);

    loadAndMigrateUserLearningData(activeUid)
      .then((loadedState) => {
        if (
          cancelled ||
          hydrationRequestIdRef.current !== requestId ||
          activeScopeRef.current !== activeScope
        ) {
          return;
        }

        assignedWordIdsRef.current = loadedState.assignedWordIds;
        learnedWordIdsRef.current = loadedState.learnedWordIds;
        wordStatusesRef.current = loadedState.wordStatuses;
        practiceSessionsRef.current = loadedState.practiceSessions;
        examHistoryRef.current = loadedState.examHistory;
        archiveExamHistoryRef.current = loadedState.archiveExamHistory;
        placementResultsRef.current = loadedState.placementResults || [];

        setAssignedWordIds(loadedState.assignedWordIds);
        setLearnedWordIds(loadedState.learnedWordIds);
        setWordStatuses(loadedState.wordStatuses);
        setPracticeSessions(loadedState.practiceSessions);
        setExamHistory(loadedState.examHistory);
        setArchiveExamHistory(loadedState.archiveExamHistory);
        setPlacementResults(loadedState.placementResults || []);
        setLearningDataError('');
        setHydratedScope(activeScope);
      })
      .catch((error) => {
        if (
          cancelled ||
          hydrationRequestIdRef.current !== requestId ||
          activeScopeRef.current !== activeScope
        ) {
          return;
        }
        setLearningDataError(
          error instanceof Error
            ? error.message
            : 'Unable to load your saved learning data from Cloud Firestore.'
        );
      })
      .finally(() => {
        if (
          !cancelled &&
          hydrationRequestIdRef.current === requestId &&
          activeScopeRef.current === activeScope
        ) {
          setIsLearningDataLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isAuthLoading,
    activeScope,
    activeUid,
    hydratedScope,
    hydrationRetryCounter,
  ]);

  const handleRetryLoadLearningData = useCallback(() => {
    setHydratedScope(null);
    setLearningDataError('');
    setHydrationRetryCounter((prev) => prev + 1);
  }, []);

  // Sync localStorage cache ONLY after successful hydration for the active scope.
  useEffect(() => {
    if (
      isAuthLoading ||
      !activeScope ||
      hydratedScope !== activeScope ||
      learningDataError
    ) {
      return;
    }
    savePracticeProgress(
      {
        assignedWordIds,
        learnedWordIds,
        wordStatuses,
        practiceSessions,
      },
      activeUid
    );
  }, [
    isAuthLoading,
    activeScope,
    activeUid,
    hydratedScope,
    learningDataError,
    assignedWordIds,
    learnedWordIds,
    wordStatuses,
    practiceSessions,
  ]);

  useEffect(() => {
    if (
      isAuthLoading ||
      !activeScope ||
      hydratedScope !== activeScope ||
      learningDataError
    ) {
      return;
    }
    saveExamHistory(examHistory, activeUid);
  }, [
    isAuthLoading,
    activeScope,
    activeUid,
    hydratedScope,
    learningDataError,
    examHistory,
  ]);

  useEffect(() => {
    if (
      isAuthLoading ||
      !activeScope ||
      hydratedScope !== activeScope ||
      learningDataError
    ) {
      return;
    }
    saveArchiveExamHistory(archiveExamHistory, activeUid);
  }, [
    isAuthLoading,
    activeScope,
    activeUid,
    hydratedScope,
    learningDataError,
    archiveExamHistory,
  ]);

  useEffect(() => {
    if (
      isAuthLoading ||
      !activeScope ||
      hydratedScope !== activeScope ||
      learningDataError
    ) {
      return;
    }
    savePlacementResults(placementResults, activeUid);
  }, [
    isAuthLoading,
    activeScope,
    activeUid,
    hydratedScope,
    learningDataError,
    placementResults,
  ]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (prevAuthUidRef.current !== activeUid) {
      prevAuthUidRef.current = activeUid;
      syncedProfileRef.current = null;
      if (
        activeUid &&
        initialTabState.uid === activeUid &&
        initialTabState.level
      ) {
        setSelectedLevel(initialTabState.level);
      } else {
        setSelectedLevel(null);
      }
    }

    if (
      activeUid &&
      userProfile &&
      userProfile.uid === activeUid &&
      syncedProfileRef.current !== userProfile
    ) {
      syncedProfileRef.current = userProfile;
      setSelectedLevel(userProfile.selectedLevel || null);
    }
  }, [isAuthLoading, activeUid, userProfile, initialTabState]);

  useEffect(() => {
    if (isAuthLoading || !activeScope || hydratedScope !== activeScope) {
      return;
    }
    saveTabNavigationState({
      page: currentPage,
      level: selectedLevel,
      uid: activeUid,
    });
  }, [isAuthLoading, activeScope, hydratedScope, currentPage, selectedLevel, activeUid]);

  const handleNavigate = (pageId) => {
    const safePage = resolveInitialPageId(pageId);
    if (safePage === 'placement-test' && currentPage !== 'placement-test') {
      setPlacementReturnPage(currentPage || DEFAULT_PAGE);
    }
    if (safePage !== 'sign-in' && authStatusBanner) {
      setAuthStatusBanner('');
    }
    navigationStackRef.current = pushPageToHistory(
      navigationStackRef.current,
      safePage
    );
    setCurrentPage(safePage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const performBackNavigation = useCallback(() => {
    const { nextPage, nextStack, shouldExitApp } = popPageFromHistory(
      navigationStackRef.current,
      currentPageRef.current
    );

    if (shouldExitApp) {
      if (Capacitor.isNativePlatform()) {
        CapacitorApp.exitApp();
      }
      return;
    }

    navigationStackRef.current = nextStack;
    currentPageRef.current = nextPage;
    setCurrentPage(nextPage);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return undefined;
    }

    let listenerHandle = null;
    let disposed = false;

    CapacitorApp.addListener('backButton', () => {
      if (
        typeof document !== 'undefined' &&
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }

      if (typeof window !== 'undefined') {
        const backEvent = new CustomEvent('app:android-back', {
          cancelable: true,
        });
        if (!window.dispatchEvent(backEvent)) {
          return;
        }
      }

      performBackNavigation();
    }).then((handle) => {
      if (disposed) {
        handle.remove();
      } else {
        listenerHandle = handle;
      }
    });

    return () => {
      disposed = true;
      listenerHandle?.remove();
    };
  }, [performBackNavigation]);

  const handleSelectLevel = useCallback(
    async (levelCode) => {
      const validLevel = normalizeSelectedLevel(levelCode);
      if (!validLevel) {
        return {
          ok: false,
          level: selectedLevel,
          error: 'Please select a valid CEFR level (A1–C2).',
        };
      }

      if (!activeUid) {
        setSelectedLevel(validLevel);
        return { ok: true, level: validLevel };
      }

      if (validLevel === selectedLevel) {
        return { ok: true, level: validLevel, unchanged: true };
      }

      const targetUid = activeUid;
      try {
        const confirmedLevel = await saveSelectedLevel(validLevel);
        if (activeScopeRef.current !== targetUid || !confirmedLevel) {
          return {
            ok: false,
            level: selectedLevel,
            error: 'Your account state changed before the level could be saved.',
          };
        }
        setSelectedLevel(confirmedLevel);
        return { ok: true, level: confirmedLevel };
      } catch (error) {
        return {
          ok: false,
          level: selectedLevel,
          error:
            error instanceof Error
              ? error.message
              : 'Could not save your selected level to Cloud Firestore.',
        };
      }
    },
    [activeUid, saveSelectedLevel, selectedLevel]
  );

  const handleToggleLearnedWord = useCallback(
    async (wordId) => {
      if (!wordId) {
        return;
      }

      const prevLearned = learnedWordIdsRef.current;
      const wasLearned = prevLearned.includes(wordId);
      const nextLearned = wasLearned
        ? prevLearned.filter((id) => id !== wordId)
        : [...prevLearned, wordId];

      learnedWordIdsRef.current = nextLearned;
      setLearnedWordIds(nextLearned);
      setPracticeSyncError('');

      if (!activeUid) {
        return;
      }

      const targetUid = activeUid;
      const activeSession = practiceSessionsRef.current.find(
        (session) =>
          session.status === 'in_progress' &&
          Array.isArray(session.wordIds) &&
          session.wordIds.includes(wordId)
      );

      try {
        if (wasLearned) {
          await removeLearnedVocabularyWordInFirestore(targetUid, wordId);
        } else {
          await upsertLearnedVocabularyWordInFirestore(targetUid, wordId, {
            status: wordStatusesRef.current[wordId] || 'learned',
            sourceSessionId: activeSession?.id || null,
            existsAlready: false,
          });
        }
      } catch (error) {
        if (activeScopeRef.current === targetUid) {
          learnedWordIdsRef.current = prevLearned;
          setLearnedWordIds(prevLearned);
          setPracticeSyncError(
            error instanceof Error
              ? error.message
              : 'Could not update learned vocabulary in Cloud Firestore.'
          );
        }
      }
    },
    [activeUid]
  );

  const handleStartPracticeSession = useCallback(
    (levelCode, { allowPartial = false } = {}) => {
      if (!levelCode || isCreatingSessionRef.current) {
        return null;
      }

      const currentSessions = practiceSessionsRef.current;
      const hasPendingExam = currentSessions.some(
        (session) =>
          session.status === 'completed' &&
          !isSessionExamSubmitted(session, examHistoryRef.current)
      );
      if (hasPendingExam) {
        return null;
      }

      const existingInProgress = currentSessions.find(
        (session) =>
          session.level === levelCode &&
          session.status === 'in_progress' &&
          session.wordIds.some((id) =>
            vocabularyList.some((entry) => entry.id === id)
          )
      );
      if (existingInProgress) {
        return existingInProgress;
      }

      const excludedIds = getAllAssignedWordIds({
        assignedWordIds: assignedWordIdsRef.current,
        learnedWordIds: learnedWordIdsRef.current,
        practiceSessions: currentSessions,
      });

      const eligibleWords = getEligiblePracticeVocabulary(
        levelCode,
        vocabularyList,
        excludedIds
      );

      if (eligibleWords.length === 0) {
        return null;
      }

      if (eligibleWords.length < DAILY_SESSION_LIMIT && !allowPartial) {
        return null;
      }

      isCreatingSessionRef.current = true;
      setPracticeSyncError('');
      const selectedWords = eligibleWords.slice(0, DAILY_SESSION_LIMIT);
      const nowIso = new Date().toISOString();
      const newSession = {
        id: createPracticeSessionId(),
        level: levelCode,
        wordIds: selectedWords.map((word) => word.id),
        currentIndex: 0,
        status: 'in_progress',
        isPartial: selectedWords.length < DAILY_SESSION_LIMIT,
        examSubmitted: false,
        examAttemptIds: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null,
      };

      const nextSessions = [...currentSessions, newSession];
      practiceSessionsRef.current = nextSessions;
      setPracticeSessions(nextSessions);

      if (!activeUid) {
        window.setTimeout(() => {
          isCreatingSessionRef.current = false;
        }, 0);
        return newSession;
      }

      const targetUid = activeUid;
      enqueueSessionOp(newSession.id, () =>
        createPracticeSessionInFirestore(targetUid, newSession)
      )
        .catch((error) => {
          if (activeScopeRef.current !== targetUid) {
            return;
          }
          const rolledBack = practiceSessionsRef.current.filter(
            (session) => session.id !== newSession.id
          );
          practiceSessionsRef.current = rolledBack;
          setPracticeSessions(rolledBack);
          setPracticeSyncError(
            error instanceof Error
              ? error.message
              : 'Could not start and save your practice session to Cloud Firestore.'
          );
        })
        .finally(() => {
          isCreatingSessionRef.current = false;
        });

      return newSession;
    },
    [activeUid, vocabularyList, isSessionExamSubmitted, enqueueSessionOp]
  );

  const handleUpdatePracticeSessionIndex = useCallback(
    (sessionId, nextIndex) => {
      if (!sessionId || !Number.isInteger(nextIndex) || nextIndex < 0) {
        return;
      }

      let updatedSession = null;
      const nextSessions = practiceSessionsRef.current.map((session) => {
        if (session.id !== sessionId || session.status !== 'in_progress') {
          return session;
        }
        const clampedIndex = Math.min(nextIndex, session.wordIds.length - 1);
        if (clampedIndex === session.currentIndex) {
          return session;
        }
        updatedSession = {
          ...session,
          currentIndex: clampedIndex,
          updatedAt: new Date().toISOString(),
        };
        return updatedSession;
      });

      if (!updatedSession) {
        return;
      }

      practiceSessionsRef.current = nextSessions;
      setPracticeSessions(nextSessions);

      if (activeUid) {
        const targetUid = activeUid;
        const snapshotSession = updatedSession;
        enqueueSessionOp(sessionId, () =>
          updatePracticeSessionIndexInFirestore(
            targetUid,
            snapshotSession,
            snapshotSession.currentIndex
          )
        ).catch((error) => {
          if (activeScopeRef.current === targetUid) {
            setPracticeSyncError(
              error instanceof Error
                ? error.message
                : 'Could not sync your current card position.'
            );
          }
        });
      }
    },
    [activeUid, enqueueSessionOp]
  );

  const handleCompletePracticeSession = useCallback(
    async (sessionId) => {
      if (!sessionId) {
        return null;
      }

      const targetSession = practiceSessionsRef.current.find(
        (session) => session.id === sessionId
      );
      if (!targetSession || targetSession.status === 'completed') {
        return targetSession || null;
      }

      const nowIso = new Date().toISOString();
      const completedSessionPayload = {
        ...targetSession,
        status: 'completed',
        examSubmitted: Boolean(targetSession.examSubmitted),
        examAttemptIds: Array.isArray(targetSession.examAttemptIds)
          ? targetSession.examAttemptIds
          : [],
        updatedAt: nowIso,
        completedAt: nowIso,
      };

      if (activeUid) {
        const targetUid = activeUid;
        await enqueueSessionOp(sessionId, () =>
          completePracticeSessionInFirestore(targetUid, completedSessionPayload, {
            existingLearnedIds: learnedWordIdsRef.current,
            wordStatuses: wordStatusesRef.current,
          })
        );
        if (activeScopeRef.current !== targetUid) {
          return null;
        }
      }

      const nextSessions = practiceSessionsRef.current.map((session) =>
        session.id === sessionId ? completedSessionPayload : session
      );

      practiceSessionsRef.current = nextSessions;
      setPracticeSessions(nextSessions);

      const nextAssigned = mergeUniqueIds(
        assignedWordIdsRef.current,
        targetSession.wordIds
      );
      assignedWordIdsRef.current = nextAssigned;
      setAssignedWordIds(nextAssigned);

      const nextLearned = mergeUniqueIds(
        learnedWordIdsRef.current,
        targetSession.wordIds
      );
      learnedWordIdsRef.current = nextLearned;
      setLearnedWordIds(nextLearned);

      return completedSessionPayload;
    },
    [activeUid, enqueueSessionOp]
  );

  const handleSaveExamAttempt = useCallback(
    async (attempt) => {
      if (!attempt || !attempt.id) {
        return null;
      }

      const attemptWithMeta = {
        ...attempt,
        examType: 'daily',
        attemptNumber:
          attempt.attemptNumber ||
          computeNextAttemptNumber(examHistoryRef.current, {
            examType: 'daily',
            practiceSessionId: attempt.practiceSessionId || null,
          }),
      };

      let savedAttempt = attemptWithMeta;
      const linkedSession = attemptWithMeta.practiceSessionId
        ? practiceSessionsRef.current.find(
            (session) => session.id === attemptWithMeta.practiceSessionId
          ) || null
        : null;

      if (activeUid) {
        const targetUid = activeUid;
        const persistFn = () =>
          saveExamResultInFirestore(targetUid, attemptWithMeta, {
            linkedSession,
            existingAttempts: examHistoryRef.current,
          });

        savedAttempt = linkedSession
          ? await enqueueSessionOp(linkedSession.id, persistFn)
          : await persistFn();

        if (activeScopeRef.current !== targetUid || !savedAttempt) {
          return null;
        }
      }

      setExamHistory((prev) => {
        if (prev.some((item) => item.id === savedAttempt.id)) {
          return prev;
        }
        const next = [savedAttempt, ...prev];
        examHistoryRef.current = next;
        return next;
      });

      if (savedAttempt.practiceSessionId) {
        const nowIso = new Date().toISOString();
        const nextSessions = practiceSessionsRef.current.map((session) => {
          if (session.id !== savedAttempt.practiceSessionId) {
            return session;
          }
          return {
            ...session,
            examSubmitted: true,
            examAttemptIds: mergeUniqueIds(session.examAttemptIds || [], [
              savedAttempt.id,
            ]),
            updatedAt: nowIso,
          };
        });
        practiceSessionsRef.current = nextSessions;
        setPracticeSessions(nextSessions);
      }

      return savedAttempt;
    },
    [activeUid, enqueueSessionOp]
  );

  const handleSaveArchiveExamAttempt = useCallback(
    async (attempt) => {
      if (!attempt || !attempt.id) {
        return null;
      }

      const attemptWithMeta = {
        ...attempt,
        examType: 'archive',
        practiceSessionId: null,
        attemptNumber:
          attempt.attemptNumber ||
          computeNextAttemptNumber(archiveExamHistoryRef.current, {
            examType: 'archive',
            practiceSessionId: null,
          }),
      };

      let savedAttempt = attemptWithMeta;

      if (activeUid) {
        const targetUid = activeUid;
        savedAttempt = await saveExamResultInFirestore(targetUid, attemptWithMeta, {
          linkedSession: null,
          existingAttempts: archiveExamHistoryRef.current,
        });
        if (activeScopeRef.current !== targetUid || !savedAttempt) {
          return null;
        }
      }

      setArchiveExamHistory((prev) => {
        if (prev.some((item) => item.id === savedAttempt.id)) {
          return prev;
        }
        const next = [savedAttempt, ...prev];
        archiveExamHistoryRef.current = next;
        return next;
      });

      return savedAttempt;
    },
    [activeUid]
  );

  const handleSavePlacementResult = useCallback(
    async (result) => {
      if (!result || !result.id) {
        return null;
      }

      const existingMatch = placementResultsRef.current.find(
        (item) => item.id === result.id
      );
      if (existingMatch) {
        return { savedResult: existingMatch, syncWarning: '' };
      }

      const resultWithMeta = {
        ...result,
        attemptNumber:
          result.attemptNumber ||
          computeNextPlacementAttemptNumber(placementResultsRef.current),
      };

      let savedResult = resultWithMeta;
      let syncWarning = '';

      if (activeUid) {
        const targetUid = activeUid;
        try {
          const firestoreSaved = await savePlacementResultInFirestore(
            targetUid,
            resultWithMeta,
            { existingResults: placementResultsRef.current }
          );
          if (activeScopeRef.current !== targetUid) {
            return null;
          }
          if (firestoreSaved) {
            savedResult = firestoreSaved;
          }
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Unable to save placement result to Cloud Firestore.';
          if (message.toLowerCase().includes('permission denied')) {
            syncWarning =
              'Saved in this browser. Deploy the updated Firestore security rules to sync placement results across devices.';
          } else {
            throw error;
          }
        }
      }

      setPlacementResults((prev) => {
        if (prev.some((item) => item.id === savedResult.id)) {
          return prev;
        }
        const next = [savedResult, ...prev];
        placementResultsRef.current = next;
        return next;
      });

      return { savedResult, syncWarning };
    },
    [activeUid]
  );

  const handleOpenPendingExam = () => {
    handleNavigate('exam');
  };

  const handleSetWordStatus = useCallback(
    async (wordId, nextStatus) => {
      if (!wordId) {
        return;
      }
      const normalized =
        nextStatus === 'difficult' || nextStatus === 'mastered'
          ? nextStatus
          : 'learned';

      const prevStatuses = wordStatusesRef.current;
      const updated = { ...prevStatuses };
      if (normalized === 'learned') {
        delete updated[wordId];
      } else {
        updated[wordId] = normalized;
      }

      wordStatusesRef.current = updated;
      setWordStatuses(updated);

      if (!activeUid) {
        return;
      }

      const targetUid = activeUid;
      try {
        await upsertLearnedVocabularyWordInFirestore(targetUid, wordId, {
          status: normalized,
          existsAlready: learnedWordIdsRef.current.includes(wordId),
        });
      } catch (error) {
        if (activeScopeRef.current === targetUid) {
          wordStatusesRef.current = prevStatuses;
          setWordStatuses(prevStatuses);
        }
        throw error;
      }
    },
    [activeUid]
  );

  const isWorkspaceHydrated =
    !isAuthLoading &&
    !isLearningDataLoading &&
    !learningDataError &&
    Boolean(activeScope) &&
    hydratedScope === activeScope;

  const isPlacementInvitationOpen = shouldShowPlacementInvitation({
    isAuthLoading,
    currentUser,
    isProfileLoading,
    isWorkspaceHydrated,
    userProfile,
    currentPage,
  });

  const handleAcceptPlacementInvitation = async () => {
    if (isSavingPlacementInvitation) {
      return;
    }
    setPlacementInvitationError('');
    try {
      await savePlacementInvitationDecision('accepted');
      handleNavigate('placement-test');
    } catch (error) {
      setPlacementInvitationError(
        error instanceof Error
          ? error.message
          : 'Could not save your response right now. Please try again.'
      );
    }
  };

  const handleSkipPlacementInvitation = async () => {
    if (isSavingPlacementInvitation) {
      return;
    }
    setPlacementInvitationError('');
    try {
      await savePlacementInvitationDecision('skipped');
      handleNavigate('home');
    } catch (error) {
      setPlacementInvitationError(
        error instanceof Error
          ? error.message
          : 'Could not save your response right now. Please try again.'
      );
    }
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'sign-in':
        return (
          <SignInPage
            onNavigate={handleNavigate}
            statusBanner={authStatusBanner}
          />
        );
      case 'create-account':
        return <CreateAccountPage onNavigate={handleNavigate} />;
      case 'account':
        return (
          <AccountPage
            selectedLevel={selectedLevel}
            onSelectLevel={handleSelectLevel}
            onNavigate={handleNavigate}
            onSignedOut={() => {
              setAuthStatusBanner('You have been signed out.');
              handleNavigate('sign-in');
            }}
          />
        );
      case 'about':
        return <AboutPage onNavigate={handleNavigate} />;
      default:
        break;
    }

    if (learningDataError) {
      return (
        <div
          role="alert"
          className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-white p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Could not load your saved learning progress
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {learningDataError}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRetryLoadLearningData}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('account')}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
            >
              View Account
            </button>
          </div>
        </div>
      );
    }

    if (!isWorkspaceHydrated) {
      return (
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
          <p className="text-sm font-medium text-slate-600">
            Loading your learning workspace...
          </p>
        </div>
      );
    }

    switch (currentPage) {
      case 'exam':
        return (
          <ExamPage
            key={`exam-${activeScope}`}
            storageUid={activeUid}
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
            practiceSessions={practiceSessions}
            pendingExamSession={pendingExamSession}
            examHistory={examHistory}
            onSaveExamAttempt={handleSaveExamAttempt}
            onNavigate={handleNavigate}
            onNavigateBack={performBackNavigation}
          />
        );
      case 'daily-practice':
        return (
          <DailyPracticePage
            key={`daily-practice-${activeScope}`}
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
            assignedWordIds={assignedWordIds}
            learnedWordIds={learnedWordIds}
            practiceSessions={practiceSessions}
            pendingExamSession={pendingExamSession}
            practiceSyncError={practiceSyncError}
            onClearPracticeSyncError={() => setPracticeSyncError('')}
            onStartPracticeSession={handleStartPracticeSession}
            onUpdateSessionIndex={handleUpdatePracticeSessionIndex}
            onToggleLearnedWord={handleToggleLearnedWord}
            onCompleteSession={handleCompletePracticeSession}
            onOpenPendingExam={handleOpenPendingExam}
            onNavigate={handleNavigate}
          />
        );
      case 'expressions':
        return <ExpressionsPage />;
      case 'vocabulary':
        return <VocabularyPage vocabularyList={vocabularyList} />;
      case 'archive':
        return (
          <ArchivePage
            key={`archive-${activeScope}`}
            storageUid={activeUid}
            vocabularyList={vocabularyList}
            learnedWordIds={learnedWordIds}
            wordStatuses={wordStatuses}
            archiveExamHistory={archiveExamHistory}
            onSaveArchiveExamAttempt={handleSaveArchiveExamAttempt}
            onSetWordStatus={handleSetWordStatus}
            initialRevisionMode={false}
            onNavigate={handleNavigate}
          />
        );
      case 'revision':
        return (
          <ArchivePage
            key={`revision-${activeScope}`}
            storageUid={activeUid}
            vocabularyList={vocabularyList}
            learnedWordIds={learnedWordIds}
            wordStatuses={wordStatuses}
            archiveExamHistory={archiveExamHistory}
            onSaveArchiveExamAttempt={handleSaveArchiveExamAttempt}
            onSetWordStatus={handleSetWordStatus}
            initialRevisionMode={true}
            onNavigate={handleNavigate}
          />
        );
      case 'lesson':
        return (
          <LessonPage
            onNavigate={handleNavigate}
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
          />
        );
      case 'levels':
        return (
          <LevelSelectionPage
            onNavigate={handleNavigate}
            selectedLevel={selectedLevel}
            onSelectLevel={handleSelectLevel}
          />
        );
      case 'placement-test':
        return (
          <PlacementTestPage
            key={`placement-${activeScope}`}
            storageUid={activeUid}
            vocabularyList={vocabularyList}
            selectedLevel={selectedLevel}
            onSelectLevel={handleSelectLevel}
            placementResults={placementResults}
            onSavePlacementResult={handleSavePlacementResult}
            returnPage={placementReturnPage}
            onNavigate={handleNavigate}
          />
        );
      case 'progress':
        return (
          <ProgressPage
            key={`progress-${activeScope}`}
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
            learnedWordIds={learnedWordIds}
            wordStatuses={wordStatuses}
            practiceSessions={practiceSessions}
            examHistory={examHistory}
            onNavigate={handleNavigate}
          />
        );
      case 'home':
      default:
        return (
          <HomePage
            onNavigate={handleNavigate}
            selectedLevel={selectedLevel}
            onSelectLevel={handleSelectLevel}
            pendingExamSession={pendingExamSession}
            onOpenPendingExam={handleOpenPendingExam}
            onStartPracticeSession={handleStartPracticeSession}
          />
        );
    }
  };

  return (
    <MainLayout currentPage={currentPage} onNavigate={handleNavigate}>
      {renderPage()}
      <PlacementInvitationModal
        isOpen={isPlacementInvitationOpen}
        isSaving={isSavingPlacementInvitation}
        errorMessage={placementInvitationError}
        onTakePlacementTest={handleAcceptPlacementInvitation}
        onSkip={handleSkipPlacementInvitation}
      />
    </MainLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
