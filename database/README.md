# Database Portofolio Sekolah

Skema dan data awal untuk MariaDB 10.4+ (XAMPP / phpMyAdmin).

## File

| File | Isi |
|------|-----|
| `create_database.sql` | Membuat database `portofolio_sekolah` (jalankan pertama). |
| `schema.sql` | Struktur tabel (`users`, `categories`, `portfolios`, `reviews`, `majors`). Aman dijalankan berulang (`IF NOT EXISTS`). |
| `seed.sql` | Data awal untuk development. **Menghapus semua data lama lalu mengisi ulang.** |
| `migrations/001_majors_and_process_url.sql` | Migrasi untuk database yang sudah ada: tambah tabel `majors`, kolom `process_url`, dan 4 jurusan awal. |
| `migrations/002_avatar_upload.sql` | Migrasi: perbesar `users.avatar` menjadi `MEDIUMTEXT` agar muat data URL base64 foto profil. |
| `migrations/003_clean_blob_video.sql` | Migrasi: bersihkan media lama berprefix `blob:`/`video:blob:` (object URL sementara) yang tidak bisa dipulihkan. |

## Setup Baru (database kosong)

1. **`create_database.sql`** — buat database.
2. **`schema.sql`** — buat struktur tabel.
3. **`seed.sql`** — isi data awal.

Cara import di phpMyAdmin: pilih database → tab **Import** → pilih file → **Go**.

## Migrasi (database yang sudah ada)

Jalankan `migrations/001_majors_and_process_url.sql` di phpMyAdmin:
1. Pilih database `portofolio_sekolah`.
2. Tab **Import** → pilih `migrations/001_majors_and_process_url.sql` → **Go**.

### Urutan migrasi (database yang sudah berisi data)

1. `migrations/001_majors_and_process_url.sql` — tabel `majors` + kolom `process_url`.
2. `migrations/002_avatar_upload.sql` — `users.avatar` menjadi `MEDIUMTEXT` (mendukung upload foto profil base64).
3. `migrations/003_clean_blob_video.sql` — bersihkan thumbnail lama berprefix `video:blob:`/`blob:`.

Ketiga migrasi idempotent — aman dijalankan berulang. Jalankan via tab **Import** di phpMyAdmin pada database `portofolio_sekolah`.

### Migrasi 003 — pembersihan media blob lama

Video kini diunggah sebagai file ke server (path tersimpan seperti `/uploads/videos/xxx.mp4`).
Karya lama yang thumbnailnya berisi object URL sementara (`video:blob:...` / `blob:...`) tidak bisa
dipulihkan karena file aslinya tidak pernah ada di server.

- `migrations/003_clean_blob_video.sql` mengosongkan `thumbnail_url` yang berupa blob.
- Kolom `screenshots` berisi JSON array, jadi pembersihan item per-elemen dilakukan lewat skrip Node
  (MariaDB tidak menyediakan JSON_REMOVE berdasarkan nilai). Jalankan dari folder `backend`:

  ```bash
  cd backend
  node scripts/clean-blob-media.js
  ```

  Skrip ini juga mengulang pembersihan thumbnail (idempotent).

Migrasi ini bersifat idempotent — aman dijalankan lebih dari sekali. Setelah migrasi:
- Tabel `majors` terisi 4 jurusan.
- Kolom `process_url` tersedia di `portfolios` (semua baris lama bernilai `''`).
- Data karya & murid lama tetap cocok karena nama jurusan di tabel `majors` identik dengan nama yang sudah digunakan.

> **Login admin awal** tersedia di `seed.sql`. Segera ganti password melalui menu **Edit Profil** setelah pertama kali masuk.

> `seed.sql` mengosongkan semua tabel. **Jangan** jalankan di database production yang sudah berisi data asli.
