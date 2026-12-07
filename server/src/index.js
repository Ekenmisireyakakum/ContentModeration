require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Fail fast if the Supabase configuration is missing
require('./config/supabase');

const authRouter = require('./routes/auth');
const profileRouter = require('./routes/profile');
const usersRouter = require('./routes/users');
const reportsRouter = require('./routes/reports');
const reviewsRouter = require('./routes/reviews');
const notesRouter = require('./routes/notes');
const applicationsRouter = require('./routes/applications');
const moderationRouter = require('./routes/moderation');
const appealsRouter = require('./routes/appeals');
const platformRouter = require('./routes/platform');
const adminRouter = require('./routes/admin');
const { error } = require('./utils/response');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5500';
const RENDER_URL = process.env.RENDER_URL || 'https://contentmoderation-api.onrender.com';

// Allow the production frontend, plus any localhost/127.0.0.1 origin
// in development (Live Server, VS Code preview, etc. use varying ports).
// Browsers send Origin as scheme+host only (no path), so we strip any
// path from FRONTEND_URL before comparing.
function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true); // same-origin / non-browser clients
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  // Strip path from FRONTEND_URL so "https://host/path" matches origin "https://host"
  let frontendOrigin = FRONTEND_URL;
  try { frontendOrigin = new URL(FRONTEND_URL).origin; } catch (e) { /* use as-is */ }
  if (isLocal || origin === frontendOrigin || origin === RENDER_URL) {
    return callback(null, true);
  }
  callback(new Error('Not allowed by CORS'));
}

app.use(helmet());
app.use(cors({
  origin: corsOrigin,
  credentials: true
}));
app.use(express.json());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100
});
app.use(limiter);

// Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/profile', profileRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/reviews', reviewsRouter);
app.use('/api/v1/notes', notesRouter);
app.use('/api/v1/applications', applicationsRouter);
app.use('/api/v1/moderation', moderationRouter);
app.use('/api/v1/appeals', appealsRouter);
app.use('/api/v1/platform', platformRouter);
app.use('/api/v1/admin', adminRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', phase: 10 });
});

// Global error handler
app.use((err, req, res, next) => {
  error(res, err);
});

app.listen(PORT, () => {
  console.log(`ContentModeration API running on port ${PORT}`);
  console.log('Phase 10 — admin tools API active');
});
