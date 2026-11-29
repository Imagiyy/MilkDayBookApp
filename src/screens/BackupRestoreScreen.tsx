import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { createFullBackup, restoreBackup, downloadFile } from '../utils/exportUtils';
import {
  Database,
  Download,
  Upload,
} from 'lucide-react';

export const BackupRestoreScreen: React.FC = () => {
  const {
    t,
    refreshFinancialYears,
    showNotification,
    setActiveTab,
  } = useApp();

  const [loading, setLoading] = useState(false);

  // Export JSON Backup
  const handleExportBackup = async () => {
    setLoading(true);
    try {
      const backupJson = await createFullBackup();
      const dateStr = new Date().toISOString().split('T')[0];
      const res = await downloadFile(
        backupJson,
        `MilkDayBook_Backup_${dateStr}.json`,
        'application/json'
      );
      showNotification(
        res.location === 'android_downloads'
          ? `Saved to Downloads: ${res.savedFileName}`
          : 'Complete JSON backup downloaded!',
        'success'
      );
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

    </div>
  );
};

