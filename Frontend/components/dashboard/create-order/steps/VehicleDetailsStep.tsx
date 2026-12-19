import React, { useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Car, Calendar, Hash, Camera, Info, AlertCircle, HelpCircle } from 'lucide-react';
import { useCreateOrderStore } from '../../../../stores/useCreateOrderStore';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useCatalogStore } from '../../../../stores/useCatalogStore';
import { GlassCard } from '../../../ui/GlassCard';
import { SearchableSelect, type SearchableSelectOption } from '../../../ui/SearchableSelect';
import { useEffect } from 'react';
import { useAdminStore } from '../../../../stores/useAdminStore';
import { usePlatformSettingsStore } from '../../../../stores/usePlatformSettingsStore';
import { useProfileStore } from '../../../../stores/useProfileStore';
import {
  defaultDestinationFromPhone,
  enabledShippingCountries,
  shippingCountryLabel,
} from '../../../../utils/shippingCountries';

export const VehicleDetailsStep: React.FC = () => {
  const { vehicle, updateVehicle, showErrors, destinationCountry, setDestinationCountry } = useCreateOrderStore();
  const logistics = useAdminStore((s) => s.systemConfig.logistics);
  const fetchPublicConfig = useAdminStore((s) => s.fetchPublicConfig);
  const subscribeToSettings = usePlatformSettingsStore((s) => s.subscribeToSettings);
  const profilePhone = useProfileStore((s) => s.user?.phone);
  const enabledCountries = enabledShippingCountries(logistics);
  const { makes, fetchCatalog, isLoading, subscribeToCatalog, unsubscribeFromCatalog } = useCatalogStore();
  const { t, language } = useLanguage();
  const isRTL = language === 'ar';
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (makes.length === 0) {
      fetchCatalog();
    }
    subscribeToCatalog();
    void fetchPublicConfig();
    const unsubscribeSettings = subscribeToSettings();
    const refreshCountries = () => {
      if (document.visibilityState === 'visible') void fetchPublicConfig();
    };
    document.addEventListener('visibilitychange', refreshCountries);
    return () => {
      unsubscribeFromCatalog();
      unsubscribeSettings();
      document.removeEventListener('visibilitychange', refreshCountries);
    };
  }, [fetchPublicConfig, subscribeToSettings]);

  useEffect(() => {
    const preferred = defaultDestinationFromPhone(profilePhone);
    const enabledCodes = enabledCountries.map((c) => String(c.code).toUpperCase());
    if (enabledCodes.length === 0) return;
    const current = String(destinationCountry || '').toUpperCase();
    if (!current || !enabledCodes.includes(current)) {
      setDestinationCountry(enabledCodes.includes(preferred) ? preferred : enabledCodes[0]);
    }
  }, [profilePhone, destinationCountry, enabledCountries, setDestinationCountry]);

  const selectedManufacturer = useMemo(() => {
    return makes.find(m => m.name === vehicle.make);
  }, [vehicle.make, makes]);

  const makeOptions = useMemo<SearchableSelectOption[]>(() => {
    const opts = makes.map((m) => ({
      value: m.name,
      label: isRTL ? m.nameAr || m.name : m.name,
      keywords: [m.name, m.nameAr].filter(Boolean),
    }));
    if (vehicle.make && !makes.some((m) => m.name === vehicle.make)) {
      opts.unshift({ value: vehicle.make, label: vehicle.make, keywords: [] });
    }
    return opts;
  }, [makes, isRTL, vehicle.make]);

  const modelOptions = useMemo<SearchableSelectOption[]>(() => {
    const models = selectedManufacturer?.models || [];
    const opts = models.map((m) => ({
      value: m.name,
      label: isRTL ? m.nameAr || m.name : m.name,
      keywords: [m.name, m.nameAr].filter(Boolean),
    }));
    if (vehicle.model && !models.some((m) => m.name === vehicle.model)) {
      opts.unshift({ value: vehicle.model, label: vehicle.model, keywords: [] });
    }
    return opts;
  }, [selectedManufacturer, isRTL, vehicle.model]);

  const handleManufacturerChange = (newMake: string) => {
    if (newMake === vehicle.make) return;
    updateVehicle({
      make: newMake,
      model: '', // Reset model when make changes
      year: vehicle.year // Keep year
    });
  };

  const handleTypeChange = (newModel: string) => {
    updateVehicle({ model: newModel });
  };

  // Handle Year Change (Manual Input)
  const handleYearChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9]/g, ''); // Only numbers
    updateVehicle({ year: val });
  };

  // Handle File Change (VIN Image)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      // Assuming the store can handle file objects, or we need to convert to base64 if needed.
      // For now, passing the file object as in the original code.
      // We might need to check if updateVehicle supports partial updates merged with existing state deep properties if not handled by store.
      // The store likely takes a Partial<Vehicle>.
      // Let's assume updateVehicle merges top level props.
      // If vinImage is part of vehicle state.
      updateVehicle({ vinImage: e.target.files[0] });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-white mb-2">{t.dashboard.createOrder.steps.vehicle}</h2>
        <p className="text-white/60">{t.dashboard.createOrder.vehicleSubtitle || (isRTL ? "أدخل تفاصيل سيارتك للعثور على قطع الغيار المناسبة" : "Enter your vehicle details to find compatible parts")}</p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-white/80">
          {t.dashboard.createOrder.vehicle.destinationCountry} <span className="text-red-500">*</span>
        </label>
        <select
          value={destinationCountry || ''}
          onChange={(e) => setDestinationCountry(e.target.value)}
          className="w-full bg-[#151310] border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-gold-500"
        >
          {!destinationCountry && <option value="">{isRTL ? 'اختر دولة التوصيل' : 'Choose delivery country'}</option>}
          {enabledCountries.map((country) => (
            <option key={country.code} value={String(country.code).toUpperCase()}>
              {shippingCountryLabel(country.code, isRTL)}
            </option>
          ))}
        </select>
        <p className="text-xs text-white/40">{t.dashboard.createOrder.vehicle.destinationCountryHint}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Manufacturer Selection (Replacing Make) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-white/80">
            {language === 'ar' ? "الشركة المصنعة" : "Manufacturer"} <span className="text-red-500">*</span>
          </label>
          <SearchableSelect
            value={vehicle.make}
            onChange={handleManufacturerChange}
            options={makeOptions}
            icon={<Car className="w-5 h-5" />}
            isRTL={isRTL}
            hasError={showErrors && !vehicle.make}
            ariaLabel={isRTL ? 'الشركة المصنعة' : 'Manufacturer'}
            placeholder={
              isLoading
                ? (isRTL ? 'جاري التحميل...' : 'Loading...')
                : (isRTL ? 'اكتب اسم الشركة أو اختر من القائمة' : 'Type a manufacturer or pick from the list')
            }
            noResultsText={isRTL ? 'لا توجد شركة بهذا الاسم' : 'No manufacturer matches'}
          />
          {showErrors && !vehicle.make && (
            <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 text-xs flex items-center gap-1 mt-1.5 font-medium">
              <AlertCircle size={14} />
              {isRTL ? 'يرجى اختيار الشركة المصنعة' : 'Please select a manufacturer'}
            </motion.p>
          )}
        </div>

        {/* Vehicle Type Selection (Replacing Model) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-white/80">
            {language === 'ar' ? "نوع السيارة" : "Vehicle Type"} <span className="text-red-500">*</span>
          </label>
          <SearchableSelect
            value={vehicle.model}
            onChange={handleTypeChange}
            options={modelOptions}
            disabled={!vehicle.make}
            icon={<Hash className="w-4 h-4 mt-0.5" />}
            isRTL={isRTL}
            hasError={showErrors && !vehicle.model}
            ariaLabel={isRTL ? 'نوع السيارة' : 'Vehicle Type'}
            placeholder={isRTL ? 'اكتب نوع السيارة أو اختر من القائمة' : 'Type a vehicle type or pick from the list'}
            noResultsText={isRTL ? 'لا يوجد نوع بهذا الاسم' : 'No vehicle type matches'}
          />
          {showErrors && !vehicle.model && (
            <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 text-xs flex items-center gap-1 mt-1.5 font-medium">
              <AlertCircle size={14} />
              {isRTL ? 'يرجى اختيار نوع السيارة' : 'Please select vehicle type'}
            </motion.p>
          )}
        </div>

        {/* Year of Manufacture (Manual Input) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-white/80">
            {language === 'ar' ? "سنة الصنع" : "Year of Manufacture"} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Calendar className={`absolute top-3.5 w-5 h-5 text-gold-500 pointer-events-none z-10 ${isRTL ? 'right-3.5' : 'left-3.5'}`} />
            <input
              type="text"
              value={vehicle.year}
              onChange={handleYearChange}
              placeholder={language === 'ar' ? "مثال: 2020" : "Ex: 2020"}
              maxLength={4}
              className={`w-full bg-white/5 border rounded-xl py-3 text-white placeholder:text-white/20 outline-none transition-all ${showErrors && !vehicle.year ? 'border-red-500 ring-2 ring-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.5)] focus:border-red-500' : 'border-white/10 focus:border-gold-500 focus:ring-1 focus:ring-gold-500'} ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'}`}
            />
          </div>
          {showErrors && !vehicle.year && (
            <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 text-xs flex items-center gap-1 mt-1.5 font-medium">
              <AlertCircle size={14} />
              {isRTL ? 'يرجى إدخال سنة الصنع' : 'Please enter year of manufacture'}
            </motion.p>
          )}
        </div>

        {/* VIN Number (required) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-white/80 flex items-center gap-2">
            {t.dashboard.createOrder.vehicle.vin} <span className="text-red-500">*</span>
            <button
              type="button"
              className="text-gold-500/70 hover:text-gold-400 transition-colors"
              title={(t.dashboard.createOrder.vehicle as { vinTooltip?: string }).vinTooltip}
              aria-label={(t.dashboard.createOrder.vehicle as { vinTooltip?: string }).vinTooltip}
            >
              <HelpCircle size={14} />
            </button>
            {vehicle.vinImage && <span className="text-green-400 text-xs px-2 bg-green-500/10 rounded-full">{language === 'ar' ? 'تم إرفاق الصورة' : 'Image Attached'}</span>}
          </label>
          <div className="relative">
            <Hash className={`absolute top-3.5 w-4 h-4 text-gold-500/50 pointer-events-none z-10 ${isRTL ? 'right-3.5' : 'left-3.5'}`} />
            <input
              type="text"
              value={vehicle.vin}
              onChange={(e) => updateVehicle({ vin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
              placeholder={t.dashboard.createOrder.vehicle.vinPlaceholder || (language === 'ar' ? 'أدخل الـ 17 رقم' : 'Enter 17 characters')}
              aria-required="true"
              aria-invalid={showErrors && !vehicle.vin.trim()}
              className={`w-full bg-white/5 border rounded-xl py-3 text-white placeholder:text-white/20 outline-none transition-all uppercase font-mono tracking-wider ${showErrors && !vehicle.vin.trim() ? 'border-red-500 ring-2 ring-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.5)] focus:border-red-500' : 'border-white/10 focus:border-gold-500 focus:ring-1 focus:ring-gold-500'} ${isRTL ? 'pr-10 pl-10' : 'pl-10 pr-10'}`}
              maxLength={17}
            />

            {/* Camera Icon Trigger */}
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`absolute top-2 p-1.5 rounded-lg transition-colors ${vehicle.vinImage ? 'bg-green-500/20 text-green-400' : 'bg-white/10 hover:bg-gold-500 hover:text-white text-white/50'} ${isRTL ? 'left-2' : 'right-2'}`}
              title={language === 'ar' ? "مسح رقم الهيكل" : "Scan VIN"}
            >
              <Camera size={16} />
            </button>
          </div>
          {showErrors && !vehicle.vin.trim() && (
            <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-red-500 text-xs flex items-center gap-1 mt-1.5 font-medium">
              <AlertCircle size={14} />
              {isRTL ? 'يرجى إدخال رقم الهيكل (VIN)' : 'Please enter the VIN / chassis number'}
            </motion.p>
          )}
        </div>

        {/* Info Card - Helper */}
        <div className="md:col-span-2">
          <GlassCard className="bg-blue-500/10 border-blue-500/20 p-4 rounded-xl flex items-start gap-3">
            <Info className="text-blue-400 shrink-0 mt-0.5" size={20} />
            <p className="text-sm text-blue-200/80 leading-relaxed">
              {language === 'ar'
                ? "يرجى التأكد من اختيار نوع السيارة وسنة الصنع بدقة لضمان حصولك على قطع الغيار المناسبة تماماً لسيارتك."
                : "Please ensure you select the correct vehicle type and year to guarantee receiving compatible parts."}
            </p>
          </GlassCard>
        </div>
      </div>
    </motion.div>
  );
};
