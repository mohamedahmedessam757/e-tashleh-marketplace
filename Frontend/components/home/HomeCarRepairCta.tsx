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
      className="stagger-item w-full rounded-[1.75rem] md:rounded-[2rem] px-3 py-3 sm:px-5 sm:py-4 md:px-7 md:py-5 flex items-center justify-between gap-3 md:gap-5 text-start transition-transform duration-300 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0C36A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1814]"
      style={{
        animationDelay: '0.32s',
        background: 'linear-gradient(135deg, #8d7844 0%, #6f5d34 48%, #5c4d2c 100%)',
        border: '1px solid rgba(224, 195, 106, 0.28)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
      }}
    >
      <span className="flex items-center gap-2 sm:gap-4 min-w-0">
        <img
          src="/landing/car-repair-160.webp"
          srcSet="/landing/car-repair-160.webp 160w, /landing/car-repair-320.webp 320w"
          sizes="(max-width: 640px) 72px, 112px"
          alt={cms.imageAlt}
          width={112}
          height={112}
          loading="lazy"
          decoding="async"
          className="w-16 h-16 sm:w-20 sm:h-20 md:w-28 md:h-28 object-contain shrink-0"
        />
        <span className="flex flex-col items-start min-w-0">
          <span className="text-base sm:text-2xl md:text-4xl font-black text-white leading-tight break-words">{cms.buttonLine1}</span>
          <span className="text-sm sm:text-lg md:text-2xl font-bold text-white/95 leading-tight mt-0.5 break-words">{cms.buttonLine2}</span>
          <span className="text-sm sm:text-lg md:text-2xl font-black text-[#E4C56A] leading-tight mt-0.5 break-words">{cms.buttonLine3}</span>
        </span>
      </span>
      <Arrow className="text-[#E4C56A] shrink-0" size={28} aria-hidden="true" />
    </button>
  );
};
