const { supabaseAdmin } = require('../config/supabase');
const { notFound, badRequest, conflict, internal } = require('../utils/errors');
const { createNotification } = require('./notificationService');

// Legal status transitions of the moderation workflow
const ALLOWED_TRANSITIONS = {
  submitted: ['pending_review', 'rejected'],
  pending_review: ['under_review', 'needs_evidence', 'rejected'],
  under_review: ['awaiting_moderator', 'needs_evidence', 'resolved', 'rejected'],
  needs_evidence: ['under_review', 'submitted', 'rejected'],
  awaiting_moderator: ['resolved', 'rejected'],
  resolved: [],
  rejected: ['appealed'],
  appealed: ['under_review', 'rejected']
};

// Strip tracking params, hash and trailing slash so the same page
// reported by two users matches in duplicate detection.
const normalizeUrl = (url) => {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (err) {
    throw badRequest('content_url must be a valid URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw badRequest('content_url must use http or https');
  }

  parsed.protocol = parsed.protocol.toLowerCase();
  parsed.host = parsed.host.toLowerCase();
  parsed.hash = '';

  for (const key of [...parsed.searchParams.keys()]) {
    if (key.startsWith('utm_') || key === 'fbclid') {
      parsed.searchParams.delete(key);
    }
  }

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }

  return parsed.toString();
};

// Generate the next RPT-YYYY-NNNNN reference. Retries once on a
// unique violation (the SQL function is count-based, not race-safe).
const generateReferenceNumber = async () => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabaseAdmin
      .rpc('generate_report_reference');

    if (error) {
      throw internal(error.message || 'Failed to generate reference number');
    }
    if (data) return data;
  }
  throw internal('Failed to generate reference number');
};

// Throw a 409 when the reporter already has an open report for this URL
const assertNotDuplicate = async (reporterId, normalizedUrl) => {
  const { data } = await supabaseAdmin
    .from('reports')
    .select('id, reference_number')
    .eq('reporter_id', reporterId)
    .eq('content_url_normalized', normalizedUrl)
    .neq('status', 'rejected')
    .limit(1);

  if (data && data.length > 0) {
    const { AppError } = require('../utils/errors');
    throw new AppError(
      'You have already reported this URL',
      409,
      'DUPLICATE_REPORT',
      { existingReference: data[0].reference_number, reportId: data[0].id }
    );
  }
};

const createReport = async ({
  reporterId,
  categoryId,
  contentType,
  contentUrl,
  contentUrlNormalized,
  platform,
  title,
  description,
  additionalInfo
}) => {
  await assertNotDuplicate(reporterId, contentUrlNormalized);

  const referenceNumber = await generateReferenceNumber();

  const { data: report, error } = await supabaseAdmin
    .from('reports')
    .insert({
      reference_number: referenceNumber,
      reporter_id: reporterId,
      category_id: categoryId,
      content_type: contentType,
      content_url: contentUrl,
      content_url_normalized: contentUrlNormalized,
      platform,
      title,
      description,
      additional_info: additionalInfo,
      status: 'pending_review'
    })
    .select('*, report_categories(name, slug)')
    .single();

  if (error) {
    if (error.code === '23505') {
      // Lost the race on the reference number — retry with a new one
      return createReport({
        reporterId, categoryId, contentType, contentUrl,
        contentUrlNormalized, platform, title, description, additionalInfo
      });
    }
    throw internal(error.message || 'Failed to create report');
  }

  await supabaseAdmin
    .from('report_history')
    .insert({
      report_id: report.id,
      changed_by: reporterId,
      previous_status: null,
      new_status: 'pending_review',
      note: 'Report submitted'
    });

  await createNotification(
    reporterId,
    'Report submitted',
    `Your report ${report.reference_number} has been received.`,
    'report'
  );

  return report;
};

// Build filter helpers shared by the list queries
const applyFilters = (query, { status, categoryId, dateFrom, dateTo, priority, search }) => {
  if (status) query = query.eq('status', status);
  if (categoryId) query = query.eq('category_id', categoryId);
  if (priority) query = query.eq('priority', priority);
  if (dateFrom) query = query.gte('created_at', dateFrom);
  if (dateTo) query = query.lte('created_at', dateTo);
  if (search) {
    const pattern = `%${search.replace(/[%_]/g, (m) => '\\' + m)}%`;
    query = query.or(`reference_number.ilike.${pattern},content_url.ilike.${pattern}`);
  }
  return query;
};

