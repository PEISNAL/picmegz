import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { Magazine } from '../types/magazine';
import { ASPECT_RATIO_DIMENSIONS } from '../constants/editorial';
import { renderPageToCanvas } from './pageRenderer';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeFilename(name: string): string {
  return (name || 'magazine')
    .replace(/[\n\r]+/g, ' ')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .slice(0, 40) || 'magazine';
}

/** Export a single page as high-res PNG (ideal for Xiaohongshu / Douyin 3:4 HD posts) */
export async function exportSinglePageImage(
  magazine: Magazine,
  pageIndex: number,
  options: { scale?: number; format?: 'png' | 'jpeg'; includePaperTexture?: boolean } = {}
): Promise<void> {
  const { scale = 2, format = 'png', includePaperTexture = true } = options;
  const page = magazine.pages[pageIndex];
  if (!page) return;

  const canvas = await renderPageToCanvas(page, {
    aspectRatio: magazine.aspectRatio,
    scale,
    pageNumber: pageIndex + 1,
    spineSide: 'none',
    includePaperTexture,
  });

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, 0.95)
  );
  if (!blob) return;

  const safeTitle = sanitizeFilename(magazine.title);
  const pageLabel = pageIndex === 0 ? 'cover' : `p${String(pageIndex + 1).padStart(2, '0')}`;
  triggerDownload(blob, `${safeTitle}_${pageLabel}.${ext}`);
}

/** Export all pages as a ZIP bundle of high-res images for easy social media posting */
export async function exportAllPagesZip(
  magazine: Magazine,
  options: {
    scale?: number;
    format?: 'png' | 'jpeg';
    includePaperTexture?: boolean;
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<void> {
  const { scale = 2, format = 'png', includePaperTexture = true, onProgress } = options;
  const zip = new JSZip();
  const safeTitle = sanitizeFilename(magazine.title);
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'jpeg' ? 'jpg' : 'png';

  for (let i = 0; i < magazine.pages.length; i++) {
    onProgress?.(i + 1, magazine.pages.length);
    const canvas = await renderPageToCanvas(magazine.pages[i], {
      aspectRatio: magazine.aspectRatio,
      scale,
      pageNumber: i + 1,
      spineSide: 'none',
      includePaperTexture,
    });
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, 0.95)
    );
    if (blob) {
      const idx = String(i + 1).padStart(2, '0');
      const suffix = i === 0 ? '_cover' : '';
      zip.file(`${idx}_${safeTitle}${suffix}.${ext}`, blob);
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  triggerDownload(content, `${safeTitle}_整本图片.zip`);
}

/** Export a double-page open spread image */
export async function exportSpreadImage(
  magazine: Magazine,
  leftIndex: number,
  options: { scale?: number; includePaperTexture?: boolean } = {}
): Promise<void> {
  const { scale = 2, includePaperTexture = true } = options;
  const leftPage = magazine.pages[leftIndex];
  const rightPage = magazine.pages[leftIndex + 1];
  if (!leftPage || !rightPage) {
    await exportSinglePageImage(magazine, leftIndex, { scale, includePaperTexture });
    return;
  }

  const [leftCanvas, rightCanvas] = await Promise.all([
    renderPageToCanvas(leftPage, {
      aspectRatio: magazine.aspectRatio,
      scale,
      pageNumber: leftIndex + 1,
      spineSide: 'right',
      includePaperTexture,
    }),
    renderPageToCanvas(rightPage, {
      aspectRatio: magazine.aspectRatio,
      scale,
      pageNumber: leftIndex + 2,
      spineSide: 'left',
      includePaperTexture,
    }),
  ]);

  const spread = document.createElement('canvas');
  spread.width = leftCanvas.width + rightCanvas.width;
  spread.height = leftCanvas.height;
  const ctx = spread.getContext('2d')!;
  ctx.drawImage(leftCanvas, 0, 0);
  ctx.drawImage(rightCanvas, leftCanvas.width, 0);

  const blob = await new Promise<Blob | null>((resolve) =>
    spread.toBlob(resolve, 'image/png', 0.95)
  );
  if (!blob) return;

  const safeTitle = sanitizeFilename(magazine.title);
  triggerDownload(blob, `${safeTitle}_spread_${leftIndex + 1}-${leftIndex + 2}.png`);
}

/** Export the entire magazine as a crisp multi-page PDF */
export async function exportMagazinePDF(
  magazine: Magazine,
  options: {
    scale?: number;
    includePaperTexture?: boolean;
    onProgress?: (current: number, total: number) => void;
  } = {}
): Promise<void> {
  const { scale = 2, includePaperTexture = true, onProgress } = options;
  const dims = ASPECT_RATIO_DIMENSIONS[magazine.aspectRatio];

  // Convert logical px to mm at ~108mm x 144mm -> scale to standard magazine print size (210mm width)
  const pdfW = 210;
  const pdfH = (dims.height / dims.width) * pdfW;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pdfW, pdfH],
    compress: true,
  });

  for (let i = 0; i < magazine.pages.length; i++) {
    onProgress?.(i + 1, magazine.pages.length);
    if (i > 0) {
      pdf.addPage([pdfW, pdfH], 'portrait');
    }
    const canvas = await renderPageToCanvas(magazine.pages[i], {
      aspectRatio: magazine.aspectRatio,
      scale,
      pageNumber: i + 1,
      spineSide: 'none',
      includePaperTexture,
    });
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  }

  const safeTitle = sanitizeFilename(magazine.title);
  pdf.save(`${safeTitle}.pdf`);
}
