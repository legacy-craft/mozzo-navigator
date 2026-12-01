import React from 'react';

interface IconProps {
  className?: string;
}

export const NetscapeBackIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} shapeRendering="crispEdges">
    <path
      d="M12 4L3 12l9 8v-5h9V9h-9V4z"
      fill="#38b858"
      stroke="#1a3d24"
      strokeWidth="1.4"
      strokeLinejoin="miter"
    />
    <path d="M11 6.5L5.2 12H11V6.5z" fill="#8ef5a7" />
    <path d="M12 10h8v2h-8z" fill="#63db81" />
    <path d="M5.5 12L11 17.5V12H5.5z" fill="#1e7d38" />
  </svg>
);

export const NetscapeForwardIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} shapeRendering="crispEdges">
    <path
      d="M12 4l9 8-9 8v-5H3V9h9V4z"
      fill="#38b858"
      stroke="#1a3d24"
      strokeWidth="1.4"
      strokeLinejoin="miter"
    />
    <path d="M13 6.5L18.8 12H13V6.5z" fill="#8ef5a7" />
    <path d="M4 10h8v2H4z" fill="#63db81" />
    <path d="M18.5 12L13 17.5V12h5.5z" fill="#1e7d38" />
  </svg>
);

export const NetscapeReloadIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path d="M6 3h9l4 4v13H6V3z" fill="#ffffff" stroke="#404040" strokeWidth="1.2" />
    <path d="M15 3v4h4" fill="#d0d0d0" stroke="#404040" strokeWidth="1" />
    <path
      d="M16.5 13.5a4.5 4.5 0 1 1-1.3-3.2"
      fill="none"
      stroke="#4b47b8"
      strokeWidth="2.4"
      strokeLinecap="square"
    />
    <path d="M17.5 7.5l-.2 4-3.8-.8 4-3.2z" fill="#4b47b8" stroke="#1e1b66" strokeWidth="0.7" />
  </svg>
);

export const NetscapeHomeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="15" y="4" width="3" height="5" fill="#9c4a32" stroke="#301810" strokeWidth="1" />
    <path d="M2 12L12 3l10 9H2z" fill="#b84a32" stroke="#301810" strokeWidth="1.2" />
    <path d="M12 4.2L4.2 11.2h15.6L12 4.2z" fill="#d8684e" />
    <rect x="5" y="12" width="14" height="8.5" fill="#dcdcf0" stroke="#303850" strokeWidth="1.2" />
    <rect x="7" y="14" width="4" height="3.5" fill="#f7d560" stroke="#404040" strokeWidth="0.9" />
    <rect x="13" y="14" width="3.5" height="6.5" fill="#6b5038" stroke="#302010" strokeWidth="0.9" />
    <rect x="2" y="20" width="20" height="2.2" fill="#3a944a" />
  </svg>
);

export const NetscapeSearchIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <circle cx="9" cy="10" r="6" fill="#ffdf4d" opacity="0.9" />
    <path d="M9 2v2M9 16v2M2 10h2M14 10h2M4 5l1.5 1.5M12.5 13.5L14 15" stroke="#d49300" strokeWidth="1.3" />
    <circle cx="11" cy="11" r="5.2" fill="#cce8ff" stroke="#1e3c78" strokeWidth="1.8" />
    <path d="M8.5 9.5a3 3 0 0 1 3-2.5" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M15 15l5.5 5.5" stroke="#404040" strokeWidth="3" strokeLinecap="round" />
    <path d="M15 15l5.5 5.5" stroke="#8a6030" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const NetscapeMozzoIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="2" y="3" width="20" height="15" rx="1" fill="#d8d8d8" stroke="#404040" strokeWidth="1.3" />
    <rect x="4" y="5" width="16" height="11" fill="#0f2537" stroke="#202020" strokeWidth="0.8" />
    <path d="M12 6.5v6.5M12.5 7l4.2 5.2H12.5z" fill="#ffffff" stroke="#ffffff" strokeWidth="0.6" />
    <path d="M11.5 7.8L8 12.2h3.5z" fill="#93c5fd" />
    <path d="M6.5 13.2h11l-1.5 1.8H8z" fill="#f8fafc" />
    <rect x="8" y="18" width="8" height="2" fill="#a0a0a0" stroke="#404040" strokeWidth="1" />
    <rect x="5" y="20" width="14" height="1.8" fill="#808080" />
  </svg>
);

