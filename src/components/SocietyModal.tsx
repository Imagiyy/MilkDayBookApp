import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Building2, Plus, Check, Trash2, X, AlertTriangle } from 'lucide-react';
import { SocietySettings } from '../types';

interface SocietyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SocietyModal: React.FC<SocietyModalProps> = ({ isOpen, onClose }) => {
  const {
    t,
    language,
    societies,
    currentSociety,
    switchSociety,
    createSociety,
    deleteSociety,
  } = useApp();

  const [isAdding, setIsAdding] = useState(false);
  const [newTa, setNewTa] = useState('');
  const [newEn, setNewEn] = useState('');
  const [newReg, setNewReg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTa.trim() && !newEn.trim()) return;

    setSubmitting(true);
    try {
      await createSociety({
        societyNameTa: newTa.trim() || newEn.trim(),
        societyNameEn: newEn.trim() || newTa.trim(),
        registrationNumber: newReg.trim(),
      });
      setNewTa('');
      setNewEn('');
      setNewReg('');
      setIsAdding(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelect = async (soc: SocietySettings) => {
    if (soc.id && soc.id !== currentSociety?.id) {
      await switchSociety(soc.id);
    }
    onClose();
  };

  const confirmDelete = async () => {
    if (deleteTargetId !== null) {
      await deleteSociety(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-emerald-800 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg">
                {t('allSocieties')}
              </h3>
              <p className="text-xs text-emerald-200">
                {t('switchSociety')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* List of Societies */}
          <div className="space-y-2.5">
            {societies.map(soc => {
              const isActive = soc.id === currentSociety?.id;

              return (
                <div
                  key={soc.id}
                  onClick={() => handleSelect(soc)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800 truncate">
                        {language === 'ta' ? soc.societyNameTa : soc.societyNameEn}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          {t('currentSociety')}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 block truncate mt-0.5">
                      {language === 'ta' ? soc.societyNameEn : soc.societyNameTa}
                    </span>
                    {soc.registrationNumber && (
                      <span className="text-[11px] text-slate-400 block font-mono mt-0.5">
                        Reg: {soc.registrationNumber}
                      </span>
                    )}
                  </div>

                  {societies.length > 1 && !isActive && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setDeleteTargetId(soc.id!);
                      }}
                      title={t('deleteSociety')}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add New Society Form or Toggle */}
          {isAdding ? (
            <form onSubmit={handleCreate} className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3 animate-fadeIn">
              <h4 className="font-bold text-xs text-emerald-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-700" />
                {t('addSociety')}
              </h4>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  {t('societyNameTa')} *
                </label>
                <input
                  type="text"
                  required
                  value={newTa}
                  onChange={e => setNewTa(e.target.value)}
                  placeholder="எ.கா. காவேரிபுரம் பால் கூட்டுறவு சங்கம்"
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  {t('societyNameEn')} *
                </label>
                <input
                  type="text"
                  required
                  value={newEn}
                  onChange={e => setNewEn(e.target.value)}
                  placeholder="e.g. Kaveripuram Milk Producers Co-op Society"
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  {t('regNo')}
                </label>
                <input
                  type="text"
                  value={newReg}
                  onChange={e => setNewReg(e.target.value)}
                  placeholder="e.g. MPCS / TN / 5432"
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? '...' : t('save')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="w-full py-2.5 px-4 rounded-2xl border-2 border-dashed border-emerald-300 hover:border-emerald-500 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-50 transition"
            >
              <Plus className="w-4 h-4 text-emerald-600" />
              {t('addSociety')}
            </button>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTargetId !== null && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h4 className="font-bold text-sm text-slate-800">{t('deleteSociety')}</h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t('deleteSocietyConfirm')}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm"
              >
                {t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

