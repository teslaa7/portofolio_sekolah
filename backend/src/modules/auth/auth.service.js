'use strict';

const fs   = require('fs/promises');
const path = require('path');
const bcrypt = require('bcryptjs');
const {
  findUserByEmail,
  findUserById,
  findUserPasswordById,
  createStudent,
  updateUserProfile,
  getUserAvatar,
  updateUserAvatar,
  updateUserPassword,
} = require('./auth.repository');
const { isMajorNameValid } = require('../majors/majors.repository');

const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

/** Direktori penyimpanan avatar. */
const AVATARS_DIR = path.join(__dirname, '..', '..', '..', 'uploads', 'avatars');

/** Bangun objek user aman (tanpa password & is_active) untuk dikirim ke client. */
function toSafeUser(user) {
  const { password: _pw, is_active: _ia, ...rest } = user;
  return {
    id: Number(rest.id),
    name: rest.name,
    email: rest.email,
    role: rest.role,
    avatar: rest.avatar || null,
    class_name: rest.class_name || '',
    major: rest.major || '',
  };
}

async function verifyLogin(db, email, password) {
  const GENERIC_ERROR = 'Email atau password salah. Silakan periksa kembali kredensial Anda.';

  const user = await findUserByEmail(db, email);
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { user: null, error: GENERIC_ERROR, statusCode: 401 };
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return { user: null, error: GENERIC_ERROR, statusCode: 401 };
  }

  if (!user.is_active || Number(user.is_active) === 0) {
    return { user: null, error: 'Akun Anda dinonaktifkan. Hubungi guru/admin.', statusCode: 403 };
  }

  return { user: toSafeUser(user), error: null, statusCode: 200 };
}

async function getMe(db, id) {
  const user = await findUserById(db, id);
  if (!user || !user.is_active || Number(user.is_active) === 0) return null;
  return {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || null,
    class_name: user.class_name || '',
    major: user.major || '',
  };
}

async function registerStudent(db, payload) {
  const email      = payload.email.trim().toLowerCase();
  const name       = payload.name.trim();
  const class_name = payload.class_name.trim();
  const major      = payload.major.trim();

  // Validasi jurusan via tabel majors
  const majorValid = await isMajorNameValid(db, major);
  if (!majorValid) {
    return { user: null, error: 'Jurusan tidak valid. Pilih jurusan yang tersedia.', statusCode: 400 };
  }

  const existing = await findUserByEmail(db, email);
  if (existing) {
    return {
      user: null,
      error: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
      statusCode: 409,
    };
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);

  let insertId;
  try {
    insertId = await createStudent(db, { name, email, passwordHash, class_name, major });
  } catch (err) {
    if (err.isDuplicate) {
      return {
        user: null,
        error: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
        statusCode: 409,
      };
    }
    throw err;
  }

  const safeUser = { id: Number(insertId), name, email, role: 'student', avatar: null, class_name, major };
  return { user: safeUser, error: null, statusCode: 201 };
}

/**
 * Update profil user yang sedang login.
 * Avatar tidak diubah di sini — gunakan endpoint POST/DELETE /auth/avatar.
 */
async function updateProfile(db, userId, role, payload) {
  const name   = (payload.name || '').trim();

  let class_name = '';
  let major      = '';

  if (role === 'student') {
    class_name = (payload.class_name || '').trim();
    major      = (payload.major || '').trim();
    if (!class_name) {
      return { user: null, error: 'Kelas wajib diisi untuk akun murid.', statusCode: 400 };
    }
    if (!major) {
      return { user: null, error: 'Jurusan wajib dipilih untuk akun murid.', statusCode: 400 };
    }
  }

  await updateUserProfile(db, userId, { name, class_name, major, role });

  const updated = await findUserById(db, userId);
  return { user: toSafeUser({ ...updated, is_active: 1 }), error: null };
}

/**
 * Ganti password user.
 * - Verifikasi current_password.
 * - Tolak jika new_password sama dengan yang lama.
 */
