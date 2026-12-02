const profileService = require('../services/profileService');
const { success } = require('../utils/response');

const getProfile = async (req, res, next) => {
  try {
    const profile = await profileService.getProfile(req.params.userId);
    return success(res, { profile });
  } catch (err) {
    next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const updated = await profileService.updateProfile(req.user.id, req.body);
    return success(res, { profile: updated });
  } catch (err) {
    next(err);
  }
};

module.exports = { getProfile, updateProfile };
