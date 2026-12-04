-- ============================================================
-- Migrasi 003: Bersihkan media lama berprefix blob/video (object URL sementara)
-- Nilai seperti "video:blob:http://localhost:3000/..." atau "blob:..." hanya valid
-- selama tab browser terbuka dan tidak pernah tersimpan sebagai file di server,
-- sehingga tidak bisa dipulihkan. Bersihkan agar tidak tampil sebagai media rusak.
-- Idempotent — aman dijalankan berulang.
-- Cara pakai: phpMyAdmin -> pilih database -> Import -> file ini.
-- ============================================================

SET NAMES utf8mb4;

-- Thumbnail utama: kosongkan bila berupa object URL blob sementara.
UPDATE portfolios
  SET thumbnail_url = ''
  WHERE thumbnail_url LIKE 'video:blob:%' OR thumbnail_url LIKE 'blob:%';

-- Catatan: kolom `screenshots` berisi JSON array string sehingga pembersihan item
-- per-elemen lebih andal dilakukan lewat skrip Node (MariaDB tidak punya
-- JSON_REMOVE berdasarkan nilai). Jalankan:
--     cd backend && node scripts/clean-blob-media.js
-- Skrip tersebut juga mengulang pembersihan thumbnail di atas (idempotent).
