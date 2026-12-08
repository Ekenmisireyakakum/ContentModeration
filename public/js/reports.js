/**
 * reports.js — Reporting module API calls
 *
 * All calls go through apiFetch (auto Bearer + 401 refresh retry) except
 * uploadEvidence, which sends multipart FormData and therefore must not
 * set a JSON Content-Type; it builds the Authorization header manually
 * from the stored session.
 */

import { API_BASE_URL, apiFetch, readSession, refreshAccessToken } from './config.js';

/**
 * Fetch the active report categories (no auth required).
 * @returns {Promise<Array>} [{ id, name, slug, description, is_active }]
 */
export async function fetchCategories() {
  const response = await apiFetch('/api/v1/reports/categories');
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((body && body.message) || `Failed to load categories (${response.status})`);
  }
  return (body && body.data && body.data.categories) || [];
}

/**
 * Submit a new report.
 * @param {Object} data - { content_type, content_url, category_id, platform, title, description, additional_info }
 * @returns {Promise<Object>} the created report (with reference_number)
 * @throws {Error} with .status and .details attached (409 duplicates carry
 *                 details.existingReference)
 */
export async function submitReport(data) {
  const response = await apiFetch('/api/v1/reports', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to submit report');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data.report;
}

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

/**
 * Fetch the current user's reports.
 * @param {Object} filters - { page, limit, status, category_id, date_from, date_to }
 * @returns {Promise<Object>} { reports, total, page, limit }
 */
export async function fetchMyReports(filters = {}) {
  const response = await apiFetch(`/api/v1/reports${buildQuery(filters)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((body && body.message) || `Failed to load reports (${response.status})`);
  }
  return (body && body.data) || { reports: [], total: 0 };
}

/**
 * Fetch a single report with evidence and status history.
 * @param {string} id - report UUID
 * @returns {Promise<Object>} { report, evidence, history }
 */
export async function fetchReportById(id) {
  const response = await apiFetch(`/api/v1/reports/${encodeURIComponent(id)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Failed to load report');
    err.status = response.status;
    throw err;
  }
  return body.data;
}

/**
 * Fetch sanitized public reports (resolved/rejected only).
 * @param {Object} filters - { page, limit }
 * @returns {Promise<Object>} { reports, total, page, limit }
 */
export async function fetchPublicReports(filters = {}) {
  const response = await apiFetch(`/api/v1/reports${buildQuery({ scope: 'public', ...filters })}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((body && body.message) || `Failed to load public reports (${response.status})`);
  }
  return (body && body.data) || { reports: [], total: 0 };
}

/**
 * Upload evidence files to a report (multipart, max 5 files, 10 MB each).
 * Uses a manual fetch with the Bearer token so the browser can set the
 * multipart boundary itself — apiFetch always sets application/json.
 * @param {string} reportId - report UUID
 * @param {FileList|File[]} files - selected files
 * @returns {Promise<Object>} { evidence } array of uploaded evidence rows
 */
export async function uploadEvidence(reportId, files) {
  const formData = new FormData();
  Array.from(files).forEach((file) => formData.append('files', file));

  let session = readSession();
  let response = await fetch(
    `${API_BASE_URL}/api/v1/reports/${encodeURIComponent(reportId)}/evidence`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${session && session.access_token}` },
      body: formData
    }
  );

  // One refresh-retry on 401, mirroring apiFetch behaviour
  if (response.status === 401 && session && session.refresh_token) {
    const newSession = await refreshAccessToken();
    if (newSession) {
      response = await fetch(
        `${API_BASE_URL}/api/v1/reports/${encodeURIComponent(reportId)}/evidence`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${newSession.access_token}` },
          body: formData
        }
      );
    }
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error((body && body.message) || 'Evidence upload failed');
    err.status = response.status;
    if (body && body.details) err.details = body.details;
    throw err;
  }
  return body.data;
}
