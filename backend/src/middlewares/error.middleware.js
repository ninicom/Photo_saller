const { Prisma } = require('@prisma/client');
const { ZodError } = require('zod');

const errorHandler = (err, req, res, next) => {
  console.error('[Global Error]', err);

  let statusCode = res.statusCode !== 200 ? res.statusCode : 500;
  let errors = [];

  // Handle Prisma Validation Errors
  if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    errors.push({ code: 'DB_VALIDATION_ERROR', message: 'Database validation failed' });
  } 
  // Handle Prisma Unique Constraint Violation
  else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    statusCode = 409;
    errors.push({ code: 'DUPLICATE_RESOURCE', message: 'A resource with this unique constraint already exists' });
  }
  // Handle Zod Validation Errors
  else if (err instanceof ZodError) {
    statusCode = 422;
    errors = err.errors.map((e) => ({
      code: 'VALIDATION_FAILED',
      message: `${e.path.join('.')}: ${e.message}`,
    }));
  }
  // Handle Generic Error containing our standard formatted {code, message}
  else if (err.customCode) {
    statusCode = err.status || 400;
    errors.push({ code: err.customCode, message: err.message });
  } 
  // Handle standard Javascript errors
  else {
    statusCode = 500;
    errors.push({ 
      code: 'INTERNAL_SERVER_ERROR', 
      message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message 
    });
  }

  return res.status(statusCode).json({
    data: null,
    meta: null,
    errors,
  });
};

module.exports = errorHandler;
