import {
  AspectRatio,
  HandwritingElement,
  MagazinePage,
  PageElement,
  PhotoElement,
  TextElement,
} from '../types/magazine';
import { ASPECT_RATIO_DIMENSIONS } from '../constants/editorial';

const imageCache = new Map<string, Promise<HTMLImageElement>>();
const handwritingCache = new Map<string, HTMLCanvasElement>();
let cachedPaperTile: HTMLCanvasElement | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing) return existing;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

/** Procedural fine-art cotton paper grain tile */
function getPaperGrainTile(): HTMLCanvasElement {
  if (cachedPaperTile) return cachedPaperTile;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Deterministic pseudo-random for consistent, organic paper fibers
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 42;
    const v = n > 0 ? 255 : 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = Math.min(255, Math.abs(n) * 0.9);
  }
  ctx.putImageData(imgData, 0, 0);

  // Subtle horizontal & vertical paper fibers
  ctx.strokeStyle = 'rgba(120, 110, 95, 0.045)';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 6 + rand() * 18;
    const angle = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  cachedPaperTile = canvas;
  return canvas;
}

/** Process iPad handwriting screenshot: knock out white/light background smoothly & optionally tint ink */
export function getProcessedHandwritingCanvas(
  img: HTMLImageElement,
  el: HandwritingElement
): HTMLCanvasElement {
  const key = `${el.src.slice(0, 80)}_${el.src.length}_${el.removeWhiteBg}_${el.whiteThreshold}_${el.tintColor || ''}`;
  const cached = handwritingCache.get(key);
  if (cached) return cached;

  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 400) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 400) * scale));

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  if (el.removeWhiteBg || el.tintColor) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const threshold = el.whiteThreshold ?? 225;
    const feather = 38;

    let tintR = 0;
    let tintG = 0;
    let tintB = 0;
    const hasTint = Boolean(el.tintColor && el.tintColor.startsWith('#') && el.tintColor.length === 7);
    if (hasTint && el.tintColor) {
      tintR = parseInt(el.tintColor.slice(1, 3), 16);
      tintG = parseInt(el.tintColor.slice(3, 5), 16);
      tintB = parseInt(el.tintColor.slice(5, 7), 16);
    }

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const a = d[i + 3];
      if (a === 0) continue;

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (el.removeWhiteBg) {
        if (lum >= threshold) {
          d[i + 3] = 0;
          continue;
        } else if (lum > threshold - feather) {
          const factor = (threshold - lum) / feather;
          d[i + 3] = Math.round(a * factor * factor);
        }
      }

      if (hasTint && d[i + 3] > 0) {
        d[i] = tintR;
        d[i + 1] = tintG;
        d[i + 2] = tintB;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (handwritingCache.size > 40) {
    const firstKey = handwritingCache.keys().next().value;
    if (firstKey) handwritingCache.delete(firstKey);
  }
  handwritingCache.set(key, off);
  return off;
}

