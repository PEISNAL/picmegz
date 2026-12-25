import React, { useEffect, useRef, useState } from 'react';
import { Copy, ImagePlus, RotateCw, Trash2 } from 'lucide-react';
import {
  AspectRatio,
  HandwritingElement,
  MagazinePage,
  PageElement,
  PhotoElement,
  TextElement,
} from '../types/magazine';
import { ASPECT_RATIO_DIMENSIONS } from '../constants/editorial';
import { getProcessedHandwritingCanvas, isColorDark } from '../utils/pageRenderer';
import { haptic } from '../utils/haptics';

interface PageCanvasEditorProps {
  page: MagazinePage;
  pageNumber: number;
  aspectRatio: AspectRatio;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<PageElement>) => void;
  onDeleteElement?: (id: string) => void;
  onDuplicateElement?: (id: string) => void;
  onUploadPhotoForSlot: (slotId: string, file: File) => void;
  onDropFiles: (files: FileList) => void;
}

interface SnapGuideLine {
  pos: number;
  kind: 'center' | 'edge';
}

interface LiveGeom {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

/** Live preview component for iPad handwriting with real-time white-bg removal & tinting */
const HandwritingPreview: React.FC<{ el: HandwritingElement }> = ({ el }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!el.src || !canvasRef.current) return;
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active || !canvasRef.current) return;
      const processed = getProcessedHandwritingCanvas(img, el);
      const canvas = canvasRef.current;
      canvas.width = processed.width;
      canvas.height = processed.height;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(processed, 0, 0);
    };
    img.src = el.src;
    return () => {
      active = false;
    };
  }, [el.src, el.removeWhiteBg, el.whiteThreshold, el.tintColor]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-contain pointer-events-none"
      style={{
        mixBlendMode: el.blendMode,
      }}
    />
  );
};

