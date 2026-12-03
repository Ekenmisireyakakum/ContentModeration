/**
 * reviews.js — Review, note, and application API calls
 *
 * All calls go through apiFetch (auto Bearer + 401 refresh retry).
 * Mirrors the structure of public/js/reports.js.
 */

import { apiFetch } from './config.js';

/**
 * Build a query string from a filters object, skipping empty values.
 * @param {Object} filters
 * @returns {string} e.g. '?page=1&limit=10' or '' when nothing is set
 */
function buildQuery(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, value);
    }
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// ---------------------------------------------------------------------------
// Review queue functions
// ---------------------------------------------------------------------------

/**
 * Fetch the pending review queue (reviewer/admin only).
 * @param {Object} filters - { page, limit, priority, category_id }
 * @returns {Promise<Object>} { reviews, total, page, limit }
 */
export async function fetchReviewQueue(filters = {}) {
  const response = await apiFetch(`/api/v1/reviews/queue${buildQuery(filters)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load review queue');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Fetch the current reviewer's completed reviews.
 * @param {Object} filters - { page, limit }
 * @returns {Promise<Object>} { reviews, total, page, limit }
 */
export async function fetchMyReviews(filters = {}) {
  const response = await apiFetch(`/api/v1/reviews/my${buildQuery(filters)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load reviews');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Fetch aggregate stats for the current reviewer.
 * @returns {Promise<Object>} reviewer stats object
 */
export async function fetchReviewerStats() {
  const response = await apiFetch('/api/v1/reviews/stats');
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load reviewer stats');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Fetch all reviews for a specific report.
 * @param {string} reportId - report UUID
 * @returns {Promise<Object>} { reviews } array
 */
export async function fetchReportReviews(reportId) {
  const response = await apiFetch(`/api/v1/reviews/report/${encodeURIComponent(reportId)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load report reviews');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Submit a review decision for a report.
 * @param {Object} data - { report_id, decision, confidence, notes }
 * @returns {Promise<Object>} the created review record
 */
export async function submitReview(data) {
  const response = await apiFetch('/api/v1/reviews', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to submit review');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

// ---------------------------------------------------------------------------
// Note functions
// ---------------------------------------------------------------------------

/**
 * Fetch community notes for a report.
 * @param {string} reportId - report UUID
 * @param {Object} filters - { page, limit }
 * @returns {Promise<Object>} { notes, total, page, limit }
 */
export async function fetchNotes(reportId, filters = {}) {
  const query = buildQuery({ report_id: reportId, ...filters });
  const response = await apiFetch(`/api/v1/notes${query}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load notes');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Create a new community note.
 * @param {Object} data - { report_id, content, sources }
 * @returns {Promise<Object>} the created note record (201)
 */
export async function createNote(data) {
  const response = await apiFetch('/api/v1/notes', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to create note');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Update an existing community note.
 * @param {string} noteId - note UUID
 * @param {Object} data - { content, sources }
 * @returns {Promise<Object>} the updated note record
 */
export async function updateNote(noteId, data) {
  const response = await apiFetch(`/api/v1/notes/${encodeURIComponent(noteId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to update note');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Rate a community note (helpful / not helpful).
 * @param {string} noteId - note UUID
 * @param {string} rating - rating value (e.g. 'helpful' | 'not_helpful')
 * @returns {Promise<Object>} updated rating data
 */
export async function rateNote(noteId, rating) {
  const response = await apiFetch(`/api/v1/notes/${encodeURIComponent(noteId)}/rate`, {
    method: 'POST',
    body: JSON.stringify({ rating })
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to rate note');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

// ---------------------------------------------------------------------------
// Application functions
// ---------------------------------------------------------------------------

/**
 * Submit a reviewer application.
 * @param {Object} data - { motivation, specializations }
 * @returns {Promise<Object>} the created application record (201)
 */
export async function submitApplication(data) {
  const response = await apiFetch('/api/v1/applications', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to submit application');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Fetch the current user's own reviewer application.
 * @returns {Promise<Object>} the application record
 */
export async function fetchMyApplication() {
  const response = await apiFetch('/api/v1/applications/my');
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load application');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Fetch all reviewer applications (admin only).
 * @param {Object} filters - { page, limit, status }
 * @returns {Promise<Object>} { applications, total, page, limit }
 */
export async function fetchApplications(filters = {}) {
  const response = await apiFetch(`/api/v1/applications${buildQuery(filters)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load applications');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}

/**
 * Process (approve or reject) a reviewer application (admin only).
 * @param {string} applicationId - application UUID
 * @param {Object} data - { decision, notes }
 * @returns {Promise<Object>} the updated application record
 */
export async function processApplication(applicationId, data) {
  const response = await apiFetch(`/api/v1/applications/${encodeURIComponent(applicationId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to process application');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}
