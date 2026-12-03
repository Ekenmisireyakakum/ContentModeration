const reviewService = require('../services/reviewService');
const { success } = require('../utils/response');

const getReviewQueue = async (req, res, next) => {
  try {
    const result = await reviewService.getReviewQueue(req.user.id, {
      page: req.query.page,
      limit: req.query.limit,
      priority: req.query.priority,
      category_id: req.query.category_id
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const submitReview = async (req, res, next) => {
  try {
    const { report_id, decision, confidence, notes } = req.body || {};
    const review = await reviewService.submitReview({
      reviewerId: req.user.id,
      reportId: report_id,
      decision,
      confidence,
      notes
    });
    return success(res, { review }, 201, 'Review submitted successfully');
  } catch (err) {
    next(err);
  }
};

const getMyReviews = async (req, res, next) => {
  try {
    const result = await reviewService.getMyReviews(req.user.id, {
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const getReportReviews = async (req, res, next) => {
  try {
    const reviews = await reviewService.getReportReviews(req.params.id);
    return success(res, { reviews });
  } catch (err) {
    next(err);
  }
};

const getReviewerStats = async (req, res, next) => {
  try {
    const stats = await reviewService.getReviewerStats(req.user.id);
    return success(res, { stats });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getReviewQueue,
  submitReview,
  getMyReviews,
  getReportReviews,
  getReviewerStats
};
