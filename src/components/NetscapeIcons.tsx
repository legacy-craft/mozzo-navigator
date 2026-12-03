import React from 'react';

interface IconProps {
  className?: string;
}

export const NetscapeBackIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} shapeRendering="crispEdges">
    <path d="M13 5L4 13l9 8v-5h9v-6h-9V5z" fill="#707070" opacity="0.55" />
    <path
      d="M12 4L3 12l9 8v-5h9V9h-9V4z"
      fill="#2eb852"
      stroke="#12381c"
      strokeWidth="1.3"
      strokeLinejoin="miter"
    />
    <path d="M11 6.2L5 12h6V6.2z" fill="#92f7aa" />
    <path d="M11.5 9.8H20v2h-8.5z" fill="#6ae088" />
    <path d="M5.2 12L11 17.6V12H5.2z" fill="#1b7834" />
  </svg>
);

export const NetscapeForwardIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} shapeRendering="crispEdges">
    <path d="M13 5l9 8-9 8v-5H4v-6h9V5z" fill="#707070" opacity="0.55" />
    <path
      d="M12 4l9 8-9 8v-5H3V9h9V4z"
      fill="#2eb852"
      stroke="#12381c"
      strokeWidth="1.3"
      strokeLinejoin="miter"
    />
    <path d="M13 6.2L19 12h-6V6.2z" fill="#92f7aa" />
    <path d="M4 9.8h8.5v2H4z" fill="#6ae088" />
    <path d="M18.8 12L13 17.6V12h5.8z" fill="#1b7834" />
  </svg>
);

export const NetscapeReloadIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path d="M5.5 3.5h8.5l4 4v13h-12.5v-17z" fill="#ffffff" stroke="#404040" strokeWidth="1.2" />
    <path d="M14 3.5v4h4" fill="#d8d8d8" stroke="#404040" strokeWidth="1" />
    <path d="M7.5 10h5M7.5 13h4" stroke="#90a8c8" strokeWidth="1.1" />
    <path
      d="M18.2 14.2a4.8 4.8 0 1 1-1.6-3.9"
      fill="none"
      stroke="#1a2268"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
    <path
      d="M18.2 14.2a4.8 4.8 0 1 1-1.6-3.9"
      fill="none"
      stroke="#4452cc"
      strokeWidth="2.0"
      strokeLinecap="round"
    />
    <path d="M18.8 7.5l-.4 4.3-4.2-.9 4.6-3.4z" fill="#4452cc" stroke="#1a2268" strokeWidth="0.9" />
  </svg>
);

export const NetscapeHomeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="15.5" y="4.5" width="2.8" height="5" fill="#a84c38" stroke="#381810" strokeWidth="1" />
    <rect x="5" y="12" width="14" height="8.5" fill="#d2daf6" stroke="#2c3558" strokeWidth="1.2" />
    <path d="M2 12.2L12 3.2l10 9H2z" fill="#4c5e9e" stroke="#1e284d" strokeWidth="1.2" />
    <path d="M12 4.4L4.4 11.4h15.2L12 4.4z" fill="#6d82c8" />
    <rect x="7" y="13.8" width="4" height="3.6" fill="#ffe066" stroke="#3c4258" strokeWidth="0.9" />
    <rect x="13" y="14" width="3.5" height="6.5" fill="#80583a" stroke="#302010" strokeWidth="0.9" />
    <rect x="2" y="20" width="20" height="2.4" fill="#349648" stroke="#1d5c2a" strokeWidth="0.6" />
  </svg>
);

export const NetscapeSearchIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <circle cx="8.8" cy="9.5" r="5.5" fill="#ffe14d" />
    <path
      d="M8.8 1.5v2.2M8.8 15.2v2.2M1.2 9.5h2.2M14.2 9.5h2.2M3.2 4l1.8 1.8M12.5 13.2l1.8 1.8M3.2 15l1.8-1.8"
      stroke="#d99400"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <circle cx="11.5" cy="11.2" r="5.1" fill="#cce9ff" stroke="#1d3c7a" strokeWidth="1.8" />
    <path d="M9 9.5a2.8 2.8 0 0 1 2.8-2.3" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M15.4 15.2l5.4 5.4" stroke="#382410" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M15.4 15.2l5.4 5.4" stroke="#9e6d38" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const NetscapeMozzoIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="2.5" y="2.8" width="19" height="14.5" rx="1" fill="#dcd8cc" stroke="#404040" strokeWidth="1.2" />
    <path d="M3.5 3.8h17" stroke="#ffffff" strokeWidth="0.9" />
    <rect x="4.5" y="4.8" width="15" height="10.5" fill="#093B42" stroke="#1d2830" strokeWidth="0.9" />
    <path d="M12 6v6.5M12.4 6.5l4 5h-4z" fill="#ffffff" stroke="#ffffff" strokeWidth="0.5" />
    <path d="M11.6 7.4L8.2 11.5h3.4z" fill="#7dd3fc" />
    <path d="M6.8 12.6h10.4l-1.4 1.6H8.2z" fill="#f8fafc" />
    <rect x="8.5" y="17.3" width="7" height="2" fill="#b4b0a4" stroke="#404040" strokeWidth="1" />
    <rect x="5" y="19.3" width="14" height="2.2" fill="#9a968a" stroke="#404040" strokeWidth="0.9" />
  </svg>
);

