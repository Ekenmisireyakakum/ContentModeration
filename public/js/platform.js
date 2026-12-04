/**
 * platform.js — Platform accounts API calls (Phase 7)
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

// Profile
export async function fetchPlatformProfile() {
  return req('/api/v1/platform/profile', {}, 'Failed to load platform profile');
}

export async function savePlatformProfile(data) {
  return req('/api/v1/platform/profile', { method: 'PUT', body: JSON.stringify(data) }, 'Failed to save profile');
}

// Takedowns
export async function fetchTakedowns(filters = {}) {
  return req(`/api/v1/platform/takedowns${buildQuery(filters)}`, {}, 'Failed to load takedown requests');
}

export async function fetchTakedownStats() {
  return req('/api/v1/platform/takedowns/stats', {}, 'Failed to load stats');
}

export async function fetchTakedown(id) {
  return req(`/api/v1/platform/takedowns/${encodeURIComponent(id)}`, {}, 'Failed to load takedown request');
}

export async function createTakedown(data) {
  return req('/api/v1/platform/takedowns', { method: 'POST', body: JSON.stringify(data) }, 'Failed to submit takedown request');
}

export async function withdrawTakedown(id) {
  return req(`/api/v1/platform/takedowns/${encodeURIComponent(id)}/withdraw`, { method: 'PATCH', body: '{}' }, 'Failed to withdraw request');
}

export async function assignTakedown(id) {
  return req(`/api/v1/platform/takedowns/${encodeURIComponent(id)}/assign`, { method: 'PATCH', body: '{}' }, 'Failed to assign request');
}

export async function reviewTakedown(id, outcome, adminNotes) {
  return req(
    `/api/v1/platform/takedowns/${encodeURIComponent(id)}/review`,
    { method: 'PATCH', body: JSON.stringify({ outcome, admin_notes: adminNotes }) },
    'Failed to review request'
  );
}

// Moderation lookup by URL
export async function lookupUrl(url) {
  return req(`/api/v1/platform/lookup${buildQuery({ url })}`, {}, 'Lookup failed');
}
