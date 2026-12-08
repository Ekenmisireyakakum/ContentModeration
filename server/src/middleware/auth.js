const { supabaseAdmin } = require('../config/supabase');
const { unauthorized, forbidden } = require('../utils/errors');

// Resolve the user's role from the profiles table, falling back to app_metadata
const resolveRole = async (user) => {
  const { data, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profileError && data && data.role) return data.role;

  const metaRole = user.app_metadata && user.app_metadata.role;
  if (metaRole) return metaRole;

  return 'user';
};

// Verify the Bearer token against Supabase Auth
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(unauthorized('Invalid or expired token'));
    }

    const token = authHeader.split(' ')[1];
    const { data, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !data || !data.user) {
      return next(unauthorized('Invalid or expired token'));
    }

    const user = data.user;
    req.user = {
      id: user.id,
      email: user.email,
      role: await resolveRole(user)
    };
    next();
  } catch (err) {
    next(unauthorized('Invalid or expired token'));
  }
};

// Role-gated access: verify the token first, then check the role allow-list
const requireRole = (...roles) => {
  return async (req, res, next) => {
    verifyToken(req, res, async (err) => {
      if (err) return next(err);
      if (!req.user || !roles.includes(req.user.role)) {
        return next(forbidden('Insufficient permissions'));
      }
      next();
    });
  };
};

// Attach the user if a valid token is present; otherwise continue anonymously
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  try {
    const token = authHeader.split(' ')[1];
    const { data, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !data || !data.user) {
      req.user = null;
      return next();
    }
    const user = data.user;
    req.user = {
      id: user.id,
      email: user.email,
      role: await resolveRole(user)
    };
  } catch (err) {
    req.user = null;
  }
  next();
};

module.exports = { verifyToken, requireRole, optionalAuth };