export const NetscapePrintIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="6" y="2.8" width="12" height="7" fill="#ffffff" stroke="#404040" strokeWidth="1.2" />
    <path d="M8 5.2h8M8 7.2h5.5" stroke="#486ca8" strokeWidth="1.1" />
    <rect x="2.5" y="9.5" width="19" height="8.5" rx="1" fill="#d8d4c8" stroke="#404040" strokeWidth="1.2" />
    <path d="M3.5 10.5h17" stroke="#ffffff" strokeWidth="0.8" />
    <rect x="4.5" y="11.5" width="15" height="2" fill="#888478" />
    <rect x="6" y="15.2" width="12" height="5.5" fill="#ffffff" stroke="#404040" strokeWidth="1.1" />
    <circle cx="17.8" cy="14.2" r="1.1" fill="#24a84a" />
  </svg>
);

export const NetscapeSecurityIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="#505868" strokeWidth="2.6" />
    <path d="M8 9.8V7.6a4 4 0 0 1 8 0v2.2" fill="none" stroke="#b8c2d0" strokeWidth="1" />
    <rect x="5" y="10" width="14" height="10.5" rx="0.8" fill="#f0c030" stroke="#5c4004" strokeWidth="1.3" />
    <rect x="6.4" y="11.2" width="3.8" height="8" fill="#ffe880" />
    <rect x="5" y="13.8" width="14" height="2.6" fill="#2858a8" />
    <circle cx="12" cy="15.1" r="1.5" fill="#d02424" stroke="#480000" strokeWidth="0.7" />
  </svg>
);

export const NetscapeStopIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path d="M8.5 3h7l5.5 5.5v7L15.5 21h-7L3 15.5v-7L8.5 3z" fill="#d42c2c" stroke="#4a0c0c" strokeWidth="1.4" />
    <path d="M9 4.4h6l4.6 4.6v6L15 19.6H9L4.4 15V9L9 4.4z" fill="none" stroke="#ff8888" strokeWidth="1.1" />
    <rect x="8.2" y="8.2" width="7.6" height="7.6" fill="#ffffff" />
  </svg>
);

export const NetscapeBookmarksFolderIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <path d="M1.5 4h4.4l1.3 1.4h7.3v8.4h-13z" fill="#6f7ee6" stroke="#232c6e" strokeWidth="1" />
    <path d="M10.8 1.2L13.5 3.9 8.8 8.6 6.2 6z" fill="#0d8585" stroke="#043838" strokeWidth="0.95" />
    <path d="M7 6.2l4-4 .9.9-4 4z" fill="#4ad4ce" />
    <path d="M1.5 6.2h10.8l2.2 7.6H3.2z" fill="#a2afff" stroke="#232c6e" strokeWidth="1" />
  </svg>
);

export const NetscapeLocationPageIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <rect x="3" y="2.8" width="9.5" height="11.4" fill="#808080" opacity="0.5" />
    <path d="M2 1.8h7.2l2.3 2.3V13.3H2z" fill="#fffef0" stroke="#404058" strokeWidth="1" />
    <path d="M9.2 1.8v2.3h2.3" fill="#dcdcc0" stroke="#404058" strokeWidth="0.8" />
    <path d="M3.8 6.2h5M3.8 8.5h4.2M3.8 10.8h5" stroke="#7c98be" strokeWidth="0.9" />
    <path d="M11.8 1.4L14.5 4.1 8.2 10.4 5.4 10.9 5.9 8.1z" fill="#0d8585" stroke="#043838" strokeWidth="1" />
    <path d="M6.7 8.4L12 3.1l1 1-5.3 5.3z" fill="#4ad4ce" />
  </svg>
);

export const NetscapeRelatedGlobeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <circle cx="8" cy="8" r="6.2" fill="#3a86c8" stroke="#183858" strokeWidth="1.1" />
    <path d="M4.5 5.5c1.5-.8 3.2-.2 3.8 1.2s-.4 3.5 1.8 4.2" fill="none" stroke="#8de07a" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M2.5 8h11M8 2c-1.8 2-1.8 10 0 12" fill="none" stroke="#b3dcff" strokeWidth="0.8" />
  </svg>
);

export const NetscapePenIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <path d="M11.8 3.6L14.2 6 7 13.2l-2-.4-.4-2z" fill="#808080" opacity="0.65" />
    <path d="M11.2 2L14 4.8 6.6 12.2 3.2 12.8 3.8 9.4z" fill="#0d8585" stroke="#043838" strokeWidth="1" strokeLinejoin="miter" />
    <path d="M4.7 9.9L11.4 3.2l1.1 1.1-6.7 6.7z" fill="#4ad4ce" />
  </svg>
);

export const NetscapeChannelIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <rect x="2" y="3" width="12" height="10" rx="1" fill="#88a8d8" stroke="#284068" strokeWidth="1.1" />
    <path d="M2 6h12" stroke="#284068" strokeWidth="1" />
    <rect x="4" y="8" width="4" height="3" fill="#ffdf60" stroke="#504010" strokeWidth="0.7" />
  </svg>
);
