const jwt = require('jsonwebtoken');
const env = require('../config/env');

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        data: null,
        meta: null,
        errors: [{ code: 'UNAUTHORIZED', message: 'Authentication token is required' }],
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET);
    
    req.user = decoded; // { userId, role }
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        data: null,
        meta: null,
        errors: [{ code: 'TOKEN_EXPIRED', message: 'Authentication token has expired' }],
      });
    }
    return res.status(401).json({
      data: null,
      meta: null,
      errors: [{ code: 'INVALID_TOKEN', message: 'Invalid authentication token' }],
    });
  }
};

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        data: null,
        meta: null,
        errors: [{ code: 'FORBIDDEN', message: 'You do not have permission to access this resource' }],
      });
    }
    next();
  };
};

module.exports = {
  authenticate,
  authorize,
};
