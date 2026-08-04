// In-memory quiz store. Quizzes live in memory for the lifetime of the
// process (fine for a demo/dev server). Answers are graded server-side so
// the correct answers are never sent to the client upfront.

import { randomUUID } from 'node:crypto';
import { generateQuestions } from './llm.js';

const quizzes = new Map();

function sanitizeQuestion(q) {
  return {
    id: q.id,
    question: q.question,
    options: q.options,
    difficulty: q.difficulty,
  };
}

function sanitizeFlashcard(q) {
  return {
    id: q.id,
    term: q.term,
    definition: q.definition,
    difficulty: q.difficulty,
  };
}

export async function createQuiz({ topic, count, mode }) {
  const normalizedMode = mode === 'flashcards' ? 'flashcards' : 'quiz';
  const safeCount = Math.min(50, Math.max(1, Number(count) || 10));
  const { questions, source } = await generateQuestions(topic, safeCount, normalizedMode);

  const quiz = {
    id: randomUUID(),
    topic,
    mode: normalizedMode,
    source,
    questions,
    answers: new Map(),
    streak: 0,
    bestStreak: 0,
    currentDifficulty: 1,
    difficultyHistory: [],
    createdAt: Date.now(),
  };

  quizzes.set(quiz.id, quiz);
  return quiz;
}

export function getQuiz(id) {
  return quizzes.get(id) || null;
}

export function toPublicQuiz(quiz) {
  const items = quiz.mode === 'flashcards'
    ? quiz.questions.map(sanitizeFlashcard)
    : quiz.questions.map(sanitizeQuestion);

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
  const quiz = quizzes.get(quizId);
  if (!quiz) return { error: 'Quiz not found', status: 404 };

  const q = quiz.questions.find((item) => item.id === questionId);
  if (!q) return { error: 'Question not found', status: 404 };
  if (quiz.answers.has(questionId)) {
    return { error: 'Question already answered', status: 409 };
  }

  const selected = Number(answerIndex);
  if (!Number.isInteger(selected) || selected < 0 || selected >= q.options.length) {
    return { error: 'Invalid answerIndex', status: 400 };
  }
  const correct = q.answerIndex === selected;

  if (correct) {
    quiz.streak += 1;
    quiz.bestStreak = Math.max(quiz.bestStreak, quiz.streak);
  } else {
    quiz.streak = 0;
  }

  quiz.answers.set(questionId, {
    selected,
    correct,
    correctAnswerIndex: q.answerIndex,
    explanation: q.explanation,
  });

  const recent = Array.from(quiz.answers.values());
  const correctCount = recent.filter((a) => a.correct).length;
  const ratio = correctCount / recent.length;
  quiz.currentDifficulty = ratio >= 0.7 ? 3 : ratio >= 0.4 ? 2 : 1;
  quiz.difficultyHistory.push({
    questionId,
    correct,
    difficulty: q.difficulty,
    activeDifficulty: quiz.currentDifficulty,
  });

  return {
    correct,
    correctAnswerIndex: q.answerIndex,
    explanation: q.explanation,
    streak: quiz.streak,
    bestStreak: quiz.bestStreak,
    activeDifficulty: quiz.currentDifficulty,
    answeredCount: recent.length,
  };
}

export function getResult(quizId) {
  const quiz = quizzes.get(quizId);
  if (!quiz) return null;

  const answered = Array.from(quiz.answers.entries());
  const graded = answered.map(([qid, answer]) => {
    const q = quiz.questions.find((item) => item.id === qid);
    return {
      questionId: qid,
      question: q.question,
      options: q.options,
      selected: answer.selected,
      correctAnswerIndex: answer.correctAnswerIndex,
      correct: answer.correct,
      explanation: answer.explanation,
      difficulty: q.difficulty,
    };
  });

  const correct = graded.filter((g) => g.correct).length;
  return {
    quizId,
    topic: quiz.topic,
    mode: quiz.mode,
    total: quiz.questions.length,
    answered: graded.length,
    correct,
    score: Math.round((correct / Math.max(1, graded.length)) * 100),
    bestStreak: quiz.bestStreak,
    activeDifficulty: quiz.currentDifficulty,
    source: quiz.source,
    graded,
  };
}
