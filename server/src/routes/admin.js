const express = require('express');
const router = express.Router();

const adminController = require('../controllers/adminController');
const { requireRole } = require('../middleware/auth');

// All admin routes require the 'admin' role
router.use(requireRole('admin'));

// Dashboard stats
router.get('/stats', adminController.getDashboardStats);

// User management
router.get('/users',               adminController.listUsers);
router.get('/users/:userId',       adminController.getUser);
router.patch('/users/:userId/role', adminController.changeRole);

// Audit logs
router.get('/audit-logs', adminController.getAuditLogs);

// System settings
router.get('/settings',   adminController.getSettings);
router.patch('/settings', adminController.updateSettings);

module.exports = router;
