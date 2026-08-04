import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createQuiz, getQuiz, toPublicQuiz, submitAnswer, getResult, flagQuestion } from './store.js';
import { isLlmConfigured } from './llm.js';
import { BANK_TOPICS } from './questionBank.js';
import { validateBody, createQuizSchema, answerSchema, flagSchema } from './validate.js';
import { requestLogger, defaultLimiter, strictLimiter, notFound, errorHandler } from './middleware.js';
import db from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(requestLogger);
app.use('/api', defaultLimiter);

app.get('/api/health', (_req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get();
  res.json({
    ok: true,
    db: Boolean(row),
    llmConfigured: isLlmConfigured(),
    time: Date.now(),
  });
});

app.get('/api/topics', (_req, res) => {
  res.json({ topics: BANK_TOPICS });
});

app.post('/api/quiz', strictLimiter, validateBody(createQuizSchema), async (req, res, next) => {
  try {
    const quiz = await createQuiz(req.body);
    res.status(201).json(toPublicQuiz(quiz));
  } catch (err) {
    console.error('[api] create quiz error:', err.message);
    next(err);
  }
});

app.get('/api/quiz/:id', (req, res) => {
  const quiz = getQuiz(req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  res.json(toPublicQuiz(quiz));
});

app.post('/api/quiz/:id/answer', validateBody(answerSchema), (req, res) => {
  const result = submitAnswer(req.params.id, req.body.questionId, req.body.answerIndex);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
});

app.post('/api/quiz/:id/flag', validateBody(flagSchema), (req, res) => {
  const result = flagQuestion(req.params.id, req.body.questionId, req.body.reason);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ ok: true });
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

app.use(notFound);
app.use(errorHandler);

export { app };

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  app.listen(PORT, () => {
    console.log(`[backend] QuizCraft API listening on http://localhost:${PORT}`);
    console.log(
      `[backend] AI mode: ${isLlmConfigured() ? 'LLM configured (generating with AI)' : 'OFF (using built-in question bank)'}`,
    );
    console.log(`[backend] Database: ${process.env.DB_PATH || join(__dirname, '..', 'data', 'quizcraft.db')}`);
  });
}
