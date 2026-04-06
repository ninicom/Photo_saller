const purchaseRepo = require('../repositories/purchase.repo');
const mediaRepo = require('../repositories/media.repo');
const socket = require('../config/socket');

class PaymentService {
  /**
   * Initializes a purchase intent (Placeholder for Stripe/3rd-party integration)
   */
  async createPurchaseIntent(userId, mediaId) {
    const media = await mediaRepo.findById(mediaId);
    if (!media) {
      const error = new Error('Media not found');
      error.customCode = 'NOT_FOUND';
      error.status = 404;
      throw error;
    }

    if (media.owner_id === userId) {
      const error = new Error('You cannot purchase your own media');
      error.customCode = 'INVALID_OPERATION';
      error.status = 400;
      throw error;
    }

    // Checking if already purchased
    const existing = await purchaseRepo.findByMediaAndUser(mediaId, userId);
    if (existing) {
      const error = new Error('You already purchased this media');
      error.customCode = 'ALREADY_PURCHASED';
      error.status = 400;
      throw error;
    }

    // TODO: Init Payment Provider Transaction here...

    const purchase = await purchaseRepo.create({
      user_id: userId,
      media_id: mediaId,
      amount: media.price,
      status: 'PENDING'
    });

    return purchase;
  }

  /**
   * Webhook handler for completing payment
   */
  async confirmPayment(purchaseId) {
    // TODO: Verify signature from Payment Provider
    
    const purchase = await purchaseRepo.updateStatus(purchaseId, 'COMPLETED');
    
    // Notify via Socket.io
    const io = socket.getIO();
    io.to(purchase.user_id).emit('payment_success', {
      purchaseId: purchase.id,
      mediaId: purchase.media_id,
      message: 'Payment completed successfully. You now have full access.'
    });

    return purchase;
  }
}

module.exports = new PaymentService();
