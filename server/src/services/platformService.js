const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal, badRequest, forbidden, conflict } = require('../utils/errors');

// ---------------------------------------------------------------
// Reference number  TDN-YYYY-NNNNN
// ---------------------------------------------------------------
const generateReference = async () => {
  const yr = new Date().getFullYear();
  const { count } = await supabaseAdmin
    .from('takedown_requests')
    .select('id', { count: 'exact', head: true })
    .like('reference_number', `TDN-${yr}-%`);

  const seq = String((count || 0) + 1).padStart(5, '0');
  return `TDN-${yr}-${seq}`;
};

// ---------------------------------------------------------------
// Notify helper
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
// Platform profile  (create / get / update)
// ---------------------------------------------------------------
const getPlatformProfile = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('platform_profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error && error.code !== 'PGRST116') throw internal(error.message);
  return data || null;
};

const upsertPlatformProfile = async (userId, fields) => {
  const { organisation_name, platform_name, website, contact_email, description } = fields;

  const { data, error } = await supabaseAdmin
    .from('platform_profiles')
    .upsert({
      id: userId,
      organisation_name,
      platform_name,
      website: website || null,
      contact_email: contact_email || null,
      description: description || null
    }, { onConflict: 'id' })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to save platform profile');
  return data;
};

// ---------------------------------------------------------------
// Takedown requests
// ---------------------------------------------------------------
const createTakedownRequest = async ({ platformId, contentUrl, platformName, reason, description, priority }) => {
  const reference = await generateReference();

  const { data, error } = await supabaseAdmin
    .from('takedown_requests')
    .insert({
      reference_number: reference,
      platform_id: platformId,
      content_url: contentUrl,
      platform_name: platformName,
      reason,
      description,
      priority: priority || 'normal',
      status: 'pending'
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to submit takedown request');
  return data;
};

const listTakedownRequests = async ({ platformId, status, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('takedown_requests')
    .select('*', { count: 'exact' });

  if (platformId) query = query.eq('platform_id', platformId);
  if (status) query = query.eq('status', status);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch takedown requests');
  return { requests: data || [], total: count || 0, page: parsedPage, limit: parsedLimit };
};

const getTakedownRequest = async (requestId, requesterId, requesterRole) => {
  const { data, error } = await supabaseAdmin
    .from('takedown_requests')
    .select('*')
    .eq('id', requestId)
    .single();

  if (error || !data) throw notFound('Takedown request not found');

  const isOwner = data.platform_id === requesterId;
  const isStaff = ['admin', 'moderator'].includes(requesterRole);
  if (!isOwner && !isStaff) throw forbidden('Access denied');

  return data;
};

const withdrawTakedownRequest = async (requestId, platformId) => {
  const { data: req } = await supabaseAdmin
    .from('takedown_requests')
    .select('id, status, platform_id')
    .eq('id', requestId)
    .single();

  if (!req) throw notFound('Takedown request not found');
  if (req.platform_id !== platformId) throw forbidden('You can only withdraw your own requests');
  if (req.status !== 'pending') throw badRequest('Only pending requests can be withdrawn');

  const { data, error } = await supabaseAdmin
    .from('takedown_requests')
    .update({ status: 'withdrawn' })
    .eq('id', requestId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to withdraw request');
  return data;
};

// Admin: review a takedown (action or reject)
const reviewTakedownRequest = async (requestId, adminId, { outcome, adminNotes }) => {
  if (!['actioned', 'rejected'].includes(outcome)) {
    throw badRequest('outcome must be "actioned" or "rejected"');
  }

  const { data: req } = await supabaseAdmin
    .from('takedown_requests')
    .select('id, status, platform_id, reference_number, content_url')
    .eq('id', requestId)
    .single();

  if (!req) throw notFound('Takedown request not found');
  if (!['pending', 'under_review'].includes(req.status)) {
    throw badRequest('Request is already resolved');
  }

  const { data, error } = await supabaseAdmin
    .from('takedown_requests')
    .update({
      status: outcome,
      admin_notes: adminNotes || null,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString()
    })
    .eq('id', requestId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to review takedown request');

  await notify(
    req.platform_id,
    `Takedown request ${outcome}`,
    `Your takedown request ${req.reference_number} for ${req.content_url} has been ${outcome}.`,
    'takedown'
  );

  return data;
};

// Admin: assign request for review
const assignTakedownRequest = async (requestId, adminId) => {
  const { data: req } = await supabaseAdmin
    .from('takedown_requests')
    .select('id, status')
    .eq('id', requestId)
    .single();

  if (!req) throw notFound('Takedown request not found');
  if (!['pending', 'under_review'].includes(req.status)) {
    throw badRequest('Request is already resolved');
  }

  const { data, error } = await supabaseAdmin
    .from('takedown_requests')
    .update({ status: 'under_review', reviewed_by: adminId })
    .eq('id', requestId)
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to assign request');
  return data;
};

// Admin / platform: stats
const getTakedownStats = async (platformId) => {
  let query = supabaseAdmin.from('takedown_requests').select('status');
  if (platformId) query = query.eq('platform_id', platformId);
  const { data, error } = await query;
  if (error) throw internal(error.message);

  const counts = { pending: 0, under_review: 0, actioned: 0, rejected: 0, withdrawn: 0, total: 0 };
  (data || []).forEach((r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
    counts.total++;
  });
  return counts;
};

// Moderation lookup by URL — public report decisions for a URL
const lookupByUrl = async (url) => {
  if (!url || url.trim().length === 0) throw badRequest('url is required');

  const normalised = url.trim().toLowerCase().replace(/\/+$/, '');

  const { data: reports, error } = await supabaseAdmin
    .from('reports')
    .select('id, reference_number, status, platform, category_id, resolution, resolved_at, created_at, report_categories(name)')
    .or(`content_url.ilike.%${normalised}%,content_url_normalized.ilike.%${normalised}%`)
    .in('status', ['resolved', 'rejected', 'appealed'])
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) throw internal(error.message || 'Lookup failed');
  return reports || [];
};

module.exports = {
  getPlatformProfile,
  upsertPlatformProfile,
  createTakedownRequest,
  listTakedownRequests,
  getTakedownRequest,
  withdrawTakedownRequest,
  reviewTakedownRequest,
  assignTakedownRequest,
  getTakedownStats,
  lookupByUrl
};
