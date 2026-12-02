const { supabaseAnon, supabaseAdmin } = require('../config/supabase');
const { AppError, badRequest, unauthorized, internal } = require('../utils/errors');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5500';

const register = async ({ fullName, email, password, role }) => {
  const { data, error: signUpError } = await supabaseAnon.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        role
      }
    }
  });

  if (signUpError) {
    if (signUpError.message.toLowerCase().includes('already registered')) {
      throw new AppError('An account with this email already exists', 409, 'CONFLICT');
    }
    throw badRequest(signUpError.message);
  }

  return { user: data.user, session: data.session };
};

const login = async ({ email, password }) => {
  const { data, error: signInError } = await supabaseAnon.auth.signInWithPassword({
    email,
    password
  });

  if (signInError) {
    const msg = signInError.message || '';
    if (msg.toLowerCase().includes('invalid login credentials')) {
      throw unauthorized('Invalid email or password');
    }
    throw unauthorized(msg || 'Login failed');
  }

  return { user: data.user, session: data.session };
};

const logout = async (accessToken) => {
  if (accessToken) {
    await supabaseAdmin.auth.admin.signOut(accessToken);
  }
  return true;
};

const refreshSession = async (refreshToken) => {
  if (!refreshToken) {
    throw badRequest('refresh_token is required');
  }

  const { data, error: refreshError } = await supabaseAnon.auth.refreshSession({
    refresh_token: refreshToken
  });

  if (refreshError || !data.session) {
    throw unauthorized('Invalid or expired refresh token');
  }

  return data.session;
};

const forgotPassword = async (email) => {
  await supabaseAnon.auth.resetPasswordForEmail(email, {
    redirectTo: `${FRONTEND_URL}/public/reset-password.html`
  });
  return true;
};

const resetPassword = async (accessToken, newPassword) => {
  // Verify the token to identify the user, then update via the admin client
  const { data: userData, error: verifyError } = await supabaseAdmin.auth.getUser(accessToken);

  if (verifyError || !userData || !userData.user) {
    throw unauthorized('Invalid or expired token');
  }

  const { data, error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
    userData.user.id,
    { password: newPassword }
  );

  if (updateError) {
    throw internal(updateError.message || 'Failed to reset password');
  }

  return data.user;
};

module.exports = { register, login, logout, refreshSession, forgotPassword, resetPassword };
