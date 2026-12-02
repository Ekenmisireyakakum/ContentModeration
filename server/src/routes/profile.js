const express = require('express');
const router = express.Router();

const profileController = require('../controllers/profileController');
const { verifyToken } = require('../middleware/auth');

router.get('/:userId', [verifyToken, profileController.getProfile]);
router.patch('/', [verifyToken, profileController.updateProfile]);

module.exports = router;
