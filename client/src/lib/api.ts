import axios from 'axios';

// Backend is Node/Express on Railway in prod; localhost:3001 in dev.
// requireAuth() has a dev bypass when CLERK_SECRET_KEY is unset server-side,
// so no auth header is required for local development.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

export default api;
