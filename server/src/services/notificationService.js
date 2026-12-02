const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal } = require('../utils/errors');

const getNotifications = async (userId, { limit = 20, offset = 0 } = {}) => {
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const parsedOffset = Math.max(parseInt(offset, 10) || 0, 0);

  const [notificationsResult, unreadResult] = await Promise.all([
    supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(parsedOffset, parsedOffset + parsedLimit - 1),
    supabaseAdmin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false)
  ]);

  if (notificationsResult.error) {
    throw internal(notificationsResult.error.message || 'Failed to fetch notifications');
  }
  if (unreadResult.error) {
    throw internal(unreadResult.error.message || 'Failed to count unread notifications');
  }

  return {
    notifications: notificationsResult.data || [],
    unreadCount: unreadResult.count || 0
  };
};

const markRead = async (notificationId, userId) => {
  const { data, error } = await supabaseAdmin
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw notFound('Notification not found');
  }

  return data;
};

const markAllRead = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
    .select();

  if (error) {
    throw internal(error.message || 'Failed to mark notifications as read');
  }

  return { updated: (data || []).length };
};

module.exports = { getNotifications, markRead, markAllRead };
