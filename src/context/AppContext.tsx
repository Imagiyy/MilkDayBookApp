import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, FinancialYear, SocietySettings } from '../types';
import { getTranslation, translations } from '../utils/i18n';
import { 
  db, 
  getAllSocieties, 
  getOrCreateSocietySettings, 
  createSociety as dbCreateSociety, 
  deleteSociety as dbDeleteSociety, 
  createFinancialYear,
  syncSocietyBankFields,
} from '../data/db';
import { getCurrentFinancialYearStart } from '../utils/dateUtils';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: keyof typeof translations['en']) => string;

  // Multiple Societies
  societies: SocietySettings[];
  currentSociety: SocietySettings | null;
  switchSociety: (societyId: number) => Promise<void>;
  createSociety: (data: Partial<SocietySettings>) => Promise<SocietySettings>;
  deleteSociety: (societyId: number) => Promise<void>;
  refreshSocieties: () => Promise<void>;

  financialYears: FinancialYear[];
  currentFinancialYear: FinancialYear | null;
  setCurrentFinancialYear: (fy: FinancialYear | null) => void;
  refreshFinancialYears: (targetSocietyId?: number) => Promise<void>;

  societySettings: SocietySettings | null;
  updateSocietySettings: (settings: SocietySettings) => Promise<void>;

  activeTab: 'daily' | 'calendar' | 'members' | 'annual' | 'years' | 'backup' | 'settings';
  setActiveTab: (tab: 'daily' | 'calendar' | 'members' | 'annual' | 'years' | 'backup' | 'settings') => void;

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

  const [societies, setSocieties] = useState<SocietySettings[]>([]);
  const [currentSociety, setCurrentSociety] = useState<SocietySettings | null>(null);

  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [currentFinancialYear, setCurrentFinancialYear] = useState<FinancialYear | null>(null);
  const [societySettings, setSocietySettings] = useState<SocietySettings | null>(null);
  const [activeTab, setActiveTab] = useState<'daily' | 'calendar' | 'members' | 'annual' | 'years' | 'backup' | 'settings'>('daily');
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

  const refreshSocieties = async () => {
    const socList = await getAllSocieties();
    setSocieties(socList);
    if (socList.length > 0 && (!currentSociety || !socList.some(s => s.id === currentSociety.id))) {
      const savedSocId = localStorage.getItem('milkdaybook_active_society_id');
      const active = (savedSocId && socList.find(s => s.id === parseInt(savedSocId, 10))) || socList[0];
      setCurrentSociety(active);
      setSocietySettings(active);
    }
  };

  const refreshFinancialYears = async (targetSocietyId?: number) => {
    const socId = targetSocietyId ?? currentSociety?.id;
    let years: FinancialYear[] = [];
    if (socId) {
      years = await db.financialYears.where('societyId').equals(socId).toArray();
    } else {
      years = await db.financialYears.toArray();
    }
    setFinancialYears(years);
    if (years.length > 0) {
      if (!currentFinancialYear || !years.some(y => y.id === currentFinancialYear.id)) {
        const openYear = years.find(y => y.status === 'open') || years[years.length - 1];
        setCurrentFinancialYear(openYear);
        if (openYear && !selectedDate) {
          setSelectedDate(openYear.startDate);
        }
      }
    } else {
      setCurrentFinancialYear(null);
    }
  };

  const switchSociety = async (societyId: number) => {
    setLoading(true);
    try {
      const target = societies.find(s => s.id === societyId) || await db.societySettings.get(societyId);
      if (target) {
        setCurrentSociety(target);
        setSocietySettings(target);
        localStorage.setItem('milkdaybook_active_society_id', String(societyId));

        let years = await db.financialYears.where('societyId').equals(societyId).toArray();
        if (years.length === 0) {
          const startYear = getCurrentFinancialYearStart();
          const cleanYear = await createFinancialYear(startYear, 0, societyId);
          years = [cleanYear];
        }
        setFinancialYears(years);
        const defaultYear = years.find(y => y.status === 'open') || years[0];
        setCurrentFinancialYear(defaultYear);
        setSelectedDate(defaultYear ? defaultYear.startDate : '');
        showNotification(
          `${language === 'ta' ? target.societyNameTa : target.societyNameEn} — ${t('currentSociety')}`,
          'success'
        );
      }
    } catch (err: any) {
      showNotification(err.message || 'Error switching society', 'error');
    } finally {
      setLoading(false);
    }
  };

  const createSociety = async (data: Partial<SocietySettings>): Promise<SocietySettings> => {
    setLoading(true);
    try {
      const newSoc = await dbCreateSociety(data);
      const socList = await getAllSocieties();
      setSocieties(socList);
      
      // Auto-create initial clean financial year for the new society
      const startYear = getCurrentFinancialYearStart();
      await createFinancialYear(startYear, 0, newSoc.id!);

      await switchSociety(newSoc.id!);
      showNotification(t('societyCreated'), 'success');
      return newSoc;
    } finally {
      setLoading(false);
    }
  };

  const deleteSociety = async (societyId: number): Promise<void> => {
    if (societies.length <= 1) {
      showNotification(t('cannotDeleteLastSociety'), 'error');
      return;
    }
    setLoading(true);
    try {
      await dbDeleteSociety(societyId);
      const socList = await getAllSocieties();
      setSocieties(socList);
      const nextSoc = socList[0];
      await switchSociety(nextSoc.id!);
      showNotification('Society deleted successfully.', 'success');
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete society', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateSocietySettings = async (settings: SocietySettings) => {
    const normalized = syncSocietyBankFields({
      ...settings,
      updatedAt: new Date().toISOString(),
    });
    if (normalized.id) {
      await db.societySettings.put(normalized);
    } else {
      const id = await db.societySettings.add(normalized);
      normalized.id = id;
    }
    setSocietySettings(normalized);
    setCurrentSociety(normalized);
    await refreshSocieties();
    showNotification(t('settingsSaved'), 'success');
  };

  // Initial load
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const socList = await getAllSocieties();
        setSocieties(socList);

        const savedSocId = localStorage.getItem('milkdaybook_active_society_id');
        const activeSoc = (savedSocId && socList.find(s => s.id === parseInt(savedSocId, 10))) || socList[0];
        setCurrentSociety(activeSoc);
        setSocietySettings(activeSoc);

        if (activeSoc && activeSoc.id) {
          let years = await db.financialYears.where('societyId').equals(activeSoc.id).toArray();
          if (years.length === 0) {
            const startYear = getCurrentFinancialYearStart();
            const cleanYear = await createFinancialYear(startYear, 0, activeSoc.id);
            years = [cleanYear];
          }

          setFinancialYears(years);
          const defaultYear = years.find(y => y.status === 'open') || years[0];
          setCurrentFinancialYear(defaultYear);
          if (defaultYear) {
            setSelectedDate(defaultYear.startDate);
          }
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
        societies,
        currentSociety,
        switchSociety,
        createSociety,
        deleteSociety,
        refreshSocieties,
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

