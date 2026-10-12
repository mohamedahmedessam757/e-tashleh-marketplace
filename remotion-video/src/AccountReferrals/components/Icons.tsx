import React from "react";

type P = { size?: number; color?: string; strokeWidth?: number };

const svg = (size: number, color: string, sw: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const IconTrophy: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></>));

export const IconShare2: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.59 13.51 6.83 3.98" /><path d="m15.41 6.51-6.82 3.98" /></>));

export const IconCopy: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>));

export const IconCheckCircle2: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>));

export const IconUserPlus: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></>));

export const IconUsers: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>));

export const IconWallet: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /></>));

export const IconStar: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></>));

export const IconHistory: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></>));

export const IconMessageCircle: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></>));

export const IconSend: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>));

export const IconMail: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>));

export const IconStore: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" /><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><path d="M10 12h4" /><path d="M2 7h20" /><path d="M12 12v10" /></>));

export const IconUser: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>));

export const IconSparkles: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /></>));
