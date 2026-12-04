const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal, badRequest, conflict, forbidden } = require('../utils/errors');

// Statuses a reporter is allowed to appeal from
const APPEALABLE_STATUSES = ['resolved', 'rejected'];

// ---------------------------------------------------------------
// Reference number  APL-YYYY-NNNNN
// ---------------------------------------------------------------
const generateReference = async () => {
  const yr = new Date().getFullYear();
  const { count } = await supabaseAdmin
    .from('appeals')
    .select('id', { count: 'exact', head: true })
    .like('reference_number', `APL-${yr}-%`);

  const seq = String((count || 0) + 1).padStart(5, '0');
  return `APL-${yr}-${seq}`;
};

// ---------------------------------------------------------------
// Notify helper (best-effort)
// ---------------------------------------------------------------
const notify = async (userId, title, body, type = 'info') => {
  if (!userId) return;
  try {
    await supabaseAdmin.from('notifications').insert({ user_id: userId, title, body, type });
  } catch (e) {
    console.warn('notify failed:', e.message);
  }
};

// ---------------------------------------------------------------
// File a new appeal
// ---------------------------------------------------------------
const createAppeal = async ({ appellantId, reportId, decisionId, grounds, additionalEvidence }) => {
  // Confirm the report belongs to this user and is in an appealable state
  const { data: report } = await supabaseAdmin
    .from('reports')
    .select('id, reporter_id, status, reference_number, assigned_moderator_id')
    .eq('id', reportId)
    .single();

  if (!report) throw notFound('Report not found');
  if (report.reporter_id !== appellantId) throw forbidden('You can only appeal your own reports');
  if (!APPEALABLE_STATUSES.includes(report.status)) {
    throw badRequest(`Report status "${report.status}" cannot be appealed. Only resolved or rejected reports can be appealed.`);
  }

  // Check for existing open appeal
  const { data: existing } = await supabaseAdmin
    .from('appeals')
    .select('id, status')
    .eq('report_id', reportId)
    .eq('appellant_id', appellantId)
    .single();

  if (existing && existing.status !== 'withdrawn') {
    throw conflict('You already have an active appeal for this report');
  }

  if (typeof grounds !== 'string' || grounds.trim().length < 10) {
    throw badRequest('Grounds must be at least 10 characters');
  }

  const reference = await generateReference();

  const { data: appeal, error } = await supabaseAdmin
    .from('appeals')
    .insert({
      reference_number: reference,
      report_id: reportId,
      appellant_id: appellantId,
      decision_id: decisionId || null,
      grounds: grounds.trim(),
      additional_evidence: additionalEvidence || null,
      status: 'pending'
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') throw conflict('You already have an appeal for this report');
    throw internal(error.message || 'Failed to create appeal');
  }

  // Move report to appealed
  await supabaseAdmin
    .from('reports')
    .update({ status: 'appealed' })
    .eq('id', reportId);

  // Notify admins (use the assigned moderator as a proxy)
  if (report.assigned_moderator_id) {
    await notify(
      report.assigned_moderator_id,
      'New appeal filed',
      `Report ${report.reference_number} has been appealed (${reference}).`,
      'appeal'
    );
  }

  return appeal;
};

// ---------------------------------------------------------------
// List appeals — reporter sees own; admin/moderator sees all
// ---------------------------------------------------------------
const listAppeals = async ({ appellantId, status, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('appeals')
    .select('*, reports(reference_number, status, category_id, platform)', { count: 'exact' });

  if (appellantId) query = query.eq('appellant_id', appellantId);
  if (status) query = query.eq('status', status);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch appeals');
  return { appeals: data || [], total: count || 0, page: parsedPage, limit: parsedLimit };
};

// ---------------------------------------------------------------
// Get a single appeal with full detail
// ---------------------------------------------------------------
const getAppealById = async (appealId, requesterId, requesterRole) => {
  const { data: appeal, error } = await supabaseAdmin
    .from('appeals')
    .select('*, reports(id, reference_number, status, description, platform, category_id, reporter_id)')
    .eq('id', appealId)
    .single();

  if (error || !appeal) throw notFound('Appeal not found');

  const isOwner = appeal.appellant_id === requesterId;
  const isStaff = ['admin', 'moderator'].includes(requesterRole);

  if (!isOwner && !isStaff) throw forbidden('Access denied');

  // Fetch original decision if linked
  let decision = null;
  if (appeal.decision_id) {
    const { data: d } = await supabaseAdmin
      .from('moderation_decisions')
      .select('id, decision_type, reasoning, decision_status, executed_at')
      .eq('id', appeal.decision_id)
      .single();
    decision = d || null;
  }

  return { appeal, decision };
};

// ---------------------------------------------------------------
// Admin: assign themselves to review an appeal
// ---------------------------------------------------------------
const assignAppeal = async (appealId, adminId) => {
  const { data: appeal } = await supabaseAdmin
    .from('appeals')
    .select('id, status')
    .eq('id', appealId)
    .single();

  if (!appeal) throw notFound('Appeal not found');
  if (!['pending', 'under_review'].includes(appeal.status)) {
    throw badRequest('Only pending or under_review appeals can be assigned');
  }

  const { data: updated, error } = await supabaseAdmin
    .from('appeals')
    .update({ status: 'under_review', reviewer_id: adminId })
    .eq('id', appealId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to assign appeal');
  return updated;
};

// ---------------------------------------------------------------
// Admin: resolve an appeal (upheld or denied)
// ---------------------------------------------------------------
const resolveAppeal = async (appealId, adminId, { outcome, reviewerNotes }) => {
  if (!['upheld', 'denied'].includes(outcome)) {
    throw badRequest('outcome must be "upheld" or "denied"');
  }

  const { data: appeal } = await supabaseAdmin
    .from('appeals')
    .select('*, reports(id, reference_number, reporter_id, assigned_moderator_id)')
    .eq('id', appealId)
    .single();

  if (!appeal) throw notFound('Appeal not found');
  if (appeal.status === 'upheld' || appeal.status === 'denied') {
    throw badRequest('Appeal is already resolved');
  }

  const { data: updated, error } = await supabaseAdmin
    .from('appeals')
    .update({
      status: outcome,
      reviewer_id: adminId,
      reviewer_notes: reviewerNotes || null,
      resolved_at: new Date().toISOString()
    })
    .eq('id', appealId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to resolve appeal');

  const report = appeal.reports && (appeal.reports[0] || appeal.reports);

  if (outcome === 'upheld') {
    // Overturn the decision: re-open the report for re-review
    await supabaseAdmin
      .from('reports')
      .update({ status: 'under_review', resolved_at: null, resolution: null, resolution_notes: null })
      .eq('id', appeal.report_id);

    // Mark the linked decision as overturned
    if (appeal.decision_id) {
      await supabaseAdmin
        .from('moderation_decisions')
        .update({ decision_status: 'overturned' })
        .eq('id', appeal.decision_id);
    }

    await notify(
      appeal.appellant_id,
      'Your appeal was upheld',
      `Your appeal ${appeal.reference_number} was upheld. The report has been re-opened for review.`,
      'appeal_resolved'
    );
  } else {
    // Denied — keep the report resolved/rejected
    await supabaseAdmin
      .from('reports')
      .update({ status: 'rejected' })
      .eq('id', appeal.report_id);

    await notify(
      appeal.appellant_id,
      'Your appeal was denied',
      `Your appeal ${appeal.reference_number} has been reviewed and denied.`,
      'appeal_resolved'
    );
  }

  return updated;
};

// ---------------------------------------------------------------
// Reporter: withdraw a pending appeal
// ---------------------------------------------------------------
const withdrawAppeal = async (appealId, appellantId) => {
  const { data: appeal } = await supabaseAdmin
    .from('appeals')
    .select('id, status, appellant_id, report_id')
    .eq('id', appealId)
    .single();

  if (!appeal) throw notFound('Appeal not found');
  if (appeal.appellant_id !== appellantId) throw forbidden('You can only withdraw your own appeals');
  if (appeal.status !== 'pending') throw badRequest('Only pending appeals can be withdrawn');

  const { data: updated, error } = await supabaseAdmin
    .from('appeals')
    .update({ status: 'withdrawn', resolved_at: new Date().toISOString() })
    .eq('id', appealId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to withdraw appeal');

  // Revert report status back to rejected (it was appealed)
  await supabaseAdmin
    .from('reports')
    .update({ status: 'rejected' })
    .eq('id', appeal.report_id);

  return updated;
};

// ---------------------------------------------------------------
// Admin stats
// ---------------------------------------------------------------
const getAppealStats = async () => {
  const { data, error } = await supabaseAdmin
    .from('appeals')
    .select('status');

  if (error) throw internal(error.message);

  const counts = { pending: 0, under_review: 0, upheld: 0, denied: 0, withdrawn: 0, total: 0 };
  (data || []).forEach((a) => {
    counts[a.status] = (counts[a.status] || 0) + 1;
    counts.total++;
  });

  return counts;
};

module.exports = {
  createAppeal,
  listAppeals,
  getAppealById,
  assignAppeal,
  resolveAppeal,
  withdrawAppeal,
  getAppealStats
};
