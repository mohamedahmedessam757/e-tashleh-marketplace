import React from 'react';
import { IconArrowLeft, IconArrowRight } from '../ui/RoleIcons';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePublicConfig } from '../../hooks/usePublicConfig';
import { mergeCarRepair, toCarRepairView } from '../../utils/carRepairContent';
import type { CarRepairConfig } from '../../types/carRepair';

interface HomeCarRepairCtaProps {
  onClick: () => void;
}

export const HomeCarRepairCta: React.FC<HomeCarRepairCtaProps> = ({ onClick }) => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const ArrowIcon = isAr ? IconArrowLeft : IconArrowRight;
  const { config } = usePublicConfig();
  const raw = (config?.general as Record<string, unknown> | undefined)?.carRepair as Partial<CarRepairConfig> | undefined;
  const cms = toCarRepairView(mergeCarRepair(raw), isAr);

  if (!cms.enabled) return null;

  const desc = [cms.buttonLine2, cms.buttonLine3].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={onClick}
      className="stagger-item md:order-4 w-full min-h-[64px] md:min-h-[76px] lg:min-h-[92px] group relative overflow-hidden rounded-xl p-3 md:p-4 lg:px-6 flex items-center justify-between gap-2 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      style={{
        animationDelay: '0.4s',
        background: 'linear-gradient(135deg, rgba(156, 138, 90, 0.9), rgba(138, 120, 75, 0.8))',
        border: '1px solid rgba(156, 138, 90, 0.5)',
        boxShadow: '0 4px 20px rgba(156, 138, 90, 0.2)',
      }}
    >
      <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
      <span className="relative flex items-center gap-2 md:gap-4 min-w-0">
        <span className="w-8 h-8 md:w-10 md:h-10 lg:w-12 lg:h-12 rounded-full bg-black/20 flex items-center justify-center shrink-0 overflow-hidden">
          <img
            src="/landing/car-repair-160.webp"
            srcSet="/landing/car-repair-160.webp 160w, /landing/car-repair-320.webp 320w"
            sizes="48px"
            alt={cms.imageAlt}
            width={48}
            height={48}
            loading="lazy"
            decoding="async"
            className="w-7 h-7 md:w-9 md:h-9 lg:w-11 lg:h-11 object-contain"
          />
        </span>
        <span className="flex flex-col items-start text-start min-w-0">
          <span className="text-sm md:text-lg lg:text-xl font-bold text-white leading-tight">{cms.buttonLine1}</span>
          {desc ? <span className="text-[11px] md:text-xs lg:text-sm text-white/80 leading-snug mt-0.5">{desc}</span> : null}
        </span>
      </span>
      <ArrowIcon size={18} className="relative text-white/80 group-hover:text-white transition-colors shrink-0" />
    </button>
  );
};
