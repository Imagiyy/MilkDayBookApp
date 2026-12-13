import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  getMembersForSociety,
  deleteMember,
  getMemberPurchaseReport,
  getSocietyBankAccounts,
  buildMemberDisbursementReport,
  buildMemberIncentiveReport,
} from '../data/db';
import { Member, MemberPurchaseReport } from '../types';
import {
  addDaysToDate,
  getBillingCyclePresets,
  formatDateShort,
  getTodayString,
  getMonthRange,
  getFinancialYearMonths,
  formatMonthYearLabel,
  isFullCalendarMonth,
  getCurrentFinancialYearStart,
} from '../utils/dateUtils';
import { Decimal, formatCurrency, formatLitres, round2, safeSum } from '../utils/decimal';
import {
  generateMemberDisbursementPdf,
  generateMemberIncentivePdf,
} from '../utils/pdfGenerator';
import {
  exportMemberReportToCsv,
  exportMemberIncentiveToCsv,
  downloadFile,
} from '../utils/exportUtils';
import { MemberFormModal } from '../components/MemberFormModal';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  Users,
  UserPlus,
  Search,
  Printer,
  FileSpreadsheet,
  Calendar,
  Landmark,
  Edit3,
  Trash2,
  ChevronDown,
  ChevronUp,
  Droplet,
  IndianRupee,
  Award,
  X,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';

type IntervalChoice = 7 | 10 | 15 | 'month' | 'custom';

function getDeductionsStorageKey(societyId: number, fromDate: string, toDate: string): string {
  return `milkdaybook_payout_deductions_${societyId}_${fromDate}_${toDate}`;
}