function getCssFilter(filter: PhotoElement['filter']): string {
  switch (filter) {
    case 'bw':
      return 'grayscale(100%) contrast(1.08)';
    case 'warm-film':
      return 'sepia(18%) saturate(1.12) contrast(1.03) brightness(1.02)';
    case 'cool-film':
      return 'saturate(0.88) hue-rotate(-8deg) contrast(1.05)';
    case 'fade':
      return 'contrast(0.88) brightness(1.06) saturate(0.85)';
    default:
      return 'none';
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTextWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacingPx: number,
  align: 'left' | 'center' | 'right'
) {
  if (Math.abs(letterSpacingPx) < 0.25) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }

  const chars = Array.from(text);
  let totalWidth = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalWidth += w;
    return w;
  });
  totalWidth += Math.max(0, chars.length - 1) * letterSpacingPx;

  let curX = x;
  if (align === 'center') curX = x - totalWidth / 2;
  else if (align === 'right') curX = x - totalWidth;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], curX, y);
    curX += widths[i] + letterSpacingPx;
  }
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacingPx: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  const measure = (str: string) => {
    const chars = Array.from(str);
    if (chars.length === 0) return 0;
    return ctx.measureText(str).width + Math.max(0, chars.length - 1) * letterSpacingPx;
  };

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const chars = Array.from(para);
    let current = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const test = current + ch;
      if (measure(test) > maxWidth && current.length > 0) {
        // Try to break at last space for Latin text
        const lastSpace = current.lastIndexOf(' ');
        if (lastSpace > current.length * 0.45 && /[a-zA-Z0-9]/.test(ch)) {
          lines.push(current.slice(0, lastSpace));
          current = current.slice(lastSpace + 1) + ch;
        } else {
          lines.push(current);
          current = ch === ' ' ? '' : ch;
        }
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawTextElement(
  ctx: CanvasRenderingContext2D,
  el: TextElement,
  w: number,
  h: number,
  scale: number
) {
  const fontSize = el.fontSize * scale;
  const letterSpacingPx = el.letterSpacing * fontSize;
  const lineHeightPx = fontSize * el.lineHeight;
  const displayText = el.uppercase ? el.content.toUpperCase() : el.content;

  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    ctx.fillStyle = el.backgroundColor;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 4 * scale);
    ctx.fill();
  }

  ctx.fillStyle = el.color;
  ctx.font = `${el.fontStyle} ${el.fontWeight} ${fontSize}px ${el.fontFamily}`;
  ctx.textBaseline = 'top';

  const pad = 4 * scale;

  if (el.writingMode === 'vertical') {
    const paragraphs = displayText.split('\n');
    let colX = w / 2 - pad - fontSize / 2;
    const stepY = fontSize * (1 + Math.max(0, el.letterSpacing));
    ctx.textAlign = 'center';

    for (const para of paragraphs) {
      let curY = -h / 2 + pad;
      for (const ch of Array.from(para)) {
        if (curY + fontSize > h / 2 - pad) {
          colX -= lineHeightPx;
          curY = -h / 2 + pad;
        }
        ctx.fillText(ch, colX, curY);
        curY += stepY;
      }
      colX -= lineHeightPx;
    }
    return;
  }

  const maxW = Math.max(10, w - pad * 2);
  const lines = wrapLines(ctx, displayText, maxW, letterSpacingPx);
  let anchorX = -w / 2 + pad;
  if (el.textAlign === 'center') anchorX = 0;
  else if (el.textAlign === 'right') anchorX = w / 2 - pad;

  let curY = -h / 2 + pad;
  for (const line of lines) {
    drawTextWithLetterSpacing(ctx, line, anchorX, curY, letterSpacingPx, el.textAlign);
    curY += lineHeightPx;
  }
}

