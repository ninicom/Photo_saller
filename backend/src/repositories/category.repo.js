const prisma = require('../config/prisma');

class CategoryRepository {
  async findByNameOrCreate(name, slug) {
    let category = await prisma.category.findUnique({ where: { slug } });
    if (!category) {
      category = await prisma.category.create({
        data: { name, slug }
      });
    }
    return category;
  }
}

module.exports = new CategoryRepository();
