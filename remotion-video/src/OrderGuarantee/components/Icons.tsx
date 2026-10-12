import React from "react";

type P = { size?: number; color?: string; strokeWidth?: number };

const svg = (size: number, color: string, sw: number, children: React.ReactNode) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
);

export const IconShield: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
  );

export const IconShieldCheck: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  );

export const IconClock: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </>
    ),
  );

export const IconPackage: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
        <path d="M12 22V12" />
        <polyline points="3.29 7 12 12 20.71 7" />
      </>
    ),
  );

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

export const IconLock: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </>
    ),
  );

export const IconRefreshCcw: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
      </>
    ),
  );

export const IconAlertTriangle: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </>
    ),
  );

export const IconCheckCircle2: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  );

export const IconTruck: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
        <path d="M15 18H9" />
        <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
        <circle cx="17" cy="18" r="2" />
        <circle cx="7" cy="18" r="2" />
      </>
    ),
  );

export const IconExternalLink: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M15 3h6v6" />
        <path d="M10 14 21 3" />
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      </>
    ),
  );

export const IconAlertCircle: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="12" cy="12" r="10" />
        <line x1="12" x2="12" y1="8" y2="12" />
        <line x1="12" x2="12.01" y1="16" y2="16" />
      </>
    ),
  );

export const IconUser: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
  );

export const IconStore: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <path d="M10 12h4" />
        <path d="M2 7h20" />
        <path d="M12 12v10" />
      </>
    ),
  );
