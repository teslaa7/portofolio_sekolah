'use strict';

const requireRole = require('../../middlewares/requireRole');
const { uploadVideoHandler } = require('./uploads.controller');

module.exports = async function uploadRoutes(app) {
  // Unggah video ke server (multipart). Dibatasi 10 permintaan/menit per IP.
  app.post('/uploads/video', {
    preHandler: requireRole('admin', 'student'),
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
  }, uploadVideoHandler);
};
