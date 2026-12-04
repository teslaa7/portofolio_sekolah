'use strict';

const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

// Folder penyimpanan video yang diunggah (backend/uploads/videos).
const VIDEO_DIR = path.join(__dirname, '..', '..', '..', 'uploads', 'videos');

// Batas ukuran video (50 MB). Limit global multipart (2 MB) di-override khusus route unggah video.
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

// Tipe video yang diizinkan: MIME -> ekstensi wajib.
const ALLOWED_MIME_EXT = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogg',
};

// Path relatif video yang dikelola aplikasi (di backend/uploads/videos/).
const MANAGED_VIDEO_REGEX = /^\/uploads\/videos\/[A-Za-z0-9._-]+\.(mp4|webm|ogg)$/;

/** Apakah sebuah nilai adalah path video yang dikelola aplikasi. */
function isManagedVideoPath(url) {
  return typeof url === 'string' && MANAGED_VIDEO_REGEX.test(url);
}

/**
 * Hapus file video dari disk berdasarkan path relatifnya.
 * Best-effort: tidak melempar error agar tidak menggagalkan request.
 */
async function deleteVideoFileByUrl(url) {
  if (!isManagedVideoPath(url)) return;
  const filename = path.basename(url); // cegah path traversal
  const filePath = path.join(VIDEO_DIR, filename);
  try {
    await fsp.unlink(filePath);
  } catch {
    // File mungkin sudah tidak ada — abaikan.
  }
}

/**
 * Simpan satu part multipart video ke backend/uploads/videos/.
 * Nama file unik dibuat di server (bukan dari nama asli user) untuk cegah path traversal.
 *
 * @param {object} part   - part multipart dari req.file() (punya .file, .mimetype, .filename)
 * @param {number|null} userId - id pengguna pengunggah
 * @returns {Promise<{url?: string, error?: string, statusCode?: number}>}
 */
async function saveVideoUpload(part, userId) {
  const mimetype = (part.mimetype || '').toLowerCase();
  const ext = path.extname(part.filename || '').toLowerCase();

  // Validasi tipe: MIME dan ekstensi harus sama-sama video yang diizinkan.
  if (!ALLOWED_MIME_EXT[mimetype] || ext !== ALLOWED_MIME_EXT[mimetype]) {
    part.file.resume(); // buang sisa stream agar request tidak menggantung
    return {
      error: 'Format video tidak didukung. Gunakan file MP4, WebM, atau OGG.',
      statusCode: 400,
    };
  }

  await fsp.mkdir(VIDEO_DIR, { recursive: true });

  const safeId = userId === null || userId === undefined
    ? 'anon'
    : (String(userId).replace(/[^0-9]/g, '') || 'anon');
  const filename = `u${safeId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const destPath = path.join(VIDEO_DIR, filename);

  try {
    await pipeline(part.file, fs.createWriteStream(destPath));
  } catch (err) {
    await deleteVideoFileByUrl(`/uploads/videos/${filename}`);
    if (err && (err.code === 'FST_REQ_FILE_TOO_LARGE' || err.statusCode === 413)) {
      return { error: 'Ukuran video terlalu besar (maks 50 MB).', statusCode: 413 };
    }
    return { error: 'Gagal menyimpan video yang diunggah.', statusCode: 500 };
  }

  // busboy menandai truncated bila ukuran melebihi fileSize limit.
  if (part.file.truncated) {
    await deleteVideoFileByUrl(`/uploads/videos/${filename}`);
    return { error: 'Ukuran video terlalu besar (maks 50 MB).', statusCode: 413 };
  }

  return { url: `/uploads/videos/${filename}` };
}

module.exports = {
  VIDEO_DIR,
  MAX_VIDEO_BYTES,
  isManagedVideoPath,
  deleteVideoFileByUrl,
  saveVideoUpload,
};
