/**
 * Photo Marketplace — Backend API Stub
 * Minimal Express server that passes the /health Docker healthcheck.
 * Replace with your full application logic.
 */

const express = require('express');
const app = express();

app.use(express.json());

const PORT = process.env.BACKEND_PORT || 3000;

// Health check — required by Docker healthcheck & Nginx
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'backend', timestamp: new Date().toISOString() });
});

// Placeholder routes
app.get('/api/v1/status', (_req, res) => {
  res.json({ message: 'Photo Marketplace API — stub. Implement your routes here.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[backend] Listening on http://0.0.0.0:${PORT}`);
});
