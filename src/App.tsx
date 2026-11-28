import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { DailyEntryScreen } from './screens/DailyEntryScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { MembersScreen } from './screens/MembersScreen';
import { AnnualReportScreen } from './screens/AnnualReportScreen';
import { FinancialYearScreen } from './screens/FinancialYearScreen';
import { BackupRestoreScreen } from './screens/BackupRestoreScreen';
import { SocietySettingsScreen } from './screens/SocietySettingsScreen';
import { CheckCircle2, AlertTriangle, AlertCircle, Lock, ShieldCheck } from 'lucide-react';

const AppContent: React.FC = () => {
  const {
    activeTab,
    notification,
    loading,
    societySettings,
  } = useApp();

  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState(false);

  // If PIN security is enabled and not yet unlocked
  const needsPin = societySettings?.usePin && societySettings?.appPin && !pinUnlocked;

  const handleUnlockPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (enteredPin === societySettings?.appPin) {
      setPinUnlocked(true);
      setPinError(false);
    } else {
      setPinError(true);
      setEnteredPin('');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-700 flex items-center justify-center text-3xl shadow-lg shadow-emerald-200 animate-bounce">
            🥛
          </div>
          <span className="mt-4 font-bold text-slate-800 text-lg">Milk Day Book</span>
          <span className="text-xs text-slate-500 mt-1">பால் சங்க தினசரி குறிப்பேடு...</span>
        </div>
      </div>
    );
  }

  if (needsPin) {
    return (
      <div className="min-h-screen bg-emerald-900 flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlockPin}
          className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl text-center border border-emerald-100"
        >
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-800">Day Book Locked</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            Enter 4-digit security PIN to access the cooperative day book.
          </p>

          <input
            type="password"
            maxLength={4}
            autoFocus
            value={enteredPin}
            onChange={e => {
              setPinError(false);
              setEnteredPin(e.target.value);
            }}
            placeholder="••••"
            className={`w-full py-3 text-center text-2xl font-mono tracking-widest rounded-xl border ${
              pinError ? 'border-red-500 bg-red-50' : 'border-slate-300 bg-slate-50'
            } focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none mb-3`}
          />

          {pinError && (
            <p className="text-xs font-semibold text-red-600 mb-3">
              Incorrect PIN. Please try again.
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md transition"
          >
            Unlock Day Book
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header />

      {/* Main View Area */}
      <main className="flex-1">
        {activeTab === 'daily' && <DailyEntryScreen />}
        {activeTab === 'calendar' && <CalendarScreen />}
        {activeTab === 'members' && <MembersScreen />}
        {activeTab === 'annual' && <AnnualReportScreen />}
        {activeTab === 'years' && <FinancialYearScreen />}
        {activeTab === 'backup' && <BackupRestoreScreen />}
        {activeTab === 'settings' && <SocietySettingsScreen />}
      </main>

      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-16 right-4 z-50 max-w-sm animate-slideDown">
          <div
            className={`p-3.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-sm ${
              notification.type === 'success'
                ? 'bg-emerald-900 text-emerald-50 border-emerald-700'
                : notification.type === 'error'
                ? 'bg-red-900 text-red-50 border-red-700'
                : 'bg-amber-900 text-amber-50 border-amber-700'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            ) : notification.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-300 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
            )}
            <span className="font-medium leading-tight">{notification.message}</span>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;

