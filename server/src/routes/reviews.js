const express = require('express');
const router = express.Router();

const reviewController = require('../controllers/reviewController');
const { requireRole } = require('../middleware/auth');
const { validateSubmitReview } = require('../middleware/validate');

// GET /api/v1/reviews/queue — review queue (reviewer only)
router.get('/queue', requireRole('reviewer'), reviewController.getReviewQueue);

// POST /api/v1/reviews — submit a review (reviewer only)
router.post('/', [requireRole('reviewer'), validateSubmitReview], reviewController.submitReview);

// GET /api/v1/reviews/my — reviewer's own submission history
router.get('/my', requireRole('reviewer'), reviewController.getMyReviews);

// GET /api/v1/reviews/stats — aggregated stats for the calling reviewer
router.get('/stats', requireRole('reviewer'), reviewController.getReviewerStats);

// GET /api/v1/reviews/report/:id — all reviews for a report (admin/moderator)
router.get('/report/:id', requireRole('admin', 'moderator'), reviewController.getReportReviews);

module.exports = router;
