const express = require('express');
const router = express.Router();

const applicationController = require('../controllers/applicationController');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validateSubmitApplication, validateProcessApplication } = require('../middleware/validate');

// POST /api/v1/applications — submit an application (any authenticated user)
router.post('/', [verifyToken, validateSubmitApplication], applicationController.submitApplication);

// GET /api/v1/applications/my — get own application (authenticated)
router.get('/my', verifyToken, applicationController.getMyApplication);

// GET /api/v1/applications — list all applications (admin only)
router.get('/', requireRole('admin'), applicationController.listApplications);

// PATCH /api/v1/applications/:id — approve or reject (admin only)
router.patch('/:id', [requireRole('admin'), validateProcessApplication], applicationController.processApplication);

module.exports = router;
