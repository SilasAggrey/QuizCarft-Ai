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
- **Persistence**: Quizzes, answers, and results are stored in SQLite and survive restarts.
- **AI quality controls**: Generated questions are cached by topic/count; users can flag questionable questions for review.
- **Production hardening**: Request validation (zod), rate limiting, structured logging, and centralized error handling.
- **Tests + CI**: 19 unit/integration tests run in CI on every push.

## Architecture

```
/workspace
├── backend/          Express API (quiz generation, grading, SQLite persistence)
│   ├── src/
│   │   ├── index.js        API routes + static hosting
│   │   ├── llm.js          OpenAI-compatible LLM client with bank fallback
│   │   ├── store.js        Quiz logic (grading, adaptive difficulty, caching)
│   │   ├── db.js           SQLite schema and connection
│   │   ├── validate.js     Zod request validation
│   │   ├── middleware.js   Logging, rate limiting, error handling
│   │   └── questionBank.js Curated fallback question bank
│   └── test/          Vitest unit + API integration tests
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

```bash
# Run tests (backend unit + API integration)
npm test
```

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
| GET    | `/api/health`            | Health check + AI mode + DB status           |
| GET    | `/api/topics`            | Suggested topics                             |
| POST   | `/api/quiz`              | Generate a quiz `{topic, count, mode}`       |
| GET    | `/api/quiz/:id`          | Fetch a quiz (answers hidden)                |
| POST   | `/api/quiz/:id/answer`   | Grade an answer `{questionId, answerIndex}`  |
| POST   | `/api/quiz/:id/flag`     | Flag a questionable question `{questionId, reason}` |
| GET    | `/api/quiz/:id/result`   | Final score + review                         |

## Deployment

The backend serves the built frontend from `frontend/dist` when present, so a single process serves the whole app.

```bash
npm run install:all
npm run build     # builds the React app into frontend/dist
npm start         # Express serves API + static frontend on :3001
```

Production notes:

- Set `PORT`, `USER_LLM_API_KEY`, `USER_LLM_BASE_URL`, and `USER_LLM_MODEL` env vars.
- Set `DB_PATH` to a persistent path; the default is `backend/data/quizcraft.db` (gitignored).
- Rate limits are configurable via `RATE_LIMIT_DEFAULT` and `RATE_LIMIT_STRICT`.
- Put the app behind HTTPS (e.g. Nginx, Caddy, or a platform like Railway/Render/Vercel).

## Roadmap

- **User accounts** — email/OAuth auth, personal quiz history.
- **Monetization** — freemium (basic = question bank, premium = AI generation + exports to PDF/CSV), Stripe subscriptions ($3–$10/mo), and B2B licensing.
- **Advanced features** — real-time multiplayer classroom mode, teacher dashboards, spaced repetition scheduling, and shareable result cards.
