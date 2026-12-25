/**
 * Reads a local image file and downscales oversized phone camera photos
 * (e.g. 12MP-50MP) to a crisp Retina-ready resolution (max 2048px) so
 * Android/iOS GPU texture memory never overflows and IndexedDB stays fast.
 */
export function readAndOptimizeImage(
  file: File,
  options: { maxDim?: number; preserveAlpha?: boolean; quality?: number } = {}
): Promise<string> {
  const { maxDim = 2048, preserveAlpha = false, quality = 0.9 } = options;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const origW = img.naturalWidth || 1;
        const origH = img.naturalHeight || 1;
        const scale = Math.min(1, maxDim / Math.max(origW, origH));
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const usePng = preserveAlpha || file.type === 'image/png';
        const dataUrl = usePng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality);

        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };

    img.src = objectUrl;
  });
}