/** Auto-expands text element height/width so text is NEVER clipped by a smaller box */
const AutoFitTextBox: React.FC<{
  el: TextElement;
  scaleFactor: number;
  stageSize: { w: number; h: number };
  isEditing: boolean;
  onFinishEdit: () => void;
  onUpdateContent: (content: string) => void;
  onAutoResize: (patch: Partial<PageElement>) => void;
}> = ({
  el,
  scaleFactor,
  stageSize,
  isEditing,
  onFinishEdit,
  onUpdateContent,
  onAutoResize,
}) => {
  const measureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = measureRef.current;
    if (!node || stageSize.h <= 0 || stageSize.w <= 0) return;

    const padPx = 8 * scaleFactor;
    if (el.writingMode === 'horizontal') {
      const neededH = node.scrollHeight + padPx;
      const neededHPct = Math.min(96, Math.ceil(((neededH / stageSize.h) * 100) * 10) / 10);
      if (neededHPct > el.h + 0.6) {
        onAutoResize({ h: neededHPct });
      }
    } else {
      const neededW = node.scrollWidth + padPx;
      const neededWPct = Math.min(96, Math.ceil(((neededW / stageSize.w) * 100) * 10) / 10);
      if (neededWPct > el.w + 0.6) {
        onAutoResize({ w: neededWPct });
      }
    }
  }, [
    el.content,
    el.fontSize,
    el.fontFamily,
    el.fontWeight,
    el.lineHeight,
    el.letterSpacing,
    el.writingMode,
    el.w,
    el.h,
    scaleFactor,
    stageSize.w,
    stageSize.h,
    onAutoResize,
  ]);

  const textStyle: React.CSSProperties = {
    fontFamily: el.fontFamily,
    fontSize: `${el.fontSize * scaleFactor}px`,
    fontWeight: el.fontWeight,
    fontStyle: el.fontStyle,
    color: el.color,
    textAlign: el.textAlign,
    lineHeight: el.lineHeight,
    letterSpacing: `${el.letterSpacing}em`,
    textTransform: el.uppercase ? 'uppercase' : 'none',
    writingMode: el.writingMode === 'vertical' ? 'vertical-rl' : 'horizontal-tb',
  };

  return (
    <div
      className="w-full min-h-full relative"
      style={{
        backgroundColor:
          el.backgroundColor === 'transparent' ? 'transparent' : el.backgroundColor,
        borderRadius: `${4 * scaleFactor}px`,
        padding: `${4 * scaleFactor}px`,
      }}
    >
      {/* Hidden mirror for accurate height/width measurement even during textarea editing */}
      <div
        ref={measureRef}
        aria-hidden
        className="invisible pointer-events-none absolute inset-x-0 top-0 whitespace-pre-wrap break-words"
        style={{ ...textStyle, padding: `${4 * scaleFactor}px` }}
      >
        {(el.content || ' ') + '\n'}
      </div>

      {isEditing ? (
        <textarea
          autoFocus
          value={el.content}
          onChange={(e) => onUpdateContent(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          onBlur={onFinishEdit}
          className="w-full h-full min-h-full resize-none bg-transparent outline-none overflow-hidden"
          style={textStyle}
        />
      ) : (
        <div
          className="w-full min-h-full whitespace-pre-wrap break-words pointer-events-none"
          style={textStyle}
        >
          {el.content}
        </div>
      )}
    </div>
  );
};

function getPhotoFilterCss(filter: PhotoElement['filter']): string {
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

export const PageCanvasEditor: React.FC<PageCanvasEditorProps> = ({
  page,
  pageNumber,
  aspectRatio,
  selectedId,
  onSelect,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onUploadPhotoForSlot,
  onDropFiles,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slotFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotIdRef = useRef<string | null>(null);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 480, h: 640 });
  const [liveGeom, setLiveGeom] = useState<LiveGeom | null>(null);
  const [snapGuides, setSnapGuides] = useState<{
    x: SnapGuideLine | null;
    y: SnapGuideLine | null;
  }>({
    x: null,
    y: null,
  });
  const [isDragOver, setIsDragOver] = useState(false);

  const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const scaleFactor = stageSize.w / dims.width;

  // Compute exact pixel-locked width & height from available container space so paper aspect ratio NEVER distorts
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const update = () => {
      const style = window.getComputedStyle(wrapper);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const availW = Math.max(120, wrapper.clientWidth - padX);
      const availH = Math.max(120, wrapper.clientHeight - padY);
      const ratio = dims.width / dims.height;

      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      setStageSize({ w: Math.round(w), h: Math.round(h) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [dims.width, dims.height]);

  // Exit inline text editing when selection changes
  useEffect(() => {
    if (editingTextId && editingTextId !== selectedId) {
      setEditingTextId(null);
    }
  }, [selectedId, editingTextId]);

  /** Silky-smooth 60/120fps drag: updates local rAF liveGeom during move, commits once on pointerup */
  const startDrag = (e: React.PointerEvent, el: PageElement) => {
    if (editingTextId === el.id) return;
    e.stopPropagation();
    onSelect(el.id);
    if (el.locked) return;

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;

    const otherElements = page.elements.filter((other) => other.id !== el.id);
    let latest: LiveGeom = {
      id: el.id,
      x: el.x,
      y: el.y,
      w: el.w,
      h: el.h,
      rotation: el.rotation,
    };
    let latestGuides: { x: SnapGuideLine | null; y: SnapGuideLine | null } = { x: null, y: null };
    let prevSnapKey = '';
    let rafId = 0;
    let moved = false;

    const flush = () => {
      rafId = 0;
      setLiveGeom({ ...latest });
      setSnapGuides(latestGuides);
    };

    const onMove = (ev: PointerEvent) => {
      const dxPx = ev.clientX - startX;
      const dyPx = ev.clientY - startY;
      if (!moved && Math.abs(dxPx) < 2 && Math.abs(dyPx) < 2) return;
      moved = true;

      let nextX = origX + (dxPx / rect.width) * 100;
      let nextY = origY + (dyPx / rect.height) * 100;

      // Smart Keynote / PPT alignment snapping (page center axes, margins, and sibling elements)
      const snapThreshold = 1.4;
      let bestDx = snapThreshold + 1;
      let guideX: SnapGuideLine | null = null;
      let snappedX = nextX;

      const xTargets: { pos: number; kind: 'center' | 'edge' }[] = [
        { pos: 50, kind: 'center' },
        { pos: 8, kind: 'edge' },
        { pos: 92, kind: 'edge' },
      ];
      for (const o of otherElements) {
        xTargets.push({ pos: o.x, kind: 'edge' });
        xTargets.push({ pos: o.x + o.w / 2, kind: 'center' });
        xTargets.push({ pos: o.x + o.w, kind: 'edge' });
      }

      const dragXAnchors = [
        { val: nextX, offset: 0 },
        { val: nextX + el.w / 2, offset: -el.w / 2 },
        { val: nextX + el.w, offset: -el.w },
      ];

      for (const anchor of dragXAnchors) {
        for (const t of xTargets) {
          const dist = Math.abs(anchor.val - t.pos);
          if (dist < snapThreshold && dist < bestDx) {
            bestDx = dist;
            snappedX = t.pos + anchor.offset;
            guideX = { pos: t.pos, kind: t.kind };
          }
        }
      }
      nextX = snappedX;

      let bestDy = snapThreshold + 1;
      let guideY: SnapGuideLine | null = null;
      let snappedY = nextY;

      const yTargets: { pos: number; kind: 'center' | 'edge' }[] = [
        { pos: 50, kind: 'center' },
        { pos: 8, kind: 'edge' },
        { pos: 92, kind: 'edge' },
      ];
      for (const o of otherElements) {
        yTargets.push({ pos: o.y, kind: 'edge' });
        yTargets.push({ pos: o.y + o.h / 2, kind: 'center' });
        yTargets.push({ pos: o.y + o.h, kind: 'edge' });
      }

      const dragYAnchors = [
        { val: nextY, offset: 0 },
        { val: nextY + el.h / 2, offset: -el.h / 2 },
        { val: nextY + el.h, offset: -el.h },
      ];

      for (const anchor of dragYAnchors) {
        for (const t of yTargets) {
          const dist = Math.abs(anchor.val - t.pos);
          if (dist < snapThreshold && dist < bestDy) {
            bestDy = dist;
            snappedY = t.pos + anchor.offset;
            guideY = { pos: t.pos, kind: t.kind };
          }
        }
      }
      nextY = snappedY;

      latest = {
        ...latest,
        x: Math.round(nextX * 100) / 100,
        y: Math.round(nextY * 100) / 100,
      };
      latestGuides = { x: guideX, y: guideY };
      const snapKey = `${guideX?.pos ?? ''}|${guideY?.pos ?? ''}`;
      if (snapKey !== prevSnapKey) {
        if (guideX || guideY) haptic('tick');
        prevSnapKey = snapKey;
      }

      if (!rafId) rafId = requestAnimationFrame(flush);
    };

    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setSnapGuides({ x: null, y: null });
      setLiveGeom(null);
      if (moved) {
        onUpdateElement(el.id, { x: latest.x, y: latest.y });
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  /** Silky-smooth 60/120fps edge-midpoint resize (ONLY n/s/e/w middle handles) */
  const startResize = (
    e: React.PointerEvent,
    el: PageElement,
    handle: 'n' | 's' | 'e' | 'w'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const { x: origX, y: origY, w: origW, h: origH } = el;
    const minSize = 6;

    let latest: LiveGeom = {
      id: el.id,
      x: origX,
      y: origY,
      w: origW,
      h: origH,
      rotation: el.rotation,
    };
    let rafId = 0;
    let changed = false;

    const flush = () => {
      rafId = 0;
      setLiveGeom({ ...latest });
    };

    const onMove = (ev: PointerEvent) => {
      changed = true;
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;

      let x = origX;
      let y = origY;
      let w = origW;
      let h = origH;

      if (handle === 'e') {
        w = Math.max(minSize, origW + dx);
      } else if (handle === 's') {
        h = Math.max(minSize, origH + dy);
      } else if (handle === 'w') {
        const nextW = Math.max(minSize, origW - dx);
        x = origX + (origW - nextW);
        w = nextW;
      } else if (handle === 'n') {
        const nextH = Math.max(minSize, origH - dy);
        y = origY + (origH - nextH);
        h = nextH;
      }

      latest = {
        ...latest,
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        w: Math.round(w * 100) / 100,
        h: Math.round(h * 100) / 100,
      };
      if (!rafId) rafId = requestAnimationFrame(flush);
    };

    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setLiveGeom(null);
      if (changed) {
        onUpdateElement(el.id, {
          x: latest.x,
          y: latest.y,
          w: latest.w,
          h: latest.h,
        });
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  /** Silky-smooth rAF rotation */
  const startRotate = (e: React.PointerEvent, el: PageElement) => {
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const cx = rect.left + ((el.x + el.w / 2) / 100) * rect.width;
    const cy = rect.top + ((el.y + el.h / 2) / 100) * rect.height;

    let latest: LiveGeom = {
      id: el.id,
      x: el.x,
      y: el.y,
      w: el.w,
      h: el.h,
      rotation: el.rotation,
    };
    let rafId = 0;
    let changed = false;
    let lastSnappedRot: number | null = null;

    const flush = () => {
      rafId = 0;
      setLiveGeom({ ...latest });
    };

    const onMove = (ev: PointerEvent) => {
      changed = true;
      const angle = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
      let snapped = Math.round(angle);
      let isCardinal = false;
      if (Math.abs(snapped) <= 3) {
        snapped = 0;
        isCardinal = true;
      } else if (Math.abs(snapped - 90) <= 3) {
        snapped = 90;
        isCardinal = true;
      } else if (Math.abs(snapped + 90) <= 3) {
        snapped = -90;
        isCardinal = true;
      }
      if (isCardinal && lastSnappedRot !== snapped) {
        haptic('tick');
        lastSnappedRot = snapped;
      } else if (!isCardinal) {
        lastSnappedRot = null;
      }
      latest = { ...latest, rotation: snapped };
      if (!rafId) rafId = requestAnimationFrame(flush);
    };

    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setLiveGeom(null);
      if (changed) {
        onUpdateElement(el.id, { rotation: latest.rotation });
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const sortedElements = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
  const darkBg = isColorDark(page.backgroundColor);

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-full flex items-center justify-center p-2.5 sm:p-5 md:p-9 overflow-hidden select-none"
      onPointerDown={() => {
        onSelect(null);
        setEditingTextId(null);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden input for clicking empty photo placeholders */}
      <input
        ref={slotFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && pendingSlotIdRef.current) {
            onUploadPhotoForSlot(pendingSlotIdRef.current, file);
          }
          e.target.value = '';
        }}
      />

      {/* Physical Paper Page Container — mathematically locked aspect ratio across Desktop & Mobile */}
      <div
        ref={stageRef}
        className={`relative shrink-0 transition-shadow duration-300 ${
          isDragOver ? 'ring-4 ring-[#0071E3]/40' : ''
        }`}
        style={{
          width: `${stageSize.w}px`,
          height: `${stageSize.h}px`,
          backgroundColor: page.backgroundColor,
          boxShadow:
            '0 24px 64px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.06), inset 0 0 0 1px rgba(0,0,0,0.04)',
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelect(null);
          setEditingTextId(null);
        }}
      >
        {/* Optional Cover Background Photo + Blur + Overlay Mask */}
        {page.coverBgImage && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
            <img
              src={page.coverBgImage}
              alt=""
              className="w-full h-full object-cover"
              style={{
                filter: page.coverBgBlur
                  ? `blur(${Math.round(page.coverBgBlur * scaleFactor * 10) / 10}px)`
                  : 'none',
                transform: page.coverBgBlur ? 'scale(1.12)' : 'none',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: page.coverBgOverlayColor || '#000000',
                opacity: page.coverBgOverlayOpacity ?? 0.3,
              }}
            />
          </div>
        )}

        {/* Subtle tactile paper grain */}
        {page.paperTexture && (
          <div
            className="pointer-events-none absolute inset-0 paper-grain-overlay z-30"
            style={{ opacity: page.paperGrainIntensity * 0.85 }}
          />
        )}

        {/* Smart Alignment Guides (Keynote / PPT style — only shown while dragging near axes) */}
        {snapGuides.x !== null && (
          <div
            className="pointer-events-none absolute inset-y-0 z-40"
            style={{
              left: `${snapGuides.x.pos}%`,
              borderLeft:
                snapGuides.x.kind === 'center'
                  ? '1.5px dashed #0071E3'
                  : '1px dashed rgba(0, 113, 227, 0.72)',
              boxShadow:
                snapGuides.x.kind === 'center'
                  ? '0 0 6px rgba(0, 113, 227, 0.35)'
                  : 'none',
            }}
          />
        )}
        {snapGuides.y !== null && (
          <div
            className="pointer-events-none absolute inset-x-0 z-40"
            style={{
              top: `${snapGuides.y.pos}%`,
              borderTop:
                snapGuides.y.kind === 'center'
                  ? '1.5px dashed #0071E3'
                  : '1px dashed rgba(0, 113, 227, 0.72)',
              boxShadow:
                snapGuides.y.kind === 'center'
                  ? '0 0 6px rgba(0, 113, 227, 0.35)'
                  : 'none',
            }}
          />
        )}
        {snapGuides.x?.kind === 'center' && snapGuides.y?.kind === 'center' && (
          <div
            className="pointer-events-none absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0071E3] ring-2 ring-white shadow-sm z-40"
            style={{ left: `${snapGuides.x.pos}%`, top: `${snapGuides.y.pos}%` }}
          />
        )}

        {/* Render Page Elements */}
        {sortedElements.map((el) => {
          const isSelected = el.id === selectedId;
          const isEditing = el.id === editingTextId;
          const activeGeom = liveGeom && liveGeom.id === el.id ? liveGeom : el;

          return (
            <div
              key={el.id}
              onPointerDown={(e) => startDrag(e, el)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (el.type === 'text') {
                  onSelect(el.id);
                  setEditingTextId(el.id);
                } else if (el.type === 'photo') {
                  pendingSlotIdRef.current = el.id;
                  slotFileInputRef.current?.click();
                }
              }}
              className={`absolute group touch-none ${
                el.locked ? 'cursor-default' : isEditing ? 'cursor-text' : 'cursor-move'
              }`}
              style={{
                left: `${activeGeom.x}%`,
                top: `${activeGeom.y}%`,
                width: `${activeGeom.w}%`,
                height: `${activeGeom.h}%`,
                transform: `rotate(${activeGeom.rotation}deg)`,
                zIndex: isSelected ? Math.max(el.zIndex, 35) : el.zIndex,
                opacity: el.opacity,
                willChange: liveGeom?.id === el.id ? 'left, top, width, height, transform' : 'auto',
              }}
            >
              {/* PHOTO ELEMENT */}
              {el.type === 'photo' && (
                <div
                  className="w-full h-full relative overflow-hidden"
                  style={{
                    padding:
                      el.frame === 'polaroid'
                        ? `${Math.round(12 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px ${Math.round(38 * scaleFactor)}px`
                        : 0,
                    backgroundColor: el.frame === 'polaroid' ? '#FFFFFF' : 'transparent',
                    boxShadow:
                      el.frame === 'shadow' || el.frame === 'polaroid'
                        ? '0 10px 28px rgba(0,0,0,0.16)'
                        : 'none',
                    borderRadius:
                      el.frame === 'rounded'
                        ? `${18 * scaleFactor}px`
                        : `${el.borderRadius * scaleFactor}px`,
                    border:
                      el.frame === 'thin-border'
                        ? '1px solid rgba(29,29,31,0.22)'
                        : 'none',
                  }}
                >
                  {el.src ? (
                    <img
                      src={el.src}
                      alt=""
                      draggable={false}
                      className="w-full h-full pointer-events-none select-none"
                      style={{
                        objectFit: el.fit,
                        filter: getPhotoFilterCss(el.filter),
                        borderRadius:
                          el.frame === 'rounded'
                            ? `${18 * scaleFactor}px`
                            : `${el.borderRadius * scaleFactor}px`,
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        pendingSlotIdRef.current = el.id;
                        slotFileInputRef.current?.click();
                      }}
                      className={`group/slot relative w-full h-full flex items-center justify-center transition ${
                        darkBg
                          ? 'bg-white/[0.035] hover:bg-white/[0.06] border border-white/[0.16]'
                          : 'bg-black/[0.028] hover:bg-black/[0.048] border border-black/[0.14]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none absolute top-3 left-3 w-3.5 h-3.5 border-t border-l ${
                          darkBg ? 'border-white/35' : 'border-black/30'
                        }`}
                      />
                      <span
                        className={`pointer-events-none absolute top-3 right-3 w-3.5 h-3.5 border-t border-r ${
                          darkBg ? 'border-white/35' : 'border-black/30'
                        }`}
                      />
                      <span
                        className={`pointer-events-none absolute bottom-3 left-3 w-3.5 h-3.5 border-b border-l ${
                          darkBg ? 'border-white/35' : 'border-black/30'
                        }`}
                      />
                      <span
                        className={`pointer-events-none absolute bottom-3 right-3 w-3.5 h-3.5 border-b border-r ${
                          darkBg ? 'border-white/35' : 'border-black/30'
                        }`}
                      />

                      <div
                        className={`flex flex-col items-center gap-1.5 transition-opacity ${
                          darkBg
                            ? 'text-white/40 group-hover/slot:text-white/75'
                            : 'text-black/30 group-hover/slot:text-black/65'
                        }`}
                      >
                        <ImagePlus className="w-5 h-5 stroke-[1.3]" />
                      </div>
                    </button>
                  )}
                </div>
              )}

              {/* TEXT ELEMENT (auto-fits text height/width, never clipped) */}
              {el.type === 'text' && (
                <AutoFitTextBox
                  el={el}
                  scaleFactor={scaleFactor}
                  stageSize={stageSize}
                  isEditing={isEditing}
                  onFinishEdit={() => setEditingTextId(null)}
                  onUpdateContent={(content) => onUpdateElement(el.id, { content })}
                  onAutoResize={(patch) => onUpdateElement(el.id, patch)}
                />
              )}

              {/* IPAD HANDWRITING ELEMENT */}
              {el.type === 'handwriting' && (
                <div className="w-full h-full flex items-center justify-center">
                  <HandwritingPreview el={el} />
                </div>
              )}

              {/* Hover outline */}
              {!isSelected && (
                <div className="pointer-events-none absolute inset-0 border border-transparent group-hover:border-[#0071E3]/45 transition-colors" />
              )}

              {/* Selection Ring + Floating Quick-Action Pill + ONLY 4 Edge-Midpoint Resize Handles */}
              {isSelected && !isEditing && (
                <>
                  <div className="pointer-events-none absolute inset-0 ring-1.5 ring-[#0071E3]" />

                  {/* Floating Quick-Action Pill — auto-flips below when element is near top edge */}
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`absolute left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 px-2 py-1 rounded-full bg-white/95 backdrop-blur-xl border border-black/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.16)] whitespace-nowrap ${
                      activeGeom.y < 14 ? '-bottom-12' : '-top-12'
                    }`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => startRotate(e, el)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#1D1D1F] hover:bg-black/[0.06] active:scale-95 transition cursor-grab touch-none"
                      title="拖动旋转"
                    >
                      <RotateCw className="w-4 h-4 stroke-[2.15]" />
                    </button>

                    {onDuplicateElement && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          haptic('light');
                          onDuplicateElement(el.id);
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#1D1D1F] hover:bg-black/[0.06] active:scale-95 transition"
                        title="复制"
                      >
                        <Copy className="w-4 h-4 stroke-[2.15]" />
                      </button>
                    )}

                    {onDeleteElement && (
                      <>
                        <div className="w-px h-4 bg-black/10 mx-0.5" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            haptic('medium');
                            onDeleteElement(el.id);
                          }}
                          className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#FF3B30]/12 hover:bg-[#FF3B30] text-[#FF3B30] hover:text-white text-[13px] font-semibold active:scale-95 transition"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4 stroke-[2.15] shrink-0" />
                          <span>删除</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* ONLY 4 Edge-Midpoint Resize Handles (everywhere else drags the whole box smoothly) */}
                  {(['n', 's', 'e', 'w'] as const).map((h) => {
                    const isHorizontal = h === 'n' || h === 's';
                    const posClass =
                      h === 'n'
                        ? '-top-3 left-1/2 -translate-x-1/2 w-12 h-6 cursor-ns-resize'
                        : h === 's'
                          ? '-bottom-3 left-1/2 -translate-x-1/2 w-12 h-6 cursor-ns-resize'
                          : h === 'e'
                            ? 'top-1/2 -right-3 -translate-y-1/2 w-6 h-12 cursor-ew-resize'
                            : 'top-1/2 -left-3 -translate-y-1/2 w-6 h-12 cursor-ew-resize';
                    return (
                      <div
                        key={h}
                        onPointerDown={(e) => startResize(e, el, h)}
                        className={`absolute flex items-center justify-center touch-none ${posClass}`}
                      >
                        <span
                          className={`rounded-full bg-white border-2 border-[#0071E3] shadow-sm ${
                            isHorizontal ? 'w-7 h-2.5' : 'w-2.5 h-7'
                          }`}
                        />
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          );
        })}

        {/* Page Number Footer */}
        {page.pageNumberVisible && page.kind !== 'cover' && (
          <div
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-medium tracking-widest z-30"
            style={{
              fontSize: `${12 * scaleFactor}px`,
              color: darkBg ? 'rgba(255,255,255,0.45)' : 'rgba(29,29,31,0.42)',
            }}
          >
            {String(pageNumber).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* Subtle drop overlay hint */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-4 rounded-3xl border-2 border-dashed border-[#0071E3] bg-[#0071E3]/5 flex items-center justify-center z-50">
          <div className="px-5 py-2.5 rounded-full bg-white/95 shadow-lg text-sm font-medium text-[#0071E3]">
            松开即可将照片添加到当前页面
          </div>
        </div>
      )}
    </div>
  );
};
