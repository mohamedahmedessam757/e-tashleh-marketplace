import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { Bell, Menu, User } from 'lucide-react';
import './index.css';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import {
  OFFICIAL_LAUNCH_AT,
  OfficialLaunchNotice,
} from './components/dashboard/customer/OfficialLaunchNotice';

const BEFORE = Date.parse('2026-12-07T20:00:00+04:00');
const AFTER = OFFICIAL_LAUNCH_AT;

const Preview: React.FC = () => {
  const { language, setLanguage, dir } = useLanguage();
  const [afterLaunch, setAfterLaunch] = useState(false);
  const isAr = language === 'ar';

  return (
    <div dir={dir} className="min-h-screen bg-[#0F0E0C] text-white">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/5 bg-[#0F0E0C]/95 px-4 py-4 md:px-6">
        <div className="flex items-center gap-4">
          <div className="rounded-full p-2 text-white/60">
            <Menu size={24} />
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden h-12 w-12 items-center justify-center rounded-xl border border-gold-500/20 bg-gold-500/10 md:flex">
              <img src="/logo.png" alt="Logo" className="h-8 w-8 object-contain brightness-0 invert" />
            </div>
            <span className="hidden text-xl font-bold tracking-wide md:block">E-TASHLEH</span>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[#151310] p-1 shadow-lg">
          <div className="rounded-full p-2.5 text-white/60">
            <Bell size={20} />
          </div>
          <div className="mx-1 h-6 w-px bg-white/10" />
          <div className="flex items-center gap-3 py-1 pl-1 pr-3">
            <div className="hidden text-right sm:block">
              <div className="mb-0.5 flex justify-end">
                <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/60">CUSTOMER</span>
              </div>
              <div className="text-xs font-bold text-white">{isAr ? 'عميل جديد' : 'New customer'}</div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A1814] ring-1 ring-[#A88B3E]">
              <User size={16} className="text-[#E6C56A]" />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
        <OfficialLaunchNotice now={afterLaunch ? AFTER : BEFORE} />

        {afterLaunch && (
          <p className="rounded-2xl border border-white/10 px-4 py-3 text-xs text-white/50">
            {isAr
              ? 'بعد 1 يناير 2027 الشريط يختفي من الرئيسية والصفحة تبقى كما هي.'
              : 'After 1 January 2027 the banner leaves Home and the page stays the same.'}
          </p>
        )}

        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#A88B3E] to-[#655020] shadow-2xl">
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 p-4 md:flex-row md:items-center md:p-10">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-white/90">
                <span className="h-2 w-2 rounded-full bg-green-400" />
                {isAr ? 'مرحباً بك عميل جديد' : 'Welcome, new customer'}
              </div>
              <h1 className="mb-2 text-3xl font-bold md:text-4xl">
                {isAr ? 'هل تحتاج لقطعة غيار؟' : 'Need a spare part?'}
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-white/80 md:text-base">
                {isAr
                  ? 'أنشئ طلبك الآن وسنقوم بالبحث عن أفضل العروض لك من شبكة موردينا المعتمدين.'
                  : 'Create your request now and we will search for the best offers from our certified suppliers.'}
              </p>
            </div>
            <div className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-white px-8 py-4 font-bold text-[#8A6A2F] md:w-auto">
              {isAr ? 'طلب جديد' : 'New Order'}
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-4 left-1/2 z-50 flex w-[min(100%-2rem,42rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-[#151310]/95 px-3 py-2 backdrop-blur">
        <span className="px-1 text-[11px] text-white/50">
          {isAr ? 'معاينة محلية — الرئيسية للعميل' : 'Local preview — customer Home'}
        </span>
        <button
          type="button"
          onClick={() => setLanguage(isAr ? 'en' : 'ar')}
          className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/80"
        >
          {isAr ? 'English' : 'العربية'}
        </button>
        <button
          type="button"
          onClick={() => setAfterLaunch(false)}
          className={`rounded-full px-3 py-1.5 text-xs ${!afterLaunch ? 'bg-[#A88B3E] text-white' : 'border border-white/15 text-white/70'}`}
        >
          {isAr ? 'قبل 1 يناير' : 'Before 1 Jan'}
        </button>
        <button
          type="button"
          onClick={() => setAfterLaunch(true)}
          className={`rounded-full px-3 py-1.5 text-xs ${afterLaunch ? 'bg-[#A88B3E] text-white' : 'border border-white/15 text-white/70'}`}
        >
          {isAr ? 'بعد 1 يناير' : 'After 1 Jan'}
        </button>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <Preview />
  </LanguageProvider>,
);
