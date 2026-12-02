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

module.exports = { getNotifications, markRead, markAllRead };
