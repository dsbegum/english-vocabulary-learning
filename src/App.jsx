import { useEffect, useState } from 'react';
import MainLayout from './components/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import LevelSelectionPage from './pages/LevelSelectionPage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import VocabularyPage from './pages/VocabularyPage.jsx';
import ExpressionsPage from './pages/ExpressionsPage.jsx';
import AddVocabularyPage from './pages/AddVocabularyPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import { vocabulary as initialVocabulary } from './data/vocabulary.js';
import { DEFAULT_PAGE, getPageTitle } from './utils/navigation.js';

export default function App() {
  const [currentPage, setCurrentPage] = useState(DEFAULT_PAGE);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [vocabularyList, setVocabularyList] = useState(initialVocabulary);

  useEffect(() => {
    document.title = getPageTitle(currentPage);
  }, [currentPage]);

  const handleNavigate = (pageId) => {
    setCurrentPage(pageId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddVocabulary = (newEntry) => {
    setVocabularyList((prev) => [...prev, newEntry]);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'expressions':
        return <ExpressionsPage />;
      case 'vocabulary':
        return (
          <VocabularyPage
            vocabularyList={vocabularyList}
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
            onSelectLevel={setSelectedLevel}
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
            onSelectLevel={setSelectedLevel}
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