async function drawPhotoElement(
  ctx: CanvasRenderingContext2D,
  el: PhotoElement,
  w: number,
  h: number,
  scale: number,
  pageBg: string
) {
  const isPolaroid = el.frame === 'polaroid';
  const padSide = isPolaroid ? Math.min(w, h) * 0.045 : 0;
  const padBottom = isPolaroid ? Math.min(w, h) * 0.14 : 0;

  if (el.frame === 'shadow' || isPolaroid) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = 24 * scale;
    ctx.shadowOffsetY = 10 * scale;
    ctx.fillStyle = isPolaroid ? '#FFFFFF' : 'rgba(255,255,255,0.01)';
    roundRectPath(ctx, -w / 2, -h / 2, w, h, (el.frame === 'rounded' ? 16 : el.borderRadius) * scale);
    ctx.fill();
    ctx.restore();
  }

  const innerX = -w / 2 + padSide;
  const innerY = -h / 2 + padSide;
  const innerW = Math.max(2, w - padSide * 2);
  const innerH = Math.max(2, h - padSide - padBottom);
  const radius = (el.frame === 'rounded' ? 18 : el.borderRadius) * scale;

  ctx.save();
  roundRectPath(ctx, innerX, innerY, innerW, innerH, radius);
  ctx.clip();

  if (!el.src) {
    const dark = isColorDark(pageBg);
    // Refined gallery-mat empty photo frame (clearly indicates an awaiting photo slot)
    ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(17, 17, 19, 0.028)';
    ctx.fillRect(innerX, innerY, innerW, innerH);

    // Subtle hairline outer border
    ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(17, 17, 19, 0.14)';
    ctx.lineWidth = 1.2 * scale;
    ctx.strokeRect(innerX + 0.6 * scale, innerY + 0.6 * scale, innerW - 1.2 * scale, innerH - 1.2 * scale);

    // Subtle inner architectural viewfinder corner ticks
    const inset = Math.min(innerW, innerH) * 0.045;
    const tick = Math.min(22 * scale, Math.min(innerW, innerH) * 0.08);
    ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.32)' : 'rgba(17, 17, 19, 0.28)';
    ctx.lineWidth = 1.5 * scale;
    const x1 = innerX + inset;
    const y1 = innerY + inset;
    const x2 = innerX + innerW - inset;
    const y2 = innerY + innerH - inset;

    ctx.beginPath();
    // Top-left
    ctx.moveTo(x1, y1 + tick);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 + tick, y1);
    // Top-right
    ctx.moveTo(x2 - tick, y1);
    ctx.lineTo(x2, y1);
    ctx.lineTo(x2, y1 + tick);
    // Bottom-right
    ctx.moveTo(x2, y2 - tick);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 - tick, y2);
    // Bottom-left
    ctx.moveTo(x1 + tick, y2);
    ctx.lineTo(x1, y2);
    ctx.lineTo(x1, y2 - tick);
    ctx.stroke();

    // Minimal centered crosshair mark
    const cross = 9 * scale;
    const cx0 = innerX + innerW / 2;
    const cy0 = innerY + innerH / 2;
    ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(17, 17, 19, 0.2)';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(cx0 - cross, cy0);
    ctx.lineTo(cx0 + cross, cy0);
    ctx.moveTo(cx0, cy0 - cross);
    ctx.lineTo(cx0, cy0 + cross);
    ctx.stroke();
  } else {
    try {
      const img = await loadImage(el.src);
      ctx.filter = getCssFilter(el.filter);
      const imgRatio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
      const boxRatio = innerW / innerH;
      let drawW = innerW;
      let drawH = innerH;
      let drawX = innerX;
      let drawY = innerY;

      if (el.fit === 'cover') {
        if (imgRatio > boxRatio) {
          drawH = innerH;
          drawW = innerH * imgRatio;
          drawX = innerX - (drawW - innerW) / 2;
        } else {
          drawW = innerW;
          drawH = innerW / imgRatio;
          drawY = innerY - (drawH - innerH) / 2;
        }
      } else {
        if (imgRatio > boxRatio) {
          drawW = innerW;
          drawH = innerW / imgRatio;
          drawY = innerY + (innerH - drawH) / 2;
        } else {
          drawH = innerH;
          drawW = innerH * imgRatio;
          drawX = innerX + (innerW - drawW) / 2;
        }
      }
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.filter = 'none';
    } catch {
      ctx.fillStyle = '#E5E5EA';
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }
  }
  ctx.restore();

  if (el.frame === 'thin-border') {
    ctx.strokeStyle = 'rgba(29, 29, 31, 0.22)';
    ctx.lineWidth = 1.5 * scale;
    roundRectPath(ctx, innerX, innerY, innerW, innerH, radius);
    ctx.stroke();
  }
}

