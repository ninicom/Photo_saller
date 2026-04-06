const paymentService = require('../services/payment.service');

class PaymentController {
  async initPayment(req, res, next) {
    try {
      const { mediaId } = req.body;
      if (!mediaId) {
        const err = new Error('mediaId is required');
        err.customCode = 'VALIDATION_FAILED';
        err.status = 400;
        throw err;
      }

      const purchase = await paymentService.createPurchaseIntent(req.user.userId, mediaId);

      res.status(200).json({
        data: purchase,
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }

  async webhook(req, res, next) {
    try {
      // In a real app we receive payload from Stripe/Momo
      const { purchaseId } = req.body;
      
      const purchase = await paymentService.confirmPayment(purchaseId);

      res.status(200).json({
        data: { success: true, purchase },
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentController();
