const express = require('express');
const router = express.Router();

const noteController = require('../controllers/noteController');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { validateCreateNote, validateUpdateNote, validateRateNote } = require('../middleware/validate');

// GET /api/v1/notes?report_id=<uuid> — public (optional auth)
router.get('/', optionalAuth, noteController.getNotes);

// POST /api/v1/notes — create a note (authenticated)
router.post('/', [verifyToken, validateCreateNote], noteController.createNote);

// PATCH /api/v1/notes/:id — update own note (authenticated)
router.patch('/:id', [verifyToken, validateUpdateNote], noteController.updateNote);

// POST /api/v1/notes/:id/rate — rate a note (authenticated)
router.post('/:id/rate', [verifyToken, validateRateNote], noteController.rateNote);

module.exports = router;
