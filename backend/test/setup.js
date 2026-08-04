// Runs before each test file, so DB_PATH is set before the app modules
// are imported. Keeps tests isolated from the persistent dev database.

process.env.DB_PATH = ':memory:';
process.env.RATE_LIMIT_DEFAULT = '10000';
process.env.RATE_LIMIT_STRICT = '10000';
process.env.USER_LLM_API_KEY = '';
