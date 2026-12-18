import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './dashboard.css';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { SupportPage } from './components/dashboard/support/SupportPage';

const Preview: React.FC = () => {
  const { ensureDashboardTranslations, dir } = useLanguage();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    ensureDashboardTranslations().then(() => setReady(true));
  }, [ensureDashboardTranslations]);

  if (!ready) return null;
  return (
    <div dir={dir} className="min-h-screen bg-[#1A1814] p-4 sm:p-8">
      <SupportPage onNavigate={() => {}} />
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <Preview />
  </LanguageProvider>
);
