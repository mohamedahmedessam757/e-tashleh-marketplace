import React from 'react';
import { useLanguage } from '../../../contexts/LanguageContext';

export const AdminAgentBadge: React.FC<{ kind?: string | null }> = ({ kind }) => {
    const { language } = useLanguage();
    if (kind !== 'PLATFORM_AGENT') return null;
    return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black tracking-wide bg-gold-500/15 text-gold-400 border border-gold-500/30 whitespace-nowrap">
            {language === 'ar' ? 'وكيل' : 'Agent'}
        </span>
    );
};
