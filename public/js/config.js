/**
 * config.js — API base URL and authenticated fetch helper
 *
 * apiFetch wraps window.fetch and:
 *  - attaches the Authorization header from the stored session
 *  - on a 401, refreshes the session once and retries the request
 */

const SESSION_KEY = 'cm_session';

function resolveApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const winUrl = typeof window.CM_API_BASE_URL === 'string' ? window.CM_API_BASE_URL.trim() : '';
    if (winUrl) return winUrl.replace(/\/+$/, '');

    const meta = typeof document !== 'undefined'
      ? document.querySelector('meta[name="api-base-url"]')
      : null;
    const metaUrl = meta && typeof meta.content === 'string' ? meta.content.trim() : '';
    if (metaUrl) return metaUrl.replace(/\/+$/, '');
  }
  return '';
}

const API_BASE_URL = resolveApiBaseUrl();

/**
 * Safely parse a Response body as JSON without throwing on empty or HTML bodies.
 * @param {Response} response
 * @returns {Promise<any|null>}
 */
async function parseJsonSafe(response) {
  try {
    const text = await response.text();
    if (!text) return null;
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

/**
 * Read the stored session (if any) from localStorage.
 * @returns {Object|null}
 */
function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch (e) {
    return null;
  }
}

/**
 * Persist a new session object.
 * @param {Object} session
 */
function writeSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/**
 * Attempt to refresh the access token using the stored refresh token.
 * @returns {Promise<Object|null>} the new session, or null on failure
 */
async function refreshAccessToken() {
  const session = readSession();
  if (!session || !session.refresh_token) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (!res.ok) return null;
    const body = await parseJsonSafe(res);
    if (!body || !body.success || !body.data || !body.data.session) return null;

    const s = body.data.session;
    const newSession = {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_at: s.expires_at,
      user: session.user
    };
    writeSession(newSession);
    return newSession;
  } catch (e) {
    return null;
  }
}

/**
 * fetch() wrapper that injects auth headers and retries once on 401.
 * @param {string} path  - API path, e.g. '/api/v1/auth/me'
 * @param {Object} options - standard fetch options
 * @returns {Promise<Response>}
 */
async function apiFetch(path, options = {}) {
  const session = readSession();

  const headers = {
    'Content-Type': 'application/json',
    ...(session && session.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : {}),
    ...(options.headers || {})
  };

  let response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

  // One refresh-retry on 401 when we have a refresh token
  if (response.status === 401 && session && session.refresh_token) {
    const newSession = await refreshAccessToken();
    if (newSession) {
      const retryHeaders = {
        ...headers,
        Authorization: `Bearer ${newSession.access_token}`
      };
      response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers: retryHeaders });
    }
  }

  return response;
}

export { API_BASE_URL, apiFetch, readSession, writeSession, refreshAccessToken, SESSION_KEY };