const getReportsByUser = async (userId, {
  page = 1, limit = 20, status, categoryId, dateFrom, dateTo
} = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)', { count: 'exact' })
    .eq('reporter_id', userId);

  query = applyFilters(query, { status, categoryId, dateFrom, dateTo });

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch reports');

  return {
    reports: data || [],
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

// Moderator/admin listing: also resolves each reporter's full_name
// via a separate profiles lookup (the reporter FK targets auth.users,
// so a PostgREST embed on profiles is not possible).
const getAllReports = async ({
  page = 1, limit = 20, status, categoryId, dateFrom, dateTo, priority, search
} = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)', { count: 'exact' });

  query = applyFilters(query, { status, categoryId, dateFrom, dateTo, priority, search });

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch reports');

  const reports = data || [];
  const reporterIds = [...new Set(reports.map((r) => r.reporter_id))];

  let namesById = {};
  if (reporterIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name')
      .in('id', reporterIds);
    (profiles || []).forEach((p) => {
      namesById[p.id] = p.full_name;
    });
  }

  const enriched = reports.map((r) => ({
    ...r,
    reporter_name: namesById[r.reporter_id] || null
  }));

  return {
    reports: enriched,
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

// Public transparency listing: resolved/rejected only, no reporter_id,
// no full URL (just the hostname), no resolution_notes.
const getPublicReports = async ({
  page = 1, limit = 20, categoryId, dateFrom, dateTo
} = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('reports')
    .select(
      'reference_number, content_type, content_url, resolution, resolved_at, created_at, report_categories(name, slug)',
      { count: 'exact' }
    )
    .in('status', ['resolved', 'rejected']);

  if (categoryId) query = query.eq('category_id', categoryId);
  if (dateFrom) query = query.gte('created_at', dateFrom);
  if (dateTo) query = query.lte('created_at', dateTo);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch reports');

  const reports = (data || []).map((r) => {
    let domain = null;
    try {
      domain = new URL(r.content_url).hostname;
    } catch (err) {
      domain = null;
    }
    return {
      reference_number: r.reference_number,
      category: r.report_categories,
      content_type: r.content_type,
      content_domain: domain,
      resolution: r.resolution,
      resolved_at: r.resolved_at,
      created_at: r.created_at
    };
  });

  return {
    reports,
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

const getReportById = async (id) => {
  const { data: report, error } = await supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)')
    .eq('id', id)
    .single();

  if (error || !report) throw notFound('Report not found');

  const [evidenceResult, historyResult] = await Promise.all([
    supabaseAdmin
      .from('report_evidence')
      .select('id, file_name, file_type, file_size, storage_url, description, created_at')
      .eq('report_id', id)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('report_history')
      .select('id, changed_by, previous_status, new_status, note, created_at')
      .eq('report_id', id)
      .order('created_at', { ascending: false })
  ]);

  return {
    report,
    evidence: evidenceResult.data || [],
    history: historyResult.data || []
  };
};

const updateReportStatus = async (id, newStatus, moderatorId, {
  note, resolution, resolutionNotes, priority
} = {}) => {
  const { data: current, error: fetchError } = await supabaseAdmin
    .from('reports')
    .select('id, status, reporter_id, reference_number, review_count')
    .eq('id', id)
    .single();

  if (fetchError || !current) throw notFound('Report not found');

  const allowed = ALLOWED_TRANSITIONS[current.status] || [];
  if (!allowed.includes(newStatus)) {
    throw badRequest(`Invalid status transition: ${current.status} → ${newStatus}`);
  }

  const updates = { status: newStatus };
  if (priority) updates.priority = priority;
  if (newStatus === 'resolved') {
    updates.resolved_at = new Date().toISOString();
    if (resolution) updates.resolution = resolution;
    if (resolutionNotes) updates.resolution_notes = resolutionNotes;
  }

  const { data: report, error: updateError } = await supabaseAdmin
    .from('reports')
    .update(updates)
    .eq('id', id)
    .select('*, report_categories(name, slug)')
    .single();

  if (updateError || !report) {
    throw internal(updateError ? updateError.message : 'Failed to update report');
  }

  await supabaseAdmin
    .from('report_history')
    .insert({
      report_id: id,
      changed_by: moderatorId,
      previous_status: current.status,
      new_status: newStatus,
      note: note || `Status changed from ${current.status} to ${newStatus}`
    });

  const statusMessages = {
    pending_review: 'Your report is pending review.',
    under_review: 'Your report is under review.',
    needs_evidence: 'Additional evidence is needed for your report.',
    awaiting_moderator: 'Your report is awaiting a moderator decision.',
    resolved: 'Your report has been resolved.',
    rejected: 'Your report was rejected.',
    appealed: 'Your report appeal was received.'
  };

  await createNotification(
    current.reporter_id,
    `Report ${current.reference_number} updated`,
    statusMessages[newStatus] || `Your report is now ${newStatus}.`,
    'report'
  );

  return report;
};

// Upload one file buffer into the private report-evidence bucket under
// {userId}/{reportId}/, returning the path and a 1-hour signed URL.
const uploadEvidenceToStorage = async (file, userId, reportId) => {
  const safeName = (file.originalname || 'evidence')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-100);
  const path = `${userId}/${reportId}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from('report-evidence')
    .upload(path, file.buffer, {
      contentType: file.sniffedMime,
      upsert: false
    });

  if (uploadError) {
    throw internal(uploadError.message || 'Failed to upload evidence');
  }

  let storageUrl = null;
  try {
    const { data: signed } = await supabaseAdmin.storage
      .from('report-evidence')
      .createSignedUrl(path, 3600);
    if (signed && signed.signedUrl) storageUrl = signed.signedUrl;
  } catch (err) {
    console.warn('Failed to create signed URL for evidence:', err.message);
  }

  return { path, storageUrl };
};

const addEvidence = async ({
  reportId,
  uploadedBy,
  fileName,
  fileType,
  fileSize,
  storagePath,
  storageUrl,
  description
}) => {
  const { data, error } = await supabaseAdmin
    .from('report_evidence')
    .insert({
      report_id: reportId,
      uploaded_by: uploadedBy,
      file_name: fileName,
      file_type: fileType,
      file_size: fileSize,
      storage_path: storagePath,
      storage_url: storageUrl,
      description
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to record evidence');
  return data;
};

const getCategories = async () => {
  const { data, error } = await supabaseAdmin
    .from('report_categories')
    .select('id, name, slug, description, is_active')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) throw internal(error.message || 'Failed to fetch categories');
  return data || [];
};

// ---------------------------------------------------------------
// Public transparency statistics — no auth required.
// Returns aggregate counts suitable for the transparency page.
// ---------------------------------------------------------------
const getTransparencyStats = async () => {
  // Totals by status
  const { data: statusRows, error: sErr } = await supabaseAdmin
    .from('reports')
    .select('status');
  if (sErr) throw internal(sErr.message);

  const byStatus = {};
  let total = 0;
  (statusRows || []).forEach((r) => {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    total++;
  });

  // Totals by category (resolved only)
  const { data: catRows, error: cErr } = await supabaseAdmin
    .from('reports')
    .select('report_categories(name, slug)')
    .in('status', ['resolved', 'rejected']);
  if (cErr) throw internal(cErr.message);

  const byCategory = {};
  (catRows || []).forEach((r) => {
    if (r.report_categories) {
      const name = r.report_categories.name;
      byCategory[name] = (byCategory[name] || 0) + 1;
    }
  });

  // Monthly resolved counts for the last 12 months
  const { data: monthRows, error: mErr } = await supabaseAdmin
    .from('reports')
    .select('resolved_at')
    .in('status', ['resolved', 'rejected'])
    .not('resolved_at', 'is', null)
    .gte('resolved_at', new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());
  if (mErr) throw internal(mErr.message);

  const byMonth = {};
  (monthRows || []).forEach((r) => {
    const month = r.resolved_at.slice(0, 7); // YYYY-MM
    byMonth[month] = (byMonth[month] || 0) + 1;
  });

  // Reviews & decisions counts
  const [reviewsRes, decisionsRes, appealsRes] = await Promise.all([
    supabaseAdmin.from('reviews').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('moderation_decisions').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('appeals').select('id', { count: 'exact', head: true })
  ]);

  return {
    total_reports: total,
    by_status: byStatus,
    by_category: byCategory,
    by_month: byMonth,
    total_reviews: reviewsRes.count || 0,
    total_decisions: decisionsRes.count || 0,
    total_appeals: appealsRes.count || 0,
    resolved: byStatus.resolved || 0,
    rejected: byStatus.rejected || 0,
    pending: (byStatus.pending_review || 0) + (byStatus.under_review || 0) + (byStatus.awaiting_moderator || 0)
  };
};

module.exports = {
  normalizeUrl,
  generateReferenceNumber,
  createReport,
  getReportsByUser,
  getAllReports,
  getPublicReports,
  getTransparencyStats,
  getReportById,
  updateReportStatus,
  uploadEvidenceToStorage,
  addEvidence,
  getCategories,
  ALLOWED_TRANSITIONS
};
