import React from 'react';
import {
  BookOpen,
  Download,
  ImagePlus,
  PenTool,
  Plus,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import { DeviceMode } from './DeviceModeToggle';

interface TopNavBarProps {
  magazineTitle: string;
  coverColor: string;
  viewMode: 'reader3d' | 'editor';
  deviceMode: DeviceMode;
  onChangeMode: (mode: 'reader3d' | 'editor') => void;
  onOpenBookshelf: () => void;
  onOpenNewMagazine: () => void;
  onOpenExport: () => void;
  onClickAddPhoto: () => void;
  onClickAddText: () => void;
  onClickAddHandwriting: () => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  magazineTitle,
  coverColor,
  viewMode,
  deviceMode,
  onChangeMode,
  onOpenBookshelf,
  onOpenNewMagazine,
  onOpenExport,
  onClickAddPhoto,
  onClickAddText,
  onClickAddHandwriting,
}) => {
  const isEditor = viewMode === 'editor';
  const isMobile = deviceMode === 'mobile';

  return (
    <header
      className={`shrink-0 flex items-center justify-between gap-2 border-b border-black/[0.05] z-40 select-none overflow-x-auto no-scrollbar ${
        isMobile
          ? 'pt-[max(0.45rem,env(safe-area-inset-top))] pb-2.5 px-3.5 bg-[#F5F5F7]'
          : 'h-[62px] px-3 sm:px-5 bg-[#F5F5F7]/85 backdrop-blur-2xl'
      }`}
    >
      {/* ================= LEFT: BOOKSHELF + MAGAZINE IDENTITY + NEW ================= */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        {/* Tactile Bookshelf Pill */}
        <button
          onClick={onOpenBookshelf}
          className={`group tactile-pill flex items-center justify-center gap-2 rounded-full bg-white/90 hover:bg-white border border-black/[0.07] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.96] ${
            isMobile ? 'w-10 h-10 px-0' : 'h-9 px-3 sm:px-3.5 text-[12.5px]'
          }`}
          title="书架"
        >
          <span className={`flex items-end gap-[3px] shrink-0 ${isMobile ? 'h-4' : 'h-3.5'}`}>
            <span className={`${isMobile ? 'w-[3.5px] h-3.5' : 'w-[3px] h-3'} rounded-[1.2px] bg-[#1D1D1F] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-rotate-[10deg] group-hover:-translate-y-[1px]`} />
            <span className={`${isMobile ? 'w-[3.5px] h-4' : 'w-[3px] h-3.5'} rounded-[1.2px] bg-[#1D1D1F]/80 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-[2px]`} />
            <span className={`${isMobile ? 'w-[3.5px] h-3' : 'w-[3px] h-2.5'} rounded-[1.2px] bg-[#1D1D1F]/55 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] origin-bottom group-hover:rotate-[16deg] group-hover:translate-x-[1px]`} />
          </span>
          {!isMobile && <span>书架</span>}
        </button>

        {/* Current Magazine Identity Capsule (hidden in compact mobile bar to preserve breathing room) */}
        {!isMobile && (
          <button
            onClick={onOpenBookshelf}
            className="group tactile-pill hidden lg:flex items-center gap-2.5 h-9 pl-2.5 pr-3.5 rounded-full bg-white/75 hover:bg-white border border-black/[0.06] whitespace-nowrap shrink-0 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-[1px] active:scale-[0.97] max-w-[180px]"
            title="切换杂志"
          >
            <span
              className="w-3.5 h-4.5 rounded-[2.5px] shrink-0 shadow-[inset_2px_0_0_rgba(0,0,0,0.18),0_1px_2px_rgba(0,0,0,0.12)] border border-black/10 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:-rotate-6"
              style={{ backgroundColor: coverColor }}
            />
            <span className="text-[12.5px] font-semibold text-[#1D1D1F] tracking-tight truncate">
              {magazineTitle.replace(/\n/g, ' ')}
            </span>
          </button>
        )}

        {/* Tactile New Magazine (+) Button */}
        <button
          onClick={onOpenNewMagazine}
          className={`group tactile-pill rounded-full bg-white/85 hover:bg-white border border-black/[0.07] flex items-center justify-center text-[#1D1D1F] shrink-0 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-[1px] active:scale-[0.92] ${
            isMobile ? 'w-10 h-10' : 'w-9 h-9'
          }`}
          title="新建杂志"
        >
          <Plus
            className={`shrink-0 transition-transform duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-90 ${
              isMobile ? 'w-[19px] h-[19px] stroke-[2.2]' : 'w-4 h-4 stroke-[1.9]'
            }`}
          />
        </button>
      </div>

      {/* ================= CENTER: SPRING SLIDING SEGMENTED SWITCH ================= */}
      <div className="relative grid grid-cols-2 p-1 rounded-full bg-black/[0.06] border border-black/[0.04] shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] shrink-0">
        <div
          aria-hidden
          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.09),0_1px_2px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,1)] transition-transform duration-400 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{
            transform: isEditor ? 'translateX(100%)' : 'translateX(0%)',
          }}
        />

        <button
          onClick={() => onChangeMode('reader3d')}
          className={`group relative z-10 flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 ${
            isMobile ? 'h-8 px-3 text-[13px]' : 'h-8 px-3.5 sm:px-4 text-[12.5px]'
          } ${!isEditor ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'}`}
        >
          <BookOpen
            className={`shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:-rotate-6 ${
              isMobile ? 'w-3.5 h-3.5 stroke-[2.15]' : 'w-3.5 h-3.5 stroke-[2]'
            }`}
          />
          <span>{isMobile ? '3D 预览' : '3D 翻页预览'}</span>
        </button>

        <button
          onClick={() => onChangeMode('editor')}
          className={`group relative z-10 flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 ${
            isMobile ? 'h-8 px-3 text-[13px]' : 'h-8 px-3.5 sm:px-4 text-[12.5px]'
          } ${isEditor ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'}`}
        >
          <SlidersHorizontal
            className={`shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:rotate-6 ${
              isMobile ? 'w-3.5 h-3.5 stroke-[2.15]' : 'w-3.5 h-3.5 stroke-[2]'
            }`}
          />
          <span>{isMobile ? '编辑' : '排版编辑'}</span>
        </button>
      </div>

      {/* ================= RIGHT: EDITOR QUICK INSERT + SIGNATURE EXPORT ================= */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isEditor && !isMobile && (
          <div className="flex items-center gap-0.5 p-1 rounded-full bg-white/80 border border-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.03),inset_0_1px_0_rgba(255,255,255,0.9)] shrink-0">
            <button
              onClick={onClickAddPhoto}
              className="group flex items-center gap-1.5 h-7 px-2.5 sm:px-3 rounded-full text-[12px] font-medium text-[#1D1D1F] hover:bg-black/[0.05] active:scale-[0.95] whitespace-nowrap shrink-0 transition-all"
              title="上传照片"
            >
              <ImagePlus className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-115 group-hover:-rotate-6" />
              <span className="hidden xl:inline">照片</span>
            </button>

            <button
              onClick={onClickAddText}
              className="group flex items-center gap-1.5 h-7 px-2.5 sm:px-3 rounded-full text-[12px] font-medium text-[#1D1D1F] hover:bg-black/[0.05] active:scale-[0.95] whitespace-nowrap shrink-0 transition-all"
              title="添加文字"
            >
              <Type className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-115" />
              <span className="hidden xl:inline">文字</span>
            </button>

            <button
              onClick={onClickAddHandwriting}
              className="group flex items-center gap-1.5 h-7 px-2.5 sm:px-3 rounded-full text-[12px] font-medium text-[#1D1D1F] hover:bg-black/[0.05] active:scale-[0.95] whitespace-nowrap shrink-0 transition-all"
              title="导入 iPad 手写图"
            >
              <PenTool className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-115 group-hover:-rotate-12" />
              <span className="hidden xl:inline">手写</span>
            </button>
          </div>
        )}

        {/* Signature Obsidian Tactile Export Button */}
        <button
          onClick={onOpenExport}
          className={`group relative overflow-hidden flex items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] hover:bg-[#2A2A2E] text-white font-semibold whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-[1.5px] hover:shadow-[0_10px_24px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.24)] active:translate-y-0 active:scale-[0.96] ${
            isMobile ? 'w-10 h-10 px-0' : 'h-9 px-3.5 sm:px-4 text-[12.5px]'
          }`}
          title="导出"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
          <Download
            className={`shrink-0 relative z-10 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:translate-y-[2px] ${
              isMobile ? 'w-[18px] h-[18px] stroke-[2.2]' : 'w-3.5 h-3.5 stroke-[2]'
            }`}
          />
          {!isMobile && <span className="relative z-10">导出</span>}
        </button>
      </div>
    </header>
  );
};
