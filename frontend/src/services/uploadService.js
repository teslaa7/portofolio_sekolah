import { apiClient } from './apiClient.js';

/**
 * Layanan unggah file ke server (multipart).
 */
export const uploadService = {
  /**
   * Unggah satu file video ke backend. Backend menyimpan file di
   * backend/uploads/videos/ dan mengembalikan path relatifnya.
   *
   * @param {File} file                       - file video (mp4/webm/ogg)
   * @param {(percent: number) => void} [onProgress] - callback progres 0-100
   * @returns {Promise<{ success: boolean, message?: string, data?: { url: string } }>}
   */
  uploadVideo(file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.upload('/uploads/video', formData, { onProgress });
  },
};

export default uploadService;
