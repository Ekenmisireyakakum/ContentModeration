/**
 * moderation.js — Moderation API calls (Phase 5)
 *
 * All calls go through apiFetch (auto Bearer + 401 refresh retry).
 * Mirrors the structure of public/js/reviews.js.
 */

import { apiFetch } from './config.js';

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

async function request(path, options = {}, failMsg) {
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

// ---------------------------------------------------------------------------
// Queue and report details
// ---------------------------------------------------------------------------

/**
 * Fetch the moderation queue (awaiting_moderator reports).
 * @param {Object} filters - { page, limit, priority, category_id, platform }
 * @returns {Promise<Object>} { reports, total, page, limit }
 */
export async function fetchModerationQueue(filters = {}) {
  return request(`/api/v1/moderation/queue${buildQuery(filters)}`, {}, 'Failed to load moderation queue');
}

/**
 * Fetch full details for moderation: report, evidence, reviews, notes, decisions.
 * @param {string} reportId - report UUID
 * @returns {Promise<Object>} { report, evidence, reviews, notes, decisions }
 */
export async function fetchReportForModeration(reportId) {
  return request(
    `/api/v1/moderation/reports/${encodeURIComponent(reportId)}`,
    {},
    'Failed to load report details'
  );
}

// ---------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------

/**
 * Create a moderation decision.
 * @param {Object} data - { report_id, decision_type, reasoning, evidence_reviewed, action_taken, execute }
 * @returns {Promise<Object>} the created (and possibly executed) decision
 */
export async function createDecision(data) {
  return request(
    '/api/v1/moderation/decisions',
    { method: 'POST', body: JSON.stringify(data) },
    'Failed to create decision'
  );
}

/**
 * Execute a pending decision.
 * @param {string} decisionId - decision UUID
 * @param {string} actionTaken - details of the action taken
 * @returns {Promise<Object>} the executed decision
 */
export async function executeDecision(decisionId, actionTaken) {
  return request(
    `/api/v1/moderation/decisions/${encodeURIComponent(decisionId)}/execute`,
    { method: 'PATCH', body: JSON.stringify({ action_taken: actionTaken }) },
    'Failed to execute decision'
  );
}

/**
 * List decisions (moderator's own; admin sees all).
 * @param {Object} filters - { decision_status, decision_type, page, limit }
 * @returns {Promise<Object>} { decisions, total, page, limit }
 */
export async function fetchDecisions(filters = {}) {
  return request(
    `/api/v1/moderation/decisions${buildQuery(filters)}`,
    {},
    'Failed to load decisions'
  );
}

/**
 * Fetch the decision audit history for a report.
 * @param {string} reportId - report UUID
 * @returns {Promise<Object>} { history }
 */
export async function fetchDecisionHistory(reportId) {
  return request(
    `/api/v1/moderation/reports/${encodeURIComponent(reportId)}/history`,
    {},
    'Failed to load decision history'
  );
}

// ---------------------------------------------------------------------------
// Evidence requests
// ---------------------------------------------------------------------------

/**
 * Create an evidence request on a report.
 * @param {Object} data - { report_id, request_type, request_details }
 * @returns {Promise<Object>} the created request
 */
export async function createEvidenceRequest(data) {
  return request(
    '/api/v1/moderation/evidence-requests',
    { method: 'POST', body: JSON.stringify(data) },
    'Failed to create evidence request'
  );
}

/**
 * Respond to an evidence request (reporter).
 * @param {string} requestId - request UUID
 * @param {string} responseText - the response
 * @param {string} status - 'fulfilled' | 'declined'
 * @returns {Promise<Object>} the updated request
 */
export async function respondToEvidenceRequest(requestId, responseText, status) {
  return request(
    `/api/v1/moderation/evidence-requests/${encodeURIComponent(requestId)}/respond`,
    { method: 'PATCH', body: JSON.stringify({ response_text: responseText, status }) },
    'Failed to submit response'
  );
}

/**
 * List evidence requests.
 * @param {Object} filters - { status, page, limit }
 * @returns {Promise<Object>} { requests, total, page, limit }
 */
export async function fetchEvidenceRequests(filters = {}) {
  return request(
    `/api/v1/moderation/evidence-requests${buildQuery(filters)}`,
    {},
    'Failed to load evidence requests'
  );
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

/**
 * Fetch moderator performance stats.
 * @returns {Promise<Object>} stats object
 */
export async function fetchModeratorStats() {
  return request('/api/v1/moderation/stats', {}, 'Failed to load moderator stats');
}
/**
 * List evidence requests on the caller's own reports (user-facing).
 * @param {Object} filters - { report_id, status }
 * @returns {Promise<Object>} { requests }
 */
export async function fetchMyEvidenceRequests(filters = {}) {
  return request(
    `/api/v1/moderation/evidence-requests/my${buildQuery(filters)}`,
    {},
    'Failed to load your evidence requests'
  );
}
