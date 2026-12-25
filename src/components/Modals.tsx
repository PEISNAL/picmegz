import React, { useRef, useState } from 'react';
import {
  Download,
  FileArchive,
  FileImage,
  FileText,
  Layers,
  Upload,
  X,
} from 'lucide-react';
import { AspectRatio, CoverPalette, Magazine, PaperStyle } from '../types/magazine';
import {
  ASPECT_RATIO_DIMENSIONS,
  CORE_BODY_THEMES,
  COVER_PALETTES,
  FONT_OPTIONS,
  fontFamilyById,
} from '../constants/editorial';
import {
  exportAllPagesZip,
  exportMagazinePDF,
  exportSinglePageImage,
  exportSpreadImage,
} from '../utils/exportUtils';
import { haptic } from '../utils/haptics';
import { readAndOptimizeImage } from '../utils/imageUpload';

/** Reusable Apple-style sliding toggle switch with haptic tick */
export const TactileSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => {
      haptic('tick');
      onChange(!checked);
    }}
    className={`relative w-11 h-6 rounded-full transition-colors duration-300 shrink-0 ${
      checked ? 'bg-[#1D1D1F]' : 'bg-black/[0.14]'
    }`}
  >
    <span
      className="block w-5 h-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
      style={{
        transform: checked ? 'translateX(22px)' : 'translateX(2px)',
      }}
    />
  </button>
);

/* ==================== NEW MAGAZINE MODAL ==================== */
export interface NewMagazineConfig {
  title: string;
  subtitle: string;
  issue: string;
  aspectRatio: AspectRatio;
  paperStyle: PaperStyle;
  palette: CoverPalette;
  fontFamily: string;
  coverBgImage?: string;
  coverBgBlur?: number;
  coverBgOverlayColor?: string;
  coverBgOverlayOpacity?: number;
}

interface NewMagazineModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (config: NewMagazineConfig) => void;
}

const OVERLAY_SWATCHES = ['#000000', '#FFFFFF', '#002FA7', '#183A2C', '#5C1624'];

