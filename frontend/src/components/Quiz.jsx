import { useMemo, useState } from 'react';
import { submitAnswer, flagQuestion } from '../api.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const DIFFICULTY_LABELS = { 1: 'Basic', 2: 'Intermediate', 3: 'Advanced' };

export default function Quiz({ quiz, onFinish, onExit }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);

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
    setReporting(false);
    setReportReason('');
    setReportSent(false);
  };

  const report = async () => {
    try {
      await flagQuestion(quiz.id, { questionId: q.id, reason: reportReason });
      setReportSent(true);
      setReporting(false);
    } catch {
      setReporting(false);
    }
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
          <div style={{ marginTop: 10 }}>
            {reportSent ? (
              <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>
                Thanks — this question has been flagged for review.
              </span>
            ) : reporting ? (
              <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <input
                  type="text"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="What seems wrong? (optional)"
                />
                <div className="actions" style={{ marginTop: 0 }}>
                  <button className="btn ghost" style={{ padding: '8px 14px' }} onClick={report}>
                    Send report
                  </button>
                  <button
                    className="btn ghost"
                    style={{ padding: '8px 14px' }}
                    onClick={() => setReporting(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="btn ghost"
                style={{ padding: '6px 12px', fontSize: 13 }}
                onClick={() => setReporting(true)}
              >
                Report a problem with this question
              </button>
            )}
          </div>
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
