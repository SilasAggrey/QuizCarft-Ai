// Quiz logic backed by SQLite. Quizzes, questions, answers, and quality
// flags persist across restarts. Generation results are cached by topic,
// mode, and count so repeat requests are instant and free.

import { randomUUID } from 'node:crypto';
import db from './db.js';
import { generateQuestions } from './llm.js';

const stmts = {
  insertQuiz: db.prepare(
    'INSERT INTO quizzes (id, topic, mode, source, created_at) VALUES (?, ?, ?, ?, ?)',
  ),
  insertQuestion: db.prepare(
    `INSERT INTO questions (quiz_id, qorder, kind, question, options, answer_index, explanation, difficulty, term, definition)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ),
  getQuiz: db.prepare('SELECT * FROM quizzes WHERE id = ?'),
  getQuestions: db.prepare('SELECT * FROM questions WHERE quiz_id = ? ORDER BY qorder'),
  insertAnswer: db.prepare(
    `INSERT INTO answers (quiz_id, question_id, seq, selected, correct, correct_index, explanation, answered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ),
  getAnswers: db.prepare('SELECT * FROM answers WHERE quiz_id = ? ORDER BY seq'),
  hasAnswer: db.prepare('SELECT 1 FROM answers WHERE quiz_id = ? AND question_id = ?'),
  cacheGet: db.prepare('SELECT payload FROM generation_cache WHERE topic = ? AND mode = ? AND count = ?'),
  cachePut: db.prepare(
    `INSERT OR REPLACE INTO generation_cache (topic, mode, count, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
  ),
  flagInsert: db.prepare(
    'INSERT INTO flagged_questions (quiz_id, question_id, reason, created_at) VALUES (?, ?, ?, ?)',
  ),
};

const normalizeCount = (count) => Math.min(50, Math.max(1, Number(count) || 10));
const now = () => Date.now();

function cacheKey(topic) {
  return topic.trim().toLowerCase();
}

function questionToRow(q, qorder, quizId) {
  const isFlashcard = typeof q.term === 'string' && q.term.length > 0;
  return {
    qorder,
    kind: isFlashcard ? 'flashcard' : 'quiz',
    question: q.question ?? null,
    options: q.options ? JSON.stringify(q.options) : null,
    answer_index: q.answerIndex ?? null,
    explanation: q.explanation ?? null,
    difficulty: q.difficulty ?? 1,
    term: q.term ?? null,
    definition: q.definition ?? null,
  };
}

function rowToQuestion(row) {
  if (row.kind === 'flashcard') {
    return {
      id: row.qorder,
      term: row.term,
      definition: row.definition,
      difficulty: row.difficulty,
    };
  }
  return {
    id: row.qorder,
    question: row.question,
    options: JSON.parse(row.options || '[]'),
    answerIndex: row.answer_index,
    explanation: row.explanation,
    difficulty: row.difficulty,
  };
}

function getQuizFromDb(id) {
  const quiz = stmts.getQuiz.get(id);
  if (!quiz) return null;
  const questions = stmts.getQuestions.all(id).map(rowToQuestion);
  return { ...quiz, questions };
}

function loadProgress(quizId) {
  const rows = stmts.getAnswers.all(quizId);
  const answers = rows.map((r) => ({
    questionId: r.question_id,
    selected: r.selected,
    correct: Boolean(r.correct),
    correctAnswerIndex: r.correct_index,
    explanation: r.explanation,
    seq: r.seq,
  }));
  const total = answers.length;
  const correct = answers.filter((a) => a.correct).length;

  let streak = 0;
  let bestStreak = 0;
  for (const a of answers) {
    streak = a.correct ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }

  const ratio = total === 0 ? 0 : correct / total;
  const activeDifficulty = ratio >= 0.7 ? 3 : ratio >= 0.4 ? 2 : 1;

  return { answers, answeredCount: total, correctCount: correct, streak, bestStreak, activeDifficulty };
}

export async function createQuiz({ topic, count, mode }) {
  const normalizedMode = mode === 'flashcards' ? 'flashcards' : 'quiz';
  const safeCount = normalizeCount(count);
  const trimmedTopic = String(topic).trim();
  const key = cacheKey(trimmedTopic);

  let questions;
  let source;

  const cached = stmts.cacheGet.get(key, normalizedMode, safeCount);
  if (cached) {
    try {
      questions = JSON.parse(cached.payload);
      source = 'cache';
    } catch {
      questions = null;
    }
  }

  if (!questions) {
    const generated = await generateQuestions(trimmedTopic, safeCount, normalizedMode);
    questions = generated.questions;
    source = generated.source;
    stmts.cachePut.run(key, normalizedMode, safeCount, JSON.stringify(questions), now());
  }

  const quizId = randomUUID();
  const createdAt = now();

  const tx = db.transaction((qid, created) => {
    stmts.insertQuiz.run(qid, trimmedTopic, normalizedMode, source, created);
    questions.forEach((q, i) => {
      const row = questionToRow(q, i + 1, qid);
      stmts.insertQuestion.run(
        qid,
        row.qorder,
        row.kind,
        row.question,
        row.options,
        row.answer_index,
        row.explanation,
        row.difficulty,
        row.term,
        row.definition,
      );
    });
  });
  tx(quizId, createdAt);

  return getQuizFromDb(quizId);
}

export function getQuiz(id) {
  return getQuizFromDb(id);
}

export function toPublicQuiz(quiz) {
  const items = quiz.mode === 'flashcards'
    ? quiz.questions.map(({ id, term, definition, difficulty }) => ({ id, term, definition, difficulty }))
    : quiz.questions.map(({ id, question, options, difficulty }) => ({ id, question, options, difficulty }));

  return {
    id: quiz.id,
    topic: quiz.topic,
    mode: quiz.mode,
    source: quiz.source,
    total: items.length,
    questions: items,
  };
}

export function submitAnswer(quizId, questionId, answerIndex) {
  const quiz = getQuizFromDb(quizId);
  if (!quiz) return { error: 'Quiz not found', status: 404 };

  const q = quiz.questions.find((item) => item.id === Number(questionId));
  if (!q) return { error: 'Question not found', status: 404 };

  const selected = Number(answerIndex);
  if (!Number.isInteger(selected) || selected < 0 || selected >= q.options.length) {
    return { error: 'Invalid answerIndex', status: 400 };
  }

  if (stmts.hasAnswer.get(quizId, Number(questionId))) {
    return { error: 'Question already answered', status: 409 };
  }

  const correct = q.answerIndex === selected;
  const progress = loadProgress(quizId);
  const seq = progress.answeredCount + 1;

  stmts.insertAnswer.run(
    quizId,
    Number(questionId),
    seq,
    selected,
    correct ? 1 : 0,
    q.answerIndex,
    q.explanation,
    now(),
  );

  const updated = loadProgress(quizId);
  return {
    correct,
    correctAnswerIndex: q.answerIndex,
    explanation: q.explanation,
    streak: updated.streak,
    bestStreak: updated.bestStreak,
    activeDifficulty: updated.activeDifficulty,
    answeredCount: updated.answeredCount,
  };
}

export function getResult(quizId) {
  const quiz = getQuizFromDb(quizId);
  if (!quiz) return null;

  const progress = loadProgress(quizId);
  const byQuestionId = new Map(progress.answers.map((a) => [a.questionId, a]));

  const graded = quiz.questions
    .filter((q) => byQuestionId.has(q.id))
    .map((q) => {
      const a = byQuestionId.get(q.id);
      return {
        questionId: q.id,
        question: q.question,
        options: q.options,
        selected: a.selected,
        correctAnswerIndex: a.correctAnswerIndex,
        correct: a.correct,
        explanation: a.explanation,
        difficulty: q.difficulty,
      };
    });

  return {
    quizId: quiz.id,
    topic: quiz.topic,
    mode: quiz.mode,
    total: quiz.questions.length,
    answered: progress.answeredCount,
    correct: progress.correctCount,
    score: Math.round((progress.correctCount / Math.max(1, progress.answeredCount)) * 100),
    bestStreak: progress.bestStreak,
    activeDifficulty: progress.activeDifficulty,
    source: quiz.source,
    graded,
  };
}

export function flagQuestion(quizId, questionId, reason) {
  const quiz = getQuizFromDb(quizId);
  if (!quiz) return { error: 'Quiz not found', status: 404 };
  const q = quiz.questions.find((item) => item.id === Number(questionId));
  if (!q) return { error: 'Question not found', status: 404 };

  stmts.flagInsert.run(quizId, Number(questionId), String(reason || '').slice(0, 500), now());
  return { ok: true };
}
