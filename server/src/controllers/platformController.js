const platformService = require('../services/platformService');
const { success } = require('../utils/response');

// GET /api/v1/platform/profile
const getProfile = async (req, res, next) => {
  try {
    const profile = await platformService.getPlatformProfile(req.user.id);
    return success(res, { profile });
  } catch (err) { next(err); }
};

// PUT /api/v1/platform/profile
const upsertProfile = async (req, res, next) => {
  try {
    const profile = await platformService.upsertPlatformProfile(req.user.id, req.body || {});
    return success(res, { profile }, 200, 'Profile saved');
  } catch (err) { next(err); }
};

// GET /api/v1/platform/takedowns
const listTakedowns = async (req, res, next) => {
  try {
    const isStaff = ['admin', 'moderator'].includes(req.user.role);
    const result = await platformService.listTakedownRequests({
      platformId: isStaff ? (req.query.platform_id || undefined) : req.user.id,
      status: req.query.status || undefined,
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) { next(err); }
};

// GET /api/v1/platform/takedowns/stats
const getTakedownStats = async (req, res, next) => {
  try {
    const isStaff = ['admin', 'moderator'].includes(req.user.role);
    const stats = await platformService.getTakedownStats(isStaff ? undefined : req.user.id);
    return success(res, { stats });
  } catch (err) { next(err); }
};

// GET /api/v1/platform/takedowns/:id
const getTakedown = async (req, res, next) => {
  try {
    const request = await platformService.getTakedownRequest(req.params.id, req.user.id, req.user.role);
    return success(res, { request });
  } catch (err) { next(err); }
};

// POST /api/v1/platform/takedowns
const createTakedown = async (req, res, next) => {
  try {
    const { content_url, platform_name, reason, description, priority } = req.body || {};
    const request = await platformService.createTakedownRequest({
      platformId: req.user.id,
      contentUrl: content_url,
      platformName: platform_name,
      reason,
      description,
      priority
    });
    return success(res, { request }, 201, 'Takedown request submitted');
  } catch (err) { next(err); }
};

// PATCH /api/v1/platform/takedowns/:id/withdraw
const withdrawTakedown = async (req, res, next) => {
  try {
    const request = await platformService.withdrawTakedownRequest(req.params.id, req.user.id);
    return success(res, { request }, 200, 'Request withdrawn');
  } catch (err) { next(err); }
};

// PATCH /api/v1/platform/takedowns/:id/assign  (admin)
const assignTakedown = async (req, res, next) => {
  try {
    const request = await platformService.assignTakedownRequest(req.params.id, req.user.id);
    return success(res, { request }, 200, 'Request assigned');
  } catch (err) { next(err); }
};

// PATCH /api/v1/platform/takedowns/:id/review  (admin)
const reviewTakedown = async (req, res, next) => {
  try {
    const { outcome, admin_notes } = req.body || {};
    const request = await platformService.reviewTakedownRequest(req.params.id, req.user.id, {
      outcome,
      adminNotes: admin_notes
    });
    return success(res, { request }, 200, `Request ${outcome}`);
  } catch (err) { next(err); }
};

// GET /api/v1/platform/lookup?url=...
const lookupUrl = async (req, res, next) => {
  try {
    const reports = await platformService.lookupByUrl(req.query.url);
    return success(res, { reports });
  } catch (err) { next(err); }
};

module.exports = {
  getProfile,
  upsertProfile,
  listTakedowns,
  getTakedownStats,
  getTakedown,
  createTakedown,
  withdrawTakedown,
  assignTakedown,
  reviewTakedown,
  lookupUrl
};
