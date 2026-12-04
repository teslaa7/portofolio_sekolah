'use strict';

const { successResponse, errorResponse } = require('../../utils/response');
const { saveVideoUpload, MAX_VIDEO_BYTES } = require('./uploads.service');

// POST /api/uploads/video
async function uploadVideoHandler(req, reply) {
  if (!req.isMultipart()) {
    return errorResponse(reply, {
      message: 'Permintaan harus berupa multipart/form-data dengan file video.',
      statusCode: 400,
    });
  }

  let part;
  try {
    // Override limit global (2 MB) khusus route ini agar video hingga 50 MB diterima.
    part = await req.file({ limits: { fileSize: MAX_VIDEO_BYTES, files: 1 } });
  } catch (err) {
    if (err && (err.code === 'FST_REQ_FILE_TOO_LARGE' || err.statusCode === 413)) {
      return errorResponse(reply, { message: 'Ukuran video terlalu besar (maks 50 MB).', statusCode: 413 });
    }
    return errorResponse(reply, { message: 'Gagal membaca file yang diunggah.', statusCode: 400 });
  }

  if (!part) {
    return errorResponse(reply, { message: 'Tidak ada file video yang dikirim.', statusCode: 400 });
  }

  const userId = req.user && req.user.id !== undefined ? Number(req.user.id) : null;
  const result = await saveVideoUpload(part, userId);

  if (result.error) {
    return errorResponse(reply, { message: result.error, statusCode: result.statusCode || 400 });
  }

  return successResponse(reply, {
    message: 'Video berhasil diunggah.',
    data: { url: result.url },
    statusCode: 201,
  });
}

module.exports = { uploadVideoHandler };
