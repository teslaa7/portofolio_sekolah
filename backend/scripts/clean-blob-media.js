'use strict';

/**
 * Pembersihan media lama berprefix blob (object URL sementara dari browser).
 *
 * Nilai seperti "video:blob:http://localhost:3000/..." atau "blob:..." hanya valid
 * selama tab browser terbuka dan tidak pernah tersimpan sebagai file di server,
 * sehingga tidak bisa dipulihkan. Skrip ini:
 *   1. Mengosongkan thumbnail_url yang berupa object URL blob.
 *   2. Menghapus item screenshots (JSON array) yang berupa object URL blob.
 *
 * Idempotent — aman dijalankan berulang.
 * Jalankan dari folder backend: node scripts/clean-blob-media.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');
const env = require('../src/config/env');

function isLegacyBlob(value) {
  return typeof value === 'string' && (value.startsWith('video:blob:') || value.startsWith('blob:'));
}

async function main() {
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  });

  // 1. Thumbnail utama
  const [thumbResult] = await conn.query(
    `UPDATE portfolios SET thumbnail_url = ''
     WHERE thumbnail_url LIKE 'video:blob:%' OR thumbnail_url LIKE 'blob:%'`
  );

  // 2. Screenshots (JSON array string)
  const [rows] = await conn.query(
    `SELECT id, screenshots FROM portfolios
     WHERE screenshots IS NOT NULL AND screenshots <> ''`
  );

  let fixedScreenshots = 0;
  for (const row of rows) {
    let arr;
    try {
      arr = JSON.parse(row.screenshots);
    } catch {
      continue; // lewati nilai yang bukan JSON valid
    }
    if (!Array.isArray(arr)) continue;

    const cleaned = arr.filter((item) => !isLegacyBlob(item));
    if (cleaned.length !== arr.length) {
      await conn.query('UPDATE portfolios SET screenshots = ? WHERE id = ?', [
        JSON.stringify(cleaned),
        row.id,
      ]);
      fixedScreenshots++;
    }
  }

  console.log(`Selesai. Thumbnail dibersihkan: ${thumbResult.affectedRows}. Screenshot diperbaiki: ${fixedScreenshots}.`);
  await conn.end();
}

main().catch((err) => {
  console.error('Gagal membersihkan media lama:', err.message);
  process.exit(1);
});
