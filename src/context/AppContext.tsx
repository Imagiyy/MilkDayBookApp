import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, FinancialYear, SocietySettings } from '../types';
import { getTranslation, translations } from '../utils/i18n';
import { db, getOrCreateSocietySettings } from '../data/db';
import { getCurrentFinancialYearStart } from '../utils/dateUtils';
import { loadDemoFinancialYear } from '../data/seedData';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: keyof typeof translations['en']) => string;

  financialYears: FinancialYear[];
  currentFinancialYear: FinancialYear | null;
  setCurrentFinancialYear: (fy: FinancialYear | null) => void;
  refreshFinancialYears: () => Promise<void>;

  societySettings: SocietySettings | null;
  updateSocietySettings: (settings: SocietySettings) => Promise<void>;

  activeTab: 'daily' | 'calendar' | 'annual' | 'years' | 'backup' | 'settings';
  setActiveTab: (tab: 'daily' | 'calendar' | 'annual' | 'years' | 'backup' | 'settings') => void;

  selectedDate: string;
  setSelectedDate: (date: string) => void;

  notification: { message: string; type: 'success' | 'error' | 'warning' } | null;
  showNotification: (message: string, type?: 'success' | 'error' | 'warning') => void;

  loading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('milkdaybook_lang') as Language) || 'ta';
  });

  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [currentFinancialYear, setCurrentFinancialYear] = useState<FinancialYear | null>(null);
  const [societySettings, setSocietySettings] = useState<SocietySettings | null>(null);
  const [activeTab, setActiveTab] = useState<'daily' | 'calendar' | 'annual' | 'years' | 'backup' | 'settings'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('milkdaybook_lang', lang);
  };

  const t = (key: keyof typeof translations['en']): string => {
    return getTranslation(language, key);
  };

  const showNotification = (message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(prev => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const refreshFinancialYears = async () => {
    const years = await db.financialYears.toArray();
    setFinancialYears(years);
    if (years.length > 0) {
      if (!currentFinancialYear || !years.some(y => y.id === currentFinancialYear.id)) {
        // Default to active or most recent year
        const openYear = years.find(y => y.status === 'open') || years[years.length - 1];
        setCurrentFinancialYear(openYear);
        if (!selectedDate && openYear) {
          setSelectedDate(openYear.startDate);
        }
      }
    } else {
      setCurrentFinancialYear(null);
    }
  };

  const updateSocietySettings = async (settings: SocietySettings) => {
    if (settings.id) {
      await db.societySettings.put(settings);
    } else {
      const id = await db.societySettings.add(settings);
      settings.id = id;
    }
    setSocietySettings(settings);
    showNotification(t('settingsSaved'), 'success');
  };

  // Initial load
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const settings = await getOrCreateSocietySettings();
        setSocietySettings(settings);

        let years = await db.financialYears.toArray();
        if (years.length === 0) {
          // Auto load demo/initial data for smooth first-time experience
          await loadDemoFinancialYear();
          years = await db.financialYears.toArray();
        }

        setFinancialYears(years);
        if (years.length > 0) {
          const defaultYear = years.find(y => y.status === 'open') || years[0];
          setCurrentFinancialYear(defaultYear);
          setSelectedDate(defaultYear.startDate);
        }
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        financialYears,
        currentFinancialYear,
        setCurrentFinancialYear,
        refreshFinancialYears,
        societySettings,
        updateSocietySettings,
        activeTab,
        setActiveTab,
        selectedDate,
        setSelectedDate,
        notification,
        showNotification,
        loading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

