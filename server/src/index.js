require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Initialize Supabase (falls back to in-memory stub if env vars are missing)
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
const PORT = 3000;

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  xFrameOptions: false
}));
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500
});
app.use('/api/', limiter);

// API Routes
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

// Block direct static access to server, database, and hidden files
app.use(['/server', '/database', '/node_modules'], (req, res) => {
  res.status(404).end();
});
app.use((req, res, next) => {
  if (/\/\./.test(req.path)) {
    return res.status(404).end();
  }
  next();
});

// Serve static frontend (root index.html, /public/*, /dashboard/*)
const projectRoot = path.resolve(__dirname, '../..');
app.use(express.static(projectRoot));

// Global error handler
app.use((err, req, res, next) => {
  error(res, err);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ContentModeration server running on http://0.0.0.0:${PORT}`);
  console.log('Phase 10 — admin tools API & static frontend active');
});
