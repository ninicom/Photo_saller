const multer = require('multer');

// Configure multer to store files in memory so we can process with Sharp and push directly to MinIO
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  // We only process images as per requirements (AI watermark, etc)
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    const error = new Error('Only image files are allowed');
    error.status = 400;
    error.customCode = 'INVALID_FILE_TYPE';
    cb(error, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
  },
});

module.exports = upload;
