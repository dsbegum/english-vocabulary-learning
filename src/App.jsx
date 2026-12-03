import { useEffect, useRef, useState } from 'react';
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
  loadExamHistory,
  loadPracticeProgress,
  mergeUniqueIds,
  saveExamHistory,
  savePracticeProgress,
} from './utils/practiceStorage.js';

function AppContent() {
  const {
    currentUser,
    isAuthLoading,
    userProfile,
    saveSelectedLevel,
  } = useAuth();

  const [currentPage, setCurrentPage] = useState(DEFAULT_PAGE);
  const [selectedLevel, setSelectedLevel] = useState(null);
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
  const [examHistory, setExamHistory] = useState(() => loadExamHistory());
  const [authStatusBanner, setAuthStatusBanner] = useState('');

  const prevAuthUidRef = useRef(null);
  const syncedProfileUidRef = useRef(null);

  useEffect(() => {
    document.title = getPageTitle(currentPage);
  }, [currentPage]);

  useEffect(() => {
    savePracticeProgress({ assignedWordIds, learnedWordIds, wordStatuses });
  }, [assignedWordIds, learnedWordIds, wordStatuses]);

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
      setSelectedLevel(null);
    }

    if (
      activeUid &&
      userProfile &&
      userProfile.uid === activeUid &&
      syncedProfileUidRef.current !== activeUid
    ) {
      syncedProfileUidRef.current = activeUid;
      setSelectedLevel(userProfile.selectedLevel || null);
    }
  }, [isAuthLoading, currentUser, userProfile]);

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

  const handleCompletePracticeSession = (completedNewWordIds) => {
    if (!Array.isArray(completedNewWordIds) || completedNewWordIds.length === 0) {
      return;
    }
    setAssignedWordIds((prev) => mergeUniqueIds(prev, completedNewWordIds));
    setLearnedWordIds((prev) => mergeUniqueIds(prev, completedNewWordIds));
  };

  const handleSaveExamAttempt = (attempt) => {
    if (!attempt || !attempt.id) {
      return;
    }
    setExamHistory((prev) => [attempt, ...prev]);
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
            onToggleLearnedWord={handleToggleLearnedWord}
            onCompleteSession={handleCompletePracticeSession}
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
