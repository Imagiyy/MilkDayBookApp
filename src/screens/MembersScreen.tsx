import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  getMembersForSociety,
  deleteMember,
  getMemberPurchaseReport,
} from '../data/db';
import { Member, MemberPurchaseReport } from '../types';
import {
  addDaysToDate,
  getBillingCyclePresets,
  formatDateShort,
  getTodayString,
} from '../utils/dateUtils';
import { formatCurrency, formatLitres } from '../utils/decimal';
import { generateMemberDisbursementPdf } from '../utils/pdfGenerator';
import { exportMemberReportToCsv, downloadFile } from '../utils/exportUtils';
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
} from 'lucide-react';

type IntervalChoice = 7 | 10 | 15 | 'custom';

export const MembersScreen: React.FC = () => {
  const {
    language,
    currentSociety,
    societySettings,
    currentFinancialYear,
    selectedDate,
    showNotification,
  } = useApp();

  const societyId = currentSociety?.id || currentFinancialYear?.societyId || societySettings?.id;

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
  const [reportSearch, setReportSearch] = useState('');
  const [expandedMemberKey, setExpandedMemberKey] = useState<string | null>(null);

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
  }, [societyId]);

  useEffect(() => {
    reloadReport();
  }, [societyId, fromDate, toDate]);

  // Keep To Date synced cleanly whenever user picks 7 / 10 / 15 days or changes From Date
  const handleSelectInterval = (choice: IntervalChoice) => {
    setIntervalChoice(choice);
    if (choice !== 'custom' && fromDate) {
      setToDate(addDaysToDate(fromDate, choice - 1));
    }
  };

  const handleFromDateChange = (nextFrom: string) => {
    setFromDate(nextFrom);
    if (intervalChoice !== 'custom' && nextFrom) {
      setToDate(addDaysToDate(nextFrom, intervalChoice - 1));
    }
  };

  const handleToDateChange = (nextTo: string) => {
    setIntervalChoice('custom');
    setToDate(nextTo);
  };

  const presets = useMemo(() => {
    if (intervalChoice === 'custom') {
      return getBillingCyclePresets(fromDate || initialAnchorDate, 10);
    }
    return getBillingCyclePresets(fromDate || initialAnchorDate, intervalChoice);
  }, [fromDate, initialAnchorDate, intervalChoice]);

  const filteredReportRows = useMemo(() => {
    if (!report) return [];
    const q = reportSearch.trim().toLowerCase();
    if (!q) return report.rows;
    return report.rows.filter(
      r =>
        r.memberNo.toLowerCase().includes(q) ||
        r.memberName.toLowerCase().includes(q) ||
        (r.bankAccountNo && r.bankAccountNo.toLowerCase().includes(q))
    );
  }, [report, reportSearch]);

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

  const handleDownloadPdf = async () => {
    if (!report || generatingPdf) return;
    setGeneratingPdf(true);
    try {
      const label =
        intervalChoice !== 'custom'
          ? language === 'ta'
            ? `${intervalChoice} நாள் சுழற்சி`
            : `${intervalChoice}-Day Cycle`
          : `${report.intervalDays} ${language === 'ta' ? 'நாட்கள்' : 'Days'}`;
      await generateMemberDisbursementPdf(report, language, label);
      showNotification(
        language === 'ta' ? 'பட்டுவாடா PDF பதிவிறக்கம் செய்யப்பட்டது!' : 'Disbursement PDF downloaded!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to generate Member Disbursement PDF', 'error');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    const csv = exportMemberReportToCsv(report, language);
    downloadFile(
      csv,
      `Member_Disbursement_${report.fromDate}_to_${report.toDate}.csv`,
      'text/csv;charset=utf-8;'
    );
    showNotification('Bank Disbursement CSV exported!', 'success');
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
              ? '7 / 10 / 15 நாள் பட்டுவாடா & PDF'
              : '7 / 10 / 15-Day Payout Report & PDF'}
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
                  {([7, 10, 15, 'custom'] as IntervalChoice[]).map(opt => (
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
                      {opt === 'custom'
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
                  disabled={!report || report.rows.length === 0}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>{language === 'ta' ? 'CSV (Excel)' : 'Bank CSV'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={!report || generatingPdf}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition disabled:opacity-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {generatingPdf
                      ? language === 'ta'
                        ? 'PDF தயாராகிறது...'
                        : 'Generating PDF...'
                      : language === 'ta'
                      ? 'பட்டுவாடா PDF பதிவிறக்கு'
                      : 'Download Bank Payout PDF'}
                  </span>
                </button>
              </div>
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

            {/* Quick Cycle Shortcuts for the active month */}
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
                  <span>{language === 'ta' ? 'வங்கி பட்டுவாடா' : 'Bank Payable'}</span>
                </span>
                <span className="text-base sm:text-lg font-black text-emerald-950 block mt-0.5 font-mono">
                  {formatCurrency(report.totalAmount)}
                </span>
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
              <h3 className="font-bold text-sm sm:text-base text-slate-800">
                {language === 'ta'
                  ? 'உறுப்பினர் வாரியான கொள்முதல் தொகுப்பு'
                  : 'Aggregated Member Milk Purchase & Bank Payout'}
              </h3>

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
                <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase">
                      <th className="py-2.5 px-2 w-10 text-center">#</th>
                      <th className="py-2.5 px-2 w-24">Mem No</th>
                      <th className="py-2.5 px-2">Member Name</th>
                      <th className="py-2.5 px-2">Bank A/C / IFSC</th>
                      <th className="py-2.5 px-2 text-center w-14">Days</th>
                      <th className="py-2.5 px-2 text-right w-24">Qty (L)</th>
                      <th className="py-2.5 px-2 text-right w-28">Amount (₹)</th>
                      <th className="py-2.5 px-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReportRows.map((row, idx) => {
                      const isExpanded = expandedMemberKey === row.key;
                      const bankSummary = [
                        row.bankName,
                        row.bankAccountNo ? `A/C ${row.bankAccountNo}` : '',
                        row.ifscCode,
                      ]
                        .filter(Boolean)
                        .join(' · ');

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
                            <td className="py-2.5 px-2 text-[11px] text-slate-600 font-mono">
                              {bankSummary || <span className="text-slate-400 italic font-sans">-</span>}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                              {row.activeDays}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-cyan-900">
                              {formatLitres(row.totalLitres)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-extrabold text-emerald-800">
                              {formatCurrency(row.totalAmount)}
                            </td>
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
                              <td colSpan={8} className="px-4 py-3">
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
                      <td colSpan={4} className="py-3 px-2 text-right">
                        {language === 'ta' ? 'மொத்த வங்கி பட்டுவாடா:' : 'Grand Total Payable:'}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-xs">
                        {report.totalMembers}
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        {formatLitres(report.totalLitres)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-base">
                        {formatCurrency(report.totalAmount)}
                      </td>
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
