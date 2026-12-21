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
      className="stagger-item car-repair-banner w-full overflow-hidden rounded-[1.35rem] sm:rounded-[1.75rem] md:rounded-[2.15rem] px-3 sm:px-5 md:px-8 flex items-center gap-2 sm:gap-4 md:gap-6 text-center transition-transform duration-300 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E0C36A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1814]"
      style={{
        animationDelay: '0.32s',
        aspectRatio: '1038 / 381',
        background: 'linear-gradient(135deg, #5c4e34 0%, #4c422c 46%, #3d3526 100%)',
        border: '1px solid rgba(196, 169, 92, 0.38)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.32)',
      }}
    >
      <img
        src="/landing/car-repair-320.webp"
        srcSet="/landing/car-repair-320.webp 320w, /landing/car-repair-640.webp 640w, /landing/car-repair-960.webp 960w"
        sizes="(max-width: 640px) 28vw, 280px"
        alt={cms.imageAlt}
        width={280}
        height={280}
        loading="lazy"
        decoding="async"
        className="h-[78%] w-auto max-w-[30%] object-contain shrink-0"
      />
      <span className="flex-1 flex flex-col items-center justify-center min-w-0 px-1">
        <span className="car-repair-line1 font-bold text-white leading-[1.05]">{cms.buttonLine1}</span>
        <span className="car-repair-line2 font-bold text-white leading-[1.15] mt-[0.12em]">{cms.buttonLine2}</span>
        <span className="car-repair-line3 font-bold leading-[1.15] mt-[0.18em]" style={{ color: '#E0B463' }}>{cms.buttonLine3}</span>
      </span>
      <Arrow className="text-[#E0B463] shrink-0 w-6 h-6 sm:w-8 sm:h-8 md:w-10 md:h-10" strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
};
