import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Languages, Lock, Calendar, ChevronDown, Building2 } from 'lucide-react';
import { SocietyModal } from './SocietyModal';

export const Header: React.FC = () => {
  const {
    language,
    setLanguage,
    t,
    currentSociety,
    societySettings,
    currentFinancialYear,
    setActiveTab,
  } = useApp();

  const [isSocietyModalOpen, setIsSocietyModalOpen] = useState(false);

  const toggleLanguage = () => {
    setLanguage(language === 'ta' ? 'en' : 'ta');
  };

  const soc = currentSociety || societySettings;
  const socName = language === 'ta'
    ? soc?.societyNameTa || soc?.societyNameEn
    : soc?.societyNameEn || soc?.societyNameTa;

  return (
    <>
      <header className="sticky top-0 z-30 bg-emerald-800 text-white shadow-md border-b border-emerald-900">
        <div className="max-w-7xl mx-auto px-3 py-2 sm:px-4">
          <div className="flex items-center justify-between gap-2">
            {/* Brand & Society Switcher Button */}
            <button
              type="button"
              onClick={() => setIsSocietyModalOpen(true)}
              className="flex items-center gap-2 min-w-0 flex-1 text-left p-1 -m-1 rounded-xl hover:bg-emerald-700/60 transition group"
              title={t('switchSociety')}
            >
              <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center shrink-0 shadow-inner group-hover:bg-white/20 transition">
                <span className="text-xl" role="img" aria-label="milk">🥛</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <h1 className="font-bold text-xs sm:text-sm leading-tight truncate text-emerald-50">
                    {socName || t('appSubtitle')}
                  </h1>
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-300 group-hover:text-white shrink-0 transition" />
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-200 mt-0.5">
                  <span className="truncate max-w-[120px] sm:max-w-none">
                    {soc?.registrationNumber || 'MPCS'}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>{language === 'ta' ? 'ஆஃப்லைன்' : 'Offline'}</span>
                  </span>
                </div>
              </div>
            </button>

            {/* Quick Year Pill & Language Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              {currentFinancialYear && (
                <button
                  onClick={() => setActiveTab('years')}
                  className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg border transition font-medium ${
                    currentFinancialYear.status === 'locked'
                      ? 'bg-amber-900/40 text-amber-200 border-amber-600/50'
                      : 'bg-emerald-700/80 hover:bg-emerald-700 text-white border-emerald-600'
                  }`}
                  title={t('selectYear')}
                >
                  <Calendar className="w-3 h-3" />
                  <span className="font-mono text-xs">{currentFinancialYear.name}</span>
                  {currentFinancialYear.status === 'locked' && (
                    <Lock className="w-3 h-3 text-amber-300 ml-0.5" />
                  )}
                </button>
              )}

              {/* Language Switch Button */}
              <button
                onClick={toggleLanguage}
                className="flex items-center gap-1 bg-emerald-950/60 hover:bg-emerald-950 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-emerald-600/60 transition shadow-sm active:scale-95"
                aria-label="Toggle language"
              >
                <Languages className="w-3.5 h-3.5 text-amber-300" />
                <span>{language === 'ta' ? 'English' : 'தமிழ்'}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Society Switcher Modal */}
      <SocietyModal
        isOpen={isSocietyModalOpen}
        onClose={() => setIsSocietyModalOpen(false)}
      />
    </>
  );
};
