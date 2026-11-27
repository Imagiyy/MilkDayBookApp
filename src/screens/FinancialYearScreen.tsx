import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { createFinancialYear, db, updateFinancialYearOpeningBalance } from '../data/db';
import { formatCurrency } from '../utils/decimal';
import { isFinancialYearLeap, getDaysInFinancialYear } from '../utils/dateUtils';
import { FinancialYear } from '../types';
import { Plus, CheckCircle2, Lock, Unlock, Trash2, Calendar, AlertCircle, ArrowRight, Pencil, Check, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';

export const FinancialYearScreen: React.FC = () => {
  const {
    t,
    language,
    currentSociety,
    financialYears,
    currentFinancialYear,
    setCurrentFinancialYear,
    refreshFinancialYears,
    showNotification,
    setActiveTab,
    setSelectedDate,
  } = useApp();

  const [isCreating, setIsCreating] = useState(false);
  const [startYearInput, setStartYearInput] = useState<number>(new Date().getFullYear());
  const [openingBalanceInput, setOpeningBalanceInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Modal states
  const [yearToLock, setYearToLock] = useState<FinancialYear | null>(null);
  const [yearToDelete, setYearToDelete] = useState<FinancialYear | null>(null);
  const [editingOpeningId, setEditingOpeningId] = useState<number | null>(null);
  const [editingOpeningVal, setEditingOpeningVal] = useState<string>('');

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const balance = parseFloat(openingBalanceInput) || 0;
      const newFY = await createFinancialYear(startYearInput, balance, currentSociety?.id);
      await refreshFinancialYears();
      setCurrentFinancialYear(newFY);
      setSelectedDate(newFY.startDate);
      setIsCreating(false);
      showNotification(`Financial Year ${newFY.name} created successfully!`, 'success');
    } catch (err: any) {
      showNotification(err.message || 'Error creating financial year', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLock = async () => {
    if (!yearToLock || !yearToLock.id) return;
    try {
      const newStatus = yearToLock.status === 'locked' ? 'open' : 'locked';
      await db.financialYears.update(yearToLock.id, {
        status: newStatus,
        updatedAt: new Date().toISOString(),
      });
      await refreshFinancialYears();
      showNotification(
        newStatus === 'locked' ? 'Financial year locked' : 'Financial year unlocked',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to update status', 'error');
    } finally {
      setYearToLock(null);
    }
  };

  const handleDeleteYear = async () => {
    if (!yearToDelete || !yearToDelete.id) return;
    try {
      const fyId = yearToDelete.id;
      await db.transaction('rw', [db.financialYears, db.dayEntries, db.dayHeadAmounts], async () => {
        await db.dayHeadAmounts.where('financialYearId').equals(fyId).delete();
        await db.dayEntries.where('financialYearId').equals(fyId).delete();
        await db.financialYears.delete(fyId);
      });
      await refreshFinancialYears();
      showNotification('Financial year deleted successfully', 'success');
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete year', 'error');
    } finally {
      setYearToDelete(null);
    }
  };

  const isLeap = isFinancialYearLeap(startYearInput);
  const totalDays = getDaysInFinancialYear(startYearInput);

  return (
    <div className="max-w-4xl mx-auto p-4 pb-24">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-6 h-6 text-emerald-600" />
            {t('financialYear')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            1 April to 31 March (1 ஏப்ரல் முதல் 31 மார்ச் வரை)
          </p>
        </div>
        <button
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-md shadow-emerald-200 transition"
        >
          <Plus className="w-4 h-4" />
          {t('createYear')}
        </button>
      </div>

      {/* Create Financial Year Form */}
      {isCreating && (
        <form
          onSubmit={handleCreateYear}
          className="bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-5 mb-6 shadow-md animate-fadeIn"
        >
          <h3 className="font-bold text-emerald-900 text-base mb-3 flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-600" />
            {t('createYear')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('startYear')}
              </label>
              <input
                type="number"
                min="2000"
                max="2100"
                value={startYearInput}
                onChange={e => setStartYearInput(parseInt(e.target.value) || 2026)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Period: 1 Apr {startYearInput} - 31 Mar {startYearInput + 1}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('openingBalanceApril1')}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-500 font-bold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={openingBalanceInput}
                  onChange={e => setOpeningBalanceInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                {t('openingBalanceHint')}
              </span>
            </div>
          </div>

          {/* Leap year badge */}
          <div className="mt-3.5 p-3 rounded-xl bg-white border border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-700 font-medium">
                {t('totalDaysLabel')}:
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {totalDays} {language === 'ta' ? 'நாட்கள்' : 'Days'}
              </span>
            </div>
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
              isLeap ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
            }`}>
              {isLeap ? t('leapYear') : t('normalYear')}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 mt-4">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition disabled:opacity-50"
            >
              {submitting ? t('saving') : t('createYear')}
            </button>
          </div>
        </form>
      )}

      {/* List of Financial Years */}
      <div className="space-y-4">
        {financialYears.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-2" />
            <p className="text-base font-semibold text-slate-700">No Financial Years Created</p>
            <p className="text-xs text-slate-500 mt-1">
              Create a new financial year to start recording daily day book entries.
            </p>
          </div>
        ) : (
          financialYears.map(fy => {
            const isSelected = currentFinancialYear?.id === fy.id;
            const isLocked = fy.status === 'locked';

            return (
              <div
                key={fy.id}
                className={`bg-white rounded-2xl border transition-all p-5 shadow-sm ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        isSelected
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {fy.startYear.toString().slice(-2)}-{(fy.startYear + 1).toString().slice(-2)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-slate-800">
                          {t('financialYear')} {fy.name}
                        </h4>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            {language === 'ta' ? 'தற்போது செயலில்' : 'Active'}
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            isLocked
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-green-100 text-green-800 border border-green-300'
                          }`}
                        >
                          {isLocked ? t('statusLocked') : t('statusOpen')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {fy.startDate} to {fy.endDate} • {fy.totalDays} {language === 'ta' ? 'நாட்கள்' : 'Days'}
                      </p>
                      {editingOpeningId === fy.id ? (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className="text-xs font-bold text-emerald-800">₹</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            inputMode="decimal"
                            value={editingOpeningVal}
                            onChange={e => setEditingOpeningVal(e.target.value)}
                            className="w-32 px-2 py-1 text-xs font-bold rounded-lg border border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!fy.id) return;
                              const num = parseFloat(editingOpeningVal) || 0;
                              await updateFinancialYearOpeningBalance(fy.id, num);
                              await refreshFinancialYears();
                              setEditingOpeningId(null);
                              showNotification(t('openingBalanceUpdated'), 'success');
                            }}
                            className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md"
                            title={t('save')}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOpeningId(null)}
                            className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md"
                            title={t('cancel')}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-xs font-semibold text-emerald-700">
                            {t('openingBalanceApril1')}: {formatCurrency(fy.openingBalance)}
                          </p>
                          {!isLocked && fy.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOpeningId(fy.id!);
                                setEditingOpeningVal(String(fy.openingBalance || 0));
                              }}
                              className="p-1 rounded-md text-emerald-700 hover:bg-emerald-50 border border-emerald-200 transition"
                              title={t('edit')}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {!isSelected && (
                      <button
                        onClick={() => {
                          setCurrentFinancialYear(fy);
                          setSelectedDate(fy.startDate);
                          showNotification(`Switched to FY ${fy.name}`);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition"
                      >
                        {language === 'ta' ? 'தேர்ந்தெடு' : 'Select'}
                      </button>
                    )}

                    <button
                      onClick={() => setYearToLock(fy)}
                      className={`p-2 rounded-xl border text-xs font-medium transition ${
                        isLocked
                          ? 'border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                      title={isLocked ? t('unlockYear') : t('lockYear')}
                    >
                      {isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </button>

                    <button
                      onClick={() => setYearToDelete(fy)}
                      className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition"
                      title={t('deleteYear')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    {isSelected && (
                      <button
                        onClick={() => setActiveTab('daily')}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm transition"
                      >
                        <span>{t('navDaily')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Lock/Unlock Modal */}
      <ConfirmModal
        isOpen={!!yearToLock}
        title={yearToLock?.status === 'locked' ? t('unlockYear') : t('lockYear')}
        message={t('lockConfirmText')}
        confirmText={yearToLock?.status === 'locked' ? t('unlockYear') : t('lockYear')}
        onConfirm={handleToggleLock}
        onCancel={() => setYearToLock(null)}
      />

      {/* Delete Modal */}
      <ConfirmModal
        isOpen={!!yearToDelete}
        title={t('deleteYear')}
        message={t('deleteYearConfirm')}
        confirmText={t('delete')}
        isDanger={true}
        onConfirm={handleDeleteYear}
        onCancel={() => setYearToDelete(null)}
      />
    </div>
  );
};

