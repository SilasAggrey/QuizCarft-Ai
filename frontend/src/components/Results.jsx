const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function verdict(score) {
  if (score >= 90) return { title: 'Outstanding!', sub: 'You have mastered this topic.' };
  if (score >= 75) return { title: 'Great job', sub: 'Solid understanding with room to polish.' };
  if (score >= 50) return { title: 'Good effort', sub: 'Review the explanations below to solidify your knowledge.' };
  return { title: 'Keep practicing', sub: 'Review the explanations and try again — active recall builds mastery.' };
}

export default function Results({ result, onRetry, onNew }) {
  const v = verdict(result.score);
  const unanswered = result.total - result.answered;

  return (
    <>
      <section className="card results-score">
        <div className="score-circle" style={{ '--score': result.score }}>
          <div>{result.score}%</div>
        </div>
        <p className="verdict">{v.title}</p>
        <p className="sub-verdict">{v.sub}</p>

        <div className="stats" style={{ marginTop: 22 }}>
          <div className="stat">
            <b>{result.topic}</b>
            <span>Topic</span>
          </div>
          <div className="stat">
            <b>
              {result.correct}/{result.answered}
            </b>
            <span>Correct</span>
          </div>
          <div className="stat">
            <b>{result.bestStreak}</b>
            <span>Best streak</span>
          </div>
          <div className="stat">
            <b>Lv {result.activeDifficulty}</b>
            <span>Final difficulty</span>
          </div>
        </div>
      </section>

      {unanswered > 0 && (
        <section className="card" style={{ borderColor: 'rgba(251,191,36,0.4)' }}>
          <p style={{ color: 'var(--amber)', margin: 0 }}>
            {unanswered} question{unanswered > 1 ? 's' : ''} left unanswered — they are not counted in
            your score.
          </p>
        </section>
      )}

      {result.answered > 0 && (
        <section className="card">
          <h3 style={{ margin: '0 0 16px' }}>Review &amp; explanations</h3>
          {result.graded.map((g) => (
            <div key={g.questionId} className="review-item">
              <h4>{g.question}</h4>
              <span className={`status ${g.correct ? 'good' : 'bad'}`}>
                {g.correct ? 'Correct' : 'Incorrect'}
              </span>
              <p>
                <strong>Your answer:</strong> {LETTERS[g.selected] ?? '—'}
                {!g.correct && (
                  <>
                    {' '}· <strong>Correct:</strong> {LETTERS[g.correctAnswerIndex]}
                  </>
                )}
              </p>
              {g.explanation && <p>Why: {g.explanation}</p>}
            </div>
          ))}
        </section>
      )}

      <div className="actions">
        <button className="btn" onClick={onRetry}>
          Try this topic again
        </button>
        <button className="btn ghost" onClick={onNew}>
          New topic
        </button>
      </div>
    </>
  );
}
