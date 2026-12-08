/**
 * auth.js — Session management and auth API calls
 *
 * The session is stored in localStorage under the key 'cm_session' as:
 *   { access_token, refresh_token, expires_at, user }
 * All HTTP calls go through apiFetch from config.js.
 */

import { apiFetch } from './config.js';

const SESSION_KEY = 'cm_session';

/**
 * Read the stored session object, or null.
 * @returns {Object|null}
 */
export function getStoredSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch (e) {
    return null;
  }
}

/**
 * Remove the stored session.
 */
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Persist a session object.
 * @param {Object} session - { access_token, refresh_token, expires_at, user }
 */
export function storeSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/**
 * Return the logged-in user object from the session, or null.
 * @returns {Object|null}
 */
export function getCurrentUser() {
  return getStoredSession()?.user || null;
}

/**
 * Register a new account.
 * @param {Object} { fullName, email, password, role }
 * @returns {Promise<Object>} parsed response data
 */
export async function register({ fullName, email, password, role }) {
  const response = await apiFetch('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ fullName, email, password, role })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 405) {
      throw new Error(
        'API request returned HTTP 405 (Method Not Allowed). Your frontend host is not forwarding /api/* requests to your backend server.'
      );
    }
    throw new Error((data && data.message) || `Registration failed (${response.status})`);
  }
  if (!data) {
    throw new Error('Unexpected empty or non-JSON response from authentication server.');
  }
  return data;
}

/**
 * Log in with email and password. Stores the session on success.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>} parsed response data
 */
export async function login(email, password) {
  const response = await apiFetch('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 405) {
      throw new Error(
        'API request returned HTTP 405 (Method Not Allowed). Your frontend host is not forwarding /api/* requests to your backend server.'
      );
    }
    throw new Error((data && data.message) || `Login failed (${response.status})`);
  }
  if (!data || !data.data || !data.data.session || !data.data.user) {
    throw new Error('Unexpected response from authentication server. Verify your API backend configuration.');
  }

  const { user, session } = data.data;
  storeSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    user
  });

  return data;
}

/**
 * Log out: notify the backend (fire and forget), clear the session, redirect.
 */
export async function logout() {
  try {
    apiFetch('/api/v1/auth/logout', { method: 'POST' });
  } catch (e) {
    // Fire and forget — local session is cleared regardless
  }
  clearSession();
  window.location.href = '/public/login.html';
}

/**
 * Refresh the session using the stored refresh token.
 * @returns {Promise<Object|null>} the new session, or null
 */
export async function refreshSession() {
  const current = getStoredSession();
  if (!current || !current.refresh_token) return null;

  const response = await apiFetch('/api/v1/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: current.refresh_token })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.success || !data.data || !data.data.session) return null;

  const s = data.data.session;
  const newSession = {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at,
    user: current.user
  };
  storeSession(newSession);
  return newSession;
}

/**
 * Page guard: verify a session (and optionally a role) exists.
 * Redirects to the login page when the check fails.
 * @param {string|null} requiredRole
 * @returns {boolean} true when the check passed
 */
export function checkAuth(requiredRole = null) {
  const session = getStoredSession();
  if (!session) {
    window.location.href = '../../public/login.html';
    return false;
  }
  if (requiredRole && (!session.user || session.user.role !== requiredRole)) {
    window.location.href = '../../public/login.html';
    return false;
  }
  return true;
}
