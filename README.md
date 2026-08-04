# QuizCraft AI

AI-powered quiz application that generates personalized learning quizzes for any subject. Pick a topic and a number of questions — get an instant quiz with multiple-choice answers, flashcards, tutor-style explanations, instant feedback, and adaptive difficulty.

## Features

- **Any topic**: Type any subject, or pick from suggested topics.
- **Two formats**: Multiple-choice quizzes with explanations, or term/definition flashcards.
- **AI generation**: Uses an OpenAI-compatible LLM to generate accurate questions with plausible distractors (falls back to a built-in curated question bank if no API key is configured or generation fails).
- **Instant feedback**: Each answer is graded server-side with a "why" explanation, like a tutor.
- **Adaptive difficulty**: Difficulty level shifts based on your running performance.
- **Study streaks**: Track correct-answer streaks and best streak.
- **Detailed results**: Score summary with a per-question review and explanations.

## Architecture

```
/workspace
├── backend/          Express API (quiz generation, grading, in-memory store)
│   └── src/
│       ├── index.js        API routes + static hosting
│       ├── llm.js          OpenAI-compatible LLM client with bank fallback
│       ├── store.js        In-memory quiz store + grading + adaptive difficulty
│       └── questionBank.js Curated fallback question bank
└── frontend/         Vite + React SPA (quiz, flashcards, results)
    └── src/
        ├── App.jsx
        └── components/  Setup, Quiz, Flashcards, Results
```

The frontend dev server proxies `/api` to the backend, so the whole app runs through a single port.

## Getting started

```bash
# Install dependencies
npm run install:all

# Start both servers (backend :3001, frontend :5173)
npm run dev
```

Open http://localhost:5173.

### Enabling AI generation

Copy `.env.example` to `.env` and fill in your own LLM credentials:

```env
USER_LLM_API_KEY=your-api-key-here
USER_LLM_BASE_URL=https://api.deepseek.com/v1
USER_LLM_MODEL=deepseek-chat
```

The backend reads `USER_LLM_*` variables (loaded from `.env` if present). When no key is configured, or when the AI call fails, it transparently falls back to the built-in curated question bank so the app always works.

## API

| Method | Path                     | Description                                  |
| ------ | ------------------------ | -------------------------------------------- |
| GET    | `/api/health`            | Health check + AI mode status                |
| GET    | `/api/topics`            | Suggested topics                             |
| POST   | `/api/quiz`              | Generate a quiz `{topic, count, mode}`       |
| GET    | `/api/quiz/:id`          | Fetch a quiz (answers hidden)                |
| POST   | `/api/quiz/:id/answer`   | Grade an answer `{questionId, answerIndex}`  |
| GET    | `/api/quiz/:id/result`   | Final score + review                         |

## Monetization roadmap

- **Freemium**: Free basic quizzes; premium unlocks AI explanations, export to PDF/CSV.
- **Subscription**: $3–$10/month recurring for unlimited topics and advanced features.
- **B2B**: Teacher dashboards to monitor student progress, real-time multiplayer classroom mode.
