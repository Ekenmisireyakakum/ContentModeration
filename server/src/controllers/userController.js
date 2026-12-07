const notificationService = require('../services/notificationService');
const { success } = require('../utils/response');

const getNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.getNotifications(req.user.id, req.query);
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const markRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markRead(req.params.id, req.user.id);
    return success(res, { notification });
  } catch (err) {
    next(err);
  }
};

const markAllRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllRead(req.user.id);
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    await notificationService.deleteNotification(req.params.id, req.user.id);
    return success(res, null, 200, 'Notification deleted');
  } catch (err) {
    next(err);
  }
};

const deleteAllRead = async (req, res, next) => {
  try {
    const result = await notificationService.deleteAllRead(req.user.id);
    return success(res, result, 200, 'Read notifications cleared');
  } catch (err) {
    next(err);
  }
};

module.exports = { getNotifications, markRead, markAllRead, deleteNotification, deleteAllRead };
