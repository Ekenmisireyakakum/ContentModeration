const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal, badRequest, forbidden } = require('../utils/errors');

// Decision types that finish a report (vs. request_more_info which pauses it)
const EXECUTABLE_DECISIONS = ['remove_content', 'warn_user', 'suspend_user', 'ban_user', 'no_action'];

/**
 * Moderation queue: reports escalated to awaiting_moderator.
 */
const getPendingReports = async ({ page = 1, limit = 20, priority, category_id, platform } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)', { count: 'exact' })
    .eq('status', 'awaiting_moderator');

  if (priority) query = query.eq('priority', priority);
  if (category_id) query = query.eq('category_id', category_id);
  if (platform) query = query.ilike('platform', `%${platform}%`);

  const { data, error, count } = await query
    .order('priority', { ascending: false })
    .order('updated_at', { ascending: true })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch moderation queue');
  return { reports: data || [], total: count || 0, page: parsedPage, limit: parsedLimit };
};

/**
 * Full report details for moderation: report + evidence + reviews +
 * community notes + previous decisions.
 */
const getReportDetails = async (reportId) => {
  const { data: report, error } = await supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)')
    .eq('id', reportId)
    .single();

  if (error || !report) throw notFound('Report not found');

  const [evidenceRes, reviewsRes, notesRes, decisionsRes] = await Promise.all([
    supabaseAdmin
      .from('report_evidence')
      .select('id, file_name, file_type, file_size, storage_url, description, created_at')
      .eq('report_id', reportId),
    supabaseAdmin
      .from('reviews')
      .select('id, reviewer_id, decision, confidence, notes, created_at')
      .eq('report_id', reportId)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('community_notes')
      .select('id, author_id, content, sources, helpful_count, not_helpful_count, status, created_at')
      .eq('report_id', reportId)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('moderation_decisions')
      .select('id, moderator_id, decision_type, reasoning, action_taken, decision_status, executed_at, created_at')
      .eq('report_id', reportId)
      .order('created_at', { ascending: false })
  ]);

  if (evidenceRes.error) throw internal(evidenceRes.error.message);
  if (reviewsRes.error) throw internal(reviewsRes.error.message);
  if (notesRes.error) throw internal(notesRes.error.message);
  if (decisionsRes.error) throw internal(decisionsRes.error.message);

  return {
    report,
    evidence: evidenceRes.data || [],
    reviews: reviewsRes.data || [],
    notes: notesRes.data || [],
    decisions: decisionsRes.data || []
  };
};

/**
 * Insert a notification row for a user (best-effort, never blocks the flow).
 */
const notify = async (userId, title, body, type = 'info') => {
  if (!userId) return;
  try {
    await supabaseAdmin
      .from('notifications')
      .insert({ user_id: userId, title, body, type });
  } catch (err) {
    console.warn('Failed to insert notification:', err.message);
  }
};

/**
 * Create a moderation decision on a report.
 * When decision_type is request_more_info the report moves to
 * needs_evidence; otherwise it stays awaiting_moderator until executed.
 */
