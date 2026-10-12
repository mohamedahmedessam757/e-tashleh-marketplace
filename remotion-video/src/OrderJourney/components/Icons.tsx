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

export const IconSearch: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="11" cy="11" r="8" />
        <line x1="21" x2="16.65" y1="21" y2="16.65" />
      </>
    ),
  );

export const IconMapPin: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
  );

export const IconRoute: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="6" cy="19" r="3" />
        <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
        <circle cx="18" cy="5" r="3" />
      </>
    ),
  );

export const IconStar: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
  );

export const IconCar: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <path d="M9 17h6" />
        <circle cx="17" cy="17" r="2" />
      </>
    ),
  );

export const IconCalendar: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
        <line x1="16" x2="16" y1="2" y2="6" />
        <line x1="8" x2="8" y1="2" y2="6" />
        <line x1="3" x2="21" y1="10" y2="10" />
      </>
    ),
  );

export const IconHash: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <line x1="4" x2="20" y1="9" y2="9" />
        <line x1="4" x2="20" y1="15" y2="15" />
        <line x1="10" x2="8" y1="3" y2="21" />
        <line x1="16" x2="14" y1="3" y2="21" />
      </>
    ),
  );

export const IconCamera: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
      </>
    ),
  );

export const IconInfo: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </>
    ),
  );

export const IconUploadCloud: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
        <path d="M12 12v9" />
        <path d="m16 16-4-4-4 4" />
      </>
    ),
  );

export const IconCheck: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, <path d="M20 6 9 17l-5-5" />);

export const IconBell: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </>
    ),
  );

export const IconMessageCircle: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />);

export const IconMail: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </>
    ),
  );

export const IconArrowLeft: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="m12 19-7-7 7-7" />
        <path d="M19 12H5" />
      </>
    ),
  );

export const IconTag: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
        <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
      </>
    ),
  );

export const IconChevronLeft: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, <path d="m15 18-6-6 6-6" />);

export const IconChevronRight: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, <path d="m9 18 6-6-6-6" />);

export const IconChevronDown: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(size, color, strokeWidth, <path d="m6 9 6 6 6-6" />);

export const IconHelpCircle: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <path d="M12 17h.01" />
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
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </>
    ),
  );

export const IconVideo: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.42V7.94a.5.5 0 0 0-.777-.42L16 11" />
        <rect width="14" height="12" x="2" y="6" rx="2" />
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
        <path d="M21.801 10A10 10 0 1 1 17 3.335" />
        <path d="m9 11 3 3L22 4" />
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
        <path d="m3.3 7 8.7 5 8.7-5" />
      </>
    ),
  );

export const IconSettings: React.FC<P> = ({ size = 20, color = "currentColor", strokeWidth = 2 }) =>
  svg(
    size,
    color,
    strokeWidth,
    (
      <>
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
  );