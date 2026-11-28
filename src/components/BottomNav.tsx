import React from 'react';
import { useApp } from '../context/AppContext';
import { Edit3, CalendarDays, Users, BarChart3, FolderGit2, Database, Settings } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, language } = useApp();

  const navItems = [
    {
      id: 'daily',
      label: language === 'ta' ? 'தினசரி' : 'Daily',
      icon: Edit3,
    },
    {
      id: 'calendar',
      label: language === 'ta' ? 'நாட்காட்டி' : 'Calendar',
      icon: CalendarDays,
    },
    {
      id: 'members',
      label: language === 'ta' ? 'உறுப்பினர்' : 'Members',
      icon: Users,
    },
    {
      id: 'annual',
      label: language === 'ta' ? 'அறிக்கை' : 'Annual',
      icon: BarChart3,
    },
    {
      id: 'years',
      label: language === 'ta' ? 'ஆண்டுகள்' : 'Years',
      icon: FolderGit2,
    },
    {
      id: 'backup',
      label: language === 'ta' ? 'காப்பு' : 'Backup',
      icon: Database,
    },
    {
      id: 'settings',
      label: language === 'ta' ? 'அமைப்பு' : 'Settings',
      icon: Settings,
    },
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
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 flex-1 transition-all duration-150 active:scale-95 ${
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
              <span className="text-[10px] mt-0.5 tracking-tight text-center truncate w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