async function drawHandwritingElement(
  ctx: CanvasRenderingContext2D,
  el: HandwritingElement,
  w: number,
  h: number
) {
  if (!el.src) return;
  try {
    const img = await loadImage(el.src);
    const processed = getProcessedHandwritingCanvas(img, el);
    ctx.save();
    if (el.blendMode === 'multiply') ctx.globalCompositeOperation = 'multiply';
    else if (el.blendMode === 'screen') ctx.globalCompositeOperation = 'screen';

    const imgRatio = processed.width / processed.height;
    const boxRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (imgRatio > boxRatio) {
      drawH = w / imgRatio;
    } else {
      drawW = h * imgRatio;
    }
    ctx.drawImage(processed, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } catch {
    // ignore broken image
  }
}

export interface RenderPageOptions {
  aspectRatio: AspectRatio;
  scale?: number;
  pageNumber?: number;
  spineSide?: 'left' | 'right' | 'none';
  includePaperTexture?: boolean;
}

export async function renderPageToCanvas(
  page: MagazinePage,
  options: RenderPageOptions
): Promise<HTMLCanvasElement> {
  const {
    aspectRatio,
    scale = 1,
    pageNumber = 1,
    spineSide = 'none',
    includePaperTexture = page.paperTexture,
  } = options;

  const base = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const width = Math.round(base.width * scale);
  const height = Math.round(base.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Ensure any web fonts used on this page are loaded before drawing to Canvas
  if (typeof document !== 'undefined' && document.fonts) {
    const textEls = page.elements.filter((e): e is TextElement => e.type === 'text');
    if (textEls.length > 0) {
      await Promise.allSettled(
        textEls.map((t) =>
          document.fonts.load(
            `${t.fontStyle} ${t.fontWeight} ${Math.round(t.fontSize)}px ${t.fontFamily}`,
            t.content
          )
        )
      );
    }
  }

  // 1. Base paper fill
  ctx.fillStyle = page.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  // 1b. Optional Cover Background Photo + Blur + Overlay Mask
  if (page.coverBgImage) {
    try {
      const bgImg = await loadImage(page.coverBgImage);
      const blurPx = (page.coverBgBlur ?? 0) * scale;
      // Expand slightly when blurred so edge pixels never bleed transparent/background
      const bleed = blurPx > 0 ? Math.ceil(blurPx * 2.2) : 0;
      const targetW = width + bleed * 2;
      const targetH = height + bleed * 2;
      const imgRatio = (bgImg.naturalWidth || 1) / (bgImg.naturalHeight || 1);
      const boxRatio = targetW / targetH;
      let drawW = targetW;
      let drawH = targetH;
      let drawX = -bleed;
      let drawY = -bleed;

      if (imgRatio > boxRatio) {
        drawH = targetH;
        drawW = targetH * imgRatio;
        drawX = -bleed - (drawW - targetW) / 2;
      } else {
        drawW = targetW;
        drawH = targetW / imgRatio;
        drawY = -bleed - (drawH - targetH) / 2;
      }

      ctx.save();
      if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
      ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
      ctx.restore();

      const overlayOpacity = page.coverBgOverlayOpacity ?? 0.3;
      if (overlayOpacity > 0) {
        ctx.save();
        ctx.globalAlpha = overlayOpacity;
        ctx.fillStyle = page.coverBgOverlayColor || '#000000';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    } catch {
      // fallback to solid backgroundColor
    }
  }

  // 2. Elements sorted by zIndex
  const sorted: PageElement[] = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const el of sorted) {
    const elW = (el.w / 100) * width;
    const elH = (el.h / 100) * height;
    const cx = ((el.x + el.w / 2) / 100) * width;
    const cy = ((el.y + el.h / 2) / 100) * height;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.globalAlpha = el.opacity;

    if (el.type === 'photo') {
      await drawPhotoElement(ctx, el, elW, elH, scale, page.backgroundColor);
    } else if (el.type === 'text') {
      drawTextElement(ctx, el, elW, elH, scale);
    } else if (el.type === 'handwriting') {
      await drawHandwritingElement(ctx, el, elW, elH);
    }

    ctx.restore();
  }

  // 3. Page number
  if (page.pageNumberVisible && page.kind !== 'cover') {
    ctx.save();
    const isDark = isColorDark(page.backgroundColor);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(29,29,31,0.42)';
    ctx.font = `500 ${13 * scale}px Inter, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const label = String(pageNumber).padStart(2, '0');
    ctx.fillText(label, width / 2, height - 24 * scale);
    ctx.restore();
  }

  // 4. Tactile paper grain overlay
  if (includePaperTexture && page.paperGrainIntensity > 0) {
    const tile = getPaperGrainTile();
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, page.paperGrainIntensity);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  // 5. Ultra-soft paper fold shading (no harsh dark spine line)
  if (spineSide !== 'none') {
    const gradWidth = width * 0.065;
    const grad =
      spineSide === 'left'
        ? ctx.createLinearGradient(0, 0, gradWidth, 0)
        : ctx.createLinearGradient(width, 0, width - gradWidth, 0);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.07)');
    grad.addColorStop(0.4, 'rgba(0, 0, 0, 0.025)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(spineSide === 'left' ? 0 : width - gradWidth, 0, gradWidth, height);
  }

  return canvas;
}

export function isColorDark(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum < 110;
}
