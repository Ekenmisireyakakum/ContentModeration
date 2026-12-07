const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal, badRequest, forbidden } = require('../utils/errors');

const VALID_ROLES = ['user', 'reviewer', 'moderator', 'admin', 'platform'];

// ---------------------------------------------------------------
// Audit log helper — fire-and-forget
// ---------------------------------------------------------------
const writeAuditLog = async ({ actorId, actorRole, action, targetType, targetId, details, ipAddress } = {}) => {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      actor_id: actorId || null,
      actor_role: actorRole || null,
      action,
      target_type: targetType || null,
      target_id: targetId ? String(targetId) : null,
      details: details || null,
      ip_address: ipAddress || null
    });
  } catch (e) {
    console.warn('audit log failed:', e.message);
  }
};

// ---------------------------------------------------------------
// User management
// ---------------------------------------------------------------
const listUsers = async ({ search, role, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('profiles')
    .select('id, full_name, role, reputation_score, created_at', { count: 'exact' });

  if (role) query = query.eq('role', role);
  if (search) {
    query = query.or(`full_name.ilike.%${search}%`);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to list users');

  // Fetch emails from auth.users separately via admin API
  const users = data || [];
  const emails = {};
  if (users.length > 0) {
    try {
      const { data: authList } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      (authList && authList.users ? authList.users : []).forEach(u => {
        emails[u.id] = u.email;
      });
    } catch (e) {
      // emails stay empty — not fatal
    }
  }

  return {
    users: users.map(u => ({ ...u, email: emails[u.id] || null })),
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

const getUserById = async (userId) => {
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, role, reputation_score, created_at')
    .eq('id', userId)
    .single();

  if (error || !profile) throw notFound('User not found');

  // Fetch email
  let email = null;
  try {
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId);
    email = authUser && authUser.user ? authUser.user.email : null;
  } catch (e) { /* non-fatal */ }

  // Report count
  const { count: reportCount } = await supabaseAdmin
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_id', userId);

  return { ...profile, email, report_count: reportCount || 0 };
};

const changeUserRole = async ({ adminId, adminRole, targetUserId, newRole, ipAddress }) => {
  if (!VALID_ROLES.includes(newRole)) throw badRequest('Invalid role');
  if (targetUserId === adminId) throw forbidden('You cannot change your own role');

  const { data: current } = await supabaseAdmin
    .from('profiles')
    .select('role, full_name')
    .eq('id', targetUserId)
    .single();

  if (!current) throw notFound('User not found');

  const { error } = await supabaseAdmin
    .from('profiles')
    .update({ role: newRole })
    .eq('id', targetUserId);

  if (error) throw internal(error.message || 'Failed to update role');

  await writeAuditLog({
    actorId: adminId,
    actorRole: adminRole,
    action: 'role_changed',
    targetType: 'user',
    targetId: targetUserId,
    details: { from: current.role, to: newRole, user_name: current.full_name },
    ipAddress
  });

  return { id: targetUserId, role: newRole };
};

// ---------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------
const getAuditLogs = async ({ search, action, targetType, dateFrom, dateTo, page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('audit_logs')
    .select('*', { count: 'exact' });

  if (action) query = query.eq('action', action);
  if (targetType) query = query.eq('target_type', targetType);
  if (dateFrom) query = query.gte('created_at', dateFrom);
  if (dateTo) query = query.lte('created_at', dateTo);
  if (search) query = query.or(`action.ilike.%${search}%,target_id.ilike.%${search}%`);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch audit logs');

  // Enrich actor names
  const logs = data || [];
  const actorIds = [...new Set(logs.map(l => l.actor_id).filter(Boolean))];
  const nameMap = {};
  if (actorIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name')
      .in('id', actorIds);
    (profiles || []).forEach(p => { nameMap[p.id] = p.full_name; });
  }

  return {
    logs: logs.map(l => ({ ...l, actor_name: nameMap[l.actor_id] || null })),
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

// ---------------------------------------------------------------
// System settings
// ---------------------------------------------------------------
const getAllSettings = async () => {
  const { data, error } = await supabaseAdmin
    .from('system_settings')
    .select('key, value, description, updated_at')
    .order('key');
  if (error) throw internal(error.message || 'Failed to load settings');
  return data || [];
};

const updateSetting = async ({ adminId, adminRole, key, value, ipAddress }) => {
  const { data, error } = await supabaseAdmin
    .from('system_settings')
    .update({ value, updated_by: adminId, updated_at: new Date().toISOString() })
    .eq('key', key)
    .select()
    .single();

  if (error || !data) {
    throw error ? internal(error.message) : notFound(`Setting "${key}" not found`);
  }

  await writeAuditLog({
    actorId: adminId,
    actorRole: adminRole,
    action: 'setting_changed',
    targetType: 'setting',
    targetId: key,
    details: { key, new_value: value },
    ipAddress
  });

  return data;
};

const updateMultipleSettings = async ({ adminId, adminRole, settings, ipAddress }) => {
  const results = [];
  for (const [key, value] of Object.entries(settings)) {
    const result = await updateSetting({ adminId, adminRole, key, value, ipAddress });
    results.push(result);
  }
  return results;
};

// ---------------------------------------------------------------
// Admin dashboard overview stats
// ---------------------------------------------------------------
const getDashboardStats = async () => {
  const [
    usersRes, reportRes, pendingRes, decisionsRes,
    appealsRes, reviewersRes, moderatorsRes, takedownsRes
  ] = await Promise.all([
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('reports').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'awaiting_moderator'),
    supabaseAdmin.from('moderation_decisions').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('appeals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'reviewer'),
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'moderator'),
    supabaseAdmin.from('takedown_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  ]);

  return {
    total_users: usersRes.count || 0,
    total_reports: reportRes.count || 0,
    pending_moderation: pendingRes.count || 0,
    total_decisions: decisionsRes.count || 0,
    pending_appeals: appealsRes.count || 0,
    total_reviewers: reviewersRes.count || 0,
    total_moderators: moderatorsRes.count || 0,
    pending_takedowns: takedownsRes.count || 0
  };
};

module.exports = {
  writeAuditLog,
  listUsers,
  getUserById,
  changeUserRole,
  getAuditLogs,
  getAllSettings,
  updateSetting,
  updateMultipleSettings,
  getDashboardStats
};
