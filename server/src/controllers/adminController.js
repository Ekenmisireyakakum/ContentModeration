const adminService = require('../services/adminService');
const { success } = require('../utils/response');

const getIp = (req) => req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;

// GET /api/v1/admin/users
const listUsers = async (req, res, next) => {
  try {
    const result = await adminService.listUsers({
      search: req.query.search,
      role: req.query.role,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) { next(err); }
};

// GET /api/v1/admin/users/:userId
const getUser = async (req, res, next) => {
  try {
    const user = await adminService.getUserById(req.params.userId);
    return success(res, { user });
  } catch (err) { next(err); }
};

// PATCH /api/v1/admin/users/:userId/role
const changeRole = async (req, res, next) => {
  try {
    const { role } = req.body || {};
    const result = await adminService.changeUserRole({
      adminId: req.user.id,
      adminRole: req.user.role,
      targetUserId: req.params.userId,
      newRole: role,
      ipAddress: getIp(req)
    });
    return success(res, result, 200, 'Role updated');
  } catch (err) { next(err); }
};

// GET /api/v1/admin/audit-logs
const getAuditLogs = async (req, res, next) => {
  try {
    const result = await adminService.getAuditLogs({
      search: req.query.search,
      action: req.query.action,
      targetType: req.query.target_type,
      dateFrom: req.query.date_from,
      dateTo: req.query.date_to,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) { next(err); }
};

// GET /api/v1/admin/settings
const getSettings = async (req, res, next) => {
  try {
    const settings = await adminService.getAllSettings();
    return success(res, { settings });
  } catch (err) { next(err); }
};

// PATCH /api/v1/admin/settings
const updateSettings = async (req, res, next) => {
  try {
    const settings = req.body || {};
    const updated = await adminService.updateMultipleSettings({
      adminId: req.user.id,
      adminRole: req.user.role,
      settings,
      ipAddress: getIp(req)
    });
    return success(res, { settings: updated }, 200, 'Settings saved');
  } catch (err) { next(err); }
};

// GET /api/v1/admin/stats
const getDashboardStats = async (req, res, next) => {
  try {
    const stats = await adminService.getDashboardStats();
    return success(res, { stats });
  } catch (err) { next(err); }
};

module.exports = { listUsers, getUser, changeRole, getAuditLogs, getSettings, updateSettings, getDashboardStats };
