import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createQuiz, getQuiz, toPublicQuiz, submitAnswer, getResult } from './store.js';
import { isLlmConfigured } from './llm.js';
import { BANK_TOPICS } from './questionBank.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    llmConfigured: isLlmConfigured(),
    time: Date.now(),
  });
});

app.get('/api/topics', (_req, res) => {
  res.json({ topics: BANK_TOPICS });
});

app.post('/api/quiz', async (req, res) => {
  try {
    const { topic, count, mode } = req.body || {};
    if (!topic || !String(topic).trim()) {
      return res.status(400).json({ error: 'A topic is required' });
    }
    const quiz = await createQuiz({
      topic: String(topic).trim(),
      count: Number(count) || 10,
      mode,
    });
    res.status(201).json(toPublicQuiz(quiz));
  } catch (err) {
    console.error('[api] create quiz error:', err.message);
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});

app.get('/api/quiz/:id', (req, res) => {
  const quiz = getQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  res.json(toPublicQuiz(quiz));
});

app.post('/api/quiz/:id/answer', (req, res) => {
  const { questionId, answerIndex } = req.body || {};
  if (questionId == null || answerIndex == null) {
    return res.status(400).json({ error: 'questionId and answerIndex are required' });
  }
  const result = submitAnswer(req.params.id, Number(questionId), answerIndex);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
});

app.get('/api/quiz/:id/result', (req, res) => {
  const result = getResult(req.params.id);
  if (!result) return res.status(404).json({ error: 'Quiz not found' });
  res.json(result);
});

const distDir = join(__dirname, '..', '..', 'frontend', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(join(distDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`[backend] QuizCraft API listening on http://localhost:${PORT}`);
  console.log(
    `[backend] AI mode: ${isLlmConfigured() ? 'LLM configured (generating with AI)' : 'OFF (using built-in question bank)'}`,
  );
});