export const NewMagazineModal: React.FC<NewMagazineModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('AUTUMN\nNOTES');
  const [subtitle, setSubtitle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('3:4');
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('gallery-white');
  const [palette, setPalette] = useState<CoverPalette>(COVER_PALETTES[1]);
  const [customBg, setCustomBg] = useState<string>(COVER_PALETTES[1].bg);
  const [customFg, setCustomFg] = useState<string>(COVER_PALETTES[1].fg);
  const [fontFamily, setFontFamily] = useState<string>(fontFamilyById('bodoni'));

  // Cover photo background state
  const [coverMode, setCoverMode] = useState<'solid' | 'photo'>('solid');
  const [coverBgImage, setCoverBgImage] = useState<string | undefined>(undefined);
  const [coverBgBlur, setCoverBgBlur] = useState<number>(4);
  const [coverBgOverlayColor, setCoverBgOverlayColor] = useState<string>('#000000');
  const [coverBgOverlayOpacity, setCoverBgOverlayOpacity] = useState<number>(0.28);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSelectPalette = (pal: CoverPalette) => {
    haptic('tick');
    setPalette(pal);
    setCustomBg(pal.bg);
    setCustomFg(pal.fg);
  };

  const handleUploadPhoto = async (file: File) => {
    const src = await readAndOptimizeImage(file, { maxDim: 2048, quality: 0.9 });
    haptic('medium');
    setCoverBgImage(src);
    setCoverMode('photo');
  };

  const activePalette: CoverPalette = {
    ...palette,
    bg: customBg,
    fg: customFg,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-3xl bg-white/95 backdrop-blur-2xl border border-black/[0.08] shadow-[0_32px_80px_rgba(0,0,0,0.2)] overflow-hidden flex flex-col max-h-[90vh] animate-[modalPopIn_0.3s_cubic-bezier(0.22,1,0.36,1)]"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUploadPhoto(file);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#1D1D1F]">新建杂志</h2>
          <button
            onClick={() => {
              haptic('tick');
              onClose();
            }}
            className="tactile-pill w-8 h-8 rounded-full bg-black/[0.04] hover:bg-black/[0.08] flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-7">
          {/* Live Cover Preview */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            <div
              className="w-full max-w-[235px] rounded-xl shadow-[0_24px_56px_rgba(0,0,0,0.18)] flex flex-col items-center justify-center p-5 text-center relative overflow-hidden transition-colors duration-300"
              style={{
                aspectRatio: `${ASPECT_RATIO_DIMENSIONS[aspectRatio].width} / ${ASPECT_RATIO_DIMENSIONS[aspectRatio].height}`,
                backgroundColor: customBg,
              }}
            >
              {/* Photo Background + Blur + Overlay */}
              {coverMode === 'photo' && coverBgImage && (
                <>
                  <img
                    src={coverBgImage}
                    alt=""
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                    style={{
                      filter: coverBgBlur ? `blur(${Math.round(coverBgBlur * 0.4)}px)` : 'none',
                      transform: coverBgBlur ? 'scale(1.12)' : 'none',
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: coverBgOverlayColor,
                      opacity: coverBgOverlayOpacity,
                    }}
                  />
                </>
              )}

              <div className="paper-grain-overlay pointer-events-none absolute inset-0 opacity-35" />

              <div
                className="relative z-10 text-[36px] font-extrabold leading-[0.98] whitespace-pre-line break-words"
                style={{ color: customFg, fontFamily }}
              >
                {title || 'FOLIO'}
              </div>
              {subtitle.trim() && (
                <div
                  className="relative z-10 text-[13px] mt-4 tracking-[0.12em]"
                  style={{ color: coverMode === 'photo' ? customFg : palette.accent, opacity: 0.9 }}
                >
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          {/* Form Controls */}
          <div className="md:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#6E6E73] mb-1.5">
                  封面标题
                </label>
                <textarea
                  rows={2}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-black/10 px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#1D1D1F] resize-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#6E6E73] mb-1.5">
                  副标题（可选）
                </label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-black/10 px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#1D1D1F]"
                />
              </div>
            </div>

            {/* Cover Background Mode Sliding Switch (Solid ⇄ Photo) */}
            <div className="space-y-3">
              <div className="relative grid grid-cols-2 p-1 rounded-full bg-black/[0.05] border border-black/[0.04]">
                <div
                  aria-hidden
                  className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.09)] transition-transform duration-350 ease-[cubic-bezier(0.34,1.35,0.64,1)]"
                  style={{
                    transform: coverMode === 'photo' ? 'translateX(100%)' : 'translateX(0%)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    haptic('tick');
                    setCoverMode('solid');
                  }}
                  className={`relative z-10 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                    coverMode === 'solid' ? 'text-[#1D1D1F]' : 'text-[#6E6E73]'
                  }`}
                >
                  纯色撞色封面
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic('tick');
                    setCoverMode('photo');
                  }}
                  className={`relative z-10 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                    coverMode === 'photo' ? 'text-[#1D1D1F]' : 'text-[#6E6E73]'
                  }`}
                >
                  照片背景封面
                </button>
              </div>

              {coverMode === 'solid' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {COVER_PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => handleSelectPalette(pal)}
                        className={`tactile-card w-8 h-8 rounded-xl flex items-center justify-center text-[12px] font-bold border border-black/10 ${
                          customBg.toLowerCase() === pal.bg.toLowerCase()
                            ? 'ring-2 ring-[#0071E3] ring-offset-2'
                            : ''
                        }`}
                        style={{ backgroundColor: pal.bg, color: pal.fg }}
                        title={pal.name}
                      >
                        A
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="tactile-card flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer">
                      <span className="text-[13px] text-[#1D1D1F]">自定义底色</span>
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                        style={{ backgroundColor: customBg }}
                      >
                        <input
                          type="color"
                          value={customBg}
                          onChange={(e) => setCustomBg(e.target.value)}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </span>
                    </label>
                    <label className="tactile-card flex items-center justify-between px-3 py-2 rounded-xl border border-black/[0.08] bg-white cursor-pointer">
                      <span className="text-[13px] text-[#1D1D1F]">自定义字色</span>
                      <span
                        className="w-5 h-5 rounded-full border border-black/15 relative overflow-hidden"
                        style={{ backgroundColor: customFg }}
                      >
                        <input
                          type="color"
                          value={customFg}
                          onChange={(e) => setCustomFg(e.target.value)}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </span>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 p-3.5 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptic('light');
                        fileInputRef.current?.click();
                      }}
                      className="tactile-dark-btn flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-[#1D1D1F] text-white text-[13px] font-medium"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {coverBgImage ? '更换封面照片' : '上传封面照片'}
                    </button>
                    {coverBgImage && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic('tick');
                          setCoverBgImage(undefined);
                        }}
                        className="tactile-card px-3 py-2 rounded-xl bg-white border border-black/[0.08] text-[12.5px] text-[#FF3B30] font-medium"
                      >
                        移除
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between text-[12px] text-[#6E6E73] mb-1.5">
                        <span>背景模糊</span>
                        <div className="flex items-center gap-0.5 rounded-lg bg-white/90 border border-black/[0.07] px-1.5 py-0.5">
                          <input
                            type="number"
                            min={0}
                            max={36}
                            value={coverBgBlur}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10);
                              if (!Number.isNaN(v)) setCoverBgBlur(Math.max(0, Math.min(36, v)));
                            }}
                            className="w-8 bg-transparent text-right text-[12px] font-medium text-[#1D1D1F] tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-[11px] text-[#86868B]">px</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={36}
                        step={1}
                        value={coverBgBlur}
                        onChange={(e) => setCoverBgBlur(parseInt(e.target.value, 10))}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[12px] text-[#6E6E73] mb-1.5">
                        <span>蒙版遮盖</span>
                        <div className="flex items-center gap-0.5 rounded-lg bg-white/90 border border-black/[0.07] px-1.5 py-0.5">
                          <input
                            type="number"
                            min={0}
                            max={85}
                            value={Math.round(coverBgOverlayOpacity * 100)}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10);
                              if (!Number.isNaN(v)) {
                                setCoverBgOverlayOpacity(Math.max(0, Math.min(85, v)) / 100);
                              }
                            }}
                            className="w-8 bg-transparent text-right text-[12px] font-medium text-[#1D1D1F] tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-[11px] text-[#86868B]">%</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.01}
                        value={coverBgOverlayOpacity}
                        onChange={(e) => setCoverBgOverlayOpacity(parseFloat(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] text-[#6E6E73]">蒙版色调</span>
                    <div className="flex items-center gap-2">
                      {OVERLAY_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            haptic('tick');
                            setCoverBgOverlayColor(hex);
                          }}
                          className={`w-6 h-6 rounded-full border transition hover:scale-110 active:scale-95 ${
                            coverBgOverlayColor.toLowerCase() === hex.toLowerCase()
                              ? 'ring-2 ring-[#0071E3] ring-offset-1 border-black/20'
                              : 'border-black/15'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <label className="relative w-6 h-6 rounded-full border border-black/15 overflow-hidden cursor-pointer bg-gradient-to-tr from-indigo-500 via-pink-400 to-amber-300">
                        <input
                          type="color"
                          value={coverBgOverlayColor}
                          onChange={(e) => setCoverBgOverlayColor(e.target.value)}
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#6E6E73] mb-1.5">
                  封面字体
                </label>
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  className="w-full rounded-xl border border-black/10 px-3 py-2 text-[13px] bg-white focus:outline-none focus:border-[#1D1D1F]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#6E6E73] mb-1.5">
                  正文纸张
                </label>
                <select
                  value={paperStyle}
                  onChange={(e) => setPaperStyle(e.target.value as PaperStyle)}
                  className="w-full rounded-xl border border-black/10 px-3 py-2 text-[13px] bg-white focus:outline-none focus:border-[#1D1D1F]"
                >
                  {CORE_BODY_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#6E6E73] mb-1.5">
                画幅比例（适配小红书 / 抖音 / 印刷）
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((ratio) => {
                  const info = ASPECT_RATIO_DIMENSIONS[ratio];
                  const active = aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => {
                        haptic('tick');
                        setAspectRatio(ratio);
                      }}
                      className={`tactile-card py-2 px-2.5 rounded-xl border text-center ${
                        active
                          ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                          : 'border-black/[0.08] bg-white text-[#1D1D1F]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold leading-tight">{info.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 leading-tight ${
                          active ? 'text-white/75' : 'text-[#86868B]'
                        }`}
                      >
                        {info.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-black/[0.06] flex justify-end gap-2.5 bg-[#FBFBFD]">
          <button
            onClick={() => {
              haptic('tick');
              onClose();
            }}
            className="tactile-card px-4 py-2 rounded-full text-[13px] font-medium text-[#6E6E73] bg-white border border-black/[0.07]"
          >
            取消
          </button>
          <button
            onClick={() => {
              haptic('medium');
              onCreate({
                title: title.trim() || 'FOLIO',
                subtitle: subtitle.trim(),
                issue: '01',
                aspectRatio,
                paperStyle,
                palette: activePalette,
                fontFamily,
                coverBgImage: coverMode === 'photo' ? coverBgImage : undefined,
                coverBgBlur: coverMode === 'photo' ? coverBgBlur : 0,
                coverBgOverlayColor: coverMode === 'photo' ? coverBgOverlayColor : '#000000',
                coverBgOverlayOpacity: coverMode === 'photo' ? coverBgOverlayOpacity : 0,
              });
              onClose();
            }}
            className="tactile-dark-btn px-6 py-2 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium"
          >
            创建杂志
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== EXPORT MODAL ==================== */
interface ExportModalProps {
  open: boolean;
  magazine: Magazine;
  currentPageIndex: number;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  magazine,
  currentPageIndex,
  onClose,
}) => {
  const [scale, setScale] = useState<number>(2);
  const [includePaperTexture, setIncludePaperTexture] = useState(true);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);

  if (!open) return null;

  const dims = ASPECT_RATIO_DIMENSIONS[magazine.aspectRatio];
  const outW = Math.round(dims.width * scale);
  const outH = Math.round(dims.height * scale);

  const runExport = async (label: string, fn: () => Promise<void>) => {
    haptic('medium');
    try {
      setBusyLabel(label);
      await fn();
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-3xl bg-white/95 backdrop-blur-2xl border border-black/[0.08] shadow-[0_32px_80px_rgba(0,0,0,0.2)] overflow-hidden animate-[modalPopIn_0.3s_cubic-bezier(0.22,1,0.36,1)]"
      >
        <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#1D1D1F]">导出</h2>
          <button
            onClick={() => {
              haptic('tick');
              onClose();
            }}
            className="tactile-pill w-8 h-8 rounded-full bg-black/[0.04] hover:bg-black/[0.08] flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 p-3.5 rounded-2xl bg-[#F5F5F7]">
            <span className="text-[13px] font-medium text-[#6E6E73] whitespace-nowrap shrink-0 pl-0.5">
              输出尺寸 · {outW} × {outH} px
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-black/[0.06] shrink-0">
              {[
                { val: 1.5, label: '标准' },
                { val: 2, label: '高清' },
                { val: 3, label: '印刷' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  onClick={() => {
                    haptic('tick');
                    setScale(opt.val);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                    scale === opt.val
                      ? 'bg-white text-[#1D1D1F] shadow-xs'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-[13.5px] text-[#1D1D1F]">
            <span>保留纸张质感</span>
            <TactileSwitch checked={includePaperTexture} onChange={setIncludePaperTexture} />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              disabled={Boolean(busyLabel)}
              onClick={() =>
                runExport('导出中...', () =>
                  exportSinglePageImage(magazine, currentPageIndex, {
                    scale,
                    format: 'png',
                    includePaperTexture,
                  })
                )
              }
              className="group tactile-card flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-black/[0.08] bg-white text-left disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileImage className="w-4 h-4 shrink-0 text-[#1D1D1F] transition-transform duration-300 group-hover:scale-110" />
                <span className="text-[13.5px] font-medium text-[#1D1D1F] whitespace-nowrap">
                  导出当前页图片 (PNG)
                </span>
              </div>
              <Download className="w-4 h-4 shrink-0 text-[#86868B] transition-transform duration-300 group-hover:translate-y-0.5" />
            </button>

            <button
              disabled={Boolean(busyLabel)}
              onClick={() =>
                runExport('打包中...', () =>
                  exportAllPagesZip(magazine, {
                    scale,
                    format: 'png',
                    includePaperTexture,
                    onProgress: (c, t) => setBusyLabel(`${c} / ${t}`),
                  })
                )
              }
              className="group tactile-card flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-black/[0.08] bg-white text-left disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileArchive className="w-4 h-4 shrink-0 text-[#1D1D1F] transition-transform duration-300 group-hover:scale-110" />
                <span className="text-[13.5px] font-medium text-[#1D1D1F] whitespace-nowrap">
                  导出全部页面图片 (ZIP)
                </span>
              </div>
              <Download className="w-4 h-4 shrink-0 text-[#86868B] transition-transform duration-300 group-hover:translate-y-0.5" />
            </button>

            {magazine.pages.length >= 2 && (
              <button
                disabled={Boolean(busyLabel)}
                onClick={() => {
                  const leftIdx =
                    currentPageIndex === 0
                      ? 0
                      : currentPageIndex % 2 === 1
                        ? currentPageIndex
                        : currentPageIndex - 1;
                  return runExport('合成中...', () =>
                    exportSpreadImage(magazine, leftIdx, { scale, includePaperTexture })
                  );
                }}
                className="group tactile-card flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-black/[0.08] bg-white text-left disabled:opacity-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Layers className="w-4 h-4 shrink-0 text-[#1D1D1F] transition-transform duration-300 group-hover:scale-110" />
                  <span className="text-[13.5px] font-medium text-[#1D1D1F] whitespace-nowrap">
                    导出双页跨页图 (PNG)
                  </span>
                </div>
                <Download className="w-4 h-4 shrink-0 text-[#86868B] transition-transform duration-300 group-hover:translate-y-0.5" />
              </button>
            )}

            <button
              disabled={Boolean(busyLabel)}
              onClick={() =>
                runExport('生成 PDF...', () =>
                  exportMagazinePDF(magazine, {
                    scale,
                    includePaperTexture,
                    onProgress: (c, t) => setBusyLabel(`PDF ${c} / ${t}`),
                  })
                )
              }
              className="group tactile-dark-btn flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#1D1D1F] text-white text-left disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-4 h-4 shrink-0 text-white transition-transform duration-300 group-hover:scale-110" />
                <span className="text-[13.5px] font-medium whitespace-nowrap">导出完整 PDF</span>
              </div>
              <Download className="w-4 h-4 shrink-0 text-white/75 transition-transform duration-300 group-hover:translate-y-0.5" />
            </button>
          </div>

          {busyLabel && (
            <div className="text-center text-[13px] text-[#6E6E73] font-medium">
              {busyLabel}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