export const MembersScreen: React.FC = () => {
  const {
    language,
    currentSociety,
    societySettings,
    currentFinancialYear,
    selectedDate,
    setActiveTab,
    showNotification,
  } = useApp();

  const activeSociety = currentSociety || societySettings;
  const societyId = activeSociety?.id || currentFinancialYear?.societyId;
  const societyBankAccounts = useMemo(
    () => getSocietyBankAccounts(activeSociety),
    [activeSociety]
  );

  const [subTab, setSubTab] = useState<'report' | 'directory'>('report');
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);

  // Payout Report controls
  const initialAnchorDate = selectedDate || currentFinancialYear?.startDate || getTodayString();
  const [intervalChoice, setIntervalChoice] = useState<IntervalChoice>(10);
  const [fromDate, setFromDate] = useState<string>(() => {
    const anchor = initialAnchorDate;
    const day = Number(anchor.slice(8, 10));
    const prefix = anchor.slice(0, 7);
    if (day <= 10) return `${prefix}-01`;
    if (day <= 20) return `${prefix}-11`;
    return `${prefix}-21`;
  });
  const [toDate, setToDate] = useState<string>(() => addDaysToDate(fromDate, 9));
  const [report, setReport] = useState<MemberPurchaseReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingIncentivePdf, setGeneratingIncentivePdf] = useState(false);
  const [reportSearch, setReportSearch] = useState('');
  const [expandedMemberKey, setExpandedMemberKey] = useState<string | null>(null);

  // Society bank selection (used when multiple society bank accounts are configured)
  const [selectedSocietyBankId, setSelectedSocietyBankId] = useState<string>('all');

  // Manual per-member deductions & Bank Payout Preview Modal
  const [deductionInputs, setDeductionInputs] = useState<Record<string, string>>({});
  const [isPayoutPreviewOpen, setIsPayoutPreviewOpen] = useState(false);

  // Monthly / Periodic Incentive Payout controls
  const [incentiveRateInput, setIncentiveRateInput] = useState<string>('');
  const [isIncentiveModalOpen, setIsIncentiveModalOpen] = useState(false);
  const [modalIncentiveRateInput, setModalIncentiveRateInput] = useState<string>('');
  const [incentiveModalError, setIncentiveModalError] = useState<string>('');

  // Directory controls
  const [directorySearch, setDirectorySearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);

  const reloadMembers = async () => {
    if (!societyId) return;
    setLoadingMembers(true);
    try {
      const list = await getMembersForSociety(societyId);
      setMembers(list);
    } finally {
      setLoadingMembers(false);
    }
  };

  const reloadReport = async () => {
    if (!societyId || !fromDate || !toDate || fromDate > toDate) {
      setReport(null);
      return;
    }
    setLoadingReport(true);
    try {
      const data = await getMemberPurchaseReport(societyId, fromDate, toDate);
      setReport(data);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load member payout report', 'error');
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    reloadMembers();
    const anchor = selectedDate || currentFinancialYear?.startDate || getTodayString();
    const day = Number(anchor.slice(8, 10));
    const prefix = anchor.slice(0, 7);
    const nextFrom = day <= 10 ? `${prefix}-01` : day <= 20 ? `${prefix}-11` : `${prefix}-21`;
    setIntervalChoice(10);
    setFromDate(nextFrom);
    setToDate(addDaysToDate(nextFrom, 9));
    if (societyId) {
      const savedRate = localStorage.getItem(`milkdaybook_incentive_rate_${societyId}`) || '';
      setIncentiveRateInput(savedRate);
    }
  }, [societyId]);

  useEffect(() => {
    if (societyBankAccounts.length === 1) {
      setSelectedSocietyBankId(societyBankAccounts[0].id);
    } else if (
      societyBankAccounts.length > 1 &&
      selectedSocietyBankId !== 'all' &&
      !societyBankAccounts.some(a => a.id === selectedSocietyBankId)
    ) {
      setSelectedSocietyBankId(societyBankAccounts[0].id);
    } else if (societyBankAccounts.length === 0) {
      setSelectedSocietyBankId('all');
    }
  }, [societyBankAccounts]);

  useEffect(() => {
    reloadReport();
  }, [societyId, fromDate, toDate, activeSociety?.updatedAt]);

  useEffect(() => {
    if (!societyId || !fromDate || !toDate) {
      setDeductionInputs({});
      return;
    }
    try {
      const raw = localStorage.getItem(getDeductionsStorageKey(societyId, fromDate, toDate));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setDeductionInputs(parsed);
          return;
        }
      }
    } catch {
      // Ignore malformed stored deductions
    }
    setDeductionInputs({});
  }, [societyId, fromDate, toDate]);

  // Keep To Date synced cleanly whenever user picks 7 / 10 / 15 days, Month Wise, or changes From Date
  const handleSelectInterval = (choice: IntervalChoice) => {
    setIntervalChoice(choice);
    if (choice === 'month') {
      const monthKey = (fromDate || initialAnchorDate).slice(0, 7);
      const range = getMonthRange(monthKey);
      setFromDate(range.fromDate);
      setToDate(range.toDate);
      return;
    }
    if (choice !== 'custom' && fromDate) {
      setToDate(addDaysToDate(fromDate, choice - 1));
    }
  };

  const handleFromDateChange = (nextFrom: string) => {
    setFromDate(nextFrom);
    if (intervalChoice === 'month') {
      if (nextFrom) {
        const range = getMonthRange(nextFrom.slice(0, 7));
        setFromDate(range.fromDate);
        setToDate(range.toDate);
      }
      return;
    }
    if (typeof intervalChoice === 'number' && nextFrom) {
      setToDate(addDaysToDate(nextFrom, intervalChoice - 1));
    }
  };

  const handleToDateChange = (nextTo: string) => {
    setIntervalChoice('custom');
    setToDate(nextTo);
  };

  const handleSelectMonth = (monthKey: string) => {
    if (!monthKey) return;
    const range = getMonthRange(monthKey);
    setIntervalChoice('month');
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };

  const handleIncentiveRateChange = (val: string) => {
    setIncentiveRateInput(val);
    if (societyId) {
      localStorage.setItem(`milkdaybook_incentive_rate_${societyId}`, val);
    }
  };

  const handleDeductionChange = (memberKey: string, val: string) => {
    setDeductionInputs(prev => {
      const next = { ...prev };
      if (val === '') {
        delete next[memberKey];
      } else {
        next[memberKey] = val;
      }
      if (societyId && fromDate && toDate) {
        try {
          if (Object.keys(next).length === 0) {
            localStorage.removeItem(getDeductionsStorageKey(societyId, fromDate, toDate));
          } else {
            localStorage.setItem(getDeductionsStorageKey(societyId, fromDate, toDate), JSON.stringify(next));
          }
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  };

  const handleClearDeductions = () => {
    setDeductionInputs({});
    if (societyId && fromDate && toDate) {
      try {
        localStorage.removeItem(getDeductionsStorageKey(societyId, fromDate, toDate));
      } catch {
        // Ignore
      }
    }
  };

  const payoutPreview = useMemo(() => {
    if (!report) {
      return {
        rows: [] as {
          row: MemberPurchaseReport['rows'][number];
          dueAmount: number;
          deductionAmount: number;
          netPayableAmount: number;
          error: string | null;
        }[],
        deductionsByKey: {} as Record<string, number>,
        totalDue: 0,
        totalDeduction: 0,
        totalNet: 0,
        hasError: false,
      };
    }

    const deductionsByKey: Record<string, number> = {};
    let hasError = false;
    const rows = report.rows.map(row => {
      const rawStr = (deductionInputs[row.key] ?? '').trim();
      const dueAmount = round2(row.totalAmount);
      let deductionAmount = 0;
      let error: string | null = null;

      if (rawStr !== '') {
        const parsed = parseFloat(rawStr);
        if (!Number.isFinite(parsed) || parsed < 0) {
          error = language === 'ta' ? 'சரியான தொகையை உள்ளிடவும்' : 'Invalid amount';
          hasError = true;
        } else {
          deductionAmount = round2(parsed);
          if (deductionAmount - dueAmount > 0.005) {
            error =
              language === 'ta'
                ? 'வரவுத் தொகையை விட அதிகம்'
                : 'Exceeds due amount';
            hasError = true;
          }
        }
      }

      deductionsByKey[row.key] = deductionAmount;
      const netPayableAmount = new Decimal(dueAmount).sub(deductionAmount).toNumber();
      return {
        row,
        dueAmount,
        deductionAmount,
        netPayableAmount,
        error,
      };
    });

    return {
      rows,
      deductionsByKey,
      totalDue: safeSum(rows.map(r => r.dueAmount)),
      totalDeduction: safeSum(rows.map(r => r.deductionAmount)),
      totalNet: safeSum(rows.map(r => r.netPayableAmount)),
      hasError,
    };
  }, [report, deductionInputs, language]);

  const selectedSocietyBanks = useMemo(() => {
    if (societyBankAccounts.length === 0) return [];
    if (selectedSocietyBankId === 'all') return societyBankAccounts;
    const match = societyBankAccounts.find(a => a.id === selectedSocietyBankId);
    return match ? [match] : societyBankAccounts;
  }, [societyBankAccounts, selectedSocietyBankId]);

  const parsedIncentiveRate = useMemo(() => {
    const n = parseFloat(incentiveRateInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [incentiveRateInput]);

  const incentiveReport = useMemo(() => {
    if (!report || parsedIncentiveRate <= 0) return null;
    return buildMemberIncentiveReport(report, parsedIncentiveRate);
  }, [report, parsedIncentiveRate]);

  const fyMonths = useMemo(() => {
    const startYear = currentFinancialYear?.startYear ?? getCurrentFinancialYearStart();
    return getFinancialYearMonths(startYear, language);
  }, [currentFinancialYear?.startYear, language]);

  const presets = useMemo(() => {
    if (intervalChoice === 'custom' || intervalChoice === 'month') {
      return getBillingCyclePresets(fromDate || initialAnchorDate, 10);
    }
    return getBillingCyclePresets(fromDate || initialAnchorDate, intervalChoice);
  }, [fromDate, initialAnchorDate, intervalChoice]);

  const filteredReportRows = useMemo(() => {
    if (!report) return [];
    const q = reportSearch.trim().toLowerCase();
    if (!q) return payoutPreview.rows;
    return payoutPreview.rows.filter(
      item =>
        item.row.memberNo.toLowerCase().includes(q) ||
        item.row.memberName.toLowerCase().includes(q) ||
        (item.row.bankAccountNo && item.row.bankAccountNo.toLowerCase().includes(q))
    );
  }, [report, payoutPreview.rows, reportSearch]);

  const filteredDirectoryMembers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      m =>
        m.memberNo.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.bankName && m.bankName.toLowerCase().includes(q)) ||
        (m.bankAccountNo && m.bankAccountNo.toLowerCase().includes(q))
    );
  }, [members, directorySearch]);

  const getPeriodLabel = () => {
    if (!report) return '';
    if (intervalChoice === 'month' || isFullCalendarMonth(report.fromDate, report.toDate)) {
      return formatMonthYearLabel(report.fromDate, language);
    }
    if (intervalChoice !== 'custom') {
      return language === 'ta' ? `${intervalChoice} நாள் சுழற்சி` : `${intervalChoice}-Day Cycle`;
    }
    return `${report.intervalDays} ${language === 'ta' ? 'நாட்கள்' : 'Days'}`;
  };

  const handleOpenPayoutPreview = () => {
    if (!report) return;
    setIsPayoutPreviewOpen(true);
  };

  const handleDownloadPdf = async () => {
    if (!report || generatingPdf) return;
    if (payoutPreview.hasError) {
      showNotification(
        language === 'ta'
          ? 'பிடித்தத் தொகை வரவுத் தொகையை விட அதிகமாக உள்ளது. சரிபார்க்கவும்.'
          : 'Please fix invalid deductions (deduction cannot exceed due amount).',
        'error'
      );
      return;
    }
    setGeneratingPdf(true);
    try {
      const disbursementReport = buildMemberDisbursementReport(
        report,
        payoutPreview.deductionsByKey
      );
      const label = getPeriodLabel();
      const res = await generateMemberDisbursementPdf(
        disbursementReport,
        language,
        label,
        selectedSocietyBanks
      );
      setIsPayoutPreviewOpen(false);
      showNotification(
        res.location === 'android_downloads'
          ? language === 'ta'
            ? `Downloads-ல் சேமிக்கப்பட்டது: ${res.savedFileName}`
            : `Saved to Downloads: ${res.savedFileName}`
          : language === 'ta'
          ? 'பட்டுவாடா PDF பதிவிறக்கம் செய்யப்பட்டது!'
          : 'Disbursement PDF downloaded!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to generate Member Disbursement PDF', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleExportCsv = async () => {
    if (!report) return;
    if (payoutPreview.hasError) {
      showNotification(
        language === 'ta'
          ? 'பிடித்தத் தொகை வரவுத் தொகையை விட அதிகமாக உள்ளது. சரிபார்க்கவும்.'
          : 'Please fix invalid deductions (deduction cannot exceed due amount).',
        'error'
      );
      return;
    }
    try {
      const disbursementReport = buildMemberDisbursementReport(
        report,
        payoutPreview.deductionsByKey
      );
      const csv = exportMemberReportToCsv(disbursementReport, language);
      const res = await downloadFile(
        csv,
        `Member_Disbursement_${report.fromDate}_to_${report.toDate}.csv`,
        'text/csv;charset=utf-8;'
      );
      showNotification(
        res.location === 'android_downloads'
          ? language === 'ta'
            ? `Downloads-ல் சேமிக்கப்பட்டது: ${res.savedFileName}`
            : `Saved to Downloads: ${res.savedFileName}`
          : 'Bank Disbursement CSV exported!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to export CSV', 'error');
    }
  };

  const runIncentivePdfDownload = async (rate: number) => {
    if (!report || generatingIncentivePdf) return;
    setGeneratingIncentivePdf(true);
    try {
      const calcReport = buildMemberIncentiveReport(report, rate);
      const periodLabel = isFullCalendarMonth(report.fromDate, report.toDate)
        ? `${formatMonthYearLabel(report.fromDate, language)} (${formatDateShort(report.fromDate)} - ${formatDateShort(report.toDate)})`
        : undefined;
      const res = await generateMemberIncentivePdf(
        calcReport,
        language,
        periodLabel,
        selectedSocietyBanks
      );
      setIsIncentiveModalOpen(false);
      showNotification(
        res.location === 'android_downloads'
          ? language === 'ta'
            ? `Downloads-ல் சேமிக்கப்பட்டது: ${res.savedFileName}`
            : `Saved to Downloads: ${res.savedFileName}`
          : language === 'ta'
          ? 'ஊக்கத்தொகை பட்டுவாடா PDF பதிவிறக்கம் செய்யப்பட்டது!'
          : 'Incentive Payout PDF downloaded!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to generate Incentive Payout PDF', 'error');
    } finally {
      setGeneratingIncentivePdf(false);
    }
  };

  const handleIncentivePdfClick = async () => {
    if (!report || generatingIncentivePdf) return;
    if (parsedIncentiveRate > 0) {
      await runIncentivePdfDownload(parsedIncentiveRate);
      return;
    }
    setIncentiveModalError('');
    setModalIncentiveRateInput(incentiveRateInput || '');
    setIsIncentiveModalOpen(true);
  };

  const handleConfirmModalIncentivePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = parseFloat(modalIncentiveRateInput);
    if (!Number.isFinite(rate) || rate <= 0) {
      setIncentiveModalError(
        language === 'ta'
          ? 'லிட்டருக்கு ஊக்கத்தொகையை (0-ஐ விட அதிகம்) உள்ளிடவும்.'
          : 'Please enter a valid positive incentive amount per litre.'
      );
      return;
    }
    handleIncentiveRateChange(modalIncentiveRateInput.trim());
    await runIncentivePdfDownload(rate);
  };

  const handleExportIncentiveCsv = async () => {
    if (!report) return;
    if (parsedIncentiveRate <= 0) {
      setIncentiveModalError('');
      setModalIncentiveRateInput(incentiveRateInput || '');
      setIsIncentiveModalOpen(true);
      return;
    }
    try {
      const calcReport = buildMemberIncentiveReport(report, parsedIncentiveRate);
      const csv = exportMemberIncentiveToCsv(calcReport, language);
      const res = await downloadFile(
        csv,
        `Member_Incentive_${report.fromDate}_to_${report.toDate}.csv`,
        'text/csv;charset=utf-8;'
      );
      showNotification(
        res.location === 'android_downloads'
          ? language === 'ta'
            ? `Downloads-ல் சேமிக்கப்பட்டது: ${res.savedFileName}`
            : `Saved to Downloads: ${res.savedFileName}`
          : language === 'ta'
          ? 'ஊக்கத்தொகை CSV பதிவிறக்கம் செய்யப்பட்டது!'
          : 'Incentive Payout CSV exported!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to export Incentive CSV', 'error');
    }
  };

  const handleConfirmDeleteMember = async () => {
    if (!memberToDelete?.id) return;
    try {
      await deleteMember(memberToDelete.id);
      setMemberToDelete(null);
      await Promise.all([reloadMembers(), reloadReport()]);
      showNotification(
        language === 'ta' ? 'உறுப்பினர் நீக்கப்பட்டார்.' : 'Member deleted.',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete member', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-24 space-y-4">
      {/* Top Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-100 text-cyan-800 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {language === 'ta'
                  ? 'சங்க உறுப்பினர்கள் & பட்டுவாடா அறிக்கை'
                  : 'Society Members & Milk Disbursement'}
              </h2>
              <p className="text-xs text-slate-500">
                {language === 'ta'
                  ? '7 / 10 / 15 நாள் பால் கொள்முதல் தொகுப்பு & வங்கி பட்டுவாடா PDF'
                  : 'Aggregate 7 / 10 / 15-day milk collection per member & export bank payment PDF'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingMember(null);
              setIsFormOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-sm transition self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" />
            <span>{language === 'ta' ? '+ புதிய உறுப்பினர்' : '+ Add New Member'}</span>
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSubTab('report')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'report'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {language === 'ta'
              ? 'பட்டுவாடா & ஊக்கத்தொகை PDF'
              : 'Payout & Incentive Reports'}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('directory')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              subTab === 'directory'
                ? 'bg-cyan-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>{language === 'ta' ? 'உறுப்பினர் பட்டியல்' : 'Members List'}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono">
              {members.length}
            </span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: 7 / 10 / 15-DAY PAYOUT REPORT */}
      {subTab === 'report' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Interval & Date Range Selector Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-700 block mb-1.5">
                  {language === 'ta'
                    ? 'பட்டுவாடா கால இடைவெளி (Payment Interval)'
                    : 'Payment Billing Interval'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([7, 10, 15, 'month', 'custom'] as IntervalChoice[]).map(opt => (
                    <button
                      key={String(opt)}
                      type="button"
                      onClick={() => handleSelectInterval(opt)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        intervalChoice === opt
                          ? 'bg-cyan-700 text-white border-cyan-700 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt === 'month'
                        ? language === 'ta'
                          ? 'மாத வாரியாக'
                          : 'Month Wise'
                        : opt === 'custom'
                        ? language === 'ta'
                          ? 'தனிப்பயன் தேதி'
                          : 'Custom Range'
                        : language === 'ta'
                        ? `${opt} நாட்கள்`
                        : `${opt} Days`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={!report || report.rows.length === 0 || payoutPreview.hasError}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>{language === 'ta' ? 'பட்டுவாடா CSV' : 'Bank CSV'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenPayoutPreview}
                  disabled={!report || report.rows.length === 0 || generatingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition disabled:opacity-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {generatingPdf
                      ? language === 'ta'
                        ? 'PDF தயாராகிறது...'
                        : 'Generating PDF...'
                      : language === 'ta'
                      ? 'வங்கி பட்டுவாடா & PDF'
                      : 'Prepare Bank Payout PDF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Society Bank Account Info / Selector */}
            <div className="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-teal-900">
                <Landmark className="w-4 h-4 text-teal-700 shrink-0" />
                {societyBankAccounts.length === 0 ? (
                  <span>
                    {language === 'ta'
                      ? 'சங்க வங்கி கணக்கு சேர்க்கப்படவில்லை (அமைப்புகள் பகுதியில் சேர்க்கலாம்).'
                      : 'No Society Bank Account added yet. Add it in Society Profile to print on PDFs.'}
                  </span>
                ) : societyBankAccounts.length === 1 ? (
                  <span>
                    <strong>{language === 'ta' ? 'சங்க வங்கி கணக்கு:' : 'Society Bank A/C:'}</strong>{' '}
                    <span className="font-mono">
                      {[
                        societyBankAccounts[0].bankName,
                        societyBankAccounts[0].branchName ? `(${societyBankAccounts[0].branchName})` : '',
                        societyBankAccounts[0].accountNo ? `A/C ${societyBankAccounts[0].accountNo}` : '',
                        societyBankAccounts[0].ifscCode,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                ) : (
                  <span className="font-bold">
                    {language === 'ta'
                      ? 'PDF-ல் அச்சிட சங்க வங்கி கணக்கு:'
                      : 'Society Bank Account for Printouts:'}
                  </span>
                )}
              </div>

              {societyBankAccounts.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="text-[11px] font-bold text-teal-800 hover:text-teal-950 underline self-start sm:self-auto shrink-0"
                >
                  {language === 'ta' ? 'சங்க அமைப்புக்குச் செல் →' : 'Open Society Profile →'}
                </button>
              ) : societyBankAccounts.length > 1 ? (
                <select
                  value={selectedSocietyBankId}
                  onChange={e => setSelectedSocietyBankId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-mono text-teal-900 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  {societyBankAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {[acc.bankName, acc.branchName, acc.accountNo, acc.ifscCode]
                        .filter(Boolean)
                        .join(' · ')}
                    </option>
                  ))}
                  <option value="all">
                    {language === 'ta'
                      ? 'அனைத்து சங்க கணக்குகளையும் காட்டு'
                      : 'Show All Society Bank Accounts'}
                  </option>
                </select>
              ) : null}
            </div>

            {/* From Date & To Date Pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  {language === 'ta' ? 'தொடக்க தேதி (From Date)' : 'From Date'}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="date"
                    value={fromDate}
                    onChange={e => handleFromDateChange(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  {language === 'ta' ? 'முடிவு தேதி (To Date)' : 'To Date'}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="date"
                    value={toDate}
                    onChange={e => handleToDateChange(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-semibold focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {fromDate > toDate && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                {language === 'ta'
                  ? 'தொடக்க தேதி முடிவு தேதியை விட முன்னதாக இருக்க வேண்டும்.'
                  : 'From Date must be earlier than or equal to To Date.'}
              </div>
            )}

            {/* Quick Cycle Shortcuts OR Month Wise Picker */}
            {intervalChoice === 'month' ? (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {language === 'ta' ? 'மாதத்தைத் தேர்ந்தெடு:' : 'Select Month:'}
                  </span>
                  <input
                    type="month"
                    value={fromDate ? fromDate.slice(0, 7) : ''}
                    onChange={e => handleSelectMonth(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-mono font-semibold focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {fyMonths.map(m => {
                    const isSelected = m.fromDate === fromDate && m.toDate === toDate;
                    return (
                      <button
                        key={m.monthKey}
                        type="button"
                        onClick={() => handleSelectMonth(m.monthKey)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          isSelected
                            ? 'bg-cyan-100 text-cyan-900 border-cyan-300'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">
                  {language === 'ta' ? 'மாத சுழற்சி:' : 'Quick Cycles:'}
                </span>
                {presets.map(p => {
                  const isSelected = p.fromDate === fromDate && p.toDate === toDate;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setFromDate(p.fromDate);
                        setToDate(p.toDate);
                        const span =
                          Math.round(
                            (Date.parse(p.toDate) - Date.parse(p.fromDate)) / 86400000
                          ) + 1;
                        setIntervalChoice(
                          span === 7 || span === 10 || span === 15 ? (span as 7 | 10 | 15) : 'custom'
                        );
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        isSelected
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Monthly / Periodic Incentive Payout Controls */}
            <div className="pt-3 border-t border-slate-100">
              <div className="p-3 sm:p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-amber-950 block">
                        {language === 'ta'
                          ? 'உறுப்பினர் பால் ஊக்கத்தொகை (Incentive Payout)'
                          : 'Member Milk Incentive Payout'}
                      </span>
                      <span className="text-[11px] text-amber-800 block">
                        {language === 'ta'
                          ? 'தேர்ந்தெடுக்கப்பட்ட கால அளவுக்கான பொது லிட்டர் வீதம்'
                          : 'Common rate per litre poured for the selected period'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-amber-900 whitespace-nowrap">
                      {language === 'ta' ? 'லிட்டருக்கு (₹):' : 'Per Litre (₹):'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={incentiveRateInput}
                      onChange={e => handleIncentiveRateChange(e.target.value)}
                      placeholder="e.g. 2.00"
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono font-bold text-amber-950 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                    {incentiveReport && (
                      <span className="text-xs font-mono font-extrabold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 whitespace-nowrap">
                        {formatCurrency(incentiveReport.totalIncentiveAmount)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportIncentiveCsv}
                    disabled={!report || report.rows.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-white hover:bg-amber-100 border border-amber-300 rounded-xl transition disabled:opacity-40"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-amber-700" />
                    <span>{language === 'ta' ? 'ஊக்கத்தொகை CSV' : 'Incentive CSV'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleIncentivePdfClick}
                    disabled={!report || generatingIncentivePdf}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md shadow-amber-200 transition disabled:opacity-50"
                  >
                    <Printer className="w-4 h-4" />
                    <span>
                      {generatingIncentivePdf
                        ? language === 'ta'
                          ? 'PDF தயாராகிறது...'
                          : 'Generating PDF...'
                        : language === 'ta'
                        ? 'ஊக்கத்தொகை PDF பதிவிறக்கு'
                        : 'Download Incentive Payout PDF'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Summary KPI Cards */}
          {report && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">
                  {language === 'ta' ? 'கால அளவு' : 'Period Span'}
                </span>
                <span className="text-sm sm:text-base font-extrabold text-slate-800 block mt-0.5 font-mono">
                  {report.intervalDays} {language === 'ta' ? 'நாட்கள்' : 'Days'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono block">
                  {formatDateShort(report.fromDate)} - {formatDateShort(report.toDate)}
                </span>
              </div>

              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-cyan-700 uppercase block">
                  {language === 'ta' ? 'உறுப்பினர்கள்' : 'Members Paid'}
                </span>
                <span className="text-base sm:text-lg font-extrabold text-cyan-900 block mt-0.5 font-mono">
                  {report.totalMembers}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  {report.totalEntries} {language === 'ta' ? 'பதிவுகள்' : 'entries'}
                </span>
              </div>

              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-indigo-700 uppercase flex items-center gap-1">
                  <Droplet className="w-3 h-3" />
                  <span>{language === 'ta' ? 'மொத்த பால்' : 'Total Litres'}</span>
                </span>
                <span className="text-base sm:text-lg font-extrabold text-indigo-900 block mt-0.5 font-mono">
                  {formatLitres(report.totalLitres)}
                </span>
              </div>

              <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-300 shadow-2xs">
                <span className="text-[10px] font-bold text-emerald-800 uppercase flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" />
                  <span>{language === 'ta' ? 'நிகர வங்கி பட்டுவாடா' : 'Net Bank Payable'}</span>
                </span>
                <span
                  className={`text-base sm:text-lg font-black block mt-0.5 font-mono ${
                    payoutPreview.totalNet < 0 ? 'text-rose-700' : 'text-emerald-950'
                  }`}
                >
                  {formatCurrency(payoutPreview.totalNet)}
                </span>
                {payoutPreview.totalDeduction > 0 && (
                  <span className="text-[10px] text-emerald-800/80 font-mono block mt-0.5">
                    {language === 'ta' ? 'வரவு' : 'Due'}: {formatCurrency(payoutPreview.totalDue)} −{' '}
                    {language === 'ta' ? 'பிடித்தம்' : 'Ded'}:{' '}
                    {formatCurrency(payoutPreview.totalDeduction)}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Unassigned Legacy Purchase Notice */}
          {report && (report.unassignedLitres > 0 || report.unassignedAmount > 0) && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>{language === 'ta' ? 'குறிப்பு:' : 'Note:'}</strong>{' '}
              {formatLitres(report.unassignedLitres)} ({formatCurrency(report.unassignedAmount)}){' '}
              {language === 'ta'
                ? 'உறுப்பினர் பெயர் இல்லாத பொது கொள்முதலாக இந்த நாட்களில் உள்ளது.'
                : 'was recorded as general/non-member purchase in this date range and is excluded from individual bank payouts.'}
            </div>
          )}

          {/* Aggregated Member Payout Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm sm:text-base text-slate-800">
                  {language === 'ta'
                    ? 'உறுப்பினர் வாரியான கொள்முதல் & பிடித்தம் தொகுப்பு'
                    : 'Aggregated Member Milk Purchase & Bank Payout'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {language === 'ta'
                    ? 'தேவைப்பட்டால் உறுப்பினர் வாரியாக பிடித்தத் தொகையை உள்ளிட்டு நிகர வங்கி பட்டுவாடா PDF பதிவிறக்கவும்.'
                    : 'Optionally enter per-member deductions below, or open Prepare Bank Payout PDF to review and download.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(payoutPreview.totalDeduction > 0 || Object.keys(deductionInputs).length > 0) && (
                  <button
                    type="button"
                    onClick={handleClearDeductions}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>{language === 'ta' ? 'பிடித்தங்களை அழி' : 'Clear Deductions'}</span>
                  </button>
                )}

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={reportSearch}
                    onChange={e => setReportSearch(e.target.value)}
                    placeholder={
                      language === 'ta' ? 'உறுப்பினர் எண் / பெயர் தேடு...' : 'Filter by Member No / Name...'
                    }
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {payoutPreview.hasError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {language === 'ta'
                    ? 'பிடித்தத் தொகை எதிர்மறையாகவோ அல்லது வரவுத் தொகையை விட அதிகமாகவோ இருக்கக் கூடாது. சிவப்பு நிறத்தில் உள்ளதைச் சரிபார்க்கவும்.'
                    : 'One or more deductions are invalid (cannot be negative or exceed member due amount). Fix highlighted entries before exporting.'}
                </span>
              </div>
            )}

            {loadingReport ? (
              <div className="p-8 text-center text-xs text-slate-500">Aggregating member records...</div>
            ) : !report || filteredReportRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {language === 'ta'
                  ? 'தேர்ந்தெடுக்கப்பட்ட நாட்களில் உறுப்பினர் பால் கொள்முதல் பதிவுகள் இல்லை.'
                  : 'No member milk collections found in the selected period.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[960px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase">
                      <th className="py-2.5 px-2 w-10 text-center">#</th>
                      <th className="py-2.5 px-2 w-20">Mem No</th>
                      <th className="py-2.5 px-2">Member Name</th>
                      <th className="py-2.5 px-2">Bank Name</th>
                      <th className="py-2.5 px-2">Account No</th>
                      <th className="py-2.5 px-2">IFSC Code</th>
                      <th className="py-2.5 px-2 text-center w-14">Days</th>
                      <th className="py-2.5 px-2 text-right w-24">Qty (L)</th>
                      <th className="py-2.5 px-2 text-right w-24">
                        {language === 'ta' ? 'வரவு (₹)' : 'Due (₹)'}
                      </th>
                      <th className="py-2.5 px-2 text-right w-28 text-rose-700">
                        {language === 'ta' ? 'பிடித்தம் (₹)' : 'Deduction (₹)'}
                      </th>
                      <th className="py-2.5 px-2 text-right w-28 text-emerald-800">
                        {language === 'ta' ? 'பட்டுவாடா (₹)' : 'Disburse (₹)'}
                      </th>
                      {incentiveReport && (
                        <th className="py-2.5 px-2 text-right w-28 text-amber-800">
                          {language === 'ta' ? 'ஊக்கத்தொகை' : 'Incentive (₹)'}
                        </th>
                      )}
                      <th className="py-2.5 px-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReportRows.map((item, idx) => {
                      const { row, dueAmount, deductionAmount, netPayableAmount, error } = item;
                      const isExpanded = expandedMemberKey === row.key;
                      const incentiveRow = incentiveReport?.rows.find(ir => ir.key === row.key);

                      return (
                        <React.Fragment key={row.key}>
                          <tr
                            onClick={() => setExpandedMemberKey(isExpanded ? null : row.key)}
                            className="hover:bg-cyan-50/40 cursor-pointer transition"
                          >
                            <td className="py-2.5 px-2 text-center font-mono text-xs text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-2 font-mono font-bold text-cyan-800">
                              {row.memberNo}
                            </td>
                            <td className="py-2.5 px-2 font-semibold text-slate-800">
                              {row.memberName}
                            </td>
                            <td className="py-2.5 px-2 text-xs text-slate-700">
                              {row.bankName || <span className="text-slate-400 italic">-</span>}
                            </td>
                            <td className="py-2.5 px-2 text-[11px] text-slate-700 font-mono">
                              {row.bankAccountNo || <span className="text-slate-400 italic font-sans">-</span>}
                            </td>
                            <td className="py-2.5 px-2 text-[11px] text-slate-700 font-mono">
                              {row.ifscCode || <span className="text-slate-400 italic font-sans">-</span>}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                              {row.activeDays}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-cyan-900">
                              {formatLitres(row.totalLitres)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-700">
                              {formatCurrency(dueAmount)}
                            </td>
                            <td
                              className="py-2 px-2 text-right"
                              onClick={e => e.stopPropagation()}
                            >
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                value={deductionInputs[row.key] ?? ''}
                                onChange={e => handleDeductionChange(row.key, e.target.value)}
                                placeholder="0.00"
                                aria-label={`Deduction for ${row.memberNo} ${row.memberName}`}
                                className={`w-24 px-2 py-1 rounded-lg border text-right font-mono text-xs focus:ring-2 focus:outline-none ${
                                  error
                                    ? 'border-rose-400 bg-rose-50 text-rose-800 focus:ring-rose-500'
                                    : deductionAmount > 0
                                    ? 'border-rose-300 bg-rose-50/40 text-rose-800 focus:ring-cyan-500'
                                    : 'border-slate-300 bg-white text-slate-800 focus:ring-cyan-500'
                                }`}
                              />
                              {error && (
                                <div className="text-[10px] font-medium text-rose-600 mt-0.5 text-right">
                                  {typeof error === 'string'
                                    ? error
                                    : language === 'ta'
                                    ? 'தவறான பிடித்தம்'
                                    : 'Invalid deduction'}
                                </div>
                              )}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono font-extrabold ${
                                error || netPayableAmount < 0
                                  ? 'text-rose-700'
                                  : 'text-emerald-800'
                              }`}
                            >
                              {formatCurrency(netPayableAmount)}
                            </td>
                            {incentiveReport && (
                              <td className="py-2.5 px-2 text-right font-mono font-extrabold text-amber-800">
                                {formatCurrency(incentiveRow?.incentiveAmount || 0)}
                              </td>
                            )}
                            <td className="py-2.5 px-2 text-center text-slate-400">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 inline" />
                              ) : (
                                <ChevronDown className="w-4 h-4 inline" />
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan={incentiveReport ? 13 : 12} className="px-4 py-3">
                                <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                                  {language === 'ta'
                                    ? 'நாள் வாரியான பால் கொள்முதல் விவரம்:'
                                    : 'Daily Collection Breakdown:'}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                                  {row.dailyBreakdown.map(d => (
                                    <div
                                      key={d.date}
                                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-xs"
                                    >
                                      <span className="font-mono text-slate-600">
                                        {formatDateShort(d.date)}
                                      </span>
                                      <span className="font-mono font-semibold text-slate-800">
                                        {formatLitres(d.litres)} · {formatCurrency(d.amount)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-emerald-50 border-t-2 border-emerald-300 font-bold text-emerald-950">
                      <td colSpan={6} className="py-3 px-2 text-right">
                        {language === 'ta' ? 'மொத்த வங்கி பட்டுவாடா:' : 'Grand Total Payable:'}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-xs">
                        {report.totalMembers}
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        {formatLitres(report.totalLitres)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-sm">
                        {formatCurrency(payoutPreview.totalDue)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-sm text-rose-800">
                        {formatCurrency(payoutPreview.totalDeduction)}
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono text-base ${
                          payoutPreview.totalNet < 0 ? 'text-rose-700' : 'text-emerald-950'
                        }`}
                      >
                        {formatCurrency(payoutPreview.totalNet)}
                      </td>
                      {incentiveReport && (
                        <td className="py-3 px-2 text-right font-mono text-base text-amber-900">
                          {formatCurrency(incentiveReport.totalIncentiveAmount)}
                        </td>
                      )}
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SOCIETY MEMBERS DIRECTORY */}
      {subTab === 'directory' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base text-slate-800">
                {language === 'ta' ? 'சங்க உறுப்பினர்கள் பட்டியல்' : 'Registered Society Members'}
              </h3>
              <p className="text-xs text-slate-500">
                {language === 'ta'
                  ? 'உறுப்பினர் எண், பெயர் மற்றும் வங்கி விவரங்களைச் சேர்க்கலாம் அல்லது திருத்தலாம்.'
                  : 'Manage member IDs, names, and bank details for daily collection & bank payout sheets.'}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={directorySearch}
                onChange={e => setDirectorySearch(e.target.value)}
                placeholder={
                  language === 'ta' ? 'எண் / பெயர் / வங்கி தேடு...' : 'Search No, Name or Bank...'
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {loadingMembers ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading members...</div>
          ) : filteredDirectoryMembers.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-300 rounded-xl space-y-3">
              <p className="text-xs text-slate-500">
                {members.length === 0
                  ? language === 'ta'
                    ? 'இன்னும் உறுப்பினர்கள் சேர்க்கப்படவில்லை.'
                    : 'No society members registered yet.'
                  : language === 'ta'
                  ? 'தேடலுக்கு பொருந்தும் உறுப்பினர்கள் இல்லை.'
                  : 'No matching members found.'}
              </p>
              {members.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMember(null);
                    setIsFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-xs"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{language === 'ta' ? 'முதல் உறுப்பினரைச் சேர்' : 'Add First Member'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredDirectoryMembers.map(member => (
                <div
                  key={member.id}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    member.active
                      ? 'bg-white border-slate-200 hover:border-cyan-300'
                      : 'bg-slate-50 border-slate-200 opacity-70'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-xs bg-cyan-100 text-cyan-900 px-2 py-1 rounded-lg shrink-0">
                      {member.memberNo}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-800 truncate">
                          {member.name}
                        </span>
                        {!member.active && (
                          <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-1.5 py-0.2 rounded">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        {member.bankAccountNo ? (
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-700">
                            <Landmark className="w-3 h-3" />
                            <span>
                              {[member.bankName, `A/C ${member.bankAccountNo}`, member.ifscCode]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">No bank account added</span>
                        )}
                        {member.phone && <span className="font-mono">· {member.phone}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMember(member);
                        setIsFormOpen(true);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-cyan-700" />
                      <span>{language === 'ta' ? 'திருத்து' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMemberToDelete(member)}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-slate-400 hover:text-red-600 transition"
                      title="Delete member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {societyId && (
        <MemberFormModal
          isOpen={isFormOpen}
          societyId={societyId}
          initialMember={editingMember}
          language={language}
          onSaved={async saved => {
            setIsFormOpen(false);
            setEditingMember(null);
            await Promise.all([reloadMembers(), reloadReport()]);
            showNotification(
              `${language === 'ta' ? 'சேமிக்கப்பட்டது' : 'Saved'}: ${saved.memberNo} - ${saved.name}`,
              'success'
            );
          }}
          onClose={() => {
            setIsFormOpen(false);
            setEditingMember(null);
          }}
        />
      )}

      {/* Incentive Payout Rate Modal (prompted when rate is not yet entered) */}
      {isIncentiveModalOpen && report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-fadeIn">
            <div className="px-5 py-3.5 bg-amber-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-200" />
                <div>
                  <h3 className="font-bold text-sm sm:text-base leading-tight">
                    {language === 'ta'
                      ? 'ஊக்கத்தொகை பட்டுவாடா PDF'
                      : 'Download Incentive Payout PDF'}
                  </h3>
                  <p className="text-[11px] text-amber-100">
                    {formatDateShort(report.fromDate)} - {formatDateShort(report.toDate)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsIncentiveModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-amber-600 text-amber-100 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmModalIncentivePdf} className="p-5 space-y-4">
              {incentiveModalError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {incentiveModalError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    {language === 'ta' ? 'கால அளவு:' : 'Selected Period:'}
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {formatDateShort(report.fromDate)} - {formatDateShort(report.toDate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    {language === 'ta' ? 'உறுப்பினர்கள் / மொத்த பால்:' : 'Members / Total Poured:'}
                  </span>
                  <span className="font-mono font-bold text-cyan-800">
                    {report.totalMembers} · {formatLitres(report.totalLitres)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {language === 'ta'
                    ? 'லிட்டருக்கு ஊக்கத்தொகை (அனைவருக்கும் பொதுவானது) *'
                    : 'Incentive Amount per Litre (Common for all) *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={modalIncentiveRateInput}
                  onChange={e => {
                    setModalIncentiveRateInput(e.target.value);
                    setIncentiveModalError('');
                  }}
                  placeholder="e.g. 2.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 font-mono font-bold text-base focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              {Number.isFinite(parseFloat(modalIncentiveRateInput)) &&
                parseFloat(modalIncentiveRateInput) > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-900">
                      {language === 'ta' ? 'மொத்த ஊக்கத்தொகை:' : 'Calculated Total Incentive:'}
                    </span>
                    <span className="font-mono font-extrabold text-base text-amber-950">
                      {formatCurrency(
                        buildMemberIncentiveReport(report, parseFloat(modalIncentiveRateInput))
                          .totalIncentiveAmount
                      )}
                    </span>
                  </div>
                )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsIncentiveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                >
                  {language === 'ta' ? 'ரத்து செய்' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={generatingIncentivePdf}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {generatingIncentivePdf
                      ? language === 'ta'
                        ? 'PDF தயாராகிறது...'
                        : 'Generating PDF...'
                      : language === 'ta'
                      ? 'PDF பதிவிறக்கு'
                      : 'Download Incentive Payout PDF'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bank Payout Preview & Manual Deductions Modal */}
      {isPayoutPreviewOpen && report && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-fadeIn">
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-emerald-800 to-teal-800 text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-emerald-200 shrink-0" />
                  <h3 className="font-bold text-base sm:text-lg truncate">
                    {language === 'ta'
                      ? 'வங்கி பட்டுவாடா முன்னோட்டம் & பிடித்தம்'
                      : 'Bank Payout Preview & Deductions'}
                  </h3>
                </div>
                <p className="text-xs text-emerald-100 mt-0.5">
                  {formatDateShort(report.fromDate)} — {formatDateShort(report.toDate)} ({getPeriodLabel()}) ·{' '}
                  {report.totalMembers} {language === 'ta' ? 'உறுப்பினர்கள்' : 'Members'}
                </p>
                {selectedSocietyBanks.length > 0 && (
                  <p className="text-[11px] text-emerald-100/90 mt-1 flex items-center gap-1.5 flex-wrap">
                    <Landmark className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                    <span>
                      {selectedSocietyBanks
                        .map(
                          acc =>
                            `${acc.bankName}${acc.branchName ? ` (${acc.branchName})` : ''} · ${acc.accountNo}`
                        )
                        .join(' | ')}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(payoutPreview.totalDeduction > 0 || Object.keys(deductionInputs).length > 0) && (
                  <button
                    type="button"
                    onClick={handleClearDeductions}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{language === 'ta' ? 'அழி' : 'Clear'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsPayoutPreviewOpen(false)}
                  aria-label="Close payout preview"
                  className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* KPI Summary Row */}
            <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">
                  {language === 'ta' ? 'மொத்த வரவுத் தொகை' : 'Total Due Amount (Gross)'}
                </span>
                <span className="text-base sm:text-lg font-extrabold font-mono text-slate-900">
                  {formatCurrency(payoutPreview.totalDue)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">
                  {language === 'ta' ? 'மொத்த பிடித்தம் (-)' : 'Total Manual Deductions (-)'}
                </span>
                <span className="text-base sm:text-lg font-extrabold font-mono text-rose-800">
                  {formatCurrency(payoutPreview.totalDeduction)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300">
                <span className="text-[10px] font-bold uppercase text-emerald-800 block">
                  {language === 'ta' ? 'நிகர வங்கி பட்டுவாடா' : 'Net Bank Disbursement Payable'}
                </span>
                <span
                  className={`text-base sm:text-lg font-black font-mono ${
                    payoutPreview.totalNet < 0 ? 'text-rose-700' : 'text-emerald-950'
                  }`}
                >
                  {formatCurrency(payoutPreview.totalNet)}
                </span>
              </div>
            </div>

            {/* Validation Warning */}
            {payoutPreview.hasError && (
              <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {language === 'ta'
                    ? 'பிடித்தத் தொகை வரவுத் தொகையை விட அதிகமாகவோ எதிர்மறையாகவோ உள்ளது. PDF பதிவிறக்கும் முன் திருத்தவும்.'
                    : 'Please fix invalid deductions (cannot be negative or exceed due amount) before downloading PDF or CSV.'}
                </span>
              </div>
            )}

            {/* Preview Table */}
            <div className="flex-1 overflow-auto p-4 sm:p-6">
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse min-w-[880px]">
                  <thead className="bg-slate-100 sticky top-0 z-10 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase">
                    <tr>
                      <th className="py-2.5 px-2 w-10 text-center">#</th>
                      <th className="py-2.5 px-2 w-20">Mem No</th>
                      <th className="py-2.5 px-2">Member Name</th>
                      <th className="py-2.5 px-2">Bank Name</th>
                      <th className="py-2.5 px-2">Account No</th>
                      <th className="py-2.5 px-2">IFSC Code</th>
                      <th className="py-2.5 px-2 text-right w-20">Qty (L)</th>
                      <th className="py-2.5 px-2 text-right w-24">
                        {language === 'ta' ? 'வரவு (₹)' : 'Due (₹)'}
                      </th>
                      <th className="py-2.5 px-2 text-right w-32 text-rose-700">
                        {language === 'ta' ? 'பிடித்தம் (₹)' : 'Deduction (₹)'}
                      </th>
                      <th className="py-2.5 px-2 text-right w-28 text-emerald-800">
                        {language === 'ta' ? 'பட்டுவாடா (₹)' : 'Disburse (₹)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payoutPreview.rows.map((item, idx) => {
                      const { row, dueAmount, deductionAmount, netPayableAmount, error } = item;
                      return (
                        <tr key={row.key} className="hover:bg-slate-50/80">
                          <td className="py-2 px-2 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2 font-mono font-bold text-cyan-800">
                            {row.memberNo}
                          </td>
                          <td className="py-2 px-2 font-semibold text-slate-800">
                            {row.memberName}
                          </td>
                          <td className="py-2 px-2 text-slate-700">
                            {row.bankName || <span className="text-slate-400 italic">-</span>}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-700">
                            {row.bankAccountNo || <span className="text-slate-400 italic font-sans">-</span>}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-700">
                            {row.ifscCode || <span className="text-slate-400 italic font-sans">-</span>}
                          </td>
                          <td className="py-2 px-2 text-right font-mono text-cyan-900">
                            {formatLitres(row.totalLitres)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-semibold text-slate-800">
                            {formatCurrency(dueAmount)}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              value={deductionInputs[row.key] ?? ''}
                              onChange={e => handleDeductionChange(row.key, e.target.value)}
                              placeholder="0.00"
                              aria-label={`Preview deduction for ${row.memberNo} ${row.memberName}`}
                              className={`w-24 px-2 py-1 rounded-lg border text-right font-mono text-xs focus:ring-2 focus:outline-none ${
                                error
                                  ? 'border-rose-400 bg-rose-50 text-rose-800 focus:ring-rose-500'
                                  : deductionAmount > 0
                                  ? 'border-rose-300 bg-rose-50/40 text-rose-800 focus:ring-emerald-500'
                                  : 'border-slate-300 bg-white text-slate-800 focus:ring-emerald-500'
                              }`}
                            />
                            {error && (
                              <div className="text-[10px] font-medium text-rose-600 mt-0.5 text-right">
                                {typeof error === 'string'
                                  ? error
                                  : language === 'ta'
                                  ? 'தவறான பிடித்தம்'
                                  : 'Invalid'}
                              </div>
                            )}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono font-extrabold ${
                              error || netPayableAmount < 0 ? 'text-rose-700' : 'text-emerald-800'
                            }`}
                          >
                            {formatCurrency(netPayableAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-emerald-50 border-t-2 border-emerald-300 font-bold text-emerald-950">
                      <td colSpan={6} className="py-2.5 px-2 text-right">
                        {language === 'ta'
                          ? `மொத்தம் (${report.totalMembers} உறுப்பினர்கள்):`
                          : `Totals (${report.totalMembers} Members):`}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {formatLitres(report.totalLitres)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {formatCurrency(payoutPreview.totalDue)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-rose-800">
                        {formatCurrency(payoutPreview.totalDeduction)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono text-sm ${
                          payoutPreview.totalNet < 0 ? 'text-rose-700' : 'text-emerald-950'
                        }`}
                      >
                        {formatCurrency(payoutPreview.totalNet)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsPayoutPreviewOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
              >
                {language === 'ta' ? 'மூடு' : 'Close'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={payoutPreview.hasError || report.rows.length === 0}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>{language === 'ta' ? 'பட்டுவாடா CSV' : 'Download Bank CSV'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={payoutPreview.hasError || report.rows.length === 0 || generatingPdf}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 transition disabled:opacity-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {generatingPdf
                      ? language === 'ta'
                        ? 'PDF தயாராகிறது...'
                        : 'Generating PDF...'
                      : language === 'ta'
                      ? 'வங்கி பட்டுவாடா PDF பதிவிறக்கு'
                      : 'Download Bank Payout PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(memberToDelete)}
        title={language === 'ta' ? 'உறுப்பினரை நீக்கு' : 'Delete Member'}
        message={
          memberToDelete
            ? language === 'ta'
              ? `"${memberToDelete.memberNo} - ${memberToDelete.name}" உறுப்பினரைப் பட்டியலிலிருந்து நீக்கவா? பழைய தினசரி பதிவுகள் பாதுகாப்பாக இருக்கும்.`
              : `Remove "${memberToDelete.memberNo} - ${memberToDelete.name}" from the member directory? Historical daily collection entries will remain intact.`
            : ''
        }
        confirmText={language === 'ta' ? 'நீக்கு' : 'Delete'}
        isDanger
        onConfirm={handleConfirmDeleteMember}
        onCancel={() => setMemberToDelete(null)}
      />
    </div>
  );
};
