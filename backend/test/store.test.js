// Unit tests for the quiz store: grading, adaptive difficulty, caching,
// and quality flagging. Uses an in-memory database.

import { describe, it, expect } from 'vitest';
import { createQuiz, submitAnswer, getResult, flagQuestion, getQuiz } from '../src/store.js';

describe('store', () => {
  it('creates a bank quiz without an LLM key', async () => {
    const quiz = await createQuiz({ topic: 'Python', count: 5, mode: 'quiz' });
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.source).toBe('bank');
    expect(quiz.mode).toBe('quiz');
  });

  it('creates flashcards and exposes only term/definition', async () => {
    const quiz = await createQuiz({ topic: 'History', count: 4, mode: 'flashcards' });
    expect(quiz.questions).toHaveLength(4);
    expect(quiz.questions[0]).toHaveProperty('term');
    expect(quiz.questions[0]).toHaveProperty('definition');
    expect(quiz.questions[0]).not.toHaveProperty('answerIndex');
  });

  it('clamps the question count', async () => {
    const quiz = await createQuiz({ topic: 'Math', count: 999, mode: 'quiz' });
    expect(quiz.questions.length).toBeLessThanOrEqual(50);
  });

  it('grades answers and updates streaks', async () => {
    const quiz = await createQuiz({ topic: 'Grammar', count: 5, mode: 'quiz' });
    const q1 = quiz.questions[0];

    const first = submitAnswer(quiz.id, q1.id, q1.answerIndex);
    expect(first.correct).toBe(true);
    expect(first.streak).toBe(1);
    expect(first.bestStreak).toBe(1);

    const q2 = quiz.questions[1];
    const wrongIdx = q2.answerIndex === 0 ? 1 : 0;
    const second = submitAnswer(quiz.id, q2.id, wrongIdx);
    expect(second.correct).toBe(false);
    expect(second.streak).toBe(0);
    expect(second.bestStreak).toBe(1);
  });

  it('rejects invalid answer indices', async () => {
    const quiz = await createQuiz({ topic: 'Science', count: 3, mode: 'quiz' });
    const res = submitAnswer(quiz.id, quiz.questions[0].id, 99);
    expect(res.status).toBe(400);
  });

  it('rejects answering the same question twice', async () => {
    const quiz = await createQuiz({ topic: 'Geography', count: 3, mode: 'quiz' });
    const q = quiz.questions[0];
    submitAnswer(quiz.id, q.id, q.answerIndex);
    const res = submitAnswer(quiz.id, q.id, q.answerIndex);
    expect(res.status).toBe(409);
  });

  it('computes a result with the correct score', async () => {
    const quiz = await createQuiz({ topic: 'Web', count: 4, mode: 'quiz' });
    for (const q of quiz.questions) {
      submitAnswer(quiz.id, q.id, q.answerIndex);
    }
    const result = getResult(quiz.id);
    expect(result.score).toBe(100);
    expect(result.correct).toBe(4);
    expect(result.answered).toBe(4);
    expect(result.graded).toHaveLength(4);
  });

  it('serves repeat generations from cache', async () => {
    const a = await createQuiz({ topic: 'JavaScript', count: 5, mode: 'quiz' });
    const b = await createQuiz({ topic: 'JavaScript', count: 5, mode: 'quiz' });
    expect(a.source).toBe('bank');
    expect(b.source).toBe('cache');
    expect(b.questions).toHaveLength(5);
  });

  it('flags a question for review', async () => {
    const quiz = await createQuiz({ topic: 'History', count: 3, mode: 'quiz' });
    const res = flagQuestion(quiz.id, quiz.questions[0].id, 'answer looks wrong');
    expect(res).toEqual({ ok: true });
  });

  it('returns null for a missing quiz', async () => {
    expect(getQuiz('does-not-exist')).toBeNull();
  });
});
