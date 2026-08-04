// SQLite persistence layer using better-sqlite3.
// The DB file lives at backend/data/quizcraft.db by default; set DB_PATH
// to override (e.g. ':memory:' for tests).

import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultPath = join(__dirname, '..', 'data', 'quizcraft.db');

const dbPath = process.env.DB_PATH || defaultPath;
if (dbPath !== ':memory:') {
  mkdirSync(dirname(dbPath), { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS quizzes (
  id          TEXT PRIMARY KEY,
  topic       TEXT NOT NULL,
  mode        TEXT NOT NULL DEFAULT 'quiz',
  source      TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id       TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  qorder        INTEGER NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'quiz',
  question      TEXT,
  options       TEXT,
  answer_index  INTEGER,
  explanation   TEXT,
  difficulty    INTEGER NOT NULL DEFAULT 1,
  term          TEXT,
  definition    TEXT,
  UNIQUE(quiz_id, qorder)
);

CREATE TABLE IF NOT EXISTS answers (
  quiz_id        TEXT NOT NULL,
  question_id    INTEGER NOT NULL,
  seq            INTEGER NOT NULL,
  selected       INTEGER NOT NULL,
  correct        INTEGER NOT NULL,
  correct_index  INTEGER NOT NULL,
  explanation    TEXT,
  answered_at    INTEGER NOT NULL,
  PRIMARY KEY (quiz_id, question_id)
);

CREATE TABLE IF NOT EXISTS generation_cache (
  topic       TEXT NOT NULL,
  mode        TEXT NOT NULL,
  count       INTEGER NOT NULL,
  payload     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (topic, mode, count)
);

CREATE TABLE IF NOT EXISTS flagged_questions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id     TEXT NOT NULL,
  question_id INTEGER NOT NULL,
  reason      TEXT,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);
`);

export default db;
