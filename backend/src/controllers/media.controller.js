const mediaService = require('../services/media.service');

class MediaController {
  async getList(req, res, next) {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 20;
      const skip = (page - 1) * limit;

      const filters = {};
      if (req.query.is_public) {
        filters.is_public = req.query.is_public === 'true';
      }
      if (req.query.category_name) {
        filters.category = { name: req.query.category_name };
      }

      const queryArgs = {
        skip,
        take: limit,
        query: req.query.q,
        filters,
        sortBy: req.query.sort,
        order: req.query.order,
      };

      const { items, total } = await mediaService.getList(queryArgs);

      res.status(200).json({
        data: items,
        meta: {
          total,
          page,
          totalPages: Math.ceil(total / limit),
        },
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }

  async getPresigned(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user ? req.user.userId : null;

      const result = await mediaService.getMediaUrl(id, userId);

      res.status(200).json({
        data: result,
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }

  async upload(req, res, next) {
    try {
      if (!req.file) {
        const err = new Error('No file provided');
        err.customCode = 'VALIDATION_FAILED';
        err.status = 400;
        throw err;
      }
      if (!req.user || !req.user.userId) {
        const err = new Error('Unauthorized');
        err.customCode = 'UNAUTHORIZED';
        err.status = 401;
        throw err;
      }

      const media = await mediaService.uploadMedia(req.file, req.body, req.user.userId);

      res.status(201).json({
        data: media,
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new MediaController();
