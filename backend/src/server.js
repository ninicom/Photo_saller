const http = require('http');
const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { connectRedis, redisClient } = require('./config/redis');
const socketConfig = require('./config/socket');

const server = http.createServer(app);

// Initialize Socket.io
socketConfig.init(server);

// Start server
const startServer = async () => {
  try {
    // 1. Connect to Prisma DB
    await prisma.$connect();
    console.log('✅ PostgreSQL connected via Prisma');

    // 2. Connect to Redis
    await connectRedis();
    console.log('✅ Redis connected');

    // 3. Listen HTTP
    server.listen(env.PORT, '0.0.0.0', () => {
      console.log(`🚀 API Server running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    });
  } catch (error) {
    console.error('❌ Server failed to start:', error);
    process.exit(1);
  }
};

startServer();

// --- Graceful Shutdown ---
const gracefulShutdown = async (signal) => {
  console.log(`\n[Graceful Shutdown] Received ${signal}...`);
  
  // Stop accepting new connections
  server.close(async () => {
    console.log('[Graceful Shutdown] HTTP Server closed.');
    
    // Disconnect resources
    try {
      await prisma.$disconnect();
      console.log('[Graceful Shutdown] Prisma disconnected.');
      
      if (redisClient.isOpen) {
        await redisClient.quit();
        console.log('[Graceful Shutdown] Redis disconnected.');
      }
      
      process.exit(0);
    } catch (err) {
      console.error('[Graceful Shutdown] Error during shutdown:', err);
      process.exit(1);
    }
  });

  // Force close after 10s if hanging
  setTimeout(() => {
    console.error('[Graceful Shutdown] Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err);
  gracefulShutdown('uncaughtException');
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Unhandled Rejection]', reason);
  gracefulShutdown('unhandledRejection');
});
