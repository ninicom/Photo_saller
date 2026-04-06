const express = require('express');
const authController = require('../controllers/auth.controller');
const mediaController = require('../controllers/media.controller');
const paymentController = require('../controllers/payment.controller');
const webhookController = require('../controllers/webhook.controller');

const { authenticate } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');

const router = express.Router();

// --- Auth Routes
router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);

// --- Media Routes
router.get('/media', mediaController.getList);
// The auth middleware here is optional for GET list, but for specific ID we pass it to extract user token if provided
router.get('/media/:id', (req, res, next) => {
  // Optional auth
  if (req.headers.authorization) {
    return authenticate(req, res, next);
  }
  next();
}, mediaController.getPresigned);

router.post('/media', authenticate, upload.single('file'), mediaController.upload);

// --- Payment Routes
router.post('/payment/init', authenticate, paymentController.initPayment);
router.post('/payment/webhook', paymentController.webhook);

// --- AI Webhook
router.post('/webhook/ai-category', webhookController.handleAICategory);

module.exports = router;
