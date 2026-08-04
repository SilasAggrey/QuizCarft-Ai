import { useState } from 'react';

const DIFFICULTY_LABELS = { 1: 'Basic', 2: 'Intermediate', 3: 'Advanced' };

export default function Flashcards({ quiz, onExit }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const total = quiz.questions.length;
  const card = quiz.questions[index];

  const go = (dir) => {
    const nextIndex = Math.min(Math.max(index + dir, 0), total - 1);
    setIndex(nextIndex);
    setFlipped(false);
  };

  return (
    <section className="card flashcard">
      <div className="progress">
        <div className="progress-bar">
          <div style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <span>
          Card {index + 1} of {total}
        </span>
        <button className="btn ghost" style={{ padding: '6px 12px', fontSize: 13 }} onClick={onExit}>
          Exit
        </button>
      </div>

      <div className="q-meta">
        <span className={`difficulty d${card.difficulty}`}>{DIFFICULTY_LABELS[card.difficulty]}</span>
      </div>

      <div className="fc-inner" onClick={() => setFlipped((f) => !f)}>
        {!flipped ? (
          <div>
            <div className="fc-label">TERM — click to flip</div>
            <h3>{card.term}</h3>
          </div>
        ) : (
          <div>
            <div className="fc-label">DEFINITION</div>
            <p>{card.definition}</p>
          </div>
        )}
      </div>

      <div className="fc-controls">
        <button className="btn ghost" onClick={() => go(-1)} disabled={index === 0}>
          Previous
        </button>
        <button
          className="btn"
          onClick={() => setFlipped((f) => !f)}
          style={{ flex: 1 }}
        >
          {flipped ? 'Show term' : 'Show answer'}
        </button>
        <button className="btn ghost" onClick={() => go(1)} disabled={index === total - 1}>
          Next
        </button>
      </div>
    </section>
  );
}
