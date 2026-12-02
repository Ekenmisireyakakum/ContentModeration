const { supabaseAdmin } = require('../config/supabase');
const { notFound, badRequest } = require('../utils/errors');

const getProfile = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) {
    throw notFound('Profile not found');
  }

  return data;
};

const updateProfile = async (userId, { fullName, bio }) => {
  const updates = { updated_at: new Date().toISOString() };

  if (typeof fullName === 'string' && fullName.trim() !== '') {
    updates.full_name = fullName.trim();
  }
  if (typeof bio === 'string') {
    updates.bio = bio;
  }

  if (Object.keys(updates).length === 1) {
    throw badRequest('At least one of fullName or bio is required');
  }

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error || !data) {
    throw notFound('Profile not found or update failed');
  }

  return data;
};

module.exports = { getProfile, updateProfile };
