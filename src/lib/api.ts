
import axios, { isAxiosError } from 'axios';

const api = axios.create({
  baseURL: import.meta.env.DEV ? 'http://127.0.0.1:8000' : '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;

export function explain(error: unknown, fallback: string, unauthorized = 'Please sign in again.') {
  if (isAxiosError(error)) {
    if (error.response?.status === 401) return unauthorized;
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (detail?.[0]?.loc) return 'Check ' + detail[0].loc.at(-1) + '. ' + detail[0].msg;
  }
  return fallback;
}
