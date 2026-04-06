const { Server } = require('socket.io');

let io;

module.exports = {
  init: (httpServer) => {
    io = new Server(httpServer, {
      cors: {
        origin: '*', // Adjust for production
        methods: ['GET', 'POST'],
      },
    });
    
    io.on('connection', (socket) => {
      console.log(`[Socket.io] Client connected: ${socket.id}`);
      
      // Join room based on UserID if authenticated
      socket.on('join', (userId) => {
        socket.join(userId);
        console.log(`[Socket.io] ${socket.id} joined room ${userId}`);
      });
      
      socket.on('disconnect', () => {
        console.log(`[Socket.io] Client disconnected: ${socket.id}`);
      });
    });
    
    return io;
  },
  getIO: () => {
    if (!io) {
      throw new Error('Socket.io not initialized!');
    }
    return io;
  },
};
