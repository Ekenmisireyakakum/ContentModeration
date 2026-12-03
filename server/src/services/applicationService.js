const { supabaseAdmin } = require('../config/supabase');
const { notFound, conflict, internal } = require('../utils/errors');
const { createNotification } = require('./notificationService');

/**
 * Submit a reviewer application.
 * Returns 409 if the user already has a pending or approved application.
 */
const submitApplication = async ({ userId, motivation, specializations }) => {
  // Check for existing pending or approved application
  const { data: existing } = await supabaseAdmin
    .from('reviewer_applications')
    .select('id, status')
    .eq('user_id', userId)
    .in('status', ['pending', 'approved'])
    .limit(1);

  if (existing && existing.length > 0) {
    throw conflict(
      existing[0].status === 'approved'
        ? 'Your application has already been approved'
        : 'You already have a pending application'
    );
  }

  const { data, error } = await supabaseAdmin
    .from('reviewer_applications')
    .insert({
      user_id: userId,
      motivation,
      specializations: specializations || [],
      status: 'pending'
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to submit application');

  await createNotification(
    userId,
    'Application received',
    'Your reviewer application has been received and is under review.',
    'info'
  );

  return data;
};

/**
 * Return the application row for a user, or null if none exists.
 */
const getMyApplication = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('reviewer_applications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw internal(error.message || 'Failed to fetch application');
  return data;
};

/**
 * List all reviewer applications with optional status filter.
 * Joins profiles for the applicant's full_name.
 */
const listApplications = async ({ page = 1, limit = 20, status } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  let query = supabaseAdmin
    .from('reviewer_applications')
    .select(
      'id, user_id, status, motivation, specializations, reviewed_by, reviewed_at, created_at, profiles(full_name, email)',
      { count: 'exact' }
    );

  if (status) query = query.eq('status', status);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch applications');

  return {
    applications: data || [],
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

/**
 * Approve or reject an application.
 * When approved, also sets the user's profile role to 'reviewer'.
 */
const processApplication = async (applicationId, adminId, decision, notes) => {
  const { data: application, error: fetchError } = await supabaseAdmin
    .from('reviewer_applications')
    .select('id, user_id, status')
    .eq('id', applicationId)
    .single();

  if (fetchError || !application) throw notFound('Application not found');

  const { data: updated, error: updateError } = await supabaseAdmin
    .from('reviewer_applications')
    .update({
      status: decision,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
      notes: notes || null
    })
    .eq('id', applicationId)
    .select()
    .single();

  if (updateError || !updated) {
    throw internal(updateError ? updateError.message : 'Failed to process application');
  }

  if (decision === 'approved') {
    await supabaseAdmin
      .from('profiles')
      .update({ role: 'reviewer' })
      .eq('id', application.user_id);
  }

  const notificationBody = decision === 'approved'
    ? 'Congratulations! Your reviewer application has been approved.'
    : 'Your reviewer application was not approved at this time.';

  await createNotification(
    application.user_id,
    `Application ${decision}`,
    notificationBody,
    'info'
  );

  return updated;
};

module.exports = {
  submitApplication,
  getMyApplication,
  listApplications,
  processApplication
};
