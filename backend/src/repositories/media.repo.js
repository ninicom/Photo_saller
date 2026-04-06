const prisma = require('../config/prisma');

class MediaRepository {
  async create(data) {
    return prisma.media.create({ data });
  }

  async findById(id) {
    return prisma.media.findUnique({
      where: { id },
      include: { owner: { select: { id: true, display_name: true } }, category: true },
    });
  }

  /**
   * Find media with pagination, search, and filtering
   */
  async findMany({ skip, take, query, filters, sortBy, order }) {
    const where = { ...filters };

    // Search term matching title or description
    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
      ];
    }

    const orderBy = sortBy ? { [sortBy]: order || 'desc' } : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      prisma.media.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          owner: { select: { id: true, display_name: true } },
          category: true,
        },
      }),
      prisma.media.count({ where }),
    ]);

    return { items, total };
  }

  async updateCategory(mediaId, categoryId) {
    return prisma.media.update({
      where: { id: mediaId },
      data: { category_id: categoryId },
    });
  }
}

module.exports = new MediaRepository();
