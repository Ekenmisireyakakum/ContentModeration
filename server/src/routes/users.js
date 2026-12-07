const express = require('express');
const router = express.Router();

const userController = require('../controllers/userController');
const { verifyToken } = require('../middleware/auth');

router.get('/notifications', [verifyToken, userController.getNotifications]);
router.patch('/notifications/read-all', [verifyToken, userController.markAllRead]);
router.patch('/notifications/:id/read', [verifyToken, userController.markRead]);
router.delete('/notifications/:id', [verifyToken, userController.deleteNotification]);
router.delete('/notifications', [verifyToken, userController.deleteAllRead]);

module.exports = router;
