import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, ImagePlus, PenTool, Plus, SlidersHorizontal, Trash2, Type } from 'lucide-react';
import {
  CoverPalette,
  HandwritingElement,
  Magazine,
  MagazinePage,
  PageElement,
  PhotoElement,
  TextElement,
} from './types/magazine';
import {
  FONT_OPTIONS,
  PAPER_STYLES,
  PRESET_LAYOUTS,
  createBackCoverPage,
  createBlankBodyPage,
  createCoverPage,
  createDefaultMagazine,
  uid,
} from './constants/editorial';
import { deleteMagazine, loadMagazines, saveMagazine } from './utils/storage';
import { isColorDark } from './utils/pageRenderer';
import { readAndOptimizeImage } from './utils/imageUpload';
import { ThreeMagazineViewer } from './components/ThreeMagazineViewer';
import { PageCanvasEditor } from './components/PageCanvasEditor';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal, NewMagazineConfig, NewMagazineModal } from './components/Modals';
import { BookshelfView } from './components/BookshelfView';
import { TopNavBar } from './components/TopNavBar';
import { DeviceMode, DeviceModeToggle } from './components/DeviceModeToggle';
import { haptic } from './utils/haptics';

type ViewMode = 'reader3d' | 'editor';

function detectInitialDeviceMode(): DeviceMode {
  if (typeof window === 'undefined') return 'desktop';
  const isTouchUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return window.innerWidth < 820 || isTouchUA ? 'mobile' : 'desktop';
}

