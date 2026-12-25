const EARLIEST = Date.UTC(1990, 0, 1);

/**
 * When a photo was taken, from its EXIF data, or `null` if unknown. Must read
 * the original file: compression strips the metadata.
 */
export async function readTakenAt(file: File): Promise<string | null> {
  try {
    const { parse } = await import('exifr');
    const exif = await parse(file, ['DateTimeOriginal']);
    const date: unknown = exif?.DateTimeOriginal;
    if (!(date instanceof Date)) return null;
    const time = date.getTime();
    // Cameras with an unset clock report nonsense dates.
    return time > EARLIEST && time <= Date.now() ? date.toISOString() : null;
  } catch {
    return null;
  }
}
