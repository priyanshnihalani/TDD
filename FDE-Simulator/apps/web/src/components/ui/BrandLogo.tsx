import React from 'react';

interface BrandLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export const FieldSpecMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    className={`shrink-0 shadow-[2px_2px_0_0_#23211E] rounded-sm ${className}`}
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="1.5"
      width="33"
      height="33"
      rx="3"
      fill="#FAF6EC"
      stroke="#23211E"
      strokeWidth="2.4"
    />
    <path
      d="M2 10H6M2 26H6M30 10H34M30 26H34"
      stroke="#215294"
      strokeWidth="1.4"
      strokeOpacity="0.45"
    />
    {/* Architect's compass / drafting F-S geometry */}
    <path
      d="M11 26L18 9L25 26"
      stroke="#23211E"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M13 19.5H23"
      stroke="#9C5B2E"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="18" cy="9" r="3.1" fill="#2E5E4E" stroke="#23211E" strokeWidth="1.5" />
    <circle cx="26.5" cy="25.5" r="2.3" fill="#215294" />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({ subtitle, compact = false }) => (
  <div className="flex items-center gap-2.5">
    <FieldSpecMark className={compact ? 'w-7 h-7' : 'w-8 h-8'} />
    <div className="leading-none">
      <div className="flex items-center gap-1.5">
        <span className="font-extrabold text-base tracking-tight text-[#23211E]">
          FieldSpec
        </span>
      </div>
      {subtitle && (
        <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#5C5346] mt-0.5">
          {subtitle}
        </div>
      )}
    </div>
  </div>
);
