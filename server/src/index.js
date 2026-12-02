const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5500',
  credentials: true
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', phase: 1, timestamp: new Date().toISOString() });
});

// Phase 2: Add authentication routes, report routes, review routes, moderation routes

app.listen(PORT, () => {
  console.log(`ContentModeration server running on port ${PORT}`);
  console.log(`Phase 1 — API routes will be added in Phase 2`);
});
