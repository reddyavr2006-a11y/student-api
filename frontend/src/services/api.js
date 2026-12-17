const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '');
const AUTH_EXPIRED_EVENT = 'student-api:auth-expired';

let accessToken = sessionStorage.getItem('accessToken');
let refreshToken = sessionStorage.getItem('refreshToken');
let refreshPromise;

export function saveSession(tokens) {
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  sessionStorage.setItem('accessToken', accessToken);
  sessionStorage.setItem('refreshToken', refreshToken);
}

export function clearSession() {
  accessToken = null;
  refreshToken = null;
  sessionStorage.removeItem('accessToken');
  sessionStorage.removeItem('refreshToken');
}

export function hasSession() {
  return Boolean(accessToken && refreshToken);
}

function announceExpiredSession() {
  clearSession();
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}

async function readJson(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`The API returned an unexpected response (${response.status})`);
  }
  return response.json();
}

async function renewSession() {
  if (!refreshToken) return false;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const response = await fetch(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const result = await readJson(response);

    if (response.status === 401) {
      announceExpiredSession();
      return false;
    }
    if (!response.ok) {
      throw new Error(result.message || `Refresh failed (${response.status})`);
    }

    saveSession(result);
    return true;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = undefined;
  }
}

export async function apiRequest(path, options = {}, retryAfterRefresh = true) {
  const headers = new Headers(options.headers || {});
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && refreshToken && retryAfterRefresh) {
    const refreshed = await renewSession();
    if (refreshed) return apiRequest(path, options, false);
    throw new Error('Your session expired. Please sign in again.');
  }

  const result = await readJson(response);
  if (!response.ok) {
    throw new Error(result.message || `Request failed (${response.status})`);
  }
  return result;
}

export async function restoreSession() {
  if (!refreshToken) {
    clearSession();
    return false;
  }
  const refreshed = await renewSession();
  return refreshed && hasSession();
}
