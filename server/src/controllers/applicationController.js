const applicationService = require('../services/applicationService');
const { success } = require('../utils/response');

const submitApplication = async (req, res, next) => {
  try {
    const { motivation, specializations } = req.body || {};
    const application = await applicationService.submitApplication({
      userId: req.user.id,
      motivation,
      specializations
    });
    return success(res, { application }, 201, 'Application submitted successfully');
  } catch (err) {
    next(err);
  }
};

const getMyApplication = async (req, res, next) => {
  try {
    const application = await applicationService.getMyApplication(req.user.id);
    return success(res, { application });
  } catch (err) {
    next(err);
  }
};

const listApplications = async (req, res, next) => {
  try {
    const result = await applicationService.listApplications({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const processApplication = async (req, res, next) => {
  try {
    const { decision, notes } = req.body || {};
    const application = await applicationService.processApplication(
      req.params.id,
      req.user.id,
      decision,
      notes
    );
    return success(res, { application }, 200, 'Application processed successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitApplication,
  getMyApplication,
  listApplications,
  processApplication
};
