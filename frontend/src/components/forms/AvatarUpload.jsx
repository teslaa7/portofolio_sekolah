import React, { useRef, useState } from 'react';
import { Camera, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { Avatar } from '../common/Avatar.jsx';
import {
  validateImageFile,
  fileToAvatarDataUrl,
  IMAGE_ACCEPT,
  MAX_FILE_SIZE_MB,
} from '../../utils/imageFile.js';

/**
 * Komponen upload foto profil yang reusable.
 *
 * Props:
 *  - name        {string}   nama user (untuk inisial fallback & alt)
 *  - avatar      {string}   nilai avatar saat ini (path, URL, data URL, atau null)
 *  - onUpload    {fn}       async (dataUrl: string) => { success, message }
 *  - onDelete    {fn}       async () => { success, message }
 *  - size        {number}   ukuran lingkaran avatar dalam px (default 96)
 */
export function AvatarUpload({ name, avatar, onUpload, onDelete, size = 96 }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const processFile = async (file) => {
    setError(null);
    const { valid, error: validErr } = validateImageFile(file);
    if (!valid) {
      setError(validErr);
      return;
    }
    setLoading(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file, 256, 0.85);
      const res = await onUpload(dataUrl);
      if (!res.success) setError(res.message || 'Gagal mengunggah foto.');
    } catch (err) {
      setError(err.message || 'Gagal memproses foto. Coba file lain.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleDelete = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await onDelete();
      if (!res.success) setError(res.message || 'Gagal menghapus foto.');
    } catch {
      setError('Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {/* Input file tersembunyi */}
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={handleFileChange}
        aria-label="Upload foto profil"
      />

      <div className="flex items-center gap-5">
        {/* Lingkaran avatar dengan overlay hover */}
        <div
          className={`relative shrink-0 cursor-pointer group transition-opacity ${loading ? 'opacity-60 pointer-events-none' : ''}`}
          style={{ width: size, height: size }}
          onClick={() => !loading && inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
          aria-label="Klik atau seret foto untuk diunggah"
          title="Klik atau seret foto untuk diunggah"
        >
          <Avatar src={avatar} name={name} size={size} className="border-2 border-[#F2B705] shadow" />

          {/* Overlay gelap + ikon kamera saat hover atau drag */}
          <div className={`absolute inset-0 rounded-full flex items-center justify-center transition-all ${
            isDragging
              ? 'bg-[#0B2E6B]/70'
              : 'bg-black/0 group-hover:bg-black/40'
          }`}>
            {loading ? (
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            ) : (
              <Camera className={`w-6 h-6 text-white transition-opacity ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} />
            )}
          </div>
        </div>

        {/* Tombol teks + info */}
        <div className="space-y-1.5 min-w-0">
          <button
            type="button"
            onClick={() => !loading && inputRef.current?.click()}
            disabled={loading}
            className="text-sm font-semibold text-[#0B2E6B] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {avatar ? 'Ganti Foto' : 'Upload Foto'}
          </button>

          {avatar && (
            <div>
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="text-xs font-semibold text-red-500 hover:underline disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Hapus Foto
              </button>
            </div>
          )}

          <p className="text-[11px] text-slate-400 leading-snug">
            JPG, PNG, atau WebP — maks {MAX_FILE_SIZE_MB} MB.
            <br />
            Foto otomatis dipotong persegi.
          </p>
        </div>
      </div>

      {/* Pesan error */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 w-full">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export default AvatarUpload;
