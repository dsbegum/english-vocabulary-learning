import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MainLayout from './components/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import LevelSelectionPage from './pages/LevelSelectionPage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import DailyPracticePage from './pages/DailyPracticePage.jsx';
import ExamPage from './pages/ExamPage.jsx';
import VocabularyPage from './pages/VocabularyPage.jsx';
import ExpressionsPage from './pages/ExpressionsPage.jsx';
import AddVocabularyPage from './pages/AddVocabularyPage.jsx';
import ArchivePage from './pages/ArchivePage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import SignInPage from './pages/SignInPage.jsx';
import CreateAccountPage from './pages/CreateAccountPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { vocabulary as initialVocabulary } from './data/vocabulary.js';
import { DEFAULT_PAGE, getPageTitle } from './utils/navigation.js';
import {
  createPracticeSessionId,
  getAllAssignedWordIds,
  loadExamHistory,
  loadPracticeProgress,
  loadTabNavigationState,
  mergeUniqueIds,
  saveExamHistory,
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
    saveSelectedLevel,
  } = useAuth();

  const [initialTabState] = useState(() => loadTabNavigationState());
  const [currentPage, setCurrentPage] = useState(
    () => initialTabState.page || DEFAULT_PAGE
  );
  const [selectedLevel, setSelectedLevel] = useState(() =>
    initialTabState.uid === null ? initialTabState.level : null
  );
  const [vocabularyList, setVocabularyList] = useState(initialVocabulary);
  const [initialProgress] = useState(() => loadPracticeProgress());
  const [assignedWordIds, setAssignedWordIds] = useState(
    initialProgress.assignedWordIds
  );
  const [learnedWordIds, setLearnedWordIds] = useState(
    initialProgress.learnedWordIds
  );
  const [wordStatuses, setWordStatuses] = useState(
    initialProgress.wordStatuses || {}
  );
  const [practiceSessions, setPracticeSessions] = useState(
    initialProgress.practiceSessions || []
  );
  const [examHistory, setExamHistory] = useState(() => loadExamHistory());
  const [authStatusBanner, setAuthStatusBanner] = useState('');

  const prevAuthUidRef = useRef(null);
  const syncedProfileUidRef = useRef(null);
  const practiceSessionsRef = useRef(practiceSessions);
  practiceSessionsRef.current = practiceSessions;
  const examHistoryRef = useRef(examHistory);
  examHistoryRef.current = examHistory;
  const isCreatingSessionRef = useRef(false);

  const isSessionExamSubmitted = useCallback((session, history = examHistoryRef.current) => {
    if (!session || session.status !== 'completed') {
      return false;
    }
    if (session.examSubmitted) {
      return true;
    }
    return history.some((attempt) => attempt.practiceSessionId === session.id);
  }, []);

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

  useEffect(() => {
    savePracticeProgress({
      assignedWordIds,
      learnedWordIds,
      wordStatuses,
      practiceSessions,
    });
  }, [assignedWordIds, learnedWordIds, wordStatuses, practiceSessions]);

  useEffect(() => {
    saveExamHistory(examHistory);
  }, [examHistory]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    const activeUid = currentUser?.uid || null;
    if (prevAuthUidRef.current !== activeUid) {
      prevAuthUidRef.current = activeUid;
      syncedProfileUidRef.current = null;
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
      syncedProfileUidRef.current !== activeUid
    ) {
      syncedProfileUidRef.current = activeUid;
      if (userProfile.selectedLevel) {
        setSelectedLevel(userProfile.selectedLevel);
      }
    }
  }, [isAuthLoading, currentUser, userProfile, initialTabState]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }
    saveTabNavigationState({
      page: currentPage,
      level: selectedLevel,
      uid: currentUser?.uid || null,
    });
  }, [isAuthLoading, currentPage, selectedLevel, currentUser]);

  const handleNavigate = (pageId) => {
    if (pageId !== 'sign-in' && authStatusBanner) {
      setAuthStatusBanner('');
    }
    setCurrentPage(pageId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectLevel = (levelCode) => {
    setSelectedLevel(levelCode);
    if (currentUser?.uid) {
      saveSelectedLevel(levelCode);
    }
  };

  const handleAddVocabulary = (newEntry) => {
    setVocabularyList((prev) => [...prev, newEntry]);
  };

  const handleToggleLearnedWord = (wordId) => {
    if (!wordId) {
      return;
    }
    setLearnedWordIds((prev) =>
      prev.includes(wordId)
        ? prev.filter((id) => id !== wordId)
        : [...prev, wordId]
    );
  };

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
        assignedWordIds,
        learnedWordIds,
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

      window.setTimeout(() => {
        isCreatingSessionRef.current = false;
      }, 0);

      return newSession;
    },
    [assignedWordIds, learnedWordIds, vocabularyList, isSessionExamSubmitted]
  );

  const handleUpdatePracticeSessionIndex = useCallback((sessionId, nextIndex) => {
    if (!sessionId || !Number.isInteger(nextIndex) || nextIndex < 0) {
      return;
    }

    let didUpdate = false;
    const nextSessions = practiceSessionsRef.current.map((session) => {
      if (session.id !== sessionId || session.status !== 'in_progress') {
        return session;
      }
      const clampedIndex = Math.min(nextIndex, session.wordIds.length - 1);
      if (clampedIndex === session.currentIndex) {
        return session;
      }
      didUpdate = true;
      return {
        ...session,
        currentIndex: clampedIndex,
        updatedAt: new Date().toISOString(),
      };
    });

    if (!didUpdate) {
      return;
    }

    practiceSessionsRef.current = nextSessions;
    setPracticeSessions(nextSessions);
  }, []);

  const handleCompletePracticeSession = useCallback((sessionId) => {
    if (!sessionId) {
      return;
    }

    const targetSession = practiceSessionsRef.current.find(
      (session) => session.id === sessionId
    );
    if (!targetSession || targetSession.status === 'completed') {
      return;
    }

    const nowIso = new Date().toISOString();
    const nextSessions = practiceSessionsRef.current.map((session) =>
      session.id === sessionId
        ? {
            ...session,
            status: 'completed',
            examSubmitted: Boolean(session.examSubmitted),
            examAttemptIds: Array.isArray(session.examAttemptIds)
              ? session.examAttemptIds
              : [],
            updatedAt: nowIso,
            completedAt: nowIso,
          }
        : session
    );

    practiceSessionsRef.current = nextSessions;
    setPracticeSessions(nextSessions);
    setAssignedWordIds((prev) => mergeUniqueIds(prev, targetSession.wordIds));
    setLearnedWordIds((prev) => mergeUniqueIds(prev, targetSession.wordIds));
  }, []);

  const handleSaveExamAttempt = useCallback((attempt) => {
    if (!attempt || !attempt.id) {
      return;
    }

    setExamHistory((prev) => {
      const next = [attempt, ...prev];
      examHistoryRef.current = next;
      return next;
    });

    if (attempt.practiceSessionId) {
      const nowIso = new Date().toISOString();
      const nextSessions = practiceSessionsRef.current.map((session) => {
        if (session.id !== attempt.practiceSessionId) {
          return session;
        }
        return {
          ...session,
          examSubmitted: true,
          examAttemptIds: mergeUniqueIds(session.examAttemptIds || [], [attempt.id]),
          updatedAt: nowIso,
        };
      });
      practiceSessionsRef.current = nextSessions;
      setPracticeSessions(nextSessions);
    }
  }, []);

  const handleOpenPendingExam = () => {
    if (pendingExamSession?.level && pendingExamSession.level !== selectedLevel) {
      setSelectedLevel(pendingExamSession.level);
    }
    handleNavigate('exam');
  };

  const handleSetWordStatus = (wordId, nextStatus) => {
    if (!wordId) {
      return;
    }
    const normalized =
      nextStatus === 'difficult' || nextStatus === 'mastered'
        ? nextStatus
        : 'learned';

    setWordStatuses((prev) => {
      const updated = { ...prev };
      if (normalized === 'learned') {
        delete updated[wordId];
      } else {
        updated[wordId] = normalized;
      }
      return updated;
    });
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'exam':
        return (
          <ExamPage
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
            practiceSessions={practiceSessions}
            pendingExamSession={pendingExamSession}
            examHistory={examHistory}
            onSaveExamAttempt={handleSaveExamAttempt}
            onNavigate={handleNavigate}
          />
        );
      case 'daily-practice':
        return (
          <DailyPracticePage
            selectedLevel={selectedLevel}
            vocabularyList={vocabularyList}
            assignedWordIds={assignedWordIds}
            learnedWordIds={learnedWordIds}
            practiceSessions={practiceSessions}
            pendingExamSession={pendingExamSession}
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
        return (
          <VocabularyPage
            vocabularyList={vocabularyList}
            onNavigate={handleNavigate}
          />
        );
      case 'archive':
        return (
          <ArchivePage
            key="archive"
            vocabularyList={vocabularyList}
            learnedWordIds={learnedWordIds}
            wordStatuses={wordStatuses}
            onSetWordStatus={handleSetWordStatus}
            initialRevisionMode={false}
            onNavigate={handleNavigate}
          />
        );
      case 'revision':
        return (
          <ArchivePage
            key="revision"
            vocabularyList={vocabularyList}
            learnedWordIds={learnedWordIds}
            wordStatuses={wordStatuses}
            onSetWordStatus={handleSetWordStatus}
            initialRevisionMode={true}
            onNavigate={handleNavigate}
          />
        );
      case 'add-vocabulary':
        return (
          <AddVocabularyPage
            vocabularyList={vocabularyList}
            onAddVocabulary={handleAddVocabulary}
          />
        );
      case 'lesson':
        return (
          <LessonPage
            onNavigate={handleNavigate}
            selectedLevel={selectedLevel}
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
            onNavigate={handleNavigate}
            onSignedOut={() => {
              setAuthStatusBanner('You have been signed out.');
              handleNavigate('sign-in');
            }}
          />
        );
      case 'about':
        return <AboutPage onNavigate={handleNavigate} />;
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
