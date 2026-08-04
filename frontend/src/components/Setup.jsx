import { useEffect, useState } from 'react';
import { getTopics, createQuiz } from '../api.js';

const DIFFICULTY_LABELS = { 1: 'Basic', 2: 'Intermediate', 3: 'Advanced' };

export default function Setup({ onStart }) {
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState('quiz');
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getTopics()
      .then((data) => setTopics(data.topics || []))
      .catch(() => {});
  }, []);

  const start = async (e) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError('Please enter a topic.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const quiz = await createQuiz({ topic: topic.trim(), count, mode });
      onStart(quiz);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <section className="card hero">
        <h2>Learn faster with active recall</h2>
        <p>
          Pick any subject, choose how many questions you want, and let AI generate a
          personalized quiz — complete with instant feedback and tutor-style explanations.
        </p>
        <div className="stats">
          <div className="stat">
            <b>Any topic</b>
            <span>From algebra to zoology</span>
          </div>
          <div className="stat">
            <b>Instant feedback</b>
            <span>Tutor-style explanations</span>
          </div>
          <div className="stat">
            <b>Adaptive</b>
            <span>Difficulty adjusts to you</span>
          </div>
        </div>
      </section>

      <form className="card" onSubmit={start}>
        {error && <div className="error-banner">{error}</div>}

        <div className="field">
          <label htmlFor="topic">Subject / topic</label>
          <input
            id="topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. World War II, Python, organic chemistry…"
          />
          <div className="suggestions">
            {topics.map((t) => (
              <button
                key={t.key}
                type="button"
                className="chip"
                onClick={() => setTopic(t.key)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Format</label>
          <div className="mode-toggle">
            <button
              type="button"
              className={`mode-btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => setMode('quiz')}
            >
              <b>Quiz</b>
              <span>Multiple choice + feedback</span>
            </button>
            <button
              type="button"
              className={`mode-btn ${mode === 'flashcards' ? 'active' : ''}`}
              onClick={() => setMode('flashcards')}
            >
              <b>Flashcards</b>
              <span>Term &amp; definition review</span>
            </button>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="count">Number of questions ({count})</label>
            <input
              id="count"
              type="range"
              min={5}
              max={30}
              step={1}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              style={{ width: '100%' }}
            />
            <div style={{ fontSize: 12, color: '#9aa0c3' }}>
              Difficulty mix: {DIFFICULTY_LABELS[1]} · {DIFFICULTY_LABELS[2]} · {DIFFICULTY_LABELS[3]}
            </div>
          </div>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? 'Generating…' : 'Generate quiz'}
          </button>
        </div>
      </form>
    </>
  );
}
