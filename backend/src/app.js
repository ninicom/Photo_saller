const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const errorHandler = require('./middlewares/error.middleware');

const app = express();

// Security and basic middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check (Docker / Nginx)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'backend' });
});

// API Routes
app.use('/api/v1', routes);

// 404 Handler
app.use((req, res, next) => {
  res.status(404).json({
    data: null,
    meta: null,
    errors: [{ code: 'NOT_FOUND', message: 'Route not found' }],
  });
});

// Global Error Handler
app.use(errorHandler);

module.exports = app;
