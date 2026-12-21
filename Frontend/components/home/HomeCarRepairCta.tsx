import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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
  const Arrow = isAr ? ArrowLeft : ArrowRight;
  const { config } = usePublicConfig();
  const raw = (config?.general as Record<string, unknown> | undefined)?.carRepair as Partial<CarRepairConfig> | undefined;
  const cms = toCarRepairView(mergeCarRepair(raw), isAr);

  if (!cms.enabled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="stagger-item md:order-4 w-full h-full min-h-[64px] md:min-h-[76px] lg:min-h-[92px] rounded-xl p-3 md:p-4 lg:px-6 flex items-center justify-between gap-2 text-start transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0C36A]"
      style={{
        animationDelay: '0.4s',
        background: 'linear-gradient(135deg, #5c4e34 0%, #4c422c 46%, #3d3526 100%)',
        border: '1px solid rgba(196, 169, 92, 0.38)',
        boxShadow: '0 4px 20px rgba(156, 138, 90, 0.2)',
      }}
    >
      <span className="flex items-center gap-2 md:gap-3 min-w-0">
        <img
          src="/landing/car-repair-160.webp"
          srcSet="/landing/car-repair-160.webp 160w, /landing/car-repair-320.webp 320w"
          sizes="64px"
          alt={cms.imageAlt}
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          className="h-9 w-9 md:h-12 md:w-12 lg:h-14 lg:w-14 object-contain shrink-0"
        />
        <span className="flex flex-col items-start min-w-0">
          <span className="text-sm md:text-lg lg:text-xl font-bold text-white leading-tight">{cms.buttonLine1}</span>
          <span className="text-[11px] md:text-xs lg:text-sm font-bold text-white leading-none mt-0.5">{cms.buttonLine2}</span>
          <span className="text-[11px] md:text-xs lg:text-sm font-bold leading-none mt-0.5" style={{ color: '#E0B463' }}>{cms.buttonLine3}</span>
        </span>
      </span>
      <Arrow className="text-[#E0B463] shrink-0" size={18} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
};
