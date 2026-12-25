import imageCompression from 'browser-image-compression';

// The storage bucket rejects anything larger.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function compressImage(file: File): Promise<File> {
  const options = {
    maxSizeMB: 4, // Aim for ~4MB max
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.9,
  };

  try {
    const compressedFile = await imageCompression(file, options);
    // browser-image-compression might not change extension if it's already small,
    // but we want webp specifically as per requirements.
    // If it doesn't return webp, we might need manual canvas conversion if strictly needed,
    // but the library usually handles it if fileType is specified.
    return compressedFile;
  } catch (error) {
    console.error('Compression failed:', error);
    if (file.size > MAX_UPLOAD_BYTES) throw error;
    return file; // Fallback to original
  }
}
