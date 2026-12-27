import axios from 'axios';

const TOKEN_KEY = 'documind.session.token';
const USER_KEY = 'documind.session.user';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 60000,
});

export const getToken = () => {
  try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
};
export const setToken = (token) => {
  try { sessionStorage.setItem(TOKEN_KEY, token || ''); } catch { /* storage disabled */ }
};
export const clearToken = () => {
  try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage disabled */ }
};
export const getSessionUser = () => {
  try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
};
export const setSessionUser = (user) => {
  try { sessionStorage.setItem(USER_KEY, JSON.stringify(user || null)); } catch { /* storage disabled */ }
};
export const clearSessionUser = () => {
  try { sessionStorage.removeItem(USER_KEY); } catch { /* storage disabled */ }
};

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const getHealth = () => api.get('/api/docs/health').then((r) => r.data);
export const listDocuments = () => api.get('/api/docs').then((r) => r.data);
export const getDocument = (id) => api.get(`/api/docs/${id}`).then((r) => r.data);

export const uploadDocument = (file) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/api/docs/upload', form).then((r) => r.data);
};

export const deleteDocument = (id) => api.delete(`/api/docs/${id}`).then((r) => r.data);

export const askQuestion = (question, documentId) =>
  api.post('/api/docs/ask', { question, documentId: documentId ?? null }).then((r) => r.data);

export const signup = (payload) => api.post('/api/users/signup', payload).then((r) => r.data);
export const login = (payload) => api.post('/api/users/login', payload).then((r) => r.data);
export const logout = () => api.post('/api/users/logout').then((r) => r.data);

// PDF bytes fetched with the Bearer header; converted to an object URL by PdfReader
// so the session token never appears in iframe or download URLs.
export const getPdfBlob = (id) =>
  api.get(`/api/docs/${id}/file`, { responseType: 'blob' }).then((r) => r.data);

export const errorMessage = (err) => {
  if (err?.response?.status === 401) return 'Session expired — please sign in again.';
  return err?.response?.data?.detail || err?.response?.data?.message || err?.message || 'Request failed';
};
