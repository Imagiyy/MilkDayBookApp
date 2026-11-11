import React from 'react';
import { AlertOctagon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/decimal';

interface NegativeBalanceModalProps {
  isOpen: boolean;
  closingBalance: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const NegativeBalanceModal: React.FC<NegativeBalanceModalProps> = ({
  isOpen,
  closingBalance,
  onConfirm,
  onCancel,
}) => {
  const { t } = useApp();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-red-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-red-300">
        <div className="flex items-center gap-3 text-red-600">
          <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
            <AlertOctagon className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-red-800 leading-tight">
              {t('negativeBalanceWarning')}
            </h3>
            <p className="text-xs text-red-600 mt-0.5">
              Cash Book Deficit Alert
            </p>
          </div>
        </div>

        <div className="my-5 p-4 rounded-xl bg-red-50 border border-red-200 text-center">
          <span className="text-xs font-semibold text-red-700 uppercase tracking-wider block">
            {t('closingBalance')}
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-red-700 block mt-1">
            {formatCurrency(closingBalance)}
          </span>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          {t('negativeBalanceConfirm')}
        </p>

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
          >
            {t('cancel')}
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-lg shadow-red-200 transition"
          >
            {t('confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};

