// Integration tests for the HTTP API using supertest.
// Runs against an in-memory database.

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';

function createQuiz(payload) {
  return request(app).post('/api/quiz').send(payload);
}

describe('API', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.db).toBe(true);
  });

  it('lists suggested topics', async () => {
    const res = await request(app).get('/api/topics');
    expect(res.status).toBe(200);
    expect(res.body.topics.length).toBeGreaterThan(5);
  });

  it('rejects a quiz without a topic', async () => {
    const res = await createQuiz({ count: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('creates a quiz and hides the answers', async () => {
    const res = await createQuiz({ topic: 'JavaScript', count: 4, mode: 'quiz' });
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(4);
    const q = res.body.questions[0];
    expect(q).toHaveProperty('question');
    expect(q).toHaveProperty('options');
    expect(q).not.toHaveProperty('answerIndex');
    expect(q).not.toHaveProperty('explanation');
  });

  it('returns 404 for an unknown quiz', async () => {
    const res = await request(app).get('/api/quiz/nope');
    expect(res.status).toBe(404);
  });

  it('grades an answer end-to-end', async () => {
    const created = await createQuiz({ topic: 'Math', count: 3, mode: 'quiz' });
    const q = created.body.questions[0];

    const answerRes = await request(app)
      .post(`/api/quiz/${created.body.id}/answer`)
      .send({ questionId: q.id, answerIndex: 0 });
    expect(answerRes.status).toBe(200);
    expect(answerRes.body).toHaveProperty('correct');

    const resultRes = await request(app).get(`/api/quiz/${created.body.id}/result`);
    expect(resultRes.status).toBe(200);
    expect(resultRes.body.answered).toBe(1);
    expect(resultRes.body.graded).toHaveLength(1);
  });

  it('rejects an invalid answer body', async () => {
    const created = await createQuiz({ topic: 'Science', count: 2, mode: 'quiz' });
    const res = await request(app)
      .post(`/api/quiz/${created.body.id}/answer`)
      .send({ questionId: 'abc', answerIndex: -1 });
    expect(res.status).toBe(400);
  });

  it('flags a question', async () => {
    const created = await createQuiz({ topic: 'Geography', count: 2, mode: 'quiz' });
    const res = await request(app)
      .post(`/api/quiz/${created.body.id}/flag`)
      .send({ questionId: created.body.questions[0].id, reason: 'test flag' });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('supports flashcards mode', async () => {
    const res = await createQuiz({ topic: 'Python', count: 3, mode: 'flashcards' });
    expect(res.status).toBe(201);
    expect(res.body.mode).toBe('flashcards');
    expect(res.body.questions[0]).toHaveProperty('term');
  });
});