async function changePassword(db, userId, currentPassword, newPassword) {
  const storedHash = await findUserPasswordById(db, userId);
  if (!storedHash) {
    return { error: 'Akun tidak ditemukan.', statusCode: 404 };
  }

  const isMatch = await bcrypt.compare(currentPassword, storedHash);
  if (!isMatch) {
    return { error: 'Password saat ini salah.', statusCode: 400 };
  }

  const sameAsOld = await bcrypt.compare(newPassword, storedHash);
  if (sameAsOld) {
    return { error: 'Password baru tidak boleh sama dengan password lama.', statusCode: 400 };
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await updateUserPassword(db, userId, newHash);

  return { error: null };
}

/**
 * Simpan foto profil baru dari data URL base64.
 * - Verifikasi magic bytes (tidak percaya mime dari client).
 * - Batasi ukuran file decoded <= 2 MB.
 * - Simpan sebagai file di uploads/avatars/, hapus file lama jika ada.
 * - Kembalikan user aman terbaru.
 */
async function saveAvatar(db, userId, dataUrl) {
  // Parse data URL
  const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  if (!match) {
    return { user: null, error: 'Format gambar tidak valid.', statusCode: 400 };
  }
  const base64Data = match[2];

  let buffer;
  try {
    buffer = Buffer.from(base64Data, 'base64');
  } catch {
    return { user: null, error: 'Data gambar tidak dapat diproses.', statusCode: 400 };
  }

  if (!buffer || buffer.length === 0) {
    return { user: null, error: 'Data gambar kosong.', statusCode: 400 };
  }

  const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
  if (buffer.length > MAX_BYTES) {
    return { user: null, error: `Ukuran foto terlalu besar (maks 2 MB). Foto ini ${(buffer.length / 1024 / 1024).toFixed(1)} MB.`, statusCode: 400 };
  }

  // Verifikasi magic bytes — jangan percaya mime dari client
  let ext;
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    ext = 'jpg';
  } else if (
    buffer[0] === 0x89 && buffer[1] === 0x50 &&
    buffer[2] === 0x4E && buffer[3] === 0x47
  ) {
    ext = 'png';
  } else if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    ext = 'webp';
  } else {
    return { user: null, error: 'File bukan gambar yang valid (JPEG, PNG, atau WebP).', statusCode: 400 };
  }

  // Pastikan folder ada
  await fs.mkdir(AVATARS_DIR, { recursive: true });

  // Nama file aman — tidak memakai input dari client
  const fileName = `u${userId}-${Date.now()}.${ext}`;
  const filePath = path.join(AVATARS_DIR, fileName);
  const relPath  = `/uploads/avatars/${fileName}`;

  // Ambil avatar lama sebelum tulis file baru
  const oldAvatar = await getUserAvatar(db, userId);

  // Tulis file baru
  await fs.writeFile(filePath, buffer);

  // Simpan path ke DB
  await updateUserAvatar(db, userId, relPath);

  // Hapus file lama jika ada di folder avatars (cegah path traversal)
  if (oldAvatar && oldAvatar.startsWith('/uploads/avatars/')) {
    const oldBase = path.basename(oldAvatar);
    // Pastikan tidak ada karakter berbahaya di nama file lama
    if (/^[a-zA-Z0-9_.\-]+$/.test(oldBase)) {
      const oldFilePath = path.join(AVATARS_DIR, oldBase);
      fs.unlink(oldFilePath).catch(() => { /* abaikan jika file sudah tidak ada */ });
    }
  }

  const updated = await findUserById(db, userId);
  return { user: toSafeUser({ ...updated, is_active: 1 }), error: null };
}

/**
 * Hapus foto profil — set avatar NULL di DB, hapus file lama dari disk.
 */
async function removeAvatar(db, userId) {
  const oldAvatar = await getUserAvatar(db, userId);

  // Set NULL di DB
  await updateUserAvatar(db, userId, null);

  // Hapus file lama jika ada di folder avatars
  if (oldAvatar && oldAvatar.startsWith('/uploads/avatars/')) {
    const oldBase = path.basename(oldAvatar);
    if (/^[a-zA-Z0-9_.\-]+$/.test(oldBase)) {
      const oldFilePath = path.join(AVATARS_DIR, oldBase);
      fs.unlink(oldFilePath).catch(() => {});
    }
  }

  const updated = await findUserById(db, userId);
  return { user: toSafeUser({ ...updated, is_active: 1 }), error: null };
}

module.exports = { verifyLogin, getMe, registerStudent, updateProfile, changePassword, saveAvatar, removeAvatar };
