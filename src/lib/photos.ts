import exifr from 'exifr';

export interface ReadPhoto {
  file: File;
  takenAt?: string; // ISO
  lat?: number;
  lon?: number;
}

/** Lee fecha y ubicación GPS de la foto, si el iPhone las ha dejado. */
export async function readExif(file: File): Promise<ReadPhoto> {
  try {
    const t = await exifr.parse(file, { gps: true, pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLatitudeRef', 'GPSLongitude', 'GPSLongitudeRef'] });
    const date: Date | undefined = t?.DateTimeOriginal || t?.CreateDate;
    return {
      file,
      takenAt: date instanceof Date && !isNaN(+date) ? date.toISOString() : undefined,
      lat: typeof t?.latitude === 'number' ? t.latitude : undefined,
      lon: typeof t?.longitude === 'number' ? t.longitude : undefined,
    };
  } catch {
    return { file };
  }
}

async function toBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch { /* Safari antiguo: seguimos con <img> */ }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return img;
}

function draw(src: ImageBitmap | HTMLImageElement, max: number, quality: number) {
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h0 = 'naturalHeight' in src ? src.naturalHeight : src.height;
  const k = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * k), h = Math.round(h0 * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(src, 0, 0, w, h);
  return { data: c.toDataURL('image/jpeg', quality), w, h };
}

/** Reduce la foto a ~1600 px (unos 200 KB) y crea una miniatura de 320 px. */
export async function shrink(file: Blob) {
  const bmp = await toBitmap(file);
  let full = draw(bmp, 1600, 0.72);
  if (full.data.length > 700_000) full = draw(bmp, 1280, 0.65);
  const thumb = draw(bmp, 320, 0.6);
  return { full: full.data, thumb: thumb.data, w: full.w, h: full.h };
}
