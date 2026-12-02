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
const { error } = require('./utils/response');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5500';
const RENDER_URL = process.env.RENDER_URL || 'https://contentmoderation-api.onrender.com';

app.use(helmet());
app.use(cors({
  origin: [FRONTEND_URL, RENDER_URL],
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

app.get('/health', (req, res) => {
  res.json({ status: 'ok', phase: 2 });
});

// Global error handler
app.use((err, req, res, next) => {
  error(res, err);
});

app.listen(PORT, () => {
  console.log(`ContentModeration API running on port ${PORT}`);
  console.log('Phase 2 — auth, profile and notification routes active');
});
