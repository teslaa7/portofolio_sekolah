import React, { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '../../utils/imageFile.js';

/** Ambil inisial nama (maks 2 kata). */
function initialsOf(name) {
  const parts = (name || 'U').trim().split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || '?'
  );
}

/**
 * Avatar dengan fallback inisial berwarna jika src kosong / gagal dimuat.
 * Mendukung URL http(s), data URL base64, dan path relatif /uploads/...
 *
 * @param {string} [src]       - path/URL avatar dari DB (boleh path relatif)
 * @param {string} [name]      - nama untuk inisial fallback
 * @param {number} [size=40]   - ukuran dalam px
 * @param {string} [className] - kelas tambahan (border, ring, dll)
 */
export function Avatar({ src, name, size = 40, className = '' }) {
  const resolved = resolveAvatarUrl(src);
  const [failed, setFailed] = useState(false);

  // Reset failed saat src berubah (misal setelah upload foto baru)
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImg = Boolean(resolved) && !failed;
  const dim = { width: size, height: size };

  if (showImg) {
    return (
      <img
        src={resolved}
        alt={name || 'Avatar'}
        style={dim}
        onError={() => setFailed(true)}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={dim}
      className={`rounded-full bg-[#0B2E6B] text-white font-bold flex items-center justify-center select-none shrink-0 ${className}`}
    >
      <span style={{ fontSize: Math.max(11, size * 0.36) }}>{initialsOf(name)}</span>
    </div>
  );
}

export default Avatar;
