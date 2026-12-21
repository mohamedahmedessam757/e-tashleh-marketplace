import React, { useLayoutEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  MessageCircle,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageToggle } from './ui/LanguageToggle';
import { usePublicConfig } from '../hooks/usePublicConfig';
import { mergeCarRepair, toCarRepairView } from '../utils/carRepairContent';
import type { CarRepairConfig } from '../types/carRepair';

interface CarRepairLandingProps {
  onBack: () => void;
}

const OFFER_ICONS = [Wrench, ShieldCheck, ClipboardCheck, Wrench, Camera, ClipboardCheck, Truck, Truck];

export const CarRepairLanding: React.FC<CarRepairLandingProps> = ({ onBack }) => {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const reduceMotion = useReducedMotion();
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const { config } = usePublicConfig();
  const raw = (config?.general as Record<string, unknown> | undefined)?.carRepair as Partial<CarRepairConfig> | undefined;
  const cms = toCarRepairView(mergeCarRepair(raw), isAr);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  const fade = reduceMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } };

  if (!cms.enabled) {
    return (
      <div className="min-h-screen bg-[#1A1814] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl border border-gold-500/20 bg-[#151310] p-8 text-center">
          <p className="text-lg font-bold text-gold-400">{cms.unavailable}</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-6 px-6 py-3 rounded-xl bg-gold-500 text-black font-black"
          >
            {t.common.back}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1A1814] text-white relative overflow-x-hidden">
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-12%] end-[-8%] w-[min(420px,80vw)] h-[min(420px,80vw)] bg-gold-500/10 rounded-full blur-[110px]" />
        <div className="absolute bottom-[-10%] start-[-6%] w-[min(360px,70vw)] h-[min(360px,70vw)] bg-[#8d7844]/10 rounded-full blur-[100px]" />
      </div>

      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#1A1814]/85 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
          >
            <BackIcon size={18} aria-hidden="true" />
            <span className="text-sm font-bold">{t.common.back}</span>
          </button>
          <LanguageToggle compact />
        </div>
      </header>

      <main className="relative z-10">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8 md:pt-16 md:pb-12">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fade}
            transition={{ duration: 0.45 }}
            className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center"
          >
            <div className="space-y-5 text-start min-w-0">
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black leading-tight text-white break-words">
                {cms.heroTitle}
              </h1>
              <p className="text-base md:text-xl text-white/75 leading-relaxed">{cms.heroLead}</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <p className="rounded-2xl border border-gold-500/25 bg-gold-500/10 px-4 py-4 text-gold-200 font-bold leading-relaxed">
                  {cms.question1}
                </p>
                <p className="rounded-2xl border border-gold-500/25 bg-gold-500/10 px-4 py-4 text-gold-200 font-bold leading-relaxed">
                  {cms.question2}
                </p>
              </div>
              <p className="text-base md:text-lg text-white/80 leading-relaxed">{cms.intro}</p>
              {cms.whatsappHref && (
                <a
                  href={cms.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#1f8f4e] hover:bg-[#187a42] text-white font-black px-5 py-3 transition-colors"
                >
                  <MessageCircle size={20} aria-hidden="true" />
                  <span>{cms.whatsappLabel}</span>
                  <span dir="ltr">{cms.whatsappNumber}</span>
                </a>
              )}
            </div>
            <div className="flex justify-center min-w-0">
              <img
                src="/landing/car-repair-640.webp"
                srcSet="/landing/car-repair-640.webp 640w, /landing/car-repair-960.webp 960w"
                sizes="(max-width: 1024px) 280px, 420px"
                alt={cms.imageAlt}
                width={420}
                height={420}
                decoding="async"
                className="w-56 sm:w-72 md:w-80 lg:w-full max-w-[420px] h-auto object-contain"
              />
            </div>
          </motion.div>
        </section>

        <section className="border-y border-white/5 bg-[#151310]/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
            <h2 className="text-2xl md:text-4xl font-black text-gold-400 mb-8">{cms.offersTitle}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {cms.offers.map((item, index) => {
                const Icon = OFFER_ICONS[index] || CheckCircle2;
                return (
                  <motion.article
                    key={`${item}-${index}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.35, delay: reduceMotion ? 0 : Math.min(index, 4) * 0.04 }}
                    className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-5"
                  >
                    <span className="w-11 h-11 rounded-xl bg-gold-500/10 text-gold-400 flex items-center justify-center shrink-0">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <p className="text-sm md:text-base text-white/90 leading-relaxed font-semibold">{item}</p>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <div className="rounded-[2rem] border border-gold-500/20 bg-gradient-to-br from-[#221e18] to-[#12100E] p-6 md:p-10 space-y-4">
            <h2 className="text-2xl md:text-4xl font-black text-white">{cms.whyTitle}</h2>
            <p className="text-xl md:text-2xl font-black text-gold-400 leading-relaxed">{cms.whyLead}</p>
            <p className="text-base md:text-lg text-white/80 leading-relaxed">{cms.whyBody}</p>
          </div>
        </section>

        <section className="border-y border-white/5 bg-[#151310]/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16 grid lg:grid-cols-2 gap-8">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-gold-400 mb-6">{cms.conditionsTitle}</h2>
              <ul className="space-y-3">
                {cms.conditions.map((item, index) => (
                  <li key={`${item}-${index}`} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <CheckCircle2 size={20} className="text-gold-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="text-white/90 leading-relaxed font-semibold">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-gold-400 mb-6">{cms.startTitle}</h2>
              <ol className="space-y-3">
                {cms.steps.map((item, index) => (
                  <li key={`${item}-${index}`} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <span className="w-8 h-8 rounded-full bg-gold-500 text-black font-black flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <span className="text-white/90 leading-relaxed font-semibold">{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <div className="rounded-[2rem] border border-[#1f8f4e]/40 bg-[#102016] p-6 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div>
              <p className="text-sm font-bold text-white/60">{cms.whatsappLabel}</p>
              <p className="text-2xl md:text-4xl font-black text-white mt-2" dir="ltr">{cms.whatsappNumber}</p>
            </div>
            {cms.whatsappHref && (
              <a
                href={cms.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1f8f4e] hover:bg-[#187a42] text-white font-black px-6 py-4 transition-colors"
              >
                <MessageCircle size={22} aria-hidden="true" />
                <span>{cms.whatsappLabel}</span>
                <ArrowIcon size={18} aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
