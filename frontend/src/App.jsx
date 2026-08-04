import { useEffect, useState } from 'react';
import Setup from './components/Setup.jsx';
import Quiz from './components/Quiz.jsx';
import Flashcards from './components/Flashcards.jsx';
import Results from './components/Results.jsx';
import { health, getResult } from './api.js';

export default function App() {
  const [view, setView] = useState('setup');
  const [quiz, setQuiz] = useState(null);
  const [result, setResult] = useState(null);
  const [llmConfigured, setLlmConfigured] = useState(false);

  useEffect(() => {
    health()
      .then((h) => setLlmConfigured(Boolean(h.llmConfigured)))
      .catch(() => {});
  }, []);

  const startQuiz = (created) => {
    setQuiz(created);
    setResult(null);
    setView(created.mode === 'flashcards' ? 'flashcards' : 'quiz');
  };

  const finish = async (quizId) => {
    const res = await getResult(quizId);
    setResult(res);
    setView('results');
  };

  const backToSetup = () => {
    setQuiz(null);
    setResult(null);
    setView('setup');
  };

  const retrySame = () => {
    setQuiz(null);
    setResult(null);
    setView('setup');
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand" onClick={backToSetup}>
          <div className="logo">Q</div>
          <div>
            <h1>QuizCraft AI</h1>
            <p className="tagline">Personalized quizzes for any subject, generated in seconds</p>
          </div>
        </div>
        <span className={`ai-badge ${llmConfigured ? 'on' : ''}`}>
          {llmConfigured ? 'AI engine' : 'Question bank'}
        </span>
      </header>

      {view === 'setup' && <Setup onStart={startQuiz} />}

      {view === 'quiz' && quiz && (
        <Quiz quiz={quiz} onFinish={finish} onExit={backToSetup} />
      )}

      {view === 'flashcards' && quiz && (
        <Flashcards quiz={quiz} onExit={backToSetup} />
      )}

      {view === 'results' && result && (
        <Results result={result} onRetry={retrySame} onNew={backToSetup} />
      )}

      <footer className="footer">
        QuizCraft AI · Active recall is the scientifically proven way to learn.
      </footer>
    </div>
  );
}
