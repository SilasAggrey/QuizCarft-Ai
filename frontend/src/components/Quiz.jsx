import { useMemo, useState } from 'react';
import { submitAnswer } from '../api.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const DIFFICULTY_LABELS = { 1: 'Basic', 2: 'Intermediate', 3: 'Advanced' };

export default function Quiz({ quiz, onFinish, onExit }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const total = quiz.questions.length;
  const q = quiz.questions[index];
  const isLast = index === total - 1;

  const sorted = useMemo(
    () => [...q.options].map((text, i) => ({ i, text })).sort((a, b) => a.i - b.i),
    [q],
  );

  const answer = async () => {
    if (selected == null || submitting) return;
    setSubmitting(true);
    try {
      const fb = await submitAnswer(quiz.id, {
        questionId: q.id,
        answerIndex: selected,
      });
      setFeedback(fb);
    } catch {
      setFeedback({ error: true });
    } finally {
      setSubmitting(false);
    }
  };

  const next = async () => {
    if (isLast) {
      await onFinish(quiz.id);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setFeedback(null);
  };

  const reveal = feedback && !feedback.error;

  return (
    <section className="card">
      <div className="progress">
        <div className="progress-bar">
          <div style={{ width: `${((index + (reveal ? 1 : 0)) / total) * 100}%` }} />
        </div>
        <span>
          Question {Math.min(index + 1, total)} of {total}
        </span>
        <button className="btn ghost" style={{ padding: '6px 12px', fontSize: 13 }} onClick={onExit}>
          Exit
        </button>
      </div>

      <div className="q-meta">
        <span className={`difficulty d${q.difficulty}`}>{DIFFICULTY_LABELS[q.difficulty]}</span>
        {feedback && !feedback.error && feedback.streak > 1 && (
          <span className="streak">Streak: {feedback.streak}</span>
        )}
      </div>

      <h3 className="question">{q.question}</h3>

      <div className="options">
        {sorted.map(({ i, text }) => {
          let cls = 'option';
          if (reveal) {
            if (i === feedback.correctAnswerIndex) cls += ' correct';
            else if (i === selected && i !== feedback.correctAnswerIndex) cls += ' incorrect';
            else cls += '';
          } else if (i === selected) {
            cls += ' selected';
          }
          return (
            <button
              key={i}
              type="button"
              className={cls}
              disabled={Boolean(feedback)}
              onClick={() => setSelected(i)}
            >
              <span className="letter">{LETTERS[i]}</span>
              <span>{text}</span>
            </button>
          );
        })}
      </div>

      {reveal && (
        <div className={`feedback ${feedback.correct ? 'ok' : 'no'}`}>
          <div className="fb-title">
            {feedback.correct ? 'Correct!' : 'Not quite'}
          </div>
          <p>
            The correct answer is <strong>{LETTERS[feedback.correctAnswerIndex]}</strong>.
          </p>
          {feedback.explanation && (
            <p className="explain">Why: {feedback.explanation}</p>
          )}
        </div>
      )}

      <div className="actions">
        {!reveal ? (
          <button className="btn block" onClick={answer} disabled={selected == null || submitting}>
            {submitting ? 'Checking…' : 'Check answer'}
          </button>
        ) : (
          <button className="btn block" onClick={next}>
            {isLast ? 'See results' : 'Next question'}
          </button>
        )}
      </div>
    </section>
  );
}
