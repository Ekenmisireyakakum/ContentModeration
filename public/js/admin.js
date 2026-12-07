/**
 * admin.js — Admin tools API calls (Phase 10)
 */

import { apiFetch } from './config.js';

function buildQuery(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, v);
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

async function req(path, options = {}, failMsg) {
  const response = await apiFetch(path, options);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || failMsg);
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

// Dashboard stats
export async function fetchAdminStats() {
  return req('/api/v1/admin/stats', {}, 'Failed to load admin stats');
}

// Users
export async function fetchUsers(filters = {}) {
  return req(`/api/v1/admin/users${buildQuery(filters)}`, {}, 'Failed to load users');
}

export async function fetchUser(userId) {
  return req(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {}, 'Failed to load user');
}

export async function changeUserRole(userId, role) {
  return req(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
    { method: 'PATCH', body: JSON.stringify({ role }) },
    'Failed to change role'
  );
}

// Audit logs
export async function fetchAuditLogs(filters = {}) {
  return req(`/api/v1/admin/audit-logs${buildQuery(filters)}`, {}, 'Failed to load audit logs');
}

// Settings
export async function fetchSettings() {
  return req('/api/v1/admin/settings', {}, 'Failed to load settings');
}

export async function saveSettings(settings) {
  return req(
    '/api/v1/admin/settings',
    { method: 'PATCH', body: JSON.stringify(settings) },
    'Failed to save settings'
  );
}
