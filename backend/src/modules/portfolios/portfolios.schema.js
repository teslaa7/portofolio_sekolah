'use strict';

const currentYear = new Date().getFullYear();

// Menerima:
//   - string kosong (thumbnail opsional)
//   - URL http/https
//   - data URL base64 gambar (jpeg/png/webp)
//   - path relatif video hasil upload ke server (mis. /uploads/videos/xxx.mp4)
const MEDIA_URL_PATTERN = '^((https?://.+)|(data:image/(jpeg|png|webp);base64,.+)|(/uploads/videos/[A-Za-z0-9._-]+\\.(mp4|webm|ogg)))?$';

// Batas panjang untuk data URL base64 gambar (hasil kompresi frontend ~1 MB).
// Video tidak lagi lewat JSON — dikirim sebagai file multipart ke /api/uploads/video.
const MAX_MEDIA_LENGTH = 3_000_000;

// Field yang sama dipakai di POST dan PUT (PUT buat semua optional)
const portfolioProperties = {
  title: { type: 'string', minLength: 3, maxLength: 200 },
  slug: { type: 'string', maxLength: 220 },
  short_description: { type: 'string', maxLength: 150 },
  description: { type: 'string', minLength: 1 },
  student_name: { type: 'string', minLength: 1, maxLength: 150 },
  class_name: { type: 'string', maxLength: 50 },
  major: { type: 'string', minLength: 1, maxLength: 100 },
  category_id: { type: 'integer', minimum: 1 },
  tech_stack: {
    type: 'array',
    items: { type: 'string', maxLength: 500 },
    maxItems: 20,
  },
  project_url:  { type: 'string', maxLength: 500 },
  repo_url:     { type: 'string', maxLength: 500 },
  process_url:  { type: 'string', maxLength: 500 },
  thumbnail_url: { type: 'string', maxLength: MAX_MEDIA_LENGTH, pattern: MEDIA_URL_PATTERN },
  screenshots: {
    type: 'array',
    items: { type: 'string', maxLength: MAX_MEDIA_LENGTH, pattern: MEDIA_URL_PATTERN },
    maxItems: 6,
  },
  year: { type: 'integer', minimum: 2000, maximum: currentYear + 1 },
  status: { type: 'string', enum: ['draft', 'published'] },
  is_featured: { type: 'boolean' },
  owner_id: { type: ['integer', 'null'], minimum: 1 },
};

const createPortfolioBody = {
  type: 'object',
  required: ['title', 'student_name', 'major', 'category_id', 'description'],
  additionalProperties: true, // trim di service
  properties: portfolioProperties,
};

const updatePortfolioBody = {
  type: 'object',
  additionalProperties: true,
  properties: portfolioProperties,
};

module.exports = { createPortfolioBody, updatePortfolioBody };