export function App() {
  const [magazines, setMagazines] = useState<Magazine[]>([]);
  const [activeMagId, setActiveMagId] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('reader3d');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(detectInitialDeviceMode);
  const [manualDeviceOverride, setManualDeviceOverride] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Page bubble long-press reorder & quick-delete state
  const [pageMenuIdx, setPageMenuIdx] = useState<number | null>(null);
  const [draggingPageIdx, setDraggingPageIdx] = useState<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);
  const pageStripRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const draggingPageIdxRef = useRef<number | null>(null);
  const desktopDragFromRef = useRef<number | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const handwritingInputRef = useRef<HTMLInputElement | null>(null);

  // Auto-adapt device mode on viewport resize unless user manually toggled it
  useEffect(() => {
    const onResize = () => {
      if (manualDeviceOverride) return;
      setDeviceMode(window.innerWidth < 820 ? 'mobile' : 'desktop');
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [manualDeviceOverride]);

  const handleManualDeviceChange = (mode: DeviceMode) => {
    setManualDeviceOverride(true);
    setDeviceMode(mode);
    if (mode === 'desktop') setMobileInspectorOpen(false);
  };

  // Load saved magazines from IndexedDB on startup
  useEffect(() => {
    (async () => {
      const saved = await loadMagazines();
      if (saved.length > 0) {
        setMagazines(saved);
        setActiveMagId(saved[0].id);
      } else {
        const demo = createDefaultMagazine();
        await saveMagazine(demo);
        setMagazines([demo]);
        setActiveMagId(demo.id);
      }
    })();
  }, []);

  const activeMagazine = magazines.find((m) => m.id === activeMagId) || magazines[0] || null;

  // Persist active magazine changes with light debounce
  const saveTimerRef = useRef<number | null>(null);
  const updateActiveMagazine = useCallback(
    (updater: (mag: Magazine) => Magazine) => {
      setMagazines((prev) =>
        prev.map((m) => {
          if (m.id !== activeMagId) return m;
          const next = { ...updater(m), updatedAt: Date.now() };
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => {
            saveMagazine(next);
          }, 350);
          return next;
        })
      );
    },
    [activeMagId]
  );

  // Keyboard delete for selected element in editor mode
  useEffect(() => {
    if (viewMode !== 'editor' || !selectedElementId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!activeMagazine) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F5F5F7] text-[#86868B] text-sm">
        正在打开摄影杂志工作室...
      </div>
    );
  }

  const safePageIndex = Math.min(currentPageIndex, activeMagazine.pages.length - 1);
  const currentPage = activeMagazine.pages[safePageIndex];
  const selectedElement =
    currentPage?.elements.find((e) => e.id === selectedElementId) || null;

  const updateCurrentPage = (updater: (page: MagazinePage) => MagazinePage) => {
    updateActiveMagazine((mag) => {
      const updatedPages = mag.pages.map((p, idx) => (idx === safePageIndex ? updater(p) : p));
      // Keep Front Cover & Back Cover background styling strictly synchronized
      const edited = updatedPages[safePageIndex];
      if (edited?.kind === 'cover' || edited?.kind === 'back-cover') {
        const syncedStyle = {
          backgroundColor: edited.backgroundColor,
          coverBgImage: edited.coverBgImage,
          coverBgBlur: edited.coverBgBlur,
          coverBgOverlayColor: edited.coverBgOverlayColor,
          coverBgOverlayOpacity: edited.coverBgOverlayOpacity,
          paperTexture: edited.paperTexture,
          paperGrainIntensity: edited.paperGrainIntensity,
        };
        return {
          ...mag,
          pages: updatedPages.map((p) =>
            p.kind === 'cover' || p.kind === 'back-cover' ? { ...p, ...syncedStyle } : p
          ),
        };
      }
      return { ...mag, pages: updatedPages };
    });
  };

  const handleUpdateElement = (id: string, patch: Partial<PageElement>) => {
    updateCurrentPage((page) => ({
      ...page,
      elements: page.elements.map((el) =>
        el.id === id ? ({ ...el, ...patch } as PageElement) : el
      ),
    }));
  };

  const handleDeleteElement = (id: string) => {
    updateCurrentPage((page) => ({
      ...page,
      elements: page.elements.filter((el) => el.id !== id),
    }));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const handleDuplicateElement = (id: string) => {
    const target = currentPage.elements.find((e) => e.id === id);
    if (!target) return;
    const maxZ = Math.max(0, ...currentPage.elements.map((e) => e.zIndex));
    const clone: PageElement = {
      ...target,
      id: uid(target.type),
      x: Math.min(85, target.x + 3),
      y: Math.min(85, target.y + 3),
      zIndex: maxZ + 1,
    };
    updateCurrentPage((page) => ({
      ...page,
      elements: [...page.elements, clone],
    }));
    setSelectedElementId(clone.id);
  };

  const handleReorderElement = (id: string, direction: 'up' | 'down') => {
    updateCurrentPage((page) => {
      const sorted = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((e) => e.id === id);
      if (idx < 0) return page;
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return page;
      const temp = sorted[idx];
      sorted[idx] = sorted[swapIdx];
      sorted[swapIdx] = temp;
      return {
        ...page,
        elements: sorted.map((el, i) => ({ ...el, zIndex: i + 1 })),
      };
    });
  };

  const handleAddText = () => {
    const maxZ = Math.max(0, ...currentPage.elements.map((e) => e.zIndex));
    const dark = isColorDark(currentPage.backgroundColor);
    const newText: TextElement = {
      id: uid('text'),
      type: 'text',
      x: 18,
      y: 42,
      w: 64,
      h: 14,
      rotation: 0,
      zIndex: maxZ + 1,
      opacity: 1,
      content: '双击此处输入文字\n支持宋体、手写体与竖排',
      fontFamily: FONT_OPTIONS[0].family,
      fontSize: 28,
      fontWeight: 400,
      fontStyle: 'normal',
      color: dark ? '#F5F5F7' : '#1D1D1F',
      backgroundColor: 'transparent',
      textAlign: 'center',
      lineHeight: 1.6,
      letterSpacing: 0.05,
      writingMode: 'horizontal',
    };
    updateCurrentPage((p) => ({ ...p, elements: [...p.elements, newText] }));
    setSelectedElementId(newText.id);
  };

  const handleAddPhotoFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    // Enforce at most 1 formal showcase photo per page: fill/replace existing photo slot if present
    const file = Array.from(files).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    const src = await readAndOptimizeImage(file, { maxDim: 2048, quality: 0.9 });

    const existingPhoto = currentPage.elements.find((e): e is PhotoElement => e.type === 'photo');
    if (existingPhoto) {
      handleUpdateElement(existingPhoto.id, { src } as Partial<PageElement>);
      setSelectedElementId(existingPhoto.id);
      return;
    }

    const maxZ = Math.max(0, ...currentPage.elements.map((e) => e.zIndex));
    const added: PhotoElement = {
      id: uid('photo'),
      type: 'photo',
      x: 11,
      y: 10,
      w: 78,
      h: 64,
      rotation: 0,
      zIndex: maxZ + 1,
      opacity: 1,
      src,
      fit: 'cover',
      frame: 'none',
      borderRadius: 0,
      filter: 'none',
    };
    updateCurrentPage((p) => ({ ...p, elements: [...p.elements, added] }));
    setSelectedElementId(added.id);
  };

  const handleAddHandwritingFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const src = await readAndOptimizeImage(file, { maxDim: 1600, preserveAlpha: true });

    // At most 1 handwriting image alongside 1 showcase photo (max 2 images per page)
    const existingHw = currentPage.elements.find(
      (e): e is HandwritingElement => e.type === 'handwriting'
    );
    if (existingHw) {
      handleUpdateElement(existingHw.id, { src } as Partial<PageElement>);
      setSelectedElementId(existingHw.id);
      return;
    }

    const maxZ = Math.max(0, ...currentPage.elements.map((e) => e.zIndex));
    const el: HandwritingElement = {
      id: uid('hw'),
      type: 'handwriting',
      x: 16,
      y: 55,
      w: 62,
      h: 28,
      rotation: 0,
      zIndex: maxZ + 1,
      opacity: 1,
      src,
      blendMode: 'normal',
      removeWhiteBg: true,
      whiteThreshold: 225,
      tintColor: '',
    };
    updateCurrentPage((p) => ({ ...p, elements: [...p.elements, el] }));
    setSelectedElementId(el.id);
  };

  const handleReplaceElementImage = async (id: string, file: File) => {
    const target = currentPage.elements.find((e) => e.id === id);
    const isHandwriting = target?.type === 'handwriting';
    const src = await readAndOptimizeImage(file, {
      maxDim: isHandwriting ? 1600 : 2048,
      preserveAlpha: isHandwriting,
      quality: 0.9,
    });
    handleUpdateElement(id, { src } as Partial<PageElement>);
  };

  const handleUploadCoverBgImage = async (file: File) => {
    const src = await readAndOptimizeImage(file, { maxDim: 2048, quality: 0.9 });
    updateCurrentPage((page) => ({
      ...page,
      coverBgImage: src,
      coverBgBlur: page.coverBgBlur ?? 0,
      coverBgOverlayColor: page.coverBgOverlayColor ?? '#000000',
      coverBgOverlayOpacity: page.coverBgOverlayOpacity ?? 0.28,
    }));
  };

  const handleApplyBodyTheme = (bg: string, ink: string, applyAll = false) => {
    if (applyAll) {
      updateActiveMagazine((mag) => ({
        ...mag,
        pages: mag.pages.map((p) => {
          if (p.kind === 'cover') return p;
          return {
            ...p,
            backgroundColor: bg,
            elements: p.elements.map((el) =>
              el.type === 'text' ? { ...el, color: ink } : el
            ),
          };
        }),
      }));
      return;
    }

    updateCurrentPage((page) => ({
      ...page,
      backgroundColor: bg,
      elements: page.elements.map((el) =>
        el.type === 'text' ? { ...el, color: ink } : el
      ),
    }));
  };

  const handleApplyPageTextColor = (color: string, applyAll = false) => {
    if (applyAll) {
      updateActiveMagazine((mag) => ({
        ...mag,
        pages: mag.pages.map((p) => {
          if (p.kind === 'cover') return p;
          return {
            ...p,
            elements: p.elements.map((el) =>
              el.type === 'text' ? { ...el, color } : el
            ),
          };
        }),
      }));
      return;
    }

    updateCurrentPage((page) => ({
      ...page,
      elements: page.elements.map((el) =>
        el.type === 'text' ? { ...el, color } : el
      ),
    }));
  };

  const handleApplyCoverPalette = (palette: CoverPalette) => {
    updateCurrentPage((page) => ({
      ...page,
      backgroundColor: palette.bg,
      elements: page.elements.map((el, idx) => {
        if (el.type !== 'text') return el;
        const color = idx === 1 ? palette.accent : palette.fg;
        return { ...el, color };
      }),
    }));
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PRESET_LAYOUTS.find((p) => p.id === presetId);
    if (!preset) return;
    const dark = isColorDark(currentPage.backgroundColor);
    const ink = dark ? '#F5F5F7' : '#1D1D1F';

    // Preserve any existing uploaded photos into the new preset's photo slots!
    const existingPhotos = currentPage.elements
      .filter((e): e is PhotoElement => e.type === 'photo' && Boolean(e.src))
      .map((e) => e.src);

    let photoCursor = 0;
    const newElements = preset.createElements(currentPage.backgroundColor, ink).map((el) => {
      if (el.type === 'photo' && photoCursor < existingPhotos.length) {
        return { ...el, src: existingPhotos[photoCursor++] };
      }
      return el;
    });

    updateCurrentPage((page) => ({
      ...page,
      presetId,
      elements: newElements,
    }));
    setSelectedElementId(null);
  };

  const handleAddPage = () => {
    const newPage = createBlankBodyPage(activeMagazine.paperStyle);
    // Always insert body pages before the back cover
    const lastIsBack =
      activeMagazine.pages[activeMagazine.pages.length - 1]?.kind === 'back-cover';
    const maxInsertIdx = lastIsBack ? activeMagazine.pages.length - 1 : activeMagazine.pages.length;
    const insertAt = Math.min(safePageIndex + 1, maxInsertIdx);

    updateActiveMagazine((mag) => {
      const nextPages = [...mag.pages];
      nextPages.splice(insertAt, 0, newPage);
      return { ...mag, pages: nextPages };
    });
    setCurrentPageIndex(insertAt);
    setSelectedElementId(null);
  };

  const handleDuplicatePage = (idx: number) => {
    const target = activeMagazine.pages[idx];
    if (!target || target.kind !== 'body') return;
    const copy: MagazinePage = {
      ...target,
      id: uid('page'),
      elements: target.elements.map((e) => ({ ...e, id: uid(e.type) })),
    };
    updateActiveMagazine((mag) => {
      const nextPages = [...mag.pages];
      nextPages.splice(idx + 1, 0, copy);
      return { ...mag, pages: nextPages };
    });
    setCurrentPageIndex(idx + 1);
    setSelectedElementId(null);
  };

  const handleDeletePage = (idx: number) => {
    const target = activeMagazine.pages[idx];
    if (!target || target.kind !== 'body') return;
    const bodyCount = activeMagazine.pages.filter((p) => p.kind === 'body').length;
    if (bodyCount <= 1) return;
    updateActiveMagazine((mag) => ({
      ...mag,
      pages: mag.pages.filter((_, i) => i !== idx),
    }));
    setCurrentPageIndex((prev) => {
      if (prev === idx) return Math.max(0, idx - 1);
      if (prev > idx) return prev - 1;
      return prev;
    });
    setSelectedElementId(null);
    setPageMenuIdx(null);
  };

  const handleMovePage = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const fromPage = activeMagazine.pages[fromIdx];
    const toPage = activeMagazine.pages[toIdx];
    // Cover and Back Cover are strictly locked and cannot be reordered
    if (!fromPage || !toPage || fromPage.kind !== 'body' || toPage.kind !== 'body') return;

    updateActiveMagazine((mag) => {
      const nextPages = [...mag.pages];
      const [moved] = nextPages.splice(fromIdx, 1);
      nextPages.splice(toIdx, 0, moved);
      return { ...mag, pages: nextPages };
    });
    setCurrentPageIndex(toIdx);
  };

  const handlePageBubblePointerDown = (e: React.PointerEvent, idx: number, kind: MagazinePage['kind']) => {
    if (kind !== 'body') return;
    const initialClientX = e.clientX;
    let anchorClientX = e.clientX;
    let activated = false;
    let rafId = 0;
    let pendingOffset = 0;

    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);

    longPressTimerRef.current = window.setTimeout(() => {
      activated = true;
      anchorClientX = initialClientX;
      haptic('medium');
      draggingPageIdxRef.current = idx;
      setDraggingPageIdx(idx);
      setDragOffsetX(0);
      setPageMenuIdx(idx);
      setCurrentPageIndex(idx);
      setSelectedElementId(null);
    }, 320);

    const flushOffset = () => {
      rafId = 0;
      setDragOffsetX(pendingOffset);
    };

    const onMove = (ev: PointerEvent) => {
      if (!activated) {
        // Cancel long-press if user starts normal horizontal scrolling before 320ms
        if (Math.abs(ev.clientX - initialClientX) > 10 && longPressTimerRef.current) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        return;
      }

      ev.preventDefault();
      const strip = pageStripRef.current;
      const curDragIdx = draggingPageIdxRef.current;
      if (!strip || curDragIdx === null) return;

      // Physically move the dragged bubble 1:1 with the finger
      pendingOffset = ev.clientX - anchorClientX;

      const bubbles = strip.querySelectorAll<HTMLElement>('[data-body-page-idx]');
      const currentNode = strip.querySelector<HTMLElement>(
        `[data-body-page-idx="${curDragIdx}"]`
      );
      const currentRect = currentNode?.getBoundingClientRect();

      for (const node of Array.from(bubbles)) {
        const targetIdx = parseInt(node.dataset.bodyPageIdx || '-1', 10);
        if (targetIdx < 0 || targetIdx === curDragIdx) continue;
        const rect = node.getBoundingClientRect();
        const midX = rect.left + rect.width / 2;

        const crossedRight = targetIdx > curDragIdx && ev.clientX > midX;
        const crossedLeft = targetIdx < curDragIdx && ev.clientX < midX;

        if (crossedRight || crossedLeft) {
          haptic('tick');
          // Shift anchor by the exact slot delta so the bubble stays glued under the finger with zero jump
          if (currentRect) {
            const slotDelta = rect.left - currentRect.left;
            anchorClientX += slotDelta;
            pendingOffset = ev.clientX - anchorClientX;
          }
          handleMovePage(curDragIdx, targetIdx);
          draggingPageIdxRef.current = targetIdx;
          setDraggingPageIdx(targetIdx);
          setPageMenuIdx(targetIdx);
          break;
        }
      }

      if (!rafId) rafId = requestAnimationFrame(flushOffset);
    };

    const onUp = () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (rafId) cancelAnimationFrame(rafId);
      draggingPageIdxRef.current = null;
      setDraggingPageIdx(null);
      setDragOffsetX(0);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const canDeleteCurrentPage =
    currentPage?.kind === 'body' &&
    activeMagazine.pages.filter((p) => p.kind === 'body').length > 1;

  const handleCreateMagazine = async (config: NewMagazineConfig) => {
    const paper = PAPER_STYLES[config.paperStyle];
    const cover = createCoverPage(
      config.title,
      config.subtitle,
      config.issue,
      config.palette,
      config.fontFamily
    );
    if (config.coverBgImage) {
      cover.coverBgImage = config.coverBgImage;
      cover.coverBgBlur = config.coverBgBlur ?? 0;
      cover.coverBgOverlayColor = config.coverBgOverlayColor ?? '#000000';
      cover.coverBgOverlayOpacity = config.coverBgOverlayOpacity ?? 0.28;
    }

    const p2 = createBlankBodyPage(config.paperStyle);
    p2.presetId = 'gallery-center';
    p2.elements = PRESET_LAYOUTS[0].createElements(paper.bg, paper.ink);

    const p3 = createBlankBodyPage(config.paperStyle);
    p3.presetId = 'split-left';
    p3.elements = PRESET_LAYOUTS[1].createElements(paper.bg, paper.ink);

    const backCover = createBackCoverPage(config.palette.bg);
    if (config.coverBgImage) {
      backCover.coverBgImage = config.coverBgImage;
      backCover.coverBgBlur = config.coverBgBlur ?? 0;
      backCover.coverBgOverlayColor = config.coverBgOverlayColor ?? '#000000';
      backCover.coverBgOverlayOpacity = config.coverBgOverlayOpacity ?? 0.28;
    }

    const now = Date.now();
    const newMag: Magazine = {
      id: uid('mag'),
      title: config.title,
      subtitle: config.subtitle,
      issue: config.issue,
      aspectRatio: config.aspectRatio,
      paperStyle: config.paperStyle,
      createdAt: now,
      updatedAt: now,
      pages: [cover, p2, p3, backCover],
    };

    await saveMagazine(newMag);
    setMagazines((prev) => [newMag, ...prev]);
    setActiveMagId(newMag.id);
    setCurrentPageIndex(0);
    setSelectedElementId(null);
    setViewMode('editor');
  };

  const handleDeleteMagazine = async (id: string) => {
    if (magazines.length <= 1) return;
    await deleteMagazine(id);
    const remaining = magazines.filter((m) => m.id !== id);
    setMagazines(remaining);
    if (activeMagId === id && remaining[0]) {
      setActiveMagId(remaining[0].id);
      setCurrentPageIndex(0);
    }
  };

  const isMobile = deviceMode === 'mobile';

  return (
    <div
      className={`w-full h-full flex items-center justify-center overflow-hidden transition-colors duration-500 ${
        isMobile ? 'bg-[#E5E5EA] sm:p-4' : 'bg-[#F5F5F7]'
      }`}
    >
      <div
        className={`relative w-full h-full flex flex-col bg-[#F5F5F7] text-[#1D1D1F] overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isMobile
            ? 'sm:max-w-[430px] sm:max-h-[880px] sm:rounded-[34px] sm:shadow-[0_28px_80px_rgba(0,0,0,0.16)] sm:ring-1 sm:ring-black/[0.08]'
            : ''
        }`}
      >
        {/* Hidden global file inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleAddPhotoFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={handwritingInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleAddHandwritingFile(e.target.files);
            e.target.value = '';
          }}
        />

        {/* ================= TOP APPLE-STYLE TACTILE NAV BAR ================= */}
        <TopNavBar
          magazineTitle={activeMagazine.title}
          coverColor={activeMagazine.pages[0]?.backgroundColor || '#111113'}
          viewMode={viewMode}
          deviceMode={deviceMode}
          onChangeMode={(m) => {
            haptic('tick');
            setViewMode(m);
          }}
          onOpenBookshelf={() => {
            haptic('light');
            setLibraryOpen(true);
          }}
          onOpenNewMagazine={() => {
            haptic('light');
            setNewModalOpen(true);
          }}
          onOpenExport={() => {
            haptic('light');
            setExportOpen(true);
          }}
          onClickAddPhoto={() => {
            haptic('tick');
            photoInputRef.current?.click();
          }}
          onClickAddText={() => {
            haptic('tick');
            handleAddText();
          }}
          onClickAddHandwriting={() => {
            haptic('tick');
            handwritingInputRef.current?.click();
          }}
        />

        {/* ================= MAIN WORKSPACE ================= */}
        <div
          className={`flex-1 flex min-h-0 overflow-hidden ${
            isMobile && viewMode === 'editor' ? 'flex-col' : 'flex-row'
          }`}
        >
          {viewMode === 'reader3d' ? (
            <ThreeMagazineViewer
              magazine={activeMagazine}
              deviceMode={deviceMode}
              initialPageIndex={safePageIndex}
              onActivePageChange={(idx) => setCurrentPageIndex(idx)}
              onEditPage={(idx) => {
                setCurrentPageIndex(idx);
                setSelectedElementId(null);
                setViewMode('editor');
              }}
            />
          ) : isMobile ? (
            /* ================= MOBILE STUDIO EDITOR LAYOUT ================= */
            <>
              {/* Horizontal Page Strip — long-press body bubbles to drag-reorder or delete */}
              <div className="relative shrink-0 bg-white border-b border-black/[0.06]">
                <div
                  ref={pageStripRef}
                  className="px-3.5 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
                >
                  {activeMagazine.pages.map((p, idx) => {
                    const active = idx === safePageIndex;
                    const isDragging = idx === draggingPageIdx;
                    const isMenuTarget = idx === pageMenuIdx;
                    const isBody = p.kind === 'body';

                    return (
                      <div
                        key={p.id}
                        className="relative flex items-center shrink-0"
                        style={{
                          zIndex: isDragging ? 30 : 1,
                        }}
                      >
                        <button
                          data-body-page-idx={isBody ? idx : undefined}
                          onPointerDown={(e) => handlePageBubblePointerDown(e, idx, p.kind)}
                          onClick={() => {
                            if (draggingPageIdx !== null) return;
                            haptic('tick');
                            setCurrentPageIndex(idx);
                            setSelectedElementId(null);
                            if (pageMenuIdx !== null && pageMenuIdx !== idx) {
                              setPageMenuIdx(null);
                            }
                          }}
                          style={{
                            transform: isDragging
                              ? `translate3d(${dragOffsetX}px, -4px, 0) scale(1.1)`
                              : 'translate3d(0, 0, 0) scale(1)',
                            transition: isDragging
                              ? 'box-shadow 0.2s ease, background-color 0.2s ease'
                              : 'transform 0.28s cubic-bezier(0.34, 1.45, 0.64, 1), background-color 0.2s ease',
                            willChange: isDragging ? 'transform' : 'auto',
                          }}
                          className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 select-none ${
                            isDragging
                              ? 'bg-[#0071E3] text-white shadow-[0_10px_24px_rgba(0,113,227,0.38)] touch-none cursor-grabbing'
                              : active
                                ? 'bg-[#1D1D1F] text-white shadow-xs'
                                : 'bg-black/[0.05] text-[#6E6E73] hover:text-[#1D1D1F]'
                          } ${isMenuTarget && !isDragging ? 'ring-2 ring-[#FF3B30]/50 ring-offset-1' : ''}`}
                        >
                          {p.kind === 'cover'
                            ? '封面'
                            : p.kind === 'back-cover'
                              ? '封底'
                              : `第 ${idx} 页`}
                        </button>
                      </div>
                    );
                  })}
                  <button
                    onClick={() => {
                      haptic('light');
                      setPageMenuIdx(null);
                      handleAddPage();
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-dashed border-black/25 text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0 hover:bg-black/[0.04] transition"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                    加页
                  </button>
                </div>

                {/* Long-Press Quick Page Action Bar (Reorder hint + Delete button) */}
                {pageMenuIdx !== null &&
                  activeMagazine.pages[pageMenuIdx]?.kind === 'body' && (
                    <div className="px-3.5 pb-2.5 flex items-center justify-between gap-2 animate-[modalPopIn_0.2s_ease-out]">
                      <span className="text-[12px] text-[#6E6E73] whitespace-nowrap">
                        按住「第 {pageMenuIdx} 页」左右拖动可调序
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeMagazine.pages.filter((pg) => pg.kind === 'body').length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              haptic('medium');
                              handleDeletePage(pageMenuIdx);
                            }}
                            className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#FF3B30] text-white text-[12px] font-semibold whitespace-nowrap active:scale-95 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5 stroke-[2.2]" />
                            删除此页
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPageMenuIdx(null)}
                          className="px-2.5 py-1 rounded-full bg-black/[0.06] text-[12px] font-medium text-[#1D1D1F] whitespace-nowrap"
                        >
                          完成
                        </button>
                      </div>
                    </div>
                  )}
              </div>

              {/* Center Canvas */}
              <main className="flex-1 min-h-0 bg-[#ECECEF]">
                <PageCanvasEditor
                  page={currentPage}
                  pageNumber={safePageIndex + 1}
                  aspectRatio={activeMagazine.aspectRatio}
                  selectedId={selectedElementId}
                  onSelect={setSelectedElementId}
                  onUpdateElement={handleUpdateElement}
                  onDeleteElement={handleDeleteElement}
                  onDuplicateElement={handleDuplicateElement}
                  onUploadPhotoForSlot={handleReplaceElementImage}
                  onDropFiles={handleAddPhotoFiles}
                />
              </main>

              {/* Mobile Floating Bottom Action Pill Dock */}
              <div className="shrink-0 bg-[#ECECEF] px-3 pt-1 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto max-w-[400px] px-2 py-1.5 rounded-full bg-white/95 border border-black/[0.07] shadow-[0_12px_32px_rgba(0,0,0,0.09),inset_0_1px_0_rgba(255,255,255,1)] flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        haptic('tick');
                        photoInputRef.current?.click();
                      }}
                      className="flex items-center gap-1.5 h-9 px-3 rounded-full hover:bg-black/[0.05] active:scale-95 text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0 transition"
                    >
                      <ImagePlus className="w-4 h-4 stroke-[2.1] shrink-0" />
                      照片
                    </button>
                    <button
                      onClick={() => {
                        haptic('tick');
                        handleAddText();
                      }}
                      className="flex items-center gap-1.5 h-9 px-3 rounded-full hover:bg-black/[0.05] active:scale-95 text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0 transition"
                    >
                      <Type className="w-4 h-4 stroke-[2.1] shrink-0" />
                      文字
                    </button>
                    <button
                      onClick={() => {
                        haptic('tick');
                        handwritingInputRef.current?.click();
                      }}
                      className="flex items-center gap-1.5 h-9 px-3 rounded-full hover:bg-black/[0.05] active:scale-95 text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0 transition"
                    >
                      <PenTool className="w-4 h-4 stroke-[2.1] shrink-0" />
                      手写
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      haptic('light');
                      setMobileInspectorOpen(true);
                    }}
                    className="tactile-dark-btn flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-4 h-4 stroke-[2.1] shrink-0" />
                    样式
                  </button>
                </div>
              </div>

              {/* Mobile Slide-up Inspector Sheet (GPU-safe solid white sheet, zero nested backdrop-blur) */}
              {mobileInspectorOpen && (
                <div
                  className="absolute inset-0 z-50 bg-black/30 flex flex-col justify-end"
                  onClick={() => setMobileInspectorOpen(false)}
                >
                  <div
                    className="relative w-full h-[72%] rounded-t-3xl bg-white overflow-hidden shadow-[0_-16px_48px_rgba(0,0,0,0.2)]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <InspectorPanel
                      className="!w-full !border-l-0 !bg-white !backdrop-blur-none"
                      page={currentPage}
                      selectedElement={selectedElement}
                      canDeletePage={canDeleteCurrentPage}
                      onClose={() => setMobileInspectorOpen(false)}
                      onDeleteCurrentPage={() => handleDeletePage(safePageIndex)}
                      onUpdatePage={(patch) => updateCurrentPage((p) => ({ ...p, ...patch }))}
                      onUploadCoverBgImage={handleUploadCoverBgImage}
                      onApplyCoverPalette={handleApplyCoverPalette}
                      onApplyBodyTheme={handleApplyBodyTheme}
                      onApplyPageTextColor={handleApplyPageTextColor}
                      onApplyPreset={handleApplyPreset}
                      onUpdateElement={handleUpdateElement}
                      onDeleteElement={handleDeleteElement}
                      onDuplicateElement={handleDuplicateElement}
                      onReorderElement={handleReorderElement}
                      onReplaceElementImage={handleReplaceElementImage}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ================= DESKTOP 3-COLUMN STUDIO EDITOR ================= */
            <>
              {/* Left Sidebar: Page Filmstrip */}
              <aside className="w-[152px] shrink-0 h-full bg-white/75 backdrop-blur-2xl border-r border-black/[0.06] flex flex-col">
                <div className="px-3 py-3 border-b border-black/[0.06] flex items-center justify-between gap-1">
                  <span className="text-[12px] font-semibold tracking-wide text-[#86868B] whitespace-nowrap">
                    页面
                  </span>
                  <button
                    onClick={() => {
                      haptic('light');
                      handleAddPage();
                    }}
                    className="tactile-dark-btn flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1D1D1F] text-white text-[12px] font-medium whitespace-nowrap shrink-0"
                    title="新增一页"
                  >
                    <Plus className="w-3 h-3 shrink-0" />
                    加页
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {activeMagazine.pages.map((p, idx) => {
                    const active = idx === safePageIndex;
                    const firstPhoto = p.elements.find(
                      (e): e is PhotoElement => e.type === 'photo' && Boolean(e.src)
                    );
                    const firstText = p.elements.find((e): e is TextElement => e.type === 'text');

                    return (
                      <div
                        key={p.id}
                        draggable={p.kind === 'body'}
                        onDragStart={() => {
                          if (p.kind === 'body') desktopDragFromRef.current = idx;
                        }}
                        onDragOver={(e) => {
                          if (p.kind === 'body' && desktopDragFromRef.current !== null) {
                            e.preventDefault();
                          }
                        }}
                        onDrop={() => {
                          const from = desktopDragFromRef.current;
                          if (from !== null && p.kind === 'body' && from !== idx) {
                            handleMovePage(from, idx);
                          }
                          desktopDragFromRef.current = null;
                        }}
                        onDragEnd={() => {
                          desktopDragFromRef.current = null;
                        }}
                        onClick={() => {
                          setCurrentPageIndex(idx);
                          setSelectedElementId(null);
                        }}
                        className="group cursor-pointer"
                      >
                        <div
                          className={`relative w-full aspect-[3/4] rounded-lg overflow-hidden border transition ${
                            active
                              ? 'ring-2 ring-[#0071E3] ring-offset-2 border-transparent shadow-md'
                              : 'border-black/10 hover:border-black/25 shadow-xs'
                          }`}
                          style={{ backgroundColor: p.backgroundColor }}
                        >
                          {p.coverBgImage ? (
                            <img
                              src={p.coverBgImage}
                              alt=""
                              className="w-full h-full object-cover opacity-90"
                            />
                          ) : firstPhoto ? (
                            <img
                              src={firstPhoto.src}
                              alt=""
                              className="w-full h-full object-cover opacity-85"
                            />
                          ) : firstText ? (
                            <div
                              className="w-full h-full flex items-center justify-center p-2 text-center text-[10px] font-bold leading-tight overflow-hidden"
                              style={{
                                color: firstText.color,
                                fontFamily: firstText.fontFamily,
                              }}
                            >
                              <span className="line-clamp-3">{firstText.content}</span>
                            </div>
                          ) : null}

                          {p.kind === 'body' && (
                            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDuplicatePage(idx);
                                }}
                                className="p-1 rounded-md bg-white/90 text-[#1D1D1F] shadow-xs hover:bg-white"
                                title="复制此页"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                              {activeMagazine.pages.filter((pg) => pg.kind === 'body').length > 1 && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePage(idx);
                                  }}
                                  className="p-1 rounded-md bg-white/90 text-[#FF3B30] shadow-xs hover:bg-white"
                                  title="删除此页"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center justify-between px-0.5">
                          <span
                            className={`text-[11px] font-medium whitespace-nowrap ${
                              active ? 'text-[#0071E3]' : 'text-[#6E6E73]'
                            }`}
                          >
                            {p.kind === 'cover'
                              ? '封面'
                              : p.kind === 'back-cover'
                                ? '封底'
                                : `第 ${idx} 页`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Center Interactive Paper Canvas */}
              <main className="flex-1 min-w-0 h-full bg-[#ECECEF]">
                <PageCanvasEditor
                  page={currentPage}
                  pageNumber={safePageIndex + 1}
                  aspectRatio={activeMagazine.aspectRatio}
                  selectedId={selectedElementId}
                  onSelect={setSelectedElementId}
                  onUpdateElement={handleUpdateElement}
                  onDeleteElement={handleDeleteElement}
                  onDuplicateElement={handleDuplicateElement}
                  onUploadPhotoForSlot={handleReplaceElementImage}
                  onDropFiles={handleAddPhotoFiles}
                />
              </main>

              {/* Right Apple-style Inspector Panel */}
              <InspectorPanel
                page={currentPage}
                selectedElement={selectedElement}
                canDeletePage={canDeleteCurrentPage}
                onDeleteCurrentPage={() => handleDeletePage(safePageIndex)}
                onUpdatePage={(patch) => updateCurrentPage((p) => ({ ...p, ...patch }))}
                onUploadCoverBgImage={handleUploadCoverBgImage}
                onApplyCoverPalette={handleApplyCoverPalette}
                onApplyBodyTheme={handleApplyBodyTheme}
                onApplyPageTextColor={handleApplyPageTextColor}
                onApplyPreset={handleApplyPreset}
                onUpdateElement={handleUpdateElement}
                onDeleteElement={handleDeleteElement}
                onDuplicateElement={handleDuplicateElement}
                onReorderElement={handleReorderElement}
                onReplaceElementImage={handleReplaceElementImage}
              />
            </>
          )}
        </div>
      </div>

      {/* Bottom-Right Floating Desktop ⇄ Mobile Sliding Switch (3D Preview only) */}
      {!libraryOpen && viewMode === 'reader3d' && (
        <DeviceModeToggle
          mode={deviceMode}
          onChange={handleManualDeviceChange}
          className="fixed bottom-5 right-5 z-40 transition-all duration-300"
        />
      )}

      {/* Modals */}
      <NewMagazineModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateMagazine}
      />
      {/* Dedicated Animated Bookshelf View */}
      {libraryOpen && (
        <BookshelfView
          magazines={magazines}
          activeId={activeMagazine.id}
          onClose={() => setLibraryOpen(false)}
          onSelect={(id) => {
            setActiveMagId(id);
            setCurrentPageIndex(0);
            setSelectedElementId(null);
            setViewMode('reader3d');
          }}
          onDelete={handleDeleteMagazine}
          onCreateNew={() => {
            setLibraryOpen(false);
            setNewModalOpen(true);
          }}
        />
      )}
      <ExportModal
        open={exportOpen}
        magazine={activeMagazine}
        currentPageIndex={safePageIndex}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}

export default App;
