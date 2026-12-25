import React from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { haptic } from '../utils/haptics';

export type DeviceMode = 'desktop' | 'mobile';

interface DeviceModeToggleProps {
  mode: DeviceMode;
  onChange: (mode: DeviceMode) => void;
  className?: string;
}

export const DeviceModeToggle: React.FC<DeviceModeToggleProps> = ({
  mode,
  onChange,
  className = '',
}) => {
  const isMobile = mode === 'mobile';

  return (
    <div
      className={`inline-flex items-center p-1 rounded-full bg-white/85 backdrop-blur-2xl border border-black/[0.07] shadow-[0_10px_30px_rgba(0,0,0,0.09),inset_0_1px_0_rgba(255,255,255,0.95)] select-none whitespace-nowrap shrink-0 ${className}`}
      role="group"
      aria-label="切换电脑端与移动版"
    >
      <div className="relative grid grid-cols-2 items-center">
        {/* Spring-gliding obsidian pill thumb */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 bottom-0 left-0 w-1/2 rounded-full bg-[#1D1D1F] shadow-[0_3px_10px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.2)] transition-transform duration-400 ease-[cubic-bezier(0.34,1.35,0.64,1)]"
          style={{
            transform: isMobile ? 'translateX(100%)' : 'translateX(0%)',
          }}
        />

        <button
          type="button"
          onClick={() => {
            haptic('tick');
            onChange('desktop');
          }}
          className={`group relative z-10 flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-250 active:scale-[0.95] ${
            !isMobile ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
          title="电脑端视图"
        >
          <Monitor className="w-4 h-4 stroke-[2.1] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110" />
          <span>电脑</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptic('tick');
            onChange('mobile');
          }}
          className={`group relative z-10 flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-250 active:scale-[0.95] ${
            isMobile ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
          title="移动版视图"
        >
          <Smartphone className="w-4 h-4 stroke-[2.1] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:-rotate-6" />
          <span>移动</span>
        </button>
      </div>
    </div>
  );
};