const createDecision = async ({ moderatorId, reportId, decisionType, reasoning, evidenceReviewed, actionTaken, execute }) => {
  const { data: report } = await supabaseAdmin
    .from('reports')
    .select('id, status, reporter_id, reference_number, assigned_moderator_id')
    .eq('id', reportId)
    .single();

  if (!report) throw notFound('Report not found');
  if (report.assigned_moderator_id && report.assigned_moderator_id !== moderatorId) {
    throw forbidden('This report is assigned to another moderator');
  }

  const { data: decision, error } = await supabaseAdmin
    .from('moderation_decisions')
    .insert({
      report_id: reportId,
      moderator_id: moderatorId,
      decision_type: decisionType,
      reasoning,
      evidence_reviewed: evidenceReviewed && evidenceReviewed.length ? evidenceReviewed : null,
      action_taken: actionTaken || null
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to create decision');

  // Audit trail
  await supabaseAdmin
    .from('decision_history')
    .insert({
      decision_id: decision.id,
      moderator_id: moderatorId,
      action: 'created',
      changes: { decision_type: decisionType },
      notes: 'Decision created'
    });

  // Claim the report so only this moderator decides it
  await supabaseAdmin
    .from('reports')
    .update({ assigned_moderator_id: moderatorId })
    .eq('id', reportId);

  let result = decision;

  // Optionally execute immediately
  if (execute && EXECUTABLE_DECISIONS.includes(decisionType)) {
    result = await executeDecision(decision.id, moderatorId);
  } else if (decisionType === 'request_more_info') {
    // Pause the report pending more evidence
    await supabaseAdmin
      .from('reports')
      .update({ status: 'needs_evidence' })
      .eq('id', reportId);
  }

  return result;
};

/**
 * Execute a pending decision: mark executed, resolve the report,
 * notify the reporter.
 */
const executeDecision = async (decisionId, moderatorId, actionTaken) => {
  const { data: decision, error: fetchError } = await supabaseAdmin
    .from('moderation_decisions')
    .select('*, reports(id, status, reporter_id, reference_number, title)')
    .eq('id', decisionId)
    .single();

  if (fetchError || !decision) throw notFound('Decision not found');
  if (decision.decision_status === 'executed') throw badRequest('Decision already executed');
  if (decision.moderator_id !== moderatorId) throw forbidden('Only the deciding moderator can execute this decision');

  const { data: executed, error: updateError } = await supabaseAdmin
    .from('moderation_decisions')
    .update({
      decision_status: 'executed',
      executed_at: new Date().toISOString(),
      ...(actionTaken ? { action_taken: actionTaken } : {})
    })
    .eq('id', decisionId)
    .select()
    .single();

  if (updateError) throw internal(updateError.message || 'Failed to execute decision');

  // Audit trail
  await supabaseAdmin
    .from('decision_history')
    .insert({
      decision_id: decisionId,
      moderator_id: moderatorId,
      action: 'executed',
      changes: { decision_status: 'executed' },
      notes: actionTaken || 'Decision executed'
    });

  // Resolve or reject the report depending on the decision type
  const resolves = decision.decision_type !== 'no_action';
  await supabaseAdmin
    .from('reports')
    .update({
      status: resolves ? 'resolved' : 'rejected',
      resolved_at: new Date().toISOString(),
      resolution: decision.decision_type,
      resolution_notes: decision.reasoning
    })
    .eq('id', decision.report_id);

  const report = decision.reports && decision.reports[0] ? decision.reports[0] : decision.reports;
  await notify(
    report && report.reporter_id,
    'Moderation decision on your report',
    `A decision has been made on report ${report ? report.reference_number : ''}: ${decision.decision_type.replace(/_/g, ' ')}.`,
    'decision'
  );

  return executed;
};

/**
 * Create an evidence request on a report and notify the reporter.
 */
const createEvidenceRequest = async ({ moderatorId, reportId, requestType, requestDetails }) => {
  const { data: report } = await supabaseAdmin
    .from('reports')
    .select('id, reporter_id, reference_number')
    .eq('id', reportId)
    .single();

  if (!report) throw notFound('Report not found');

  const { data: request, error } = await supabaseAdmin
    .from('evidence_requests')
    .insert({
      report_id: reportId,
      moderator_id: moderatorId,
      request_type: requestType,
      request_details: requestDetails
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to create evidence request');

  // Move the report so it pauses in the queue
  await supabaseAdmin
    .from('reports')
    .update({ status: 'needs_evidence' })
    .eq('id', reportId);

  await notify(
    report.reporter_id,
    'Evidence requested on your report',
    `A moderator needs more information for report ${report.reference_number}: ${requestDetails}`,
    'evidence_request'
  );

  return request;
};

/**
 * Reporter (or admin) responds to an evidence request.
 */
const respondToEvidenceRequest = async ({ requestId, userId, responseText, status = 'fulfilled' }) => {
  const { data: request, error: fetchError } = await supabaseAdmin
    .from('evidence_requests')
    .select('*, reports(id, reporter_id, reference_number, assigned_moderator_id, status)')
    .eq('id', requestId)
    .single();

  if (fetchError || !request) throw notFound('Evidence request not found');
  if (request.status !== 'pending') throw badRequest('This request has already been responded to');

  const report = request.reports && request.reports[0] ? request.reports[0] : request.reports;
  const isOwner = report && report.reporter_id === userId;
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();
  const isStaff = profile && ['moderator', 'admin'].includes(profile.role);

  if (!isOwner && !isStaff) throw forbidden('Only the report author can respond to this request');

  const { data: updated, error } = await supabaseAdmin
    .from('evidence_requests')
    .update({
      status,
      response_text: responseText,
      responded_by: userId,
      responded_at: new Date().toISOString()
    })
    .eq('id', requestId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to save response');

  // Route the report back to the moderation queue once fulfilled
  if (status === 'fulfilled' && report && report.status === 'needs_evidence') {
    await supabaseAdmin
      .from('reports')
      .update({ status: 'awaiting_moderator' })
      .eq('id', request.report_id);
  }

  await notify(
    request.moderator_id,
    'Evidence request answered',
    `The reporter responded to your evidence request on report ${report ? report.reference_number : ''}.`,
    'evidence_response'
  );

  return updated;
};

/**
 * Evidence requests for reports owned by a user, optionally
 * filtered to a single report.
 */
const listRequestsForUser = async (userId, { reportId, status } = {}) => {
  // Reports owned by this user
  const { data: reports, error: rError } = await supabaseAdmin
    .from('reports')
    .select('id, reference_number')
    .eq('reporter_id', userId);

  if (rError) throw internal(rError.message);
  if (!reports || reports.length === 0) return [];

  const ids = reports.map((r) => r.id);
  const target = reportId && ids.includes(reportId) ? [reportId] : ids;

  let query = supabaseAdmin
    .from('evidence_requests')
    .select('*, reports(reference_number)')
    .in('report_id', target);

  if (status) query = query.eq('status', status);

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw internal(error.message);
  return data || [];
};

/**
 * List evidence requests (optionally filtered), enriched with
 * report reference numbers.
 */
const listEvidenceRequests = async ({ moderatorId, status, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('evidence_requests')
    .select('*, reports(reference_number, title)', { count: 'exact' });

  if (moderatorId) query = query.eq('moderator_id', moderatorId);
  if (status) query = query.eq('status', status);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch evidence requests');
  return { requests: data || [], total: count || 0, page: parsedPage, limit: parsedLimit };
};

/**
 * Decisions made by a moderator (or all, for admins).
 */
const listDecisions = async ({ moderatorId, decisionStatus, decisionType, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('moderation_decisions')
    .select('*, reports(reference_number, title, category_id)', { count: 'exact' });

  if (moderatorId) query = query.eq('moderator_id', moderatorId);
  if (decisionStatus) query = query.eq('decision_status', decisionStatus);
  if (decisionType) query = query.eq('decision_type', decisionType);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch decisions');
  return { decisions: data || [], total: count || 0, page: parsedPage, limit: parsedLimit };
};

/**
 * Decision history for a report: all audit entries for its decisions.
 */
const getDecisionHistory = async (reportId) => {
  const { data: decisions, error: dError } = await supabaseAdmin
    .from('moderation_decisions')
    .select('id, decision_type, decision_status, created_at')
    .eq('report_id', reportId);

  if (dError) throw internal(dError.message);
  if (!decisions || decisions.length === 0) return [];

  const ids = decisions.map((d) => d.id);
  const { data: history, error: hError } = await supabaseAdmin
    .from('decision_history')
    .select('id, decision_id, action, changes, notes, created_at')
    .in('decision_id', ids)
    .order('created_at', { ascending: true });

  if (hError) throw internal(hError.message);

  // Attach the decision summary to each entry
  const byId = {};
  decisions.forEach((d) => { byId[d.id] = d; });
  return (history || []).map((h) => ({ ...h, decision: byId[h.decision_id] }));
};

/**
 * Moderator stats from the moderator_stats view.
 */
const getModeratorStats = async (moderatorId) => {
  let query = supabaseAdmin.from('moderator_stats').select('*');
  if (moderatorId) query = query.eq('moderator_id', moderatorId).single();

  const { data, error } = await query;

  if (error && error.code !== 'PGRST116') {
    throw internal(error.message || 'Failed to fetch moderator stats');
  }

  if (moderatorId) {
    return data || {
      moderator_id: moderatorId,
      total_decisions: 0,
      executed_decisions: 0,
      overturned_decisions: 0,
      execution_rate: 0,
      avg_decision_time_hours: 0
    };
  }
  return data || [];
};

module.exports = {
  getPendingReports,
  getReportDetails,
  createDecision,
  executeDecision,
  createEvidenceRequest,
  respondToEvidenceRequest,
  listEvidenceRequests,
  listRequestsForUser,
  listDecisions,
  getDecisionHistory,
  getModeratorStats,
  notify
};