export const NetscapePrintIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <rect x="6" y="3" width="12" height="7" fill="#ffffff" stroke="#404040" strokeWidth="1.2" />
    <path d="M8 5.5h8M8 7.5h6" stroke="#4b6ea8" strokeWidth="1" />
    <rect x="2.5" y="9.5" width="19" height="8.5" rx="1" fill="#d6d2c4" stroke="#404040" strokeWidth="1.3" />
    <rect x="4.5" y="11" width="15" height="2" fill="#8c887c" />
    <rect x="6" y="15" width="12" height="5.5" fill="#ffffff" stroke="#404040" strokeWidth="1.1" />
    <circle cx="17.5" cy="14" r="1" fill="#22a048" />
  </svg>
);

export const NetscapeSecurityIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path
      d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10"
      fill="none"
      stroke="#505868"
      strokeWidth="2.4"
    />
    <rect x="5" y="10" width="14" height="10.5" rx="1" fill="#f2c438" stroke="#5c4206" strokeWidth="1.3" />
    <rect x="6.5" y="11.5" width="4" height="7.5" fill="#ffe680" />
    <rect x="5" y="14" width="14" height="2.4" fill="#2c5aa0" />
    <circle cx="12" cy="15.2" r="1.4" fill="#c82828" stroke="#400000" strokeWidth="0.6" />
  </svg>
);

export const NetscapeStopIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className}>
    <path
      d="M8.5 3h7l5.5 5.5v7L15.5 21h-7L3 15.5v-7L8.5 3z"
      fill="#c92a2a"
      stroke="#401010"
      strokeWidth="1.4"
    />
    <path
      d="M9 4.5h6l4.5 4.5v6L15 19.5H9L4.5 15V9L9 4.5z"
      fill="none"
      stroke="#ff8a8a"
      strokeWidth="1"
    />
    <rect x="8.5" y="8.5" width="7" height="7" fill="#ffffff" opacity="0.92" />
  </svg>
);

export const NetscapeBookmarksFolderIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <path d="M1.5 3.5h5l1.5 1.5h6.5v8h-13v-9.5z" fill="#7cb3e8" stroke="#284c78" strokeWidth="1.1" />
    <path d="M2.5 5.5h11v6.5h-11z" fill="#a8d1f7" />
    <path d="M10.5 3v6l1.5-1.2 1.5 1.2V3h-3z" fill="#d93838" stroke="#5e1212" strokeWidth="0.6" />
  </svg>
);

export const NetscapeLocationPageIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <path d="M3 1.5h7l3 3V14.5H3V1.5z" fill="#ffffff" stroke="#404040" strokeWidth="1.1" />
    <path d="M10 1.5v3h3" fill="#b8e0a0" stroke="#404040" strokeWidth="0.9" />
    <path d="M5 7h6M5 9.5h6M5 12h4" stroke="#2f6690" strokeWidth="1.1" />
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
    <path d="M11.5 2L14 4.5 6 12.5 2.5 13.5 3.5 10 11.5 2z" fill="#2c9e8b" stroke="#144a42" strokeWidth="1" />
    <path d="M10.5 3l2.5 2.5" stroke="#a6f0e3" strokeWidth="1.2" />
  </svg>
);

export const NetscapeChannelIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 16 16" className={className}>
    <rect x="2" y="3" width="12" height="10" rx="1" fill="#88a8d8" stroke="#284068" strokeWidth="1.1" />
    <path d="M2 6h12" stroke="#284068" strokeWidth="1" />
    <rect x="4" y="8" width="4" height="3" fill="#ffdf60" stroke="#504010" strokeWidth="0.7" />
  </svg>
);
