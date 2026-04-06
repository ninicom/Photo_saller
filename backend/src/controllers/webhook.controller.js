const categoryRepo = require('../repositories/category.repo');
const mediaRepo = require('../repositories/media.repo');
const socket = require('../config/socket');

class WebhookController {
  async handleAICategory(req, res, next) {
    try {
      // The AI service calls this when it finishes classifying an image
      const { mediaId, categoryName } = req.body;
      
      if (!mediaId || !categoryName) {
        const err = new Error('mediaId and categoryName are required');
        err.customCode = 'VALIDATION_FAILED';
        err.status = 400;
        throw err;
      }

      // Convert clear human string to slug format
      const slug = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

      // Ensure category exists
      const category = await categoryRepo.findByNameOrCreate(categoryName, slug);

      // Update Media
      const updatedMedia = await mediaRepo.updateCategory(mediaId, category.id);

      // Notify owner that their image has been categorized
      const io = socket.getIO();
      if (updatedMedia.owner_id) {
        io.to(updatedMedia.owner_id).emit('ai_processing_complete', {
          mediaId: updatedMedia.id,
          category: category.name,
          message: `Your upload has been automatically categorized as ${category.name}`
        });
      }

      res.status(200).json({
        data: { success: true },
        meta: null,
        errors: null
      });

    } catch (error) {
      next(error);
    }
  }
}

module.exports = new WebhookController();
