const prisma = require('../config/prisma');

class PurchaseRepository {
  async create(data) {
    return prisma.purchase.create({ data });
  }

  async findByMediaAndUser(mediaId, userId) {
    return prisma.purchase.findFirst({
      where: {
        media_id: mediaId,
        user_id: userId,
        status: 'COMPLETED'
      }
    });
  }

  async updateStatus(id, status) {
    return prisma.purchase.update({
      where: { id },
      data: { status }
    });
  }
}

module.exports = new PurchaseRepository();
