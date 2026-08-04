// Request body validation with zod.

import { z } from 'zod';

export const createQuizSchema = z.object({
  topic: z.string().trim().min(1, 'A topic is required').max(200),
  count: z.number().int().min(1).max(50).default(10).optional(),
  mode: z.enum(['quiz', 'flashcards']).default('quiz').optional(),
});

export const answerSchema = z.object({
  questionId: z.union([z.number().int(), z.string().regex(/^\d+$/)]).transform(Number),
  answerIndex: z.union([z.number().int(), z.string().regex(/^\d+$/)]).transform(Number),
});

export const flagSchema = z.object({
  questionId: z.union([z.number().int(), z.string().regex(/^\d+$/)]).transform(Number),
  reason: z.string().trim().max(500).optional().default(''),
});

export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message || 'Invalid request body';
      return res.status(400).json({ error: message });
    }
    req.body = parsed.data;
    next();
  };
}
