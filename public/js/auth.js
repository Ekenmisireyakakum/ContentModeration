/**
 * auth.js — Authentication helpers (Phase 1 stubs)
 *
 * Phase 2 will replace each function body with real Supabase auth calls:
 *   login    → supabase.auth.signInWithPassword({ email, password })
 *   logout   → supabase.auth.signOut() then redirect
 *   register → supabase.auth.signUp({ email, password, options: { data } })
 *   getCurrentUser → supabase.auth.getUser()
 *   checkAuth → verify session exists; redirect to login if not
 */

/**
 * Attempt to log in with email and password.
 * Phase 2: replaced with Supabase signInWithPassword.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{message: string}>}
 */
// Will be implemented with Supabase in Phase 2
export async function login(email, password) {
  console.log('[auth] login called with:', email);
  return Promise.resolve({ message: 'Authentication coming in Phase 2' });
}

/**
 * Log out the current user and redirect to login page.
 * Phase 2: replaced with supabase.auth.signOut().
 */
// Will be implemented with Supabase in Phase 2
export async function logout() {
  localStorage.removeItem('currentUser');
  window.location.href = '/public/login.html';
}

/**
 * Register a new user account.
 * Phase 2: replaced with supabase.auth.signUp().
 * @param {Object} userData  - { name, email, password, role }
 * @returns {Promise<{message: string}>}
 */
// Will be implemented with Supabase in Phase 2
export async function register(userData) {
  console.log('[auth] register called with:', userData);
  return Promise.resolve({ message: 'Authentication coming in Phase 2' });
}

/**
 * Return the currently authenticated user object, or null.
 * Phase 2: replaced with supabase.auth.getUser() result.
 * @returns {Object|null}
 */
export function getCurrentUser() {
  return JSON.parse(localStorage.getItem('currentUser')) || null;
}

/**
 * Verify the user is authenticated. Currently always returns true.
 * Phase 2: enforce real session check and redirect to login if not authenticated.
 * @returns {boolean}
 */
export function checkAuth() {
  return true; // Phase 2: enforce authentication
}
