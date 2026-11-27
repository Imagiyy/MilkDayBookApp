import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { getAnnualReportData } from '../data/db';
import { AnnualReportData } from '../types';
import { formatCurrency, formatLitres } from '../utils/decimal';
import { generateAnnualReportPdf } from '../utils/pdfGenerator';
import { exportYearToCsv, downloadFile } from '../utils/exportUtils';
import { 
  BarChart3, 
  Printer, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle, 
  Calendar,
  Layers, 
  ArrowDownLeft, 
  ArrowUpRight,
  Droplet,
  FileText
} from 'lucide-react';

export const AnnualReportScreen: React.FC = () => {
  const {
    t,
    language,
    currentFinancialYear,
    refreshFinancialYears,
    setActiveTab,
    showNotification,
  } = useApp();

  const [report, setReport] = useState<AnnualReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [activeTab, setActiveReportTab] = useState<'reconciliation' | 'monthly' | 'milk' | 'credit' | 'debit' | 'others'>('reconciliation');

  useEffect(() => {
    async function loadReport() {
      if (!currentFinancialYear?.id) return;
      setLoading(true);
      try {
        const data = await getAnnualReportData(currentFinancialYear.id);
        setReport(data);
        if (Math.abs((data.financialYear.openingBalance || 0) - (currentFinancialYear.openingBalance || 0)) >= 0.005) {
          await refreshFinancialYears();
        }
      } catch (err) {
        console.error('Error generating annual report:', err);
      } finally {
        setLoading(false);
      }
    }
    loadReport();
  }, [currentFinancialYear]);

  const handlePrintPdf = async () => {
    if (!report || generatingPdf) return;
    setGeneratingPdf(true);
    try {
      await generateAnnualReportPdf(report, language);
    } catch (err: any) {
      showNotification(err.message || 'PDF generation failed', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleExportCsv = async () => {
    if (!currentFinancialYear?.id) return;
    try {
      const csv = await exportYearToCsv(currentFinancialYear.id, language);
      downloadFile(csv, `DayBook_${currentFinancialYear.name}.csv`, 'text/csv;charset=utf-8;');
      showNotification('CSV exported successfully for Microsoft Excel!', 'success');
    } catch (err: any) {
      showNotification(err.message || 'Export error', 'error');
    }
  };

  if (!currentFinancialYear) {
    return (
      <div className="max-w-4xl mx-auto p-4 pb-24 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <Calendar className="w-12 h-12 text-slate-400 mx-auto mb-2" />
          <h3 className="font-bold text-slate-700 text-base">{t('selectYear')}</h3>
          <p className="text-xs text-slate-500 mt-1">Please select or create a financial year first.</p>
          <button
            onClick={() => setActiveTab('years')}
            className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold shadow-sm"
          >
            {t('navYears')}
          </button>
        </div>
      </div>
    );
  }

  if (loading || !report) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-slate-500 font-medium">
        Generating Annual Statement...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-24">
      {/* Top Banner & Export Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-emerald-600" />
              <h2 className="text-lg sm:text-xl font-bold text-slate-800">
                {t('annualReportTitle')}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              FY {report.financialYear.name} ({report.financialYear.startDate} to {report.financialYear.endDate})
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition"
              title="Download Excel / CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>{t('exportCsv')}</span>
            </button>

            <button
              onClick={handlePrintPdf}
              disabled={generatingPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition disabled:opacity-50"
              title="Print PDF Report"
            >
              <Printer className="w-4 h-4" />
              <span>{generatingPdf ? t('generatingPdf') : t('printReport')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reconciliation Status Card */}
      <div
        className={`rounded-2xl p-4 sm:p-5 mb-4 border transition ${
          report.isReconciled
            ? 'bg-emerald-50/70 border-emerald-300'
            : 'bg-red-50/70 border-red-300'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              report.isReconciled ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
            }`}
          >
            {report.isReconciled ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <div className="flex-1">
            <h3
              className={`font-bold text-sm sm:text-base ${
                report.isReconciled ? 'text-emerald-900' : 'text-red-900'
              }`}
            >
              {report.isReconciled ? t('reconciledSuccess') : t('reconciliationMismatch')}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'ta'
                ? `ஏப்ரல் 1 தொடக்க இருப்பு (${formatCurrency(report.openingBalanceOnApril1)}) + ஆண்டு வரவு (${formatCurrency(report.annualTotalCredit)}) - ஆண்டு செலவு (${formatCurrency(report.annualTotalDebit)}) = இறுதி இருப்பு (${formatCurrency(report.calculatedClosingBalance)}).`
                : `1 April Opening (${formatCurrency(report.openingBalanceOnApril1)}) + Annual Credit (${formatCurrency(report.annualTotalCredit)}) - Annual Debit (${formatCurrency(report.annualTotalDebit)}) = Closing Balance (${formatCurrency(report.calculatedClosingBalance)}).`}
            </p>
          </div>
        </div>

        {/* 4 Financial Metric Boxes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-emerald-200/60">
          <div className="p-3 bg-white/80 rounded-xl border border-emerald-100">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">
              1 Apr Opening
            </span>
            <span className="text-sm sm:text-base font-extrabold text-slate-800 font-mono block mt-0.5">
              {formatCurrency(report.openingBalanceOnApril1)}
            </span>
          </div>

          <div className="p-3 bg-white/80 rounded-xl border border-emerald-100">
            <span className="text-[10px] text-emerald-600 uppercase font-semibold block">
              Annual Credit (+)
            </span>
            <span className="text-sm sm:text-base font-extrabold text-emerald-700 font-mono block mt-0.5">
              {formatCurrency(report.annualTotalCredit)}
            </span>
          </div>

          <div className="p-3 bg-white/80 rounded-xl border border-emerald-100">
            <span className="text-[10px] text-red-600 uppercase font-semibold block">
              Annual Debit (-)
            </span>
            <span className="text-sm sm:text-base font-extrabold text-red-700 font-mono block mt-0.5">
              {formatCurrency(report.annualTotalDebit)}
            </span>
          </div>

          <div className="p-3 bg-white/80 rounded-xl border border-emerald-100">
            <span className="text-[10px] text-slate-500 uppercase font-semibold block">
              31 Mar Closing
            </span>
            <span className="text-sm sm:text-base font-extrabold text-slate-900 font-mono block mt-0.5">
              {formatCurrency(report.closingBalanceOnMarch31)}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs navigation for report sections */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-4 scrollbar-none text-xs">
        <button
          onClick={() => setActiveReportTab('reconciliation')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'reconciliation'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          {t('reconciliationTitle')}
        </button>
        <button
          onClick={() => setActiveReportTab('monthly')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'monthly'
              ? 'bg-indigo-700 text-white shadow-sm'
              : 'bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          {language === 'ta' ? 'மாதாந்திர பதிவேடு' : 'Monthly Register'}
        </button>
        <button
          onClick={() => setActiveReportTab('milk')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'milk'
              ? 'bg-cyan-700 text-white shadow-sm'
              : 'bg-white text-cyan-800 border border-cyan-200 hover:bg-cyan-50'
          }`}
        >
          {t('milkYearSummary')}
        </button>
        <button
          onClick={() => setActiveReportTab('credit')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'credit'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          {t('annualCreditSummary')}
        </button>
        <button
          onClick={() => setActiveReportTab('debit')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'debit'
              ? 'bg-red-700 text-white shadow-sm'
              : 'bg-white text-red-800 border border-red-200 hover:bg-red-50'
          }`}
        >
          {t('annualDebitSummary')}
        </button>
        <button
          onClick={() => setActiveReportTab('others')}
          className={`px-3 py-2 rounded-xl font-bold transition whitespace-nowrap ${
            activeTab === 'others'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
          }`}
        >
          Others Audit Log
        </button>
      </div>

      {/* TAB 1: RECONCILIATION SUMMARY */}
      {activeTab === 'reconciliation' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            Financial Year Day Progress Register
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium block">{t('totalDaysLabel')}</span>
              <span className="text-xl font-extrabold text-slate-800 block mt-1">{report.totalDays}</span>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-xs text-emerald-700 font-medium block">{t('completedDaysLabel')}</span>
              <span className="text-xl font-extrabold text-emerald-800 block mt-1">{report.completedDays}</span>
            </div>
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs text-amber-700 font-medium block">{t('needsReviewLabel')}</span>
              <span className="text-xl font-extrabold text-amber-800 block mt-1">{report.needsReviewDays}</span>
            </div>
            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
              <span className="text-xs text-blue-700 font-medium block">{t('draftDaysLabel')}</span>
              <span className="text-xl font-extrabold text-blue-800 block mt-1">{report.draftDays}</span>
            </div>
          </div>

        </div>
      )}

      {/* TAB: MONTHLY REGISTER */}
      {activeTab === 'monthly' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-base text-indigo-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                {language === 'ta' ? 'மாதாந்திர கணக்குச் சுருக்கம்' : 'Monthly Accounts Summary'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Month-by-month register from April to March with opening, milk litres, receipts, payments & closing.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-indigo-50 border-b border-indigo-200 text-indigo-900 font-semibold">
                  <th className="py-2.5 px-3">Month</th>
                  <th className="py-2.5 px-2 text-right">Opening (₹)</th>
                  <th className="py-2.5 px-2 text-right">Milk (L)</th>
                  <th className="py-2.5 px-2 text-right">Credit (+)</th>
                  <th className="py-2.5 px-2 text-right">Debit (-)</th>
                  <th className="py-2.5 px-2 text-right">Closing (₹)</th>
                  <th className="py-2.5 px-2 text-center">Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.monthSummaries.map(m => (
                  <tr key={m.monthKey} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-800 block">
                        {language === 'ta' ? m.monthNameTa : m.monthNameEn} {m.year}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {m.monthKey}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                      {formatCurrency(m.openingBalance)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold text-cyan-800">
                      {formatLitres(m.totalMilkPurchaseLitres)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                      {formatCurrency(m.totalCredit)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-red-700">
                      {formatCurrency(m.totalDebit)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-extrabold text-slate-900">
                      {formatCurrency(m.closingBalance)}
                    </td>
                    <td className="py-2.5 px-2 text-center text-[11px] text-slate-500">
                      {m.completedDays}/{m.daysCount}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-indigo-100/70 border-t-2 border-indigo-300 font-bold text-indigo-950">
                  <td className="py-3 px-3">Annual Total:</td>
                  <td className="py-3 px-2 text-right font-mono">{formatCurrency(report.openingBalanceOnApril1)}</td>
                  <td className="py-3 px-2 text-right font-mono">{formatLitres(report.totalMilkPurchaseLitres)}</td>
                  <td className="py-3 px-2 text-right font-mono">{formatCurrency(report.annualTotalCredit)}</td>
                  <td className="py-3 px-2 text-right font-mono">{formatCurrency(report.annualTotalDebit)}</td>
                  <td className="py-3 px-2 text-right font-mono">{formatCurrency(report.closingBalanceOnMarch31)}</td>
                  <td className="py-3 px-2 text-center">{report.completedDays}/{report.totalDays}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MILK TRANSACTIONS SUMMARY */}
      {activeTab === 'milk' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <h3 className="font-bold text-base text-cyan-800 flex items-center gap-2">
            <Droplet className="w-5 h-5 text-cyan-600" />
            {t('milkYearSummary')}
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 font-semibold">
                  <th className="py-2.5 px-3">Particulars</th>
                  <th className="py-2.5 px-3 text-right">Total Quantity (Litres)</th>
                  <th className="py-2.5 px-3 text-right">Total Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">
                    {t('milkPurchaseLitres')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatLitres(report.totalMilkPurchaseLitres)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(report.totalMilkPurchaseAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-emerald-800">
                    {t('milkLocalSalesLitres')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-900">
                    {formatLitres(report.totalLocalSalesLitres)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-900">
                    {formatCurrency(report.totalLocalSalesAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">
                    {t('milkUnionSalesLitres')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatLitres(report.totalUnionSalesLitres)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(report.totalUnionSalesAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-amber-800">
                    {t('freeGiftLitres')} (Staff Gift)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-900">
                    {formatLitres(report.totalFreeGiftLitres)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-900">
                    {formatCurrency(report.totalFreeGiftAmount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CREDIT HEADS TABLE */}
      {activeTab === 'credit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-emerald-800 flex items-center gap-2">
              <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
              {t('annualCreditSummary')} (C01 - C17)
            </h3>
            <span className="font-bold font-mono text-emerald-900 text-sm">
              Total: {formatCurrency(report.annualTotalCredit)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-emerald-50 border-b border-emerald-200 text-emerald-900 font-semibold">
                  <th className="py-2.5 px-3 w-16">Code</th>
                  <th className="py-2.5 px-3">Account Head Name</th>
                  <th className="py-2.5 px-3 text-center">Active Days</th>
                  <th className="py-2.5 px-3 text-right">Annual Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.creditSummaries.map(s => (
                  <tr key={s.head.code} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">
                      {s.head.code}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-slate-800 block">
                        {language === 'ta' ? s.head.nameTa : s.head.nameEn}
                      </span>
                      <span className="text-[11px] text-slate-400 block">
                        {language === 'ta' ? s.head.nameEn : s.head.nameTa}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-600">
                      {s.entriesCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(s.annualTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-emerald-100/70 border-t-2 border-emerald-300 font-bold text-emerald-950">
                  <td colSpan={3} className="py-3 px-3 text-right">
                    Total Credit:
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-base">
                    {formatCurrency(report.annualTotalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: DEBIT HEADS TABLE */}
      {activeTab === 'debit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-red-800 flex items-center gap-2">
              <ArrowUpRight className="w-5 h-5 text-red-600" />
              {t('annualDebitSummary')} (D01 - D29)
            </h3>
            <span className="font-bold font-mono text-red-900 text-sm">
              Total: {formatCurrency(report.annualTotalDebit)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-red-50 border-b border-red-200 text-red-900 font-semibold">
                  <th className="py-2.5 px-3 w-16">Code</th>
                  <th className="py-2.5 px-3">Account Head Name</th>
                  <th className="py-2.5 px-3 text-center">Active Days</th>
                  <th className="py-2.5 px-3 text-right">Annual Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.debitSummaries.map(s => (
                  <tr key={s.head.code} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-red-700">
                      {s.head.code}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-slate-800 block">
                        {language === 'ta' ? s.head.nameTa : s.head.nameEn}
                      </span>
                      <span className="text-[11px] text-slate-400 block">
                        {language === 'ta' ? s.head.nameEn : s.head.nameTa}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-600">
                      {s.entriesCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(s.annualTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-red-100/70 border-t-2 border-red-300 font-bold text-red-950">
                  <td colSpan={3} className="py-3 px-3 text-right">
                    Total Debit:
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-base">
                    {formatCurrency(report.annualTotalDebit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: OTHERS AUDIT LOG */}
      {activeTab === 'others' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div>
            <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              Others Descriptions Audit Trail
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Auditor review for Credit Others-1 (C17) and Debit Others (D29)
            </p>
          </div>

          {(() => {
            const c17 = report.creditSummaries.find(s => s.head.code === 'C17')?.descriptions || [];
            const d29 = report.debitSummaries.find(s => s.head.code === 'D29')?.descriptions || [];

            if (c17.length === 0 && d29.length === 0) {
              return (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No 'Others' transactions recorded for this financial year.
                </div>
              );
            }

            return (
              <div className="space-y-4">
                {c17.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-2">
                      Credit Others-1 (C17)
                    </h4>
                    <div className="space-y-1.5">
                      {c17.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-mono text-slate-500 mr-2">{item.date}</span>
                            <span className="font-semibold text-slate-800">{item.description}</span>
                          </div>
                          <span className="font-mono font-bold text-emerald-800">
                            {formatCurrency(item.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {d29.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-red-800 uppercase tracking-wider mb-2">
                      Debit Others (D29)
                    </h4>
                    <div className="space-y-1.5">
                      {d29.map((item, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-red-50/60 border border-red-200 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-mono text-slate-500 mr-2">{item.date}</span>
                            <span className="font-semibold text-slate-800">{item.description}</span>
                          </div>
                          <span className="font-mono font-bold text-red-800">
                            {formatCurrency(item.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

