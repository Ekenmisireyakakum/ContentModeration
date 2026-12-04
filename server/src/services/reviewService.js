const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal, conflict } = require('../utils/errors');

/**
 * Return paginated reports that are in the review queue, excluding
 * any reports the calling reviewer has already reviewed.
 */
const getReviewQueue = async (reviewerId, {
  page = 1, limit = 20, priority, category_id
} = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  // Fetch IDs already reviewed by this reviewer
  const { data: alreadyReviewed } = await supabaseAdmin
    .from('reviews')
    .select('report_id')
    .eq('reviewer_id', reviewerId);

  const excludedIds = (alreadyReviewed || []).map((r) => r.report_id);

  let query = supabaseAdmin
    .from('reports')
    .select('*, report_categories(name, slug)', { count: 'exact' })
    .in('status', ['pending_review', 'under_review']);

  if (excludedIds.length > 0) {
    query = query.not('id', 'in', `(${excludedIds.join(',')})`);
  }

  if (priority) query = query.eq('priority', priority);
  if (category_id) query = query.eq('category_id', category_id);

  const { data, error, count } = await query
    .order('priority', { ascending: false })
    .order('created_at', { ascending: true })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch review queue');

  return {
    reports: data || [],
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

/**
 * Insert a review row. Throws 409 if the same reviewer already reviewed
 * this report (unique constraint on report_id, reviewer_id).
 * Also advances the report status to under_review when it is in
 * submitted or pending_review.
 */
const submitReview = async ({ reviewerId, reportId, decision, confidence, notes }) => {
  const { data: review, error } = await supabaseAdmin
    .from('reviews')
    .insert({
      reviewer_id: reviewerId,
      report_id: reportId,
      decision,
      confidence: confidence || null,
      notes: notes || null
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw conflict('You have already submitted a review for this report');
    }
    throw internal(error.message || 'Failed to submit review');
  }

  // Advance status when the report is still in an early state
  const { data: report } = await supabaseAdmin
    .from('reports')
    .select('id, status')
    .eq('id', reportId)
    .single();

  if (report && ['submitted', 'pending_review'].includes(report.status)) {
    await supabaseAdmin
      .from('reports')
      .update({ status: 'under_review' })
      .eq('id', reportId);
  }

  return review;
};

/**
 * List reviews submitted by a specific reviewer, joined with
 * enough report data to render a history table.
 */
const getMyReviews = async (reviewerId, { page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  const { data, error, count } = await supabaseAdmin
    .from('reviews')
    .select(
      'id, decision, confidence, notes, created_at, reports(id, reference_number, status, content_type, content_url, title)',
      { count: 'exact' }
    )
    .eq('reviewer_id', reviewerId)
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch reviews');

  return {
    reviews: data || [],
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

/**
 * Return all reviews for a given report (admin/moderator use).
 */
const getReportReviews = async (reportId) => {
  const { data, error } = await supabaseAdmin
    .from('reviews')
    .select('id, reviewer_id, decision, confidence, notes, created_at')
    .eq('report_id', reportId)
    .order('created_at', { ascending: false });

  if (error) throw internal(error.message || 'Failed to fetch report reviews');
  if (!data || data.length === 0) return [];

  // reviewer_id → auth.users (not public.profiles), so fetch names separately
  const reviewerIds = [...new Set(data.map((r) => r.reviewer_id))];
  const { data: profiles } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name')
    .in('id', reviewerIds);

  const nameMap = {};
  (profiles || []).forEach((p) => { nameMap[p.id] = p.full_name; });

  return data.map((r) => ({
    ...r,
    reviewer_name: nameMap[r.reviewer_id] || null
  }));
};

/**
 * Return aggregated stats for a reviewer from the reviewer_stats view.
 */
const getReviewerStats = async (reviewerId) => {
  const { data, error } = await supabaseAdmin
    .from('reviewer_stats')
    .select('*')
    .eq('reviewer_id', reviewerId)
    .single();

  if (error && error.code !== 'PGRST116') {
    throw internal(error.message || 'Failed to fetch reviewer stats');
  }

  return data || { reviewer_id: reviewerId, total_reviews: 0 };
};

module.exports = {
  getReviewQueue,
  submitReview,
  getMyReviews,
  getReportReviews,
  getReviewerStats
};
