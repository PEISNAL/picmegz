import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Magazine } from '../types/magazine';
import { ASPECT_RATIO_DIMENSIONS } from '../constants/editorial';
import { renderPageToCanvas } from '../utils/pageRenderer';
import { haptic } from '../utils/haptics';

interface BookshelfViewProps {
  magazines: Magazine[];
  activeId: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
  onClose: () => void;
}

/** Split magazines into calm architectural shelf rows */
function chunkRows<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/** Renders the EXACT edited cover page pixel-for-pixel via renderPageToCanvas */
const LiveBookCover: React.FC<{ magazine: Magazine }> = ({ magazine }) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const cover = magazine.pages[0];

  useEffect(() => {
    if (!cover) return;
    let active = true;
    renderPageToCanvas(cover, {
      aspectRatio: magazine.aspectRatio,
      scale: 0.72,
      pageNumber: 1,
      spineSide: 'none',
      includePaperTexture: cover.paperTexture,
    })
      .then((canvas) => {
        if (!active) return;
        setDataUrl(canvas.toDataURL('image/jpeg', 0.92));
      })
      .catch(() => {
        // keep solid background fallback on error
      });
    return () => {
      active = false;
    };
  }, [cover, magazine.aspectRatio, magazine.updatedAt]);

  if (!dataUrl) return null;

  return (
    <img
      src={dataUrl}
      alt={magazine.title}
      draggable={false}
      className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none"
    />
  );
};

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  magazines,
  activeId,
  onSelect,
  onDelete,
  onCreateNew,
  onClose,
}) => {
  const rows = chunkRows(
    [...magazines.map((m) => ({ kind: 'book' as const, mag: m })), { kind: 'add' as const }],
    4
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#F5F5F7] flex flex-col overflow-hidden animate-[shelfFadeIn_0.36s_cubic-bezier(0.22,1,0.36,1)]">
      {/* Minimal Top Bar with safe-area top breathing room */}
      <header className="shrink-0 pt-[max(1rem,env(safe-area-inset-top))] pb-3 px-5 sm:px-8 flex items-center justify-between gap-2">
        <button
          onClick={() => {
            haptic('tick');
            onClose();
          }}
          className="tactile-pill flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/90 border border-black/[0.06] text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.1] shrink-0" />
          返回
        </button>

        <h1 className="text-[15px] font-semibold tracking-wide text-[#1D1D1F] whitespace-nowrap">
          书架
        </h1>

        <button
          onClick={() => {
            haptic('light');
            onCreateNew();
          }}
          className="tactile-dark-btn flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.1] shrink-0" />
          新建杂志
        </button>
      </header>

      {/* Architectural Bookshelf Rows */}
      <div className="flex-1 overflow-y-auto px-6 md:px-16 py-10">
        <div className="max-w-[1040px] mx-auto space-y-20">
          {rows.map((row, rowIdx) => (
            <div key={rowIdx} className="relative">
              {/* Books standing on shelf */}
              <div
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-8 md:gap-12 items-end px-4 md:px-10 pb-5"
                style={{ perspective: '1200px' }}
              >
                {row.map((item, idx) => {
                  if (item.kind === 'add') {
                    return (
                      <button
                        key="add-slot"
                        onClick={() => {
                          haptic('light');
                          onCreateNew();
                        }}
                        className="group relative w-full aspect-[3/4] rounded-[4px] border border-dashed border-black/[0.15] hover:border-black/35 bg-black/[0.015] hover:bg-white/70 flex flex-col items-center justify-center gap-2.5 text-[#86868B] hover:text-[#1D1D1F] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2"
                      >
                        <Plus className="w-6 h-6 stroke-[1.5]" />
                        <span className="text-[12.5px] font-medium">新建杂志</span>
                      </button>
                    );
                  }

                  const mag = item.mag;
                  const cover = mag.pages[0];
                  const isActive = mag.id === activeId;
                  const dims = ASPECT_RATIO_DIMENSIONS[mag.aspectRatio] || ASPECT_RATIO_DIMENSIONS['3:4'];

                  return (
                    <div
                      key={mag.id}
                      onClick={() => {
                        haptic('light');
                        onSelect(mag.id);
                        onClose();
                      }}
                      className="group relative cursor-pointer"
                      style={{
                        animation: `bookRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) ${(rowIdx * 4 + idx) * 65}ms both`,
                      }}
                    >
                      {/* 3D Book Volume — matches the magazine's exact aspect ratio */}
                      <div
                        className="relative w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-4 group-hover:scale-[1.03]"
                        style={{
                          aspectRatio: `${dims.width} / ${dims.height}`,
                          transformStyle: 'preserve-3d',
                        }}
                      >
                        {/* Soft floor contact shadow */}
                        <div className="pointer-events-none absolute -bottom-3 inset-x-3 h-4 rounded-full bg-black/22 blur-md transition-all duration-500 group-hover:opacity-45 group-hover:scale-x-105 group-hover:translate-y-3" />

                        {/* Right paper page-edge block */}
                        <div
                          className="absolute top-[3px] bottom-[3px] -right-[7px] w-[8px] rounded-r-[2px] border-y border-r border-black/10"
                          style={{
                            background:
                              'repeating-linear-gradient(to right, #F7F5F0 0px, #F7F5F0 1px, #E4E0D8 1px, #E4E0D8 2px)',
                          }}
                        />

                        {/* Front Cover — 100% live pixel-accurate render of the actual edited cover */}
                        <div
                          className={`relative w-full h-full rounded-l-[2px] rounded-r-[5px] overflow-hidden transition-shadow duration-500 ${
                            isActive
                              ? 'shadow-[0_18px_40px_rgba(0,0,0,0.22)] ring-2 ring-[#0071E3] ring-offset-4 ring-offset-[#F5F5F7]'
                              : 'shadow-[0_14px_30px_rgba(0,0,0,0.16)] group-hover:shadow-[0_28px_56px_rgba(0,0,0,0.24)]'
                          }`}
                          style={{ backgroundColor: cover?.backgroundColor || '#111113' }}
                        >
                          <LiveBookCover magazine={mag} />

                          {/* Subtle book spine crease highlight on left edge */}
                          <div
                            className="pointer-events-none absolute inset-y-0 left-0 w-4 z-10"
                            style={{
                              background:
                                'linear-gradient(to right, rgba(0,0,0,0.2), rgba(255,255,255,0.12) 38%, rgba(0,0,0,0.05) 65%, transparent)',
                            }}
                          />

                          {/* Delete action on hover */}
                          {magazines.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                haptic('medium');
                                onDelete(mag.id);
                              }}
                              className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full bg-black/40 text-white/95 hover:bg-[#FF3B30] opacity-0 group-hover:opacity-100 transition backdrop-blur-md"
                              title="删除"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Minimalist Architectural Shelf Ledge */}
              <div className="relative h-3.5 rounded-full bg-gradient-to-b from-[#FFFFFF] via-[#ECECEF] to-[#DDDDE3] shadow-[0_14px_28px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
