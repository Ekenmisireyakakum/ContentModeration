const authService = require('../services/authService');
const { success, error } = require('../utils/response');

const register = async (req, res, next) => {
  try {
    const { fullName, email, password, role } = req.body;
    const result = await authService.register({ fullName, email, password, role });
    return success(
      res,
      { user: { id: result.user.id, email: result.user.email } },
      201,
      'Registration successful. Check your email to confirm your account.'
    );
  } catch (err) {
    next(err);
  }
};

const { supabaseAdmin } = require('../config/supabase');

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });
    const user = result.user;
    const session = result.session;

    let profile = null;
    try {
      const { data } = await supabaseAdmin
        .from('profiles')
        .select('role, full_name')
        .eq('id', user.id)
        .single();
      profile = data || null;
    } catch (e) { /* fall back to metadata */ }

    const role =
      (profile && profile.role) ||
      (user.app_metadata && user.app_metadata.role) ||
      (user.user_metadata && user.user_metadata.role) ||
      'user';

    const full_name =
      (profile && profile.full_name) ||
      (user.user_metadata && user.user_metadata.full_name) ||
      null;

    return success(res, {
      user: { id: user.id, email: user.email, role, full_name },
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at
      }
    });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    await authService.logout(token);
    return success(res, null, 200, 'Logged out');
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    const session = await authService.refreshSession(refresh_token);
    return success(res, { session });
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    return success(res, { user: req.user });
  } catch (err) {
    next(err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    await authService.forgotPassword(req.body.email || '');
    // Always respond with success to avoid revealing whether the email exists
    return success(res, null, 200, 'If that email exists, a reset link has been sent');
  } catch (err) {
    // Swallow errors to prevent email enumeration
    return success(res, null, 200, 'If that email exists, a reset link has been sent');
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const { password } = req.body;
    if (!token) {
      const { unauthorized } = require('../utils/errors');
      return next(unauthorized('Authorization token required'));
    }
    if (!password || password.length < 8) {
      const { badRequest } = require('../utils/errors');
      return next(badRequest('New password must be at least 8 characters'));
    }
    await authService.resetPassword(token, password);
    return success(res, null, 200, 'Password has been reset');
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, logout, refresh, me, forgotPassword, resetPassword };
