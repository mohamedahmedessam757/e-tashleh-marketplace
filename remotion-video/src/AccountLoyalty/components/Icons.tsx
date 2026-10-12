import React from "react";

/** Lucide-faithful icons matching LoyaltyPage + WalletView. */
type P = { size?: number; color?: string; strokeWidth?: number; fill?: string };

const svg = (size: number, color: string, sw: number, children: React.ReactNode, fill = "none") => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={fill}
    stroke={color}
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
);

export const IconTrophy: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </>
    ),
  );

export const IconCrown: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />));

export const IconStar: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2, fill = "none" }) =>
  svg(
    size,
    color,
    strokeWidth,
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
    fill,
  );

export const IconShield: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />));

export const IconZap: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, (<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />));

export const IconWallet: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
        <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
      </>
    ),
  );

export const IconTrendingUp: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </>
    ),
  );

export const IconShoppingBag: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </>
    ),
  );

export const IconStarFilled: React.FC<P> = ({ size = 20, color = "currentColor" }) =>
  svg(
    size,
    color,
    0,
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
    color,
  );

export const IconArrowUpRight: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M7 17 17 7" />
        <path d="M7 7h10v10" />
      </>
    ),
  );

export const IconDownload: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" x2="12" y1="15" y2="3" />
      </>
    ),
  );
