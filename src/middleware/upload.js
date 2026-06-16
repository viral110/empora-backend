const multer = require('multer');

// Configure multer to store files in memory as Buffers
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // limit files to 10MB
  }
});

module.exports = upload;
