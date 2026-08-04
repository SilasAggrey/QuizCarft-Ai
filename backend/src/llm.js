// OpenAI-compatible LLM client. Reads the user's own credentials from
// USER_LLM_API_KEY / USER_LLM_BASE_URL / USER_LLM_MODEL. When no key is
// configured, `isConfigured()` returns false and the server falls back to
// the curated question bank.

import { getBankQuestions } from './questionBank.js';

const apiKey = () => process.env.USER_LLM_API_KEY || '';
const baseUrl = () =>
  (process.env.USER_LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
const model = () => process.env.USER_LLM_MODEL || 'deepseek-chat';

export function isLlmConfigured() {
  return Boolean(apiKey() && apiKey() !== 'your-api-key-here');
}

function buildPrompt(topic, count, mode) {
  const instructions =
    mode === 'flashcards'
      ? `Return JSON object {"questions":[...]} where each item is {"term": "...", "definition": "...", "difficulty": 1|2|3}.`
      : `Return JSON object {"questions":[...]} where each item is {"question": "...", "options": [4 strings], "answerIndex": integer 0-3, "explanation": "...", "difficulty": 1|2|3}.`;

  return `You are a knowledgeable quiz generator for students, professionals, and test-prep learners.

Generate ${count} high-quality ${mode === 'flashcards' ? 'flashcards' : 'multiple-choice questions'} about the topic: "${topic}".

Requirements:
- Be accurate and factual. If uncertain, do not fabricate; prefer widely accepted facts.
- ${instructions}
- difficulty: 1 (basic), 2 (intermediate), 3 (advanced) - vary across the set.
- Distractors for MCQs should be plausible but clearly incorrect.
- Explanations must teach the concept in 1-2 sentences.
- Ensure exactly ${count} questions and valid JSON with no extra text.`;
}

function extractJson(text) {
  let raw = text.trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in model output');
  }
  raw = raw.slice(start, end + 1);
  return JSON.parse(raw);
}

function normalizeQuestions(parsed, count, mode) {
  const list = Array.isArray(parsed.questions) ? parsed.questions : [];
  return list.slice(0, count).map((q, i) => {
    if (mode === 'flashcards') {
      return {
        id: i + 1,
        term: String(q.term || '').trim(),
        definition: String(q.definition || '').trim(),
        difficulty: Math.min(3, Math.max(1, Number(q.difficulty) || 1)),
      };
    }
    const options = Array.isArray(q.options)
      ? q.options.map((o) => String(o).trim()).filter(Boolean)
      : [];
    const answerIndex = Number(q.answerIndex);
    return {
      id: i + 1,
      question: String(q.question || '').trim(),
      options,
      answerIndex: Number.isInteger(answerIndex) ? answerIndex : 0,
      explanation: String(q.explanation || '').trim(),
      difficulty: Math.min(3, Math.max(1, Number(q.difficulty) || 1)),
    };
  });
}

function validQuestions(list, count, mode) {
  if (list.length === 0) return false;
  if (list.length < Math.min(count, 3)) return false;
  if (mode === 'flashcards') {
    return list.every((q) => q.term && q.definition);
  }
  return list.every((q) => q.question && q.options.length >= 2 && Number.isInteger(q.answerIndex));
}

export async function generateWithLlm(topic, count, mode = 'quiz') {
  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model: model(),
      messages: [
        { role: 'system', content: 'You output only valid JSON.' },
        { role: 'user', content: buildPrompt(topic, count, mode) },
      ],
      temperature: 0.7,
      max_tokens: 4000,
      response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`LLM request failed (${res.status}): ${detail.slice(0, 200)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('LLM returned empty content');

  const parsed = extractJson(content);
  const questions = normalizeQuestions(parsed, count, mode);
  if (!validQuestions(questions, count, mode)) {
    throw new Error('LLM returned malformed questions');
  }
  return { questions, source: 'ai' };
}

export async function generateWithFallback(topic, count, mode) {
  if (mode === 'flashcards') {
    const bank = getBankQuestions(topic, count).map((q, i) => ({
      id: i + 1,
      term: q.question,
      definition: q.explanation,
      difficulty: q.difficulty,
    }));
    return { questions: bank, source: 'bank' };
  }
  const bank = getBankQuestions(topic, count).map((q, i) => ({ id: i + 1, ...q }));
  return { questions: bank, source: 'bank' };
}

export async function generateQuestions(topic, count, mode = 'quiz') {
  if (isLlmConfigured()) {
    try {
      return await generateWithLlm(topic, count, mode);
    } catch (err) {
      console.warn(`[llm] generation failed, falling back to bank: ${err.message}`);
    }
  }
  return generateWithFallback(topic, count, mode);
}
