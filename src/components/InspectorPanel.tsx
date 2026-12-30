import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  Italic,
  LayoutGrid,
  PenTool,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  CoverPalette,
  HandwritingElement,
  MagazinePage,
  PageElement,
  PhotoElement,
  PhotoFilter,
  PhotoFrame,
  TextElement,
} from '../types/magazine';
import {
  CORE_BODY_THEMES,
  COVER_PALETTES,
  FONT_OPTIONS,
  PRESET_LAYOUTS,
} from '../constants/editorial';
import { TactileSwitch } from './Modals';
import { haptic } from '../utils/haptics';

interface InspectorPanelProps {
  page: MagazinePage;
  selectedElement: PageElement | null;
  className?: string;
  canDeletePage?: boolean;
  onClose?: () => void;
  onDeleteCurrentPage?: () => void;
  onUpdatePage: (patch: Partial<MagazinePage>) => void;
  onUploadCoverBgImage: (file: File) => void;
  onApplyCoverPalette: (palette: CoverPalette) => void;
  onApplyBodyTheme: (bg: string, ink: string, applyAll?: boolean) => void;
  onApplyPageTextColor: (color: string, applyAll?: boolean) => void;
  onApplyPreset: (presetId: string) => void;
  onUpdateElement: (id: string, patch: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onReorderElement: (id: string, direction: 'up' | 'down') => void;
  onReplaceElementImage: (id: string, file: File) => void;
}

const TEXT_SWATCHES = [
  '#111113',
  '#FFFFFF',
  '#52525B',
  '#002FA7',
  '#E85D2A',
  '#C41E3A',
  '#183A2C',
  '#D4FF3F',
];

const HANDWRITING_TINTS = [
  { label: '原色', value: '' },
  { label: '纯黑', value: '#111113' },
  { label: '纯白', value: '#FFFFFF' },
  { label: '朱红', value: '#C41E3A' },
  { label: '钴蓝', value: '#002FA7' },
  { label: '暖棕', value: '#5A4634' },
];

/** Apple Keynote-style slider paired with a direct numeric input pill */
const NumericSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayMultiplier?: number;
  decimals?: number;
  onChange: (val: number) => void;
}> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  displayMultiplier = 1,
  decimals = 0,
  onChange,
}) => {
  const displayVal =
    decimals > 0
      ? Number((value * displayMultiplier).toFixed(decimals))
      : Math.round(value * displayMultiplier);
  const displayMin =
    decimals > 0
      ? Number((min * displayMultiplier).toFixed(decimals))
      : Math.round(min * displayMultiplier);
  const displayMax =
    decimals > 0
      ? Number((max * displayMultiplier).toFixed(decimals))
      : Math.round(max * displayMultiplier);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const prevValueRef = useRef<number>(value);
  const cancelledRef = useRef(false);

  const handleFocus = () => {
    prevValueRef.current = value;
    cancelledRef.current = false;
    setDraft('');
    setIsEditing(true);
  };

  const handleNumberInput = (raw: string) => {
    const allowNegative = displayMin < 0;
    let sanitized = '';

    if (decimals > 0) {
      // Allow optional leading '-', digits (max 3 integer digits), and at most one decimal point
      let seenDot = false;
      let intDigits = 0;
      let fracDigits = 0;
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (ch === '-' && allowNegative && sanitized.length === 0) {
          sanitized += ch;
        } else if (ch === '.' && !seenDot) {
          seenDot = true;
          sanitized += ch;
        } else if (ch >= '0' && ch <= '9') {
          if (!seenDot) {
            if (intDigits < 3) {
              intDigits++;
              sanitized += ch;
            }
          } else if (fracDigits < decimals) {
            fracDigits++;
            sanitized += ch;
          }
        }
      }
    } else {
      // Integer input: optional leading '-' if min < 0, max 3 digits
      let digits = 0;
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (ch === '-' && allowNegative && sanitized.length === 0) {
          sanitized += ch;
        } else if (ch >= '0' && ch <= '9' && digits < 3) {
          digits++;
          sanitized += ch;
        }
      }
    }

    setDraft(sanitized);

    if (sanitized === '' || sanitized === '-' || sanitized === '.') {
      if (value !== prevValueRef.current) {
        onChange(prevValueRef.current);
      }
      return;
    }

    const parsed = parseFloat(sanitized);
    if (Number.isNaN(parsed) || parsed < displayMin || parsed > displayMax) {
      // Out of range: keep displaying the pre-edit value while typing
      if (value !== prevValueRef.current) {
        onChange(prevValueRef.current);
      }
      return;
    }

    const nextVal = parsed / displayMultiplier;
    onChange(decimals > 0 ? Number(nextVal.toFixed(3)) : nextVal);
  };

  const handleBlur = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      if (value !== prevValueRef.current) {
        onChange(prevValueRef.current);
      }
      setIsEditing(false);
      setDraft('');
      return;
    }
    const parsed = parseFloat(draft);
    if (
      draft.trim() === '' ||
      Number.isNaN(parsed) ||
      parsed < displayMin ||
      parsed > displayMax
    ) {
      // Invalid or out-of-range on finish: snap back to pre-edit value
      if (value !== prevValueRef.current) {
        onChange(prevValueRef.current);
      }
    } else {
      const nextVal = parsed / displayMultiplier;
      onChange(decimals > 0 ? Number(nextVal.toFixed(3)) : nextVal);
    }
    setIsEditing(false);
    setDraft('');
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[12px] text-[#6E6E73] whitespace-nowrap">{label}</span>
        <div className="flex items-center gap-0.5 rounded-lg bg-black/[0.045] hover:bg-black/[0.075] focus-within:bg-white focus-within:ring-1 focus-within:ring-[#1D1D1F] px-2 py-0.5 transition">
          <input
            type="text"
            inputMode={decimals > 0 ? 'decimal' : 'numeric'}
            value={isEditing ? draft : String(displayVal)}
            placeholder={String(displayVal)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={(e) => handleNumberInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                cancelledRef.current = true;
                e.currentTarget.blur();
              }
            }}
            className="w-11 bg-transparent text-right text-[12px] font-medium text-[#1D1D1F] placeholder:text-[#86868B]/55 tabular-nums outline-none"
          />
          {unit && <span className="text-[11px] text-[#86868B] select-none">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
    </div>
  );
};

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  page,
  selectedElement,
  className = '',
  canDeletePage = false,
  onClose,
  onDeleteCurrentPage,
  onUpdatePage,
  onUploadCoverBgImage,
  onApplyCoverPalette,
  onApplyBodyTheme,
  onApplyPageTextColor,
  onApplyPreset,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onReorderElement,
  onReplaceElementImage,
}) => {
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const coverBgInputRef = useRef<HTMLInputElement | null>(null);
  const [palettesExpanded, setPalettesExpanded] = useState(false);

  const firstTextEl = page.elements.find((e): e is TextElement => e.type === 'text');
  const currentInkColor = firstTextEl?.color || '#111113';

  return (
    <aside
      className={`w-[280px] shrink-0 h-full bg-white/85 backdrop-blur-2xl border-l border-black/[0.06] flex flex-col overflow-hidden ${className}`}
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && selectedElement) {
            onReplaceElementImage(selectedElement.id, file);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={coverBgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadCoverBgImage(file);
          e.target.value = '';
        }}
      />

      {/* Minimal Header */}
      <div className="px-5 py-4 border-b border-black/[0.05] flex items-center justify-between">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[#1D1D1F]">
          {!selectedElement && (
            <>
              <LayoutGrid className="w-4 h-4 text-[#86868B]" />
              {page.kind === 'cover' ? '封面' : page.kind === 'back-cover' ? '封底' : '页面'}
            </>
          )}
          {selectedElement?.type === 'photo' && (
            <>
              <ImageIcon className="w-4 h-4 text-[#1D1D1F]" />
              照片
            </>
          )}
          {selectedElement?.type === 'text' && (
            <>
              <Type className="w-4 h-4 text-[#1D1D1F]" />
              文字
            </>
          )}
          {selectedElement?.type === 'handwriting' && (
            <>
              <PenTool className="w-4 h-4 text-[#1D1D1F]" />
              手写配文
            </>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={() => {
              haptic('tick');
              onClose();
            }}
            className="tactile-pill w-8 h-8 rounded-full bg-black/[0.05] hover:bg-black/[0.09] flex items-center justify-center text-[#1D1D1F] shrink-0"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Pinned Live WYSIWYG Text Preview Box (stays fixed while scrolling font/size/color controls below) */}
      {selectedElement?.type === 'text' && (
        <div className="shrink-0 px-5 pt-3.5 pb-3.5 border-b border-black/[0.06] bg-[#FAFAFC]">
          <div
            className="relative rounded-2xl border border-black/[0.1] shadow-[inset_0_1px_3px_rgba(0,0,0,0.06)] overflow-hidden transition-colors duration-200"
            style={{ backgroundColor: page.backgroundColor }}
          >
            <textarea
              rows={3}
              value={selectedElement.content}
              onChange={(e) => onUpdateElement(selectedElement.id, { content: e.target.value })}
              className="w-full min-h-[88px] max-h-[144px] bg-transparent px-3.5 py-2.5 focus:outline-none resize-none overflow-y-auto"
              style={{
                fontFamily: selectedElement.fontFamily,
                fontSize: `${Math.max(14, Math.min(44, Math.round(selectedElement.fontSize * 0.56)))}px`,
                fontWeight: selectedElement.fontWeight,
                fontStyle: selectedElement.fontStyle,
                color: selectedElement.color,
                textAlign: selectedElement.textAlign,
                lineHeight: selectedElement.lineHeight,
                letterSpacing: `${selectedElement.letterSpacing}em`,
                writingMode:
                  selectedElement.writingMode === 'vertical' ? 'vertical-rl' : 'horizontal-tb',
              }}
              placeholder="输入文字..."
            />
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* ================= PAGE / COVER INSPECTOR ================= */}
        {!selectedElement && (
          <>
            {page.kind === 'cover' || page.kind === 'back-cover' ? (
              <section className="space-y-4">
                {/* Collapsible Cover Palette Header */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      haptic('tick');
                      setPalettesExpanded((v) => !v);
                    }}
                    className="tactile-card w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Dual-tone circular indicator of current cover bg + ink */}
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-black/15 shadow-xs"
                        style={{
                          background: `linear-gradient(135deg, ${page.backgroundColor} 50%, ${currentInkColor} 50%)`,
                        }}
                      />
                      <span className="text-[13px] font-medium text-[#1D1D1F] whitespace-nowrap">
                        {page.kind === 'back-cover' ? '封底配色' : '预设撞色方案'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[12px] text-[#86868B] shrink-0">
                      <span>{palettesExpanded ? '收起' : '展开'}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${
                          palettesExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Compact quick-pick dual-tone dots when collapsed */}
                  {!palettesExpanded && (
                    <div className="flex items-center justify-between px-1 pt-0.5">
                      {COVER_PALETTES.slice(0, 6).map((pal) => {
                        const active =
                          page.backgroundColor.toLowerCase() === pal.bg.toLowerCase();
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => {
                              haptic('tick');
                              onApplyCoverPalette(pal);
                            }}
                            title={pal.name}
                            className={`w-7 h-7 rounded-full border transition-transform duration-250 hover:scale-110 active:scale-95 ${
                              active
                                ? 'ring-2 ring-[#0071E3] ring-offset-2 border-black/20'
                                : 'border-black/15'
                            }`}
                            style={{
                              background: `linear-gradient(135deg, ${pal.bg} 55%, ${pal.fg} 55%)`,
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Expanded clean single-column editorial palette list (zero text clipping) */}
                  {palettesExpanded && (
                    <div className="space-y-1.5 pt-0.5">
                      {COVER_PALETTES.map((pal) => {
                        const active =
                          page.backgroundColor.toLowerCase() === pal.bg.toLowerCase();
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => {
                              haptic('tick');
                              onApplyCoverPalette(pal);
                            }}
                            className={`tactile-card w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left ${
                              active
                                ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                                : 'border-black/[0.07] bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-8 h-6 rounded-lg shrink-0 flex items-center justify-center text-[11px] font-bold border border-black/10 shadow-xs"
                                style={{ backgroundColor: pal.bg, color: pal.fg }}
                              >
                                Aa
                              </span>
                              <span className="text-[13px] font-medium text-[#1D1D1F] whitespace-nowrap">
                                {pal.name}
                              </span>
                            </div>
                            {active && <Check className="w-4 h-4 text-[#1D1D1F] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Custom Cover Colors */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer hover:border-black/20 transition">
                    <span className="text-[12px] text-[#1D1D1F]">自定义底色</span>
                    <span
                      className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                      style={{ backgroundColor: page.backgroundColor }}
                    >
                      <input
                        type="color"
                        value={page.backgroundColor}
                        onChange={(e) => onUpdatePage({ backgroundColor: e.target.value })}
                        className="opacity-0 absolute inset-0 cursor-pointer"
                      />
                    </span>
                  </label>
                  <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer hover:border-black/20 transition">
                    <span className="text-[12px] text-[#1D1D1F]">自定义字色</span>
                    <span
                      className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                      style={{ backgroundColor: currentInkColor }}
                    >
                      <input
                        type="color"
                        value={currentInkColor}
                        onChange={(e) => onApplyPageTextColor(e.target.value, false)}
                        className="opacity-0 absolute inset-0 cursor-pointer"
                      />
                    </span>
                  </label>
                </div>

                {/* Cover & Back-Cover Photo Background + Blur + Overlay Mask (auto-synced) */}
                <div className="space-y-3.5 pt-4 border-t border-black/[0.05]">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-[#6E6E73]">
                      {page.kind === 'back-cover' ? '封底照片背景（与封面同步）' : '封面照片背景（与封底同步）'}
                    </span>
                    {page.coverBgImage && (
                      <button
                        onClick={() => {
                          haptic('tick');
                          onUpdatePage({
                            coverBgImage: undefined,
                            coverBgBlur: 0,
                            coverBgOverlayOpacity: 0,
                          });
                        }}
                        className="text-[12px] font-medium text-[#FF3B30] hover:underline shrink-0"
                      >
                        移除
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      haptic('light');
                      coverBgInputRef.current?.click();
                    }}
                    className="tactile-dark-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1D1D1F] text-white text-[13px] font-medium"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {page.coverBgImage ? '更换背景照片' : '上传照片作为背景'}
                  </button>

                  {page.coverBgImage && (
                    <div className="space-y-3.5 pt-1">
                      <NumericSlider
                        label="背景模糊"
                        value={page.coverBgBlur ?? 0}
                        min={0}
                        max={36}
                        step={1}
                        unit="px"
                        onChange={(v) => onUpdatePage({ coverBgBlur: Math.round(v) })}
                      />

                      <NumericSlider
                        label="蒙版遮盖"
                        value={page.coverBgOverlayOpacity ?? 0.3}
                        min={0}
                        max={0.85}
                        step={0.01}
                        displayMultiplier={100}
                        unit="%"
                        onChange={(v) => onUpdatePage({ coverBgOverlayOpacity: v })}
                      />

                      {/* Overlay Color Swatches + Custom Color */}
                      <div className="space-y-1.5">
                        <div className="text-[12px] text-[#6E6E73]">蒙版色调</div>
                        <div className="flex items-center gap-2">
                          {['#000000', '#FFFFFF', '#002FA7', '#183A2C', '#5C1624'].map((hex) => {
                            const active =
                              (page.coverBgOverlayColor || '#000000').toLowerCase() ===
                              hex.toLowerCase();
                            return (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => {
                                  haptic('tick');
                                  onUpdatePage({ coverBgOverlayColor: hex });
                                }}
                                className={`w-6 h-6 rounded-full border transition hover:scale-110 active:scale-95 ${
                                  active
                                    ? 'ring-2 ring-[#0071E3] ring-offset-1 border-black/20'
                                    : 'border-black/15'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            );
                          })}
                          <label
                            className="relative w-6 h-6 rounded-full border border-black/15 overflow-hidden cursor-pointer bg-gradient-to-tr from-indigo-500 via-pink-400 to-amber-300"
                            title="自定义蒙版颜色"
                          >
                            <input
                              type="color"
                              value={page.coverBgOverlayColor || '#000000'}
                              onChange={(e) =>
                                onUpdatePage({ coverBgOverlayColor: e.target.value })
                              }
                              className="opacity-0 absolute inset-0 cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <>
                {/* 3 Core Body Page Themes + Custom Colors */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#6E6E73]">页面底色与字色</span>
                    <button
                      onClick={() => onApplyBodyTheme(page.backgroundColor, currentInkColor, true)}
                      className="text-[11px] font-medium text-[#0071E3] hover:underline"
                    >
                      应用到全部页
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {CORE_BODY_THEMES.map((t) => {
                      const active =
                        page.backgroundColor.toLowerCase() === t.bg.toLowerCase();
                      return (
                        <button
                          key={t.id}
                          onClick={() => {
                            haptic('tick');
                            onApplyBodyTheme(t.bg, t.ink, false);
                          }}
                          className={`tactile-card flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-xl border ${
                            active
                              ? 'border-[#0071E3] ring-1 ring-[#0071E3]/30'
                              : 'border-black/[0.08]'
                          }`}
                          style={{ backgroundColor: t.bg }}
                        >
                          <span
                            className="text-[15px] font-serif font-semibold"
                            style={{ color: t.ink }}
                          >
                            Aa
                          </span>
                          <span
                            className="text-[12px] font-medium whitespace-nowrap"
                            style={{ color: t.ink, opacity: 0.85 }}
                          >
                            {t.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Background & Custom Font Color */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer hover:border-black/20 transition">
                      <span className="text-[12px] text-[#1D1D1F]">自定义底色</span>
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                        style={{ backgroundColor: page.backgroundColor }}
                      >
                        <input
                          type="color"
                          value={page.backgroundColor}
                          onChange={(e) => onUpdatePage({ backgroundColor: e.target.value })}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </span>
                    </label>
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer hover:border-black/20 transition">
                      <span className="text-[12px] text-[#1D1D1F]">自定义字色</span>
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                        style={{ backgroundColor: currentInkColor }}
                      >
                        <input
                          type="color"
                          value={currentInkColor}
                          onChange={(e) => onApplyPageTextColor(e.target.value, false)}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </span>
                    </label>
                  </div>
                </section>

                {/* Preset Layouts */}
                <section className="space-y-3 pt-4 border-t border-black/[0.05]">
                  <div className="text-[13px] font-medium text-[#6E6E73]">预设排版</div>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_LAYOUTS.map((preset) => {
                      const active = page.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          onClick={() => {
                            haptic('light');
                            onApplyPreset(preset.id);
                          }}
                          className={`tactile-card px-3 py-2.5 rounded-xl border text-center text-[13px] font-medium whitespace-nowrap ${
                            active
                              ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                              : 'border-black/[0.08] bg-white text-[#1D1D1F]'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* Paper Texture */}
            <section className="space-y-3 pt-4 border-t border-black/[0.05]">
              <div className="flex items-center justify-between text-[13px] text-[#1D1D1F]">
                <span>纸张颗粒质感</span>
                <TactileSwitch
                  checked={page.paperTexture}
                  onChange={(checked) => onUpdatePage({ paperTexture: checked })}
                />
              </div>
              {page.paperTexture && (
                <NumericSlider
                  label="颗粒强度"
                  value={page.paperGrainIntensity}
                  min={0}
                  max={0.8}
                  step={0.05}
                  displayMultiplier={100}
                  unit="%"
                  onChange={(v) => onUpdatePage({ paperGrainIntensity: v })}
                />
              )}
            </section>

            {/* Delete Current Body Page */}
            {page.kind === 'body' && canDeletePage && onDeleteCurrentPage && (
              <section className="pt-4 border-t border-black/[0.05]">
                <button
                  type="button"
                  onClick={() => {
                    haptic('medium');
                    onDeleteCurrentPage();
                    onClose?.();
                  }}
                  className="tactile-card w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#FF3B30]/20 bg-[#FF3B30]/[0.08] hover:bg-[#FF3B30] text-[13px] font-semibold text-[#FF3B30] hover:text-white whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4 stroke-[2.1] shrink-0" />
                  删除本页面
                </button>
              </section>
            )}
          </>
        )}

        {/* ================= PHOTO INSPECTOR ================= */}
        {selectedElement?.type === 'photo' && (
          <PhotoInspector
            el={selectedElement}
            onChange={(patch) => onUpdateElement(selectedElement.id, patch)}
            onReplaceClick={() => replaceInputRef.current?.click()}
          />
        )}

        {/* ================= TEXT INSPECTOR ================= */}
        {selectedElement?.type === 'text' && (
          <TextInspector
            el={selectedElement}
            onChange={(patch) => onUpdateElement(selectedElement.id, patch)}
          />
        )}

        {/* ================= HANDWRITING INSPECTOR ================= */}
        {selectedElement?.type === 'handwriting' && (
          <HandwritingInspector
            el={selectedElement}
            onChange={(patch) => onUpdateElement(selectedElement.id, patch)}
            onReplaceClick={() => replaceInputRef.current?.click()}
          />
        )}

        {/* ================= COMMON TRANSFORM & LAYER ================= */}
        {selectedElement && (
          <section className="space-y-3.5 pt-4 border-t border-black/[0.05]">
            <NumericSlider
              label="旋转角度"
              value={selectedElement.rotation}
              min={-180}
              max={180}
              step={1}
              unit="°"
              onChange={(v) =>
                onUpdateElement(selectedElement.id, { rotation: Math.round(v) })
              }
            />

            <NumericSlider
              label="不透明度"
              value={selectedElement.opacity}
              min={0.1}
              max={1}
              step={0.05}
              displayMultiplier={100}
              unit="%"
              onChange={(v) => onUpdateElement(selectedElement.id, { opacity: v })}
            />

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  haptic('tick');
                  onReorderElement(selectedElement.id, 'up');
                }}
                className="tactile-card flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl border border-black/[0.08] bg-white text-[12.5px] text-[#1D1D1F]"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                上移
              </button>
              <button
                onClick={() => {
                  haptic('tick');
                  onReorderElement(selectedElement.id, 'down');
                }}
                className="tactile-card flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl border border-black/[0.08] bg-white text-[12.5px] text-[#1D1D1F]"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                下移
              </button>
            </div>

            {/* Dedicated Element Duplicate / Delete Bar (zero overlap with drawer close button) */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  haptic('light');
                  onDuplicateElement(selectedElement.id);
                }}
                className="tactile-card flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-black/[0.08] bg-white text-[13px] font-medium text-[#1D1D1F]"
              >
                <Copy className="w-3.5 h-3.5" />
                复制
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic('medium');
                  onDeleteElement(selectedElement.id);
                  onClose?.();
                }}
                className="tactile-card flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#FF3B30]/20 bg-[#FF3B30]/[0.08] hover:bg-[#FF3B30] text-[13px] font-medium text-[#FF3B30] hover:text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除
              </button>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
};

const PhotoInspector: React.FC<{
  el: PhotoElement;
  onChange: (patch: Partial<PhotoElement>) => void;
  onReplaceClick: () => void;
}> = ({ el, onChange, onReplaceClick }) => {
  const frames: { id: PhotoFrame; label: string }[] = [
    { id: 'none', label: '无框' },
    { id: 'thin-border', label: '细框' },
    { id: 'polaroid', label: '拍立得' },
    { id: 'shadow', label: '阴影' },
    { id: 'rounded', label: '圆角' },
  ];
  const filters: { id: PhotoFilter; label: string }[] = [
    { id: 'none', label: '原片' },
    { id: 'warm-film', label: '暖胶片' },
    { id: 'cool-film', label: '冷调' },
    { id: 'bw', label: '黑白' },
    { id: 'fade', label: '淡雅' },
  ];

  return (
    <div className="space-y-5">
      <button
        onClick={onReplaceClick}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1D1D1F] text-white text-[12.5px] font-medium hover:bg-[#333336] transition"
      >
        <Upload className="w-3.5 h-3.5" />
        {el.src ? '替换照片' : '上传照片'}
      </button>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04]">
        {(['cover', 'contain'] as const).map((fit) => (
          <button
            key={fit}
            onClick={() => {
              haptic('tick');
              onChange({ fit });
            }}
            className={`py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap transition ${
              el.fit === fit
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            {fit === 'cover' ? '铺满' : '完整'}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <div className="text-[12px] font-medium text-[#6E6E73]">画框</div>
        <div className="grid grid-cols-3 gap-1.5">
          {frames.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                haptic('tick');
                onChange({ frame: f.id });
              }}
              className={`py-1.5 rounded-lg text-[12px] border whitespace-nowrap transition ${
                el.frame === f.id
                  ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                  : 'border-black/[0.08] bg-white text-[#1D1D1F] hover:border-black/25'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[12px] font-medium text-[#6E6E73]">调色</div>
        <div className="grid grid-cols-3 gap-1.5">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                haptic('tick');
                onChange({ filter: f.id });
              }}
              className={`py-1.5 rounded-lg text-[12px] border whitespace-nowrap transition ${
                el.filter === f.id
                  ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                  : 'border-black/[0.08] bg-white text-[#1D1D1F] hover:border-black/25'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const TextInspector: React.FC<{
  el: TextElement;
  onChange: (patch: Partial<TextElement>) => void;
}> = ({ el, onChange }) => {
  return (
    <div className="space-y-4">

      {/* Visual Font Picker — live typeface preview */}
      <div className="space-y-2">
        <div className="text-[12px] font-medium text-[#6E6E73]">字体</div>
        <div className="max-h-[210px] overflow-y-auto pr-1 space-y-1.5">
          {(
            [
              ['手写与原创', FONT_OPTIONS.filter((f) => f.category === 'handwriting')],
              [
                '期刊衬线',
                FONT_OPTIONS.filter((f) => f.category === 'serif' || f.category === 'display'),
              ],
              ['无衬线', FONT_OPTIONS.filter((f) => f.category === 'sans')],
            ] as const
          ).map(([groupName, fonts]) => (
            <div key={groupName} className="space-y-1">
              <div className="text-[10.5px] font-medium text-[#86868B] px-1 pt-1">{groupName}</div>
              <div className="grid grid-cols-1 gap-1">
                {fonts.map((f) => {
                  const active = el.fontFamily === f.family;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        haptic('tick');
                        onChange({ fontFamily: f.family });
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition ${
                        active
                          ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                          : 'border-black/[0.07] bg-white text-[#1D1D1F] hover:border-black/25'
                      }`}
                    >
                      <span
                        className="text-[15px] leading-snug truncate pr-2"
                        style={{ fontFamily: f.family }}
                      >
                        {f.name}
                      </span>
                      <span
                        className={`text-[10.5px] shrink-0 ${
                          active ? 'text-white/70' : 'text-[#86868B]'
                        }`}
                      >
                        {f.sample.slice(0, 6)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3.5">
        <NumericSlider
          label="字号"
          value={el.fontSize}
          min={12}
          max={220}
          step={1}
          unit="px"
          onChange={(v) => onChange({ fontSize: Math.round(v) })}
        />
        <NumericSlider
          label="行距"
          value={el.lineHeight}
          min={0.85}
          max={2.6}
          step={0.05}
          decimals={2}
          onChange={(v) => onChange({ lineHeight: v })}
        />
      </div>

      <div className="flex items-center gap-1.5">
        <div className="flex flex-1 p-1 rounded-xl bg-black/[0.04]">
          {(
            [
              ['left', AlignLeft],
              ['center', AlignCenter],
              ['right', AlignRight],
            ] as const
          ).map(([align, Icon]) => (
            <button
              key={align}
              onClick={() => {
                haptic('tick');
                onChange({ textAlign: align });
              }}
              className={`flex-1 py-1.5 rounded-lg flex items-center justify-center transition ${
                el.textAlign === align
                  ? 'bg-white text-[#1D1D1F] shadow-xs'
                  : 'text-[#6E6E73]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            haptic('tick');
            onChange({ fontWeight: el.fontWeight >= 600 ? 400 : 700 });
          }}
          className={`p-2 rounded-xl border transition shrink-0 ${
            el.fontWeight >= 600
              ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
              : 'border-black/[0.08] bg-white text-[#6E6E73]'
          }`}
          title="加粗"
        >
          <Bold className="w-3.5 h-3.5 stroke-[2.4]" />
        </button>

        <button
          onClick={() => {
            haptic('tick');
            onChange({ fontStyle: el.fontStyle === 'italic' ? 'normal' : 'italic' });
          }}
          className={`p-2 rounded-xl border transition shrink-0 ${
            el.fontStyle === 'italic'
              ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
              : 'border-black/[0.08] bg-white text-[#6E6E73]'
          }`}
          title="斜体"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            haptic('tick');
            onChange({
              writingMode: el.writingMode === 'vertical' ? 'horizontal' : 'vertical',
            });
          }}
          className={`px-2.5 py-1.5 rounded-xl border text-[12px] font-medium whitespace-nowrap shrink-0 transition ${
            el.writingMode === 'vertical'
              ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
              : 'border-black/[0.08] bg-white text-[#1D1D1F]'
          }`}
        >
          {el.writingMode === 'vertical' ? '竖排' : '横排'}
        </button>
      </div>

      {/* Font Weight (细 / 常规 / 加粗 / 特粗) */}
      <div className="space-y-1.5">
        <div className="text-[12px] font-medium text-[#6E6E73]">字重</div>
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/[0.04]">
          {(
            [
              [300, '细体'],
              [400, '常规'],
              [700, '加粗'],
              [900, '特粗'],
            ] as const
          ).map(([w, label]) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                haptic('tick');
                onChange({ fontWeight: w });
              }}
              className={`py-1.5 rounded-lg text-[12px] whitespace-nowrap transition ${
                el.fontWeight === w || (w === 700 && el.fontWeight === 600) || (w === 900 && el.fontWeight === 800)
                  ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Text Color Swatches + Custom Color Picker */}
      <div className="space-y-2">
        <div className="text-[12px] font-medium text-[#6E6E73]">字体颜色</div>
        <div className="flex items-center gap-2 flex-wrap">
          {TEXT_SWATCHES.map((hex) => (
            <button
              key={hex}
              onClick={() => {
                haptic('tick');
                onChange({ color: hex });
              }}
              className={`w-6 h-6 rounded-full border transition ${
                el.color.toLowerCase() === hex.toLowerCase()
                  ? 'ring-2 ring-[#0071E3] ring-offset-1 border-black/20'
                  : 'border-black/15'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <label
            className="relative w-6 h-6 rounded-full border border-black/15 overflow-hidden cursor-pointer bg-gradient-to-tr from-indigo-500 via-pink-400 to-amber-300"
            title="自定义字体颜色"
          >
            <input
              type="color"
              value={el.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="opacity-0 absolute inset-0 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

const HandwritingInspector: React.FC<{
  el: HandwritingElement;
  onChange: (patch: Partial<HandwritingElement>) => void;
  onReplaceClick: () => void;
}> = ({ el, onChange, onReplaceClick }) => {
  return (
    <div className="space-y-5">
      <button
        onClick={onReplaceClick}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1D1D1F] text-white text-[12.5px] font-medium hover:bg-[#333336] transition"
      >
        <Upload className="w-3.5 h-3.5" />
        更换手写图
      </button>

      <div className="flex items-center justify-between text-[13px] text-[#1D1D1F]">
        <span>去除白底</span>
        <TactileSwitch
          checked={el.removeWhiteBg}
          onChange={(checked) => onChange({ removeWhiteBg: checked })}
        />
      </div>

      {el.removeWhiteBg && (
        <NumericSlider
          label="去底阈值"
          value={el.whiteThreshold}
          min={150}
          max={250}
          step={1}
          onChange={(v) => onChange({ whiteThreshold: Math.round(v) })}
        />
      )}

      <div className="space-y-2">
        <div className="text-[12px] font-medium text-[#6E6E73]">墨色</div>
        <div className="grid grid-cols-3 gap-1.5">
          {HANDWRITING_TINTS.map((t) => (
            <button
              key={t.label}
              onClick={() => onChange({ tintColor: t.value })}
              className={`py-1.5 rounded-lg text-[12px] border flex items-center justify-center gap-1.5 transition ${
                (el.tintColor || '') === t.value
                  ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                  : 'border-black/[0.08] bg-white text-[#1D1D1F]'
              }`}
            >
              {t.value && (
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: t.value }}
                />
              )}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04]">
        {(
          [
            ['normal', '正常'],
            ['multiply', '正片叠底'],
            ['screen', '滤色'],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            onClick={() => onChange({ blendMode: mode })}
            className={`py-1.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition ${
              el.blendMode === mode
                ? 'bg-white text-[#1D1D1F] shadow-xs'
                : 'text-[#6E6E73]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
