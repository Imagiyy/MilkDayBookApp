import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { createFullBackup, restoreBackup, downloadFile } from '../utils/exportUtils';
import { loadDemoFinancialYear } from '../data/seedData';
import { db } from '../data/db';
import { ConfirmModal } from '../components/ConfirmModal';
import { 
  Database, 
  Download, 
  Upload, 
  Sparkles, 
  AlertTriangle, 
  ShieldAlert, 
  CheckCircle2, 
  HardDrive,
  Smartphone
} from 'lucide-react';

export const BackupRestoreScreen: React.FC = () => {
  const {
    t,
    refreshFinancialYears,
    showNotification,
    setActiveTab,
  } = useApp();

  const [loading, setLoading] = useState(false);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  // Export JSON Backup
  const handleExportBackup = async () => {
    setLoading(true);
    try {
      const backupJson = await createFullBackup();
      const dateStr = new Date().toISOString().split('T')[0];
      downloadFile(backupJson, `MilkDayBook_Backup_${dateStr}.json`, 'application/json');
      showNotification('Complete JSON backup downloaded!', 'success');
    } catch (err: any) {
      showNotification(err.message || 'Error exporting backup', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Restore JSON Backup
  const handleFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      try {
        setLoading(true);
        const content = event.target?.result as string;
        const res = await restoreBackup(content);
        await refreshFinancialYears();
        showNotification(`Backup restored successfully (${res.count} financial years)!`, 'success');
        setActiveTab('calendar');
      } catch (err: any) {
        showNotification(err.message || 'Failed to restore backup file', 'error');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
    // Reset file input
    e.target.value = '';
  };

  // Load Demo Data
  const handleLoadDemo = async () => {
    setLoading(true);
    try {
      await loadDemoFinancialYear();
      await refreshFinancialYears();
      showNotification('Demo financial year 2026-2027 loaded with sample transactions!', 'success');
      setActiveTab('daily');
    } catch (err: any) {
      showNotification(err.message || 'Failed to load demo data', 'error');
    } finally {
      setLoading(false);
      setIsDemoModalOpen(false);
    }
  };

  // Clear all data
  const handleClearAll = async () => {
    setLoading(true);
    try {
      await db.dayHeadAmounts.clear();
      await db.dayEntries.clear();
      await db.financialYears.clear();
      await refreshFinancialYears();
      showNotification('All application data cleared.', 'warning');
      setActiveTab('years');
    } catch (err: any) {
      showNotification(err.message || 'Failed to clear data', 'error');
    } finally {
      setLoading(false);
      setIsClearModalOpen(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-24 space-y-4">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              {t('backupRestoreTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('backupDescription')}
            </p>
          </div>
        </div>
      </div>

      {/* Android Mobile App (.APK) Download Card */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white rounded-2xl p-5 shadow-lg border border-emerald-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg text-white">
                  Android Mobile App (.APK)
                </h3>
                <span className="text-[10px] uppercase font-extrabold bg-emerald-500 text-white px-2 py-0.5 rounded-full">
                  Offline APK
                </span>
              </div>
              <p className="text-xs text-emerald-100 mt-1 max-w-xl leading-relaxed">
                Download and install the standalone Android App directly onto your mobile phone or tablet. Works 100% offline without internet. (4.4 MB)
              </p>
            </div>
          </div>

          <a
            href="/MilkDayBook.apk"
            download="MilkDayBook.apk"
            className="flex items-center justify-center gap-2 py-3 px-5 bg-white hover:bg-emerald-50 text-emerald-900 font-bold text-xs sm:text-sm rounded-xl shadow-md transition active:scale-95 shrink-0"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>Download APK (ஆண்ட்ராய்டு ஆப்)</span>
          </a>
        </div>
      </div>

      {/* Export & Import Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Export Backup Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-800">
              {t('exportBackupButton')}
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Downloads a complete JSON copy of all financial years, milk quantities, credit/debit heads, and settings.
            </p>
          </div>

          <button
            onClick={handleExportBackup}
            disabled={loading}
            className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md shadow-emerald-200 transition active:scale-98 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Download Backup (.JSON)</span>
          </button>
        </div>

        {/* Restore Backup Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-slate-800">
              {t('importBackupButton')}
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Restore previously saved day book records from an exported JSON file on this device.
            </p>
          </div>

          <label className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm rounded-xl cursor-pointer transition border border-slate-300">
            <Upload className="w-4 h-4 text-slate-600" />
            <span>Select Backup File (.JSON)</span>
            <input
              type="file"
              accept=".json"
              onChange={handleFileRestore}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Demo Data Card */}
      <div className="bg-linear-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-emerald-950">
                {t('demoDataTitle')}
              </h3>
              <p className="text-xs text-emerald-800 mt-1 max-w-xl leading-relaxed">
                {t('demoDataDesc')}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsDemoModalOpen(true)}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl shadow-sm transition"
          >
            {t('loadDemoData')}
          </button>
        </div>
      </div>

      {/* Danger Zone: Clear Data */}
      <div className="bg-red-50/50 rounded-2xl border border-red-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-red-900">
                Danger Zone: {t('clearAllData')}
              </h3>
              <p className="text-xs text-red-700 mt-1">
                Permanently wipes all financial years and day entries from this device's storage.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsClearModalOpen(true)}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-sm transition"
          >
            {t('clearAllData')}
          </button>
        </div>
      </div>

      {/* Demo Modal */}
      <ConfirmModal
        isOpen={isDemoModalOpen}
        title={t('demoDataTitle')}
        message={t('confirmLoadDemo')}
        confirmText={t('loadDemoData')}
        onConfirm={handleLoadDemo}
        onCancel={() => setIsDemoModalOpen(false)}
      />

      {/* Clear Modal */}
      <ConfirmModal
        isOpen={isClearModalOpen}
        title={t('clearAllData')}
        message={t('clearAllConfirm')}
        confirmText={t('clearAllData')}
        isDanger={true}
        onConfirm={handleClearAll}
        onCancel={() => setIsClearModalOpen(false)}
      />
    </div>
  );
};

