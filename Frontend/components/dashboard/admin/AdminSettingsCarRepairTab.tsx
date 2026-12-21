import React, { useState } from 'react';
import { Car, ChevronDown, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { CarRepairConfig } from '../../../types/carRepair';
import { DEFAULT_CAR_REPAIR, mergeCarRepair } from '../../../utils/carRepairContent';

interface Props {
  isAr: boolean;
  formData: { general?: { carRepair?: CarRepairConfig } };
  setFormData: React.Dispatch<React.SetStateAction<any>>;
}

const inputCls =
  'w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white font-bold outline-none focus:border-gold-500/50';

function patchCar(
  setFormData: Props['setFormData'],
  patch: Partial<CarRepairConfig> | ((prev: CarRepairConfig) => CarRepairConfig),
) {
  setFormData((prev: any) => {
    const current = mergeCarRepair(prev.general?.carRepair);
    const next = typeof patch === 'function' ? patch(current) : { ...current, ...patch };
    return {
      ...prev,
      general: { ...prev.general, carRepair: next },
    };
  });
}

function FieldPair({
  label,
  arValue,
  enValue,
  onAr,
  onEn,
  multiline,
}: {
  label: string;
  arValue: string;
  enValue: string;
  onAr: (v: string) => void;
  onEn: (v: string) => void;
  multiline?: boolean;
}) {
  const Input = multiline ? 'textarea' : 'input';
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black text-white/40 uppercase">{label}</label>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Input
          dir="rtl"
          maxLength={multiline ? 2500 : 300}
          className={`${inputCls} text-right${multiline ? ' min-h-[88px]' : ''}`}
          value={arValue}
          onChange={(e) => onAr(e.target.value)}
          placeholder="AR"
        />
        <Input
          dir="ltr"
          maxLength={multiline ? 2500 : 300}
          className={`${inputCls} text-left${multiline ? ' min-h-[88px]' : ''}`}
          value={enValue}
          onChange={(e) => onEn(e.target.value)}
          placeholder="EN"
        />
      </div>
    </div>
  );
}

function Section({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-sm font-black text-white hover:bg-white/5"
      >
        {title}
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-5 pb-5 space-y-4 border-t border-white/5 pt-4">{children}</div>}
    </div>
  );
}

