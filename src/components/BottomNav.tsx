import React from 'react';
import { useApp } from '../context/AppContext';
import { Edit3, CalendarDays, BarChart3, FolderGit2, Database, Settings } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, t } = useApp();

  const navItems = [
    { id: 'daily', label: t('navDaily'), icon: Edit3 },
    { id: 'calendar', label: t('navCalendar'), icon: CalendarDays },
    { id: 'annual', label: t('navAnnual'), icon: BarChart3 },
    { id: 'years', label: t('navYears'), icon: FolderGit2 },
    { id: 'backup', label: t('navBackup'), icon: Database },
    { id: 'settings', label: t('navSettings'), icon: Settings },
  ] as const;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 shadow-lg safe-area-bottom pb-1">
      <div className="max-w-md md:max-w-4xl mx-auto px-1 flex items-center justify-around">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 flex-1 transition-all duration-150 active:scale-95 ${
                isActive
                  ? 'text-emerald-700 font-bold'
                  : 'text-slate-500 hover:text-slate-800 font-medium'
              }`}
            >
              <div
                className={`p-1 rounded-xl transition ${
                  isActive ? 'bg-emerald-100 text-emerald-800 scale-105' : ''
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[10px] sm:text-xs mt-0.5 tracking-tight text-center truncate max-w-[64px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

