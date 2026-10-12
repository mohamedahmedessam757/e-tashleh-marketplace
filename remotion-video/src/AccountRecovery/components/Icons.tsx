import React from "react";

/** Lucide-faithful icons matching Frontend auth + admin recovery UI. */
type IconProps = { size?: number; color?: string; strokeWidth?: number };

const base = (size: number, color: string, strokeWidth: number, children: React.ReactNode) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>,
  );

export const IconShieldCheck: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="m9 12 2 2 4-4" />
    </>,
  );

export const IconShieldAlert: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>,
  );

export const IconCheckCircle: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>,
  );

export const IconCheckCircle2: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>,
  );

export const IconUser: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>,
  );

export const IconStore: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <path d="M10 12h4" />
      <path d="M2 7h20" />
      <path d="M12 12v10" />
    </>,
  );

export const IconPhone: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <path d="M12 18h.01" />
    </>,
  );

export const IconMail: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>,
  );

export const IconXCircle: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </>,
  );

export const IconCopy: React.FC<IconProps> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  base(
    size,
    color,
    strokeWidth,
    <>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>,
  );
