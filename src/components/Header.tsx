import React from 'react';
import { useApp } from '../context/AppContext';
import { Languages, ShieldCheck, Lock, Unlock, Calendar, Settings as SettingsIcon } from 'lucide-react';

export const Header: React.FC = () => {
  const {
    language,
    setLanguage,
    t,
    societySettings,
    currentFinancialYear,
    setActiveTab,
  } = useApp();

  const toggleLanguage = () => {
    setLanguage(language === 'ta' ? 'en' : 'ta');
  };

  const socName = language === 'ta'
    ? societySettings?.societyNameTa || societySettings?.societyNameEn
    : societySettings?.societyNameEn || societySettings?.societyNameTa;

  return (
    <header className="sticky top-0 z-30 bg-emerald-800 text-white shadow-md border-b border-emerald-900">
      <div className="max-w-7xl mx-auto px-3 py-2.5 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          {/* Brand & Society Details */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
              <span className="text-2xl" role="img" aria-label="milk">🥛</span>
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base leading-tight truncate text-emerald-50">
                {socName || t('appSubtitle')}
              </h1>
              <div className="flex items-center gap-2 text-xs text-emerald-200">
                <span className="truncate">{societySettings?.registrationNumber || 'MPCS'}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-700/60 px-1.5 py-0.5 rounded text-emerald-100">
                  <ShieldCheck className="w-3 h-3 text-emerald-300" />
                  {t('offlineBadge')}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Year Pill & Language Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            {currentFinancialYear && (
              <button
                onClick={() => setActiveTab('years')}
                className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition font-medium ${
                  currentFinancialYear.status === 'locked'
                    ? 'bg-amber-900/40 text-amber-200 border-amber-600/50'
                    : 'bg-emerald-700/80 hover:bg-emerald-700 text-white border-emerald-600'
                }`}
                title={t('selectYear')}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">FY:</span>
                <span>{currentFinancialYear.name}</span>
                {currentFinancialYear.status === 'locked' && (
                  <Lock className="w-3 h-3 text-amber-300 ml-0.5" />
                )}
              </button>
            )}

            {/* Language Switch Button */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 bg-emerald-950/60 hover:bg-emerald-950 text-white text-xs font-semibold px-3 py-1.5 rounded-lg border border-emerald-600/60 transition shadow-sm active:scale-95"
              aria-label="Toggle language"
            >
              <Languages className="w-3.5 h-3.5 text-amber-300" />
              <span>{language === 'ta' ? 'English' : 'தமிழ்'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

