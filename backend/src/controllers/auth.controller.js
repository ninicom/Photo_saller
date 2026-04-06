const authService = require('../services/auth.service');

class AuthController {
  async register(req, res, next) {
    try {
      const { email, password, display_name } = req.body;
      if (!email || !password) {
        const err = new Error('Email and password are required');
        err.customCode = 'VALIDATION_FAILED';
        err.status = 400;
        throw err;
      }

      const result = await authService.register({ email, password, display_name });

      res.status(201).json({
        data: result,
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        const err = new Error('Email and password are required');
        err.customCode = 'VALIDATION_FAILED';
        err.status = 400;
        throw err;
      }

      const result = await authService.login(email, password);

      res.status(200).json({
        data: result,
        meta: null,
        errors: null,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