function ListEditor({
  isAr,
  title,
  arItems,
  enItems,
  onChange,
}: {
  isAr: boolean;
  title: string;
  arItems: string[];
  enItems: string[];
  onChange: (ar: string[], en: string[]) => void;
}) {
  const count = Math.max(arItems.length, enItems.length);
  const rows = Array.from({ length: count }, (_, i) => ({ ar: arItems[i] || '', en: enItems[i] || '' }));

  const update = (index: number, lang: 'ar' | 'en', value: string) => {
    const nextAr = rows.map((row) => row.ar);
    const nextEn = rows.map((row) => row.en);
    if (lang === 'ar') nextAr[index] = value;
    else nextEn[index] = value;
    onChange(nextAr, nextEn);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-black text-white">{title}</h3>
        <button
          type="button"
          disabled={count >= 20}
          onClick={() => onChange([...rows.map((r) => r.ar), ''], [...rows.map((r) => r.en), ''])}
          className="inline-flex items-center gap-1 text-xs font-black text-gold-400 disabled:opacity-40"
        >
          <Plus size={14} />
          {isAr ? 'إضافة بند' : 'Add item'}
        </button>
      </div>
      {rows.map((row, index) => (
        <div key={index} className="rounded-2xl border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-white/40">{isAr ? `بند ${index + 1}` : `Item ${index + 1}`}</span>
            <button
              type="button"
              onClick={() => onChange(rows.filter((_, i) => i !== index).map((r) => r.ar), rows.filter((_, i) => i !== index).map((r) => r.en))}
              className="text-red-400 hover:text-red-300"
              aria-label={isAr ? 'حذف البند' : 'Delete item'}
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea dir="rtl" maxLength={500} className={`${inputCls} text-right min-h-[72px]`} value={row.ar} onChange={(e) => update(index, 'ar', e.target.value)} placeholder="AR" />
            <textarea dir="ltr" maxLength={500} className={`${inputCls} text-left min-h-[72px]`} value={row.en} onChange={(e) => update(index, 'en', e.target.value)} placeholder="EN" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const AdminSettingsCarRepairTab: React.FC<Props> = ({ isAr, formData, setFormData }) => {
  const cfg = mergeCarRepair(formData.general?.carRepair);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="flex items-center gap-3">
          <Car className="text-gold-400" size={22} />
          <h2 className="text-xl font-black text-white">
            {isAr ? 'صفحة أرسل سيارتك للإصلاح والتجديد' : 'Car repair landing CMS'}
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-bold text-white/70">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => patchCar(setFormData, { enabled: e.target.checked })}
              className="rounded"
            />
            {isAr ? 'الصفحة مفعّلة' : 'Page enabled'}
          </label>
          <button
            type="button"
            onClick={() => patchCar(setFormData, DEFAULT_CAR_REPAIR)}
            className="flex items-center gap-2 text-xs font-black text-gold-400 hover:text-gold-300"
          >
            <RotateCcw size={14} />
            {isAr ? 'استعادة الافتراضي' : 'Reset defaults'}
          </button>
        </div>
      </header>

      <Section title={isAr ? 'زر الصفحة الرئيسية' : 'Homepage button'} defaultOpen>
        <FieldPair label={isAr ? 'السطر الأول' : 'Line 1'} arValue={cfg.buttonLine1Ar} enValue={cfg.buttonLine1En} onAr={(v) => patchCar(setFormData, { buttonLine1Ar: v })} onEn={(v) => patchCar(setFormData, { buttonLine1En: v })} />
        <FieldPair label={isAr ? 'السطر الثاني' : 'Line 2'} arValue={cfg.buttonLine2Ar} enValue={cfg.buttonLine2En} onAr={(v) => patchCar(setFormData, { buttonLine2Ar: v })} onEn={(v) => patchCar(setFormData, { buttonLine2En: v })} />
        <FieldPair label={isAr ? 'السطر الثالث' : 'Line 3'} arValue={cfg.buttonLine3Ar} enValue={cfg.buttonLine3En} onAr={(v) => patchCar(setFormData, { buttonLine3Ar: v })} onEn={(v) => patchCar(setFormData, { buttonLine3En: v })} />
        <FieldPair label={isAr ? 'وصف الصورة' : 'Image alt'} arValue={cfg.imageAltAr} enValue={cfg.imageAltEn} onAr={(v) => patchCar(setFormData, { imageAltAr: v })} onEn={(v) => patchCar(setFormData, { imageAltEn: v })} />
      </Section>

      <Section title={isAr ? 'مقدمة الصفحة' : 'Page intro'} defaultOpen>
        <FieldPair label={isAr ? 'العنوان' : 'Title'} arValue={cfg.heroTitleAr} enValue={cfg.heroTitleEn} onAr={(v) => patchCar(setFormData, { heroTitleAr: v })} onEn={(v) => patchCar(setFormData, { heroTitleEn: v })} multiline />
        <FieldPair label={isAr ? 'النص التعريفي' : 'Lead'} arValue={cfg.heroLeadAr} enValue={cfg.heroLeadEn} onAr={(v) => patchCar(setFormData, { heroLeadAr: v })} onEn={(v) => patchCar(setFormData, { heroLeadEn: v })} multiline />
        <FieldPair label={isAr ? 'السؤال الأول' : 'Question 1'} arValue={cfg.question1Ar} enValue={cfg.question1En} onAr={(v) => patchCar(setFormData, { question1Ar: v })} onEn={(v) => patchCar(setFormData, { question1En: v })} />
        <FieldPair label={isAr ? 'السؤال الثاني' : 'Question 2'} arValue={cfg.question2Ar} enValue={cfg.question2En} onAr={(v) => patchCar(setFormData, { question2Ar: v })} onEn={(v) => patchCar(setFormData, { question2En: v })} />
        <FieldPair label={isAr ? 'وصف الخدمة' : 'Service intro'} arValue={cfg.introAr} enValue={cfg.introEn} onAr={(v) => patchCar(setFormData, { introAr: v })} onEn={(v) => patchCar(setFormData, { introEn: v })} multiline />
      </Section>

      <Section title={isAr ? 'ماذا نقدم لك' : 'What we offer'}>
        <FieldPair label={isAr ? 'عنوان القسم' : 'Section title'} arValue={cfg.offersTitleAr} enValue={cfg.offersTitleEn} onAr={(v) => patchCar(setFormData, { offersTitleAr: v })} onEn={(v) => patchCar(setFormData, { offersTitleEn: v })} />
        <ListEditor isAr={isAr} title={isAr ? 'البنود' : 'Items'} arItems={cfg.offersAr} enItems={cfg.offersEn} onChange={(offersAr, offersEn) => patchCar(setFormData, { offersAr, offersEn })} />
      </Section>

      <Section title={isAr ? 'لماذا تختار خدمتنا' : 'Why choose us'}>
        <FieldPair label={isAr ? 'عنوان القسم' : 'Section title'} arValue={cfg.whyTitleAr} enValue={cfg.whyTitleEn} onAr={(v) => patchCar(setFormData, { whyTitleAr: v })} onEn={(v) => patchCar(setFormData, { whyTitleEn: v })} />
        <FieldPair label={isAr ? 'الجملة البارزة' : 'Highlight'} arValue={cfg.whyLeadAr} enValue={cfg.whyLeadEn} onAr={(v) => patchCar(setFormData, { whyLeadAr: v })} onEn={(v) => patchCar(setFormData, { whyLeadEn: v })} multiline />
        <FieldPair label={isAr ? 'الفقرة' : 'Paragraph'} arValue={cfg.whyBodyAr} enValue={cfg.whyBodyEn} onAr={(v) => patchCar(setFormData, { whyBodyAr: v })} onEn={(v) => patchCar(setFormData, { whyBodyEn: v })} multiline />
      </Section>

      <Section title={isAr ? 'شروط استقبال الطلب' : 'Acceptance conditions'}>
        <FieldPair label={isAr ? 'عنوان القسم' : 'Section title'} arValue={cfg.conditionsTitleAr} enValue={cfg.conditionsTitleEn} onAr={(v) => patchCar(setFormData, { conditionsTitleAr: v })} onEn={(v) => patchCar(setFormData, { conditionsTitleEn: v })} />
        <ListEditor isAr={isAr} title={isAr ? 'الشروط' : 'Conditions'} arItems={cfg.conditionsAr} enItems={cfg.conditionsEn} onChange={(conditionsAr, conditionsEn) => patchCar(setFormData, { conditionsAr, conditionsEn })} />
      </Section>

      <Section title={isAr ? 'كيف تبدأ معنا' : 'How to start'}>
        <FieldPair label={isAr ? 'عنوان القسم' : 'Section title'} arValue={cfg.startTitleAr} enValue={cfg.startTitleEn} onAr={(v) => patchCar(setFormData, { startTitleAr: v })} onEn={(v) => patchCar(setFormData, { startTitleEn: v })} />
        <ListEditor isAr={isAr} title={isAr ? 'الخطوات' : 'Steps'} arItems={cfg.startAr} enItems={cfg.startEn} onChange={(startAr, startEn) => patchCar(setFormData, { startAr, startEn })} />
      </Section>

      <Section title={isAr ? 'واتساب وحالة الصفحة' : 'WhatsApp and page status'}>
        <FieldPair label={isAr ? 'نص التواصل' : 'Contact label'} arValue={cfg.whatsappLabelAr} enValue={cfg.whatsappLabelEn} onAr={(v) => patchCar(setFormData, { whatsappLabelAr: v })} onEn={(v) => patchCar(setFormData, { whatsappLabelEn: v })} />
        <div className="space-y-2">
          <label className="text-[10px] font-black text-white/40 uppercase">{isAr ? 'رقم واتساب' : 'WhatsApp number'}</label>
          <input
            dir="ltr"
            maxLength={20}
            className={`${inputCls} text-left`}
            value={cfg.whatsappNumber}
            onChange={(e) => patchCar(setFormData, { whatsappNumber: e.target.value })}
          />
        </div>
        <FieldPair label={isAr ? 'رسالة الصفحة المتوقفة' : 'Unavailable message'} arValue={cfg.unavailableAr} enValue={cfg.unavailableEn} onAr={(v) => patchCar(setFormData, { unavailableAr: v })} onEn={(v) => patchCar(setFormData, { unavailableEn: v })} multiline />
      </Section>
    </div>
  );
};
