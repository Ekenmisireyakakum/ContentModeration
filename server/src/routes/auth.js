const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');

router.post('/register', [validateRegister, authController.register]);
router.post('/login', [validateLogin, authController.login]);
router.post('/logout', [verifyToken, authController.logout]);
router.post('/refresh', authController.refresh);
router.get('/me', [verifyToken, authController.me]);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', [verifyToken, authController.resetPassword]);

module.exports = router;
