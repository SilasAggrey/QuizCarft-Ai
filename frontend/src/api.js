const base = '/api';

async function request(path, options) {
  const res = await fetch(base + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const health = () => request('/health');

export const getTopics = () => request('/topics');

export const createQuiz = (payload) =>
  request('/quiz', { method: 'POST', body: JSON.stringify(payload) });

export const getQuiz = (id) => request(`/quiz/${id}`);

export const submitAnswer = (id, payload) =>
  request(`/quiz/${id}/answer`, { method: 'POST', body: JSON.stringify(payload) });

export const flagQuestion = (id, payload) =>
  request(`/quiz/${id}/flag`, { method: 'POST', body: JSON.stringify(payload) });

export const getResult = (id) => request(`/quiz/${id}/result`);
