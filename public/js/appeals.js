/**
 * appeals.js — Appeals API calls (Phase 6)
 * Mirrors the structure of moderation.js / reviews.js.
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

/**
 * File a new appeal.
 * @param {Object} data - { report_id, decision_id?, grounds, additional_evidence? }
 */
export async function createAppeal(data) {
  return req('/api/v1/appeals', { method: 'POST', body: JSON.stringify(data) }, 'Failed to file appeal');
}

/**
 * List appeals. Reporter gets own; admin/moderator gets all.
 * @param {Object} filters - { status, page, limit }
 */
export async function fetchAppeals(filters = {}) {
  return req(`/api/v1/appeals${buildQuery(filters)}`, {}, 'Failed to load appeals');
}

/**
 * Fetch a single appeal with linked decision.
 * @param {string} appealId
 */
export async function fetchAppeal(appealId) {
  return req(`/api/v1/appeals/${encodeURIComponent(appealId)}`, {}, 'Failed to load appeal');
}

/**
 * Admin: assign appeal to self.
 * @param {string} appealId
 */
export async function assignAppeal(appealId) {
  return req(
    `/api/v1/appeals/${encodeURIComponent(appealId)}/assign`,
    { method: 'PATCH', body: '{}' },
    'Failed to assign appeal'
  );
}

/**
 * Admin: resolve an appeal.
 * @param {string} appealId
 * @param {string} outcome - 'upheld' | 'denied'
 * @param {string} reviewerNotes
 */
export async function resolveAppeal(appealId, outcome, reviewerNotes) {
  return req(
    `/api/v1/appeals/${encodeURIComponent(appealId)}/resolve`,
    { method: 'PATCH', body: JSON.stringify({ outcome, reviewer_notes: reviewerNotes }) },
    'Failed to resolve appeal'
  );
}

/**
 * Reporter: withdraw a pending appeal.
 * @param {string} appealId
 */
export async function withdrawAppeal(appealId) {
  return req(
    `/api/v1/appeals/${encodeURIComponent(appealId)}/withdraw`,
    { method: 'PATCH', body: '{}' },
    'Failed to withdraw appeal'
  );
}

/**
 * Admin: get aggregate appeal stats.
 */
export async function fetchAppealStats() {
  return req('/api/v1/appeals/stats', {}, 'Failed to load appeal stats');
}
