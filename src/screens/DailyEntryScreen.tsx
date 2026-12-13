import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  db,
  saveDayEntryWithHeads,
  getHeadAmountsForDate,
  copyPreviousDayData,
  getMilkTotals,
  updateFinancialYearOpeningBalance,
  repairFinancialYearBalances,
  getMembersForSociety,
  getSavedOtherHeadDescriptions,
} from '../data/db';
import { CREDIT_HEADS, DEBIT_HEADS } from '../data/accountHeads';
import { DayEntry, EntryStatus, MilkExtraEntry, Member, MemberPurchaseEntry } from '../types';
import { formatCurrency, formatLitres, Decimal, safeSum, round2 } from '../utils/decimal';
import { formatDateDisplay } from '../utils/dateUtils';
import { generateDailyDayBookPdf } from '../utils/pdfGenerator';
import { NegativeBalanceModal } from '../components/NegativeBalanceModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { FormulaInput } from '../components/FormulaInput';
import { MemberSelect } from '../components/MemberSelect';
import { OtherHeadSelect } from '../components/OtherHeadSelect';
import { MemberFormModal } from '../components/MemberFormModal';
import {
  Save,
  Copy,
  Printer,
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Info,
  DollarSign,
  Droplet,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  UserPlus,
  Users,
  FileText,
} from 'lucide-react';

export const DailyEntryScreen: React.FC = () => {
  const {
    t,
    language,
    currentSociety,
    currentFinancialYear,
    refreshFinancialYears,
    selectedDate,
    setSelectedDate,
    showNotification,
    societySettings,
    setActiveTab,
  } = useApp();

  const [loading, setLoading] = useState(true);
  const [dayEntry, setDayEntry] = useState<DayEntry | null>(null);
  const [allDaysInYear, setAllDaysInYear] = useState<DayEntry[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [savedOtherHeads, setSavedOtherHeads] = useState<{ credit: string[]; debit: string[] }>({
    credit: [],
    debit: [],
  });
  const [headAmounts, setHeadAmounts] = useState<Record<string, { amount: number; description?: string }>>({});
  const [savedOpeningOnApril1, setSavedOpeningOnApril1] = useState<number>(0);
  const [savingOpening, setSavingOpening] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  // Member & Purchase UI controls
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [memberModalRowId, setMemberModalRowId] = useState<string | null>(null);
  const [memberPrefillQuery, setMemberPrefillQuery] = useState('');
  const [showGeneralPurchase, setShowGeneralPurchase] = useState(false);
  
  // Section UI toggles
  const [showAllCreditHeads, setShowAllCreditHeads] = useState(false);
  const [showAllDebitHeads, setShowAllDebitHeads] = useState(false);
  const [activeSection, setActiveSection] = useState<'milk' | 'credit' | 'debit' | 'summary'>('milk');

  // Modals
  const [isNegativeModalOpen, setIsNegativeModalOpen] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [savingStatus, setSavingStatus] = useState<EntryStatus>('completed');
  const [saving, setSaving] = useState(false);

  // Check if current date is 1 April
  const isAprilFirst = useMemo(() => {
    return dayEntry?.date.endsWith('-04-01');
  }, [dayEntry?.date]);

  // Load current day entry and heads
  useEffect(() => {
    async function loadDay() {
      if (!currentFinancialYear?.id) return;
      setLoading(true);
      try {
        await repairFinancialYearBalances(currentFinancialYear.id);
        const targetSocietyId = currentSociety?.id || currentFinancialYear.societyId || societySettings?.id;
        const [days, societyMembers, otherDescriptions] = await Promise.all([
          db.dayEntries
            .where('financialYearId')
            .equals(currentFinancialYear.id)
            .sortBy('date'),
          targetSocietyId ? getMembersForSociety(targetSocietyId) : Promise.resolve([]),
          getSavedOtherHeadDescriptions(targetSocietyId, currentFinancialYear.id),
        ]);
        setAllDaysInYear(days);
        setMembers(societyMembers);
        setSavedOtherHeads(otherDescriptions);

        const targetDate = selectedDate || currentFinancialYear.startDate;
        let entry = days.find(d => d.date === targetDate);
        if (!entry && days.length > 0) {
          entry = days[0];
          setSelectedDate(entry.date);
        }

        if (entry) {
          setDayEntry(entry);
          if (entry.dayNumber === 1 || entry.date.endsWith('-04-01')) {
            setSavedOpeningOnApril1(entry.openingBalance || 0);
          }
          const heads = await getHeadAmountsForDate(currentFinancialYear.id, entry.date);
          const milkTotals = getMilkTotals(entry);

          // If C01 is empty and total localSalesAmount is present, auto-fill C01
          if (milkTotals.localSalesAmount > 0 && (!heads['C01'] || heads['C01'].amount === 0)) {
            heads['C01'] = { amount: milkTotals.localSalesAmount, description: '' };
          }
          setHeadAmounts(heads);
        }
      } catch (err) {
        console.error('Error loading daily entry:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDay();
  }, [currentFinancialYear, selectedDate]);

  // Day navigation
  const currentIndex = useMemo(() => {
    return allDaysInYear.findIndex(d => d.date === selectedDate);
  }, [allDaysInYear, selectedDate]);

  const hasPrevDay = currentIndex > 0;
  const hasNextDay = currentIndex >= 0 && currentIndex < allDaysInYear.length - 1;

  const navigateDay = (offset: number) => {
    const nextIdx = currentIndex + offset;
    if (nextIdx >= 0 && nextIdx < allDaysInYear.length) {
      setSelectedDate(allDaysInYear[nextIdx].date);
    }
  };

  // Sync C01 (Local Sale credit head) cleanly from base + extra local cash sales
  const syncLocalSalesToCredit = (updatedEntry: DayEntry) => {
    const totals = getMilkTotals(updatedEntry);
    setHeadAmounts(h => ({
      ...h,
      C01: {
        amount: totals.localSalesAmount,
        description: h['C01']?.description || '',
      },
    }));
  };

  // Update a milk field
  const handleMilkChange = (field: keyof DayEntry, value: any) => {
    if (!dayEntry) return;
    const num = typeof value === 'number' ? value : parseFloat(value) || 0;

    setDayEntry(prev => {
      if (!prev) return null;
      const updated = { ...prev, [field]: num };

      if (field === 'localSalesAmount') {
        syncLocalSalesToCredit(updated);
      }

      return updated;
    });
  };

  // Persist April 1 opening balance manually across FY + cascade all days
  const handleApplyAprilOpeningBalance = async (explicitValue?: number) => {
    if (!dayEntry || !currentFinancialYear?.id || !isAprilFirst || isLocked) return;
    const val = round2(explicitValue !== undefined ? explicitValue : dayEntry.openingBalance || 0);
    if (Math.abs(val - savedOpeningOnApril1) < 0.005) return;
    setSavingOpening(true);
    try {
      await updateFinancialYearOpeningBalance(currentFinancialYear.id, val);
      setSavedOpeningOnApril1(val);
      setDayEntry(prev => (prev ? { ...prev, openingBalance: val } : null));
      await refreshFinancialYears();
      showNotification(t('openingBalanceUpdated'), 'success');
    } catch (err: any) {
      showNotification(err.message || 'Failed to update opening balance', 'error');
    } finally {
      setSavingOpening(false);
    }
  };

  // Additional Milk Purchase Handlers
  const handleAddExtraPurchase = () => {
    if (!dayEntry) return;
    const newItem: MilkExtraEntry = {
      id: `mp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: '',
      litres: 0,
      amount: 0,
      category: 'purchase',
    };
    setDayEntry(prev => {
      if (!prev) return null;
      return {
        ...prev,
        extraMilkPurchases: [...(prev.extraMilkPurchases || []), newItem],
      };
    });
  };

  const handleUpdateExtraPurchase = (id: string, patch: Partial<MilkExtraEntry>) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.extraMilkPurchases || []).map(item =>
        item.id === id ? { ...item, ...patch } : item
      );
      return { ...prev, extraMilkPurchases: next };
    });
  };

  const handleRemoveExtraPurchase = (id: string) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.extraMilkPurchases || []).filter(item => item.id !== id);
      return { ...prev, extraMilkPurchases: next };
    });
  };

  // Member Milk Collection Handlers
  const handleAddMemberPurchaseRow = () => {
    if (!dayEntry) return;
    const newRow: MemberPurchaseEntry = {
      id: `memp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      memberNo: '',
      memberName: '',
      litres: 0,
      amount: 0,
    };
    setDayEntry(prev => {
      if (!prev) return null;
      return {
        ...prev,
        memberPurchases: [...(prev.memberPurchases || []), newRow],
      };
    });
  };

  const handleLoadActiveMembers = () => {
    if (!dayEntry) return;
    const activeMembers = members.filter(m => m.active);
    if (activeMembers.length === 0) return;

    setDayEntry(prev => {
      if (!prev) return null;
      const existing = prev.memberPurchases || [];
      const existingIds = new Set(existing.map(r => r.memberId).filter(Boolean));
      const existingNos = new Set(existing.map(r => r.memberNo.trim().toLowerCase()).filter(Boolean));
      const now = Date.now();
      const missingRows: MemberPurchaseEntry[] = activeMembers
        .filter(m => !(m.id && existingIds.has(m.id)) && !existingNos.has(m.memberNo.trim().toLowerCase()))
        .map((m, idx) => ({
          id: `memp_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          memberId: m.id,
          memberNo: m.memberNo,
          memberName: m.name,
          litres: 0,
          amount: 0,
        }));
      return {
        ...prev,
        memberPurchases: [...existing, ...missingRows],
      };
    });
  };

  const handleUpdateMemberPurchase = (id: string, patch: Partial<MemberPurchaseEntry>) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.memberPurchases || []).map(item =>
        item.id === id ? { ...item, ...patch } : item
      );
      return { ...prev, memberPurchases: next };
    });
  };

  const handleRemoveMemberPurchase = (id: string) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.memberPurchases || []).filter(item => item.id !== id);
      return { ...prev, memberPurchases: next };
    });
  };

  const handleOpenAddMemberModal = (rowId: string | null = null, query = '') => {
    setMemberModalRowId(rowId);
    setMemberPrefillQuery(query);
    setIsMemberModalOpen(true);
  };

  const handleMemberCreated = (created: Member) => {
    setMembers(prev =>
      [...prev, created].sort((a, b) =>
        a.memberNo.localeCompare(b.memberNo, undefined, { numeric: true, sensitivity: 'base' })
      )
    );
    setDayEntry(prev => {
      if (!prev) return null;
      const current = prev.memberPurchases || [];
      if (memberModalRowId) {
        return {
          ...prev,
          memberPurchases: current.map(item =>
            item.id === memberModalRowId
              ? {
                  ...item,
                  memberId: created.id,
                  memberNo: created.memberNo,
                  memberName: created.name,
                }
              : item
          ),
        };
      }
      const newRow: MemberPurchaseEntry = {
        id: `memp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        memberId: created.id,
        memberNo: created.memberNo,
        memberName: created.name,
        litres: 0,
        amount: 0,
      };
      return {
        ...prev,
        memberPurchases: [...current, newRow],
      };
    });
    setIsMemberModalOpen(false);
    setMemberModalRowId(null);
    setMemberPrefillQuery('');
    showNotification(
      `${language === 'ta' ? 'உறுப்பினர் சேர்க்கப்பட்டது' : 'Member added'}: ${created.memberNo} - ${created.name}`,
      'success'
    );
  };

  // Additional Milk Sales Handlers
  const handleAddExtraSale = () => {
    if (!dayEntry) return;
    const newItem: MilkExtraEntry = {
      id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: '',
      litres: 0,
      amount: 0,
      category: 'local_sale',
    };
    setDayEntry(prev => {
      if (!prev) return null;
      return {
        ...prev,
        extraMilkSales: [...(prev.extraMilkSales || []), newItem],
      };
    });
  };

  const handleUpdateExtraSale = (id: string, patch: Partial<MilkExtraEntry>) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.extraMilkSales || []).map(item =>
        item.id === id ? { ...item, ...patch } : item
      );
      const updated = { ...prev, extraMilkSales: next };
      if ('amount' in patch || 'category' in patch) {
        syncLocalSalesToCredit(updated);
      }
      return updated;
    });
  };

  const handleRemoveExtraSale = (id: string) => {
    setDayEntry(prev => {
      if (!prev) return null;
      const next = (prev.extraMilkSales || []).filter(item => item.id !== id);
      const updated = { ...prev, extraMilkSales: next };
      syncLocalSalesToCredit(updated);
      return updated;
    });
  };

  // Update a head amount
  const handleHeadAmountChange = (code: string, amountVal: number | string) => {
    const val = typeof amountVal === 'number' ? amountVal : parseFloat(amountVal) || 0;
    setHeadAmounts(prev => ({
      ...prev,
      [code]: {
        amount: val,
        description: prev[code]?.description || '',
      },
    }));
  };

  // Update a head description
  const handleHeadDescChange = (code: string, desc: string) => {
    setHeadAmounts(prev => ({
      ...prev,
      [code]: {
        amount: prev[code]?.amount || 0,
        description: desc,
      },
    }));
  };

  // Fixed heads (excluding C17 and D29 which are handled in the dynamic multiple others sections)
  const fixedCreditHeads = useMemo(() => CREDIT_HEADS.filter(h => h.code !== 'C17'), []);
  const otherCreditKeys = useMemo(() => {
    const extraKeys = Object.keys(headAmounts)
      .filter(k => k.startsWith('C17_'))
      .sort();
    return ['C17', ...extraKeys];
  }, [headAmounts]);

  const fixedDebitHeads = useMemo(() => DEBIT_HEADS.filter(h => h.code !== 'D29'), []);
  const otherDebitKeys = useMemo(() => {
    const extraKeys = Object.keys(headAmounts)
      .filter(k => k.startsWith('D29_'))
      .sort();
    return ['D29', ...extraKeys];
  }, [headAmounts]);

  const handleAddOtherCredit = () => {
    const newKey = `C17_${Date.now()}`;
    setHeadAmounts(prev => ({
      ...prev,
      C17: prev['C17'] || { amount: 0, description: '' },
      [newKey]: { amount: 0, description: '' },
    }));
  };

  const handleRemoveOtherCredit = (key: string) => {
    setHeadAmounts(prev => {
      const next = { ...prev };
      if (key === 'C17') {
        const extraKeys = Object.keys(next).filter(k => k.startsWith('C17_')).sort();
        if (extraKeys.length > 0) {
          const firstExtra = extraKeys[0];
          next['C17'] = next[firstExtra];
          delete next[firstExtra];
        } else {
          next['C17'] = { amount: 0, description: '' };
        }
      } else {
        delete next[key];
      }
      return next;
    });
  };

  const handleAddOtherDebit = () => {
    const newKey = `D29_${Date.now()}`;
    setHeadAmounts(prev => ({
      ...prev,
      D29: prev['D29'] || { amount: 0, description: '' },
      [newKey]: { amount: 0, description: '' },
    }));
  };

  const handleRemoveOtherDebit = (key: string) => {
    setHeadAmounts(prev => {
      const next = { ...prev };
      if (key === 'D29') {
        const extraKeys = Object.keys(next).filter(k => k.startsWith('D29_')).sort();
        if (extraKeys.length > 0) {
          const firstExtra = extraKeys[0];
          next['D29'] = next[firstExtra];
          delete next[firstExtra];
        } else {
          next['D29'] = { amount: 0, description: '' };
        }
      } else {
        delete next[key];
      }
      return next;
    });
  };

  // Compute live totals
  const liveTotals = useMemo(() => {
    if (!dayEntry) return { totalCredit: 0, totalDebit: 0, closingBalance: 0, isNegative: false };

    let creditSum = new Decimal(0);
    let debitSum = new Decimal(0);

    for (const [code, val] of Object.entries(headAmounts)) {
      if (code.startsWith('C') && (val.amount || 0) > 0) {
        creditSum = creditSum.add(val.amount);
      } else if (code.startsWith('D') && (val.amount || 0) > 0) {
        debitSum = debitSum.add(val.amount);
      }
    }

    const opening = new Decimal(dayEntry.openingBalance || 0);
    const closing = opening.add(creditSum).sub(debitSum);

    return {
      totalCredit: creditSum.toNumber(),
      totalDebit: debitSum.toNumber(),
      closingBalance: closing.toNumber(),
      isNegative: closing.isNegative(),
    };
  }, [dayEntry, headAmounts]);

  // Execute Save
  const executeSave = async (status: EntryStatus) => {
    if (!dayEntry || !currentFinancialYear) return;

    // Validation: Member required when member purchase row has quantity or amount
    for (const row of dayEntry.memberPurchases || []) {
      if (((row.litres || 0) > 0 || (row.amount || 0) > 0) && !row.memberNo?.trim() && !row.memberName?.trim()) {
        showNotification(t('memberRequiredForPurchase'), 'error');
        setActiveSection('milk');
        return;
      }
    }

    // Validation: Description required for all Other Credit and Other Debit items with positive amount
    for (const [code, val] of Object.entries(headAmounts)) {
      if ((code.startsWith('C17') || code.startsWith('D29')) && (val.amount || 0) > 0 && !val.description?.trim()) {
        showNotification(
          `${t('descriptionRequired')} (${code.startsWith('C') ? t('otherCreditTitle') : t('otherDebitTitle')})`,
          'error'
        );
        setActiveSection(code.startsWith('C') ? 'credit' : 'debit');
        return;
      }
    }

    // Validation 3: Negative closing balance prompt
    if (liveTotals.isNegative && status === 'completed') {
      setSavingStatus(status);
      setIsNegativeModalOpen(true);
      return;
    }

    await performSave(status);
  };

  const performSave = async (status: EntryStatus) => {
    if (!dayEntry || !currentFinancialYear) return;
    setSaving(true);
    try {
      const entryToSave: DayEntry = {
        ...dayEntry,
        status,
        totalCredit: liveTotals.totalCredit,
        totalDebit: liveTotals.totalDebit,
        closingBalance: liveTotals.closingBalance,
      };

      const result = await saveDayEntryWithHeads(entryToSave, headAmounts);

      const refreshedOtherHeads = await getSavedOtherHeadDescriptions(
        entryToSave.societyId || currentSociety?.id || currentFinancialYear.societyId,
        currentFinancialYear.id
      );
      setSavedOtherHeads(refreshedOtherHeads);

      // Update local state
      setDayEntry(prev => (prev ? { ...entryToSave, closingBalance: result.closingBalance } : null));
      if (isAprilFirst) {
        setSavedOpeningOnApril1(entryToSave.openingBalance || 0);
        await refreshFinancialYears();
      }

      let msg = t('savedSuccess');
      if (result.recalculatedCount > 0) {
        msg += ` (${result.recalculatedCount} subsequent days recalculated)`;
      }
      showNotification(msg, 'success');
    } catch (err: any) {
      showNotification(err.message || 'Error saving day entry', 'error');
    } finally {
      setSaving(false);
      setIsNegativeModalOpen(false);
    }
  };

  // Copy previous day
  const handleCopyPreviousDay = async () => {
    if (!currentFinancialYear || !dayEntry) return;
    try {
      const prevData = await copyPreviousDayData(currentFinancialYear.id!, dayEntry.date);
      if (!prevData) {
        showNotification('No previous day found to copy from.', 'warning');
        return;
      }

      setDayEntry(prev => {
        if (!prev) return null;
        return {
          ...prev,
          milkPurchaseLitres: prevData.milkPurchaseLitres,
          milkPurchaseAmount: prevData.milkPurchaseAmount,
          memberPurchases: prevData.memberPurchases,
          localSalesLitres: prevData.localSalesLitres,
          localSalesAmount: prevData.localSalesAmount,
          unionSalesLitres: prevData.unionSalesLitres,
          unionSalesAmount: prevData.unionSalesAmount,
          freeGiftLitres: prevData.freeGiftLitres,
          freeGiftAmount: prevData.freeGiftAmount,
          extraMilkPurchases: prevData.extraMilkPurchases,
          extraMilkSales: prevData.extraMilkSales,
        };
      });

      setHeadAmounts(prevData.headAmounts);
      showNotification('Copied transactions from previous day!', 'success');
    } catch (err: any) {
      showNotification(err.message || 'Failed to copy previous day', 'error');
    } finally {
      setIsCopyModalOpen(false);
    }
  };

  // Generate Daily Day Book PDF
  const handlePrintPdf = async () => {
    if (!dayEntry || !societySettings || generatingPdf) return;
    setGeneratingPdf(true);
    try {
      const res = await generateDailyDayBookPdf(
        {
          ...dayEntry,
          totalCredit: liveTotals.totalCredit,
          totalDebit: liveTotals.totalDebit,
          closingBalance: liveTotals.closingBalance,
        },
        headAmounts,
        societySettings,
        CREDIT_HEADS,
        DEBIT_HEADS,
        language
      );
      showNotification(
        res.location === 'android_downloads'
          ? language === 'ta'
            ? `Downloads-ல் சேமிக்கப்பட்டது: ${res.savedFileName}`
            : `Saved to Downloads: ${res.savedFileName}`
          : language === 'ta'
          ? 'தினசரி குறிப்பேடு PDF பதிவிறக்கம் செய்யப்பட்டது!'
          : 'Day Book PDF downloaded!',
        'success'
      );
    } catch (err: any) {
      showNotification(err.message || 'Failed to generate PDF', 'error');
    } finally {
      setGeneratingPdf(false);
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

  if (loading || !dayEntry) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-slate-500 font-medium">
        Loading Day Book Entry...
      </div>
    );
  }

  const isLocked = currentFinancialYear.status === 'locked';

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-28">
      {/* Date Navigation & Controls Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm mb-4">
        <div className="flex items-center justify-between gap-2">
          {/* Previous Day */}
          <button
            onClick={() => navigateDay(-1)}
            disabled={!hasPrevDay}
            className="p-2 sm:px-3 sm:py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition flex items-center gap-1 text-xs font-semibold text-slate-700"
            title={t('prevDay')}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('prevDay')}</span>
          </button>

          {/* Current Date Display */}
          <div className="text-center min-w-0">
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                {t('dayNumber')} {dayEntry.dayNumber}
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                {formatDateDisplay(dayEntry.date, language)}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono mt-0.5 block">
              {dayEntry.date} • {t('financialYear')} {currentFinancialYear.name}
            </span>
          </div>

          {/* Next Day */}
          <button
            onClick={() => navigateDay(1)}
            disabled={!hasNextDay}
            className="p-2 sm:px-3 sm:py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition flex items-center gap-1 text-xs font-semibold text-slate-700"
            title={t('nextDay')}
          >
            <span className="hidden sm:inline">{t('nextDay')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Action Tools: Copy & PDF & Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Status:</span>
            <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
              dayEntry.status === 'completed'
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : dayEntry.status === 'needs_review'
                ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                : dayEntry.status === 'draft'
                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                : 'bg-slate-100 text-slate-600'
            }`}>
              {t(`dayStatus${dayEntry.status === 'not_started' ? 'NotStarted' : dayEntry.status === 'draft' ? 'Draft' : dayEntry.status === 'completed' ? 'Completed' : 'NeedsReview'}` as any)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!isLocked && (
              <button
                onClick={() => setIsCopyModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium transition"
                title={t('copyPrevDay')}
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('copyPrevDay')}</span>
              </button>
            )}

            <button
              onClick={handlePrintPdf}
              disabled={generatingPdf}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition disabled:opacity-50"
              title="Print Daily Sheet"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600" />
              <span>{generatingPdf ? t('generatingPdf') : 'PDF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Opening Balance Card */}
      <div className="bg-linear-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4 mb-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider block">
              {isAprilFirst ? t('openingBalanceManual1Apr') : t('openingBalanceReadOnly')}
            </span>
            <p className="text-[11px] text-emerald-600 mt-0.5">
              {isAprilFirst
                ? (language === 'ta'
                    ? 'ஏப்ரல் 1 அன்று மட்டும் கையிருப்பு தொடக்க இருப்பை உள்ளிடலாம். தானாக ஆண்டு முழுவதும் கணக்கிடப்படும்.'
                    : 'Editable on 1 April as initial cash in hand. Automatically reflects across all days and Annual Summary.')
                : (language === 'ta'
                    ? 'முந்தைய நாளின் இறுதி இருப்பிலிருந்து தானாகக் கொண்டுவரப்பட்டது.'
                    : 'Carried forward automatically from previous day closing.')}
            </p>
          </div>

          {isAprilFirst && !isLocked ? (
            <div className="flex items-center gap-2">
              <span className="font-bold text-emerald-800 text-lg">₹</span>
              <input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                value={dayEntry.openingBalance || ''}
                onChange={e => handleMilkChange('openingBalance', e.target.value)}
                onBlur={() => handleApplyAprilOpeningBalance()}
                placeholder="0.00"
                className="w-36 px-3 py-1.5 rounded-xl border border-emerald-300 bg-white font-bold text-lg text-emerald-900 focus:outline-emerald-500"
              />
              {Math.abs((dayEntry.openingBalance || 0) - savedOpeningOnApril1) >= 0.005 && (
                <button
                  type="button"
                  disabled={savingOpening}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => handleApplyAprilOpeningBalance()}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
                  title={t('saveOpeningBalance')}
                >
                  {savingOpening ? t('saving') : t('save')}
                </button>
              )}
            </div>
          ) : (
            <span className="text-xl sm:text-2xl font-black text-emerald-900">
              {formatCurrency(dayEntry.openingBalance)}
            </span>
          )}
        </div>
      </div>

      {/* Section Tabs (Mobile Pills) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-4 scrollbar-none">
        <button
          onClick={() => setActiveSection('milk')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeSection === 'milk'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Droplet className="w-3.5 h-3.5 text-cyan-400" />
          <span>{t('sectionMilk')}</span>
        </button>

        <button
          onClick={() => setActiveSection('credit')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeSection === 'credit'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
          <span>{t('sectionCredit')}</span>
          <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-md font-mono text-[10px]">
            {formatCurrency(liveTotals.totalCredit)}
          </span>
        </button>

        <button
          onClick={() => setActiveSection('debit')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeSection === 'debit'
              ? 'bg-red-700 text-white shadow-sm'
              : 'bg-white text-red-800 border border-red-200 hover:bg-red-50'
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5 text-red-500" />
          <span>{t('sectionDebit')}</span>
          <span className="px-1.5 py-0.2 bg-red-100 text-red-800 rounded-md font-mono text-[10px]">
            {formatCurrency(liveTotals.totalDebit)}
          </span>
        </button>

        <button
          onClick={() => setActiveSection('summary')}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeSection === 'summary'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          <span>{t('sectionSummary')}</span>
        </button>
      </div>

      {/* SECTION 1: MILK TRANSACTIONS */}
      {activeSection === 'milk' && (() => {
        const memberPurchases = dayEntry.memberPurchases || [];
        const extraPurchases = dayEntry.extraMilkPurchases || [];
        const extraSales = dayEntry.extraMilkSales || [];
        const mTotals = getMilkTotals(dayEntry);
        const totalSalesLitres = mTotals.localSalesLitres + mTotals.unionSalesLitres;
        const totalSalesAmount = new Decimal(mTotals.localSalesAmount).add(mTotals.unionSalesAmount).toNumber();
        const purchased = mTotals.purchaseLitres;
        const distributed = mTotals.localSalesLitres + mTotals.unionSalesLitres + (dayEntry.freeGiftLitres || 0);
        const diff = purchased - distributed;
        const isDeficit = diff < -0.01;
        const hasLegacyPurchase =
          (dayEntry.milkPurchaseLitres || 0) > 0 ||
          (dayEntry.milkPurchaseAmount || 0) > 0 ||
          extraPurchases.length > 0;
        const showLegacySection = hasLegacyPurchase || showGeneralPurchase;
        const activeMemberCount = members.filter(m => m.active).length;

        return (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
                <Droplet className="w-5 h-5 text-cyan-600" />
                {t('sectionMilk')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === 'ta'
                  ? 'உறுப்பினர் வாரியான பால் கொள்முதல், உள்ளூர்/ஒன்றிய விற்பனை மற்றும் இலவச பால் விவரங்கள்.'
                  : 'Record member-wise daily milk purchase, local sales, dairy union dispatches & free gifts.'}
              </p>
            </div>

            {/* 1. PURCHASE SECTION */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2">
                    <span>1. {t('milkPurchaseSection')}</span>
                    <span className="text-[10px] font-bold bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-full">
                      {memberPurchases.length + extraPurchases.length + (hasLegacyPurchase ? 1 : 0)}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {language === 'ta'
                      ? 'உறுப்பினர் எண் / பெயர் தேர்வு செய்து லிட்டர் மற்றும் தொகையைப் பதிவிடவும்'
                      : 'Select society member by No. or Name, enter Litres & Amount (supports formulas)'}
                  </p>
                </div>

                {!isLocked && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenAddMemberModal(null, '')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-300 bg-white hover:bg-cyan-50 text-cyan-800 text-xs font-bold transition shadow-2xs"
                      title={t('addNewMember')}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t('addNewMember')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAddMemberPurchaseRow}
                      title={t('addCollectionRow')}
                      aria-label={t('addCollectionRow')}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-sm transition active:scale-95"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      <span>{t('addCollectionRow')}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Member Collection Table / Rows */}
              {memberPurchases.length === 0 ? (
                <div className="p-4 rounded-xl bg-white border border-dashed border-cyan-300 text-center space-y-2.5">
                  <p className="text-xs text-slate-600 font-medium">
                    {language === 'ta'
                      ? 'உறுப்பினர் பால் கொள்முதல் பதிவுகளைச் சேர்க்க கீழே உள்ள பொத்தானை அழுத்தவும்.'
                      : 'Add daily milk collection rows per society member (by Member No or Name).'}
                  </p>
                  {!isLocked && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddMemberPurchaseRow}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-xs transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('addCollectionRow')}</span>
                      </button>

                      {activeMemberCount > 0 && (
                        <button
                          type="button"
                          onClick={handleLoadActiveMembers}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            {t('loadActiveMembers')} ({activeMemberCount})
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenAddMemberModal(null, '')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold transition"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-cyan-700" />
                        <span>+ {t('addNewMember')}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Column Headers (Desktop) */}
                  <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2 text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    <div className="col-span-1">#</div>
                    <div className="col-span-5">{t('memberColumnLabel')}</div>
                    <div className="col-span-2">Litres</div>
                    <div className="col-span-3">Amount (₹) / Formula</div>
                    <div className="col-span-1 text-right"></div>
                  </div>

                  {memberPurchases.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-2.5 sm:p-3 rounded-xl bg-white border border-cyan-200 shadow-2xs grid grid-cols-1 sm:grid-cols-12 gap-2 sm:items-center"
                    >
                      <div className="sm:col-span-1 flex items-center justify-between sm:justify-start">
                        <span className="font-mono font-bold text-[11px] bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded">
                          M{idx + 1}
                        </span>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMemberPurchase(item.id)}
                            title="Remove row"
                            className="sm:hidden p-1 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="sm:col-span-5">
                        <label className="sm:hidden text-[10px] font-semibold text-slate-500 block mb-1">
                          {t('memberColumnLabel')}
                        </label>
                        <MemberSelect
                          members={members}
                          selectedMemberId={item.memberId}
                          selectedMemberNo={item.memberNo}
                          selectedMemberName={item.memberName}
                          disabled={isLocked}
                          language={language}
                          onSelect={member =>
                            handleUpdateMemberPurchase(item.id, {
                              memberId: member.id,
                              memberNo: member.memberNo,
                              memberName: member.name,
                            })
                          }
                          onRequestAddNew={query => handleOpenAddMemberModal(item.id, query)}
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:contents gap-2">
                        <div className="sm:col-span-2">
                          <label className="sm:hidden text-[10px] font-semibold text-slate-500 block mb-1">
                            Litres
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            inputMode="decimal"
                            disabled={isLocked}
                            value={item.litres || ''}
                            onChange={e =>
                              handleUpdateMemberPurchase(item.id, {
                                litres: parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="0.0"
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="sm:hidden text-[10px] font-semibold text-slate-500 block mb-1">
                            Amount (₹)
                          </label>
                          <FormulaInput
                            disabled={isLocked}
                            value={item.amount || ''}
                            onChange={val => handleUpdateMemberPurchase(item.id, { amount: val })}
                            placeholder="0.00 (e.g. =10 x 34)"
                            className="w-full"
                          />
                        </div>
                      </div>

                      <div className="hidden sm:flex sm:col-span-1 justify-end">
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMemberPurchase(item.id)}
                            title="Remove row"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {!isLocked && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleAddMemberPurchaseRow}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 text-xs font-bold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('addCollectionRow')}</span>
                      </button>

                      {activeMemberCount > 0 && (
                        <button
                          type="button"
                          onClick={handleLoadActiveMembers}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{t('loadActiveMembers')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Legacy / General Non-Member Purchase Section (Collapsible if empty) */}
              {!showLegacySection && !isLocked && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setShowGeneralPurchase(true)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-cyan-700 underline underline-offset-2"
                  >
                    + {language === 'ta' ? 'பொது / உறுப்பினர் அல்லாத கொள்முதல் சேர்க்க' : 'General / Non-Member Bulk Purchase Entry'}
                  </button>
                </div>
              )}

              {showLegacySection && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-700">
                        {language === 'ta'
                          ? 'பொது / உறுப்பினர் அல்லாத பால் கொள்முதல்'
                          : 'General / Unassigned Milk Purchase'}
                      </span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={handleAddExtraPurchase}
                          className="text-[11px] font-bold text-cyan-700 hover:text-cyan-900 flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('addMilkPurchase')}</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Litres</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          inputMode="decimal"
                          disabled={isLocked}
                          value={dayEntry.milkPurchaseLitres || ''}
                          onChange={e => handleMilkChange('milkPurchaseLitres', e.target.value)}
                          placeholder="0.0"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Amount (₹) / Formula</label>
                        <FormulaInput
                          disabled={isLocked}
                          value={dayEntry.milkPurchaseAmount || ''}
                          onChange={val => handleMilkChange('milkPurchaseAmount', val)}
                          placeholder="0.00 (e.g. =100 x 32)"
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>

                  {extraPurchases.map((item, idx) => (
                    <div key={item.id} className="p-3 rounded-xl bg-cyan-50/50 border border-cyan-200 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[11px] bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded shrink-0">
                          P{idx + 2}
                        </span>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={item.label}
                          onChange={e => handleUpdateExtraPurchase(item.id, { label: e.target.value })}
                          placeholder={t('manualEntryParticulars')}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                        />
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveExtraPurchase(item.id)}
                            title="Remove purchase entry"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-1">Litres</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            inputMode="decimal"
                            disabled={isLocked}
                            value={item.litres || ''}
                            onChange={e =>
                              handleUpdateExtraPurchase(item.id, { litres: parseFloat(e.target.value) || 0 })
                            }
                            placeholder="0.0"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-1">Amount (₹) / Formula</label>
                          <FormulaInput
                            disabled={isLocked}
                            value={item.amount || ''}
                            onChange={val => handleUpdateExtraPurchase(item.id, { amount: val })}
                            placeholder="0.00 (e.g. =50 x 34)"
                            className="w-full"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Subtotal & 7/10/15 Days Payout Report Shortcut */}
              <div className="pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-900">
                  <span>{t('subtotalPurchase')}:</span>
                  <span className="font-mono bg-cyan-100/80 px-2 py-0.5 rounded-md">
                    {formatLitres(mTotals.purchaseLitres)} | {formatCurrency(mTotals.purchaseAmount)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition self-start sm:self-auto"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t('memberReportBtn')}</span>
                </button>
              </div>
            </div>

            {/* 2. SALES SECTION */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-2">
                    <span>2. {t('milkSalesSection')}</span>
                    <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full">
                      {2 + extraSales.length}
                    </span>
                  </h4>
                  <p className="text-[11px] text-emerald-700">
                    {language === 'ta'
                      ? 'உள்ளூர் விற்பனை, ஒன்றிய விற்பனை & கூடுதல் விற்பனை பதிவுகள்'
                      : 'Local sales, dairy union sales + optional additional sales entries'}
                  </p>
                </div>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={handleAddExtraSale}
                    title={t('addMilkSales')}
                    aria-label={t('addMilkSales')}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition active:scale-90 shrink-0"
                  >
                    <Plus className="w-5 h-5" strokeWidth={2.5} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Local Sales */}
                <div className="p-3 rounded-xl bg-white border border-emerald-200">
                  <div className="flex items-center justify-between mb-2 gap-1">
                    <span className="text-xs font-bold text-emerald-900 block">
                      {t('milkLocalSalesLitres')} & Amount
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                      → C01
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-emerald-800 block mb-1">Litres</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        inputMode="decimal"
                        disabled={isLocked}
                        value={dayEntry.localSalesLitres || ''}
                        onChange={e => handleMilkChange('localSalesLitres', e.target.value)}
                        placeholder="0.0"
                        className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-semibold text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-emerald-800 block mb-1">Amount (₹)</label>
                      <FormulaInput
                        disabled={isLocked}
                        value={dayEntry.localSalesAmount || ''}
                        onChange={val => handleMilkChange('localSalesAmount', val)}
                        placeholder="0.00"
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Union Sales */}
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-xs font-bold text-slate-700 block mb-2">
                    {t('milkUnionSalesLitres')} & Amount
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Litres</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        inputMode="decimal"
                        disabled={isLocked}
                        value={dayEntry.unionSalesLitres || ''}
                        onChange={e => handleMilkChange('unionSalesLitres', e.target.value)}
                        placeholder="0.0"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Amount (₹)</label>
                      <FormulaInput
                        disabled={isLocked}
                        value={dayEntry.unionSalesAmount || ''}
                        onChange={val => handleMilkChange('unionSalesAmount', val)}
                        placeholder="0.00"
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Manual Sales Rows */}
              {extraSales.map((item, idx) => {
                const isLocalCash = item.category !== 'union_sale';
                return (
                  <div key={item.id} className="p-3 rounded-xl bg-white border border-emerald-300 space-y-2 shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded shrink-0">
                        S{idx + 3}
                      </span>
                      <input
                        type="text"
                        disabled={isLocked}
                        value={item.label}
                        onChange={e => handleUpdateExtraSale(item.id, { label: e.target.value })}
                        placeholder={t('manualEntryParticulars')}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          handleUpdateExtraSale(item.id, {
                            category: isLocalCash ? 'union_sale' : 'local_sale',
                          })
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                          isLocalCash
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                        title="Toggle Local Cash (auto C01) vs Union/Credit Sale"
                      >
                        {isLocalCash ? t('salesCategoryLocal') : t('salesCategoryUnion')}
                      </button>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => handleRemoveExtraSale(item.id)}
                          title="Remove sales entry"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Litres</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          inputMode="decimal"
                          disabled={isLocked}
                          value={item.litres || ''}
                          onChange={e => handleUpdateExtraSale(item.id, { litres: parseFloat(e.target.value) || 0 })}
                          placeholder="0.0"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Amount (₹) / Formula</label>
                        <FormulaInput
                          disabled={isLocked}
                          value={item.amount || ''}
                          onChange={val => handleUpdateExtraSale(item.id, { amount: val })}
                          placeholder="0.00 (e.g. =40 x 46)"
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {extraSales.length > 0 && (
                <div className="pt-2 border-t border-emerald-200 flex items-center justify-between text-xs font-bold text-emerald-900">
                  <span>{t('subtotalSales')}:</span>
                  <span className="font-mono">
                    {formatLitres(totalSalesLitres)} | {formatCurrency(totalSalesAmount)}
                  </span>
                </div>
              )}
            </div>

            {/* 3. Free Gift Milk to Staff */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 block">
                  3. {t('freeGiftLitres')} & {t('freeGiftAmount')}
                </span>
                <span className="text-[10px] text-slate-500">
                  (Audit / Non-cash)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Litres</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    inputMode="decimal"
                    disabled={isLocked}
                    value={dayEntry.freeGiftLitres || ''}
                    onChange={e => handleMilkChange('freeGiftLitres', e.target.value)}
                    placeholder="0.0"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Amount (₹) / Formula</label>
                  <FormulaInput
                    disabled={isLocked}
                    value={dayEntry.freeGiftAmount || ''}
                    onChange={val => handleMilkChange('freeGiftAmount', val)}
                    placeholder="0.00"
                    className="w-full"
                  />
                </div>
              </div>
              <input
                type="text"
                disabled={isLocked}
                value={dayEntry.freeGiftRemarks || ''}
                onChange={e => setDayEntry(prev => (prev ? { ...prev, freeGiftRemarks: e.target.value } : null))}
                placeholder={t('freeGiftRemarks')}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Milk Reconciliation Strip */}
            <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              isDeficit ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="text-xs">
                <span className="font-bold text-slate-700">Milk Distribution Summary:</span>
                <span className="ml-2 font-mono">
                  Purchased: {formatLitres(purchased)} | Distributed: {formatLitres(distributed)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Balance / Loss:</span>
                <span className={`text-xs font-extrabold font-mono px-2 py-0.5 rounded ${
                  isDeficit ? 'bg-red-200 text-red-900' : 'bg-emerald-100 text-emerald-900'
                }`}>
                  {diff >= 0 ? `+${diff.toFixed(2)} L` : `${diff.toFixed(2)} L`}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SECTION 2: CREDIT HEADS (C01 to C17) */}
      {activeSection === 'credit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-base text-emerald-800 flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                {t('sectionCredit')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Receipts and sales income added to the cash day book.
              </p>
            </div>

            <button
              onClick={() => setShowAllCreditHeads(!showAllCreditHeads)}
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition self-start sm:self-auto"
            >
              {showAllCreditHeads ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showAllCreditHeads ? t('hideZeroHeads') : t('showZeroHeads')}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {fixedCreditHeads.map(head => {
              const currentVal = headAmounts[head.code]?.amount || 0;
              const currentDesc = headAmounts[head.code]?.description || '';
              const isAutoC01 = head.code === 'C01';

              // If filter applied and value is 0, hide (except C01)
              if (!showAllCreditHeads && currentVal === 0 && !isAutoC01) {
                return null;
              }

              return (
                <div
                  key={head.code}
                  className={`p-3 rounded-xl border transition ${
                    currentVal > 0
                      ? 'bg-emerald-50/50 border-emerald-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-xs bg-emerald-100 text-emerald-800 px-2 py-1 rounded-md shrink-0">
                        {head.code}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-xs sm:text-sm text-slate-800 block truncate">
                          {language === 'ta' ? head.nameTa : head.nameEn}
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate">
                          {language === 'ta' ? head.nameEn : head.nameTa}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <FormulaInput
                        value={currentVal || ''}
                        onChange={val => handleHeadAmountChange(head.code, val)}
                        disabled={isLocked}
                        placeholder="0.00"
                        className="w-32 sm:w-36"
                      />
                    </div>
                  </div>

                  {currentDesc && (
                    <div className="mt-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={currentDesc}
                        onChange={e => handleHeadDescChange(head.code, e.target.value)}
                        placeholder={t('headDescription')}
                        className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-300 bg-white focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Custom Multiple Other Credit Heads Section */}
          <div className="mt-4 pt-3 border-t-2 border-emerald-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-emerald-900 flex items-center gap-1.5">
                  <span>{t('otherCreditTitle')}</span>
                  <span className="text-[10px] font-bold bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full">
                    {otherCreditKeys.length}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  {language === 'ta' ? 'தேவைக்கேற்ப பல இதர வரவு தலைப்புகளை சேர்க்கலாம்' : 'Add custom other credit heads with custom title & amount'}
                </p>
              </div>

              {!isLocked && (
                <button
                  type="button"
                  onClick={handleAddOtherCredit}
                  title={t('addOtherCredit')}
                  aria-label={t('addOtherCredit')}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition active:scale-90"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.5} />
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {otherCreditKeys.map((key, index) => {
                const currentVal = headAmounts[key]?.amount || 0;
                const currentDesc = headAmounts[key]?.description || '';
                const isError = currentVal > 0 && !currentDesc.trim();

                return (
                  <div
                    key={key}
                    className={`p-3 rounded-xl border transition ${
                      currentVal > 0 ? 'bg-emerald-50/60 border-emerald-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="font-mono font-bold text-xs bg-emerald-100 text-emerald-800 px-2 py-1 rounded-md shrink-0">
                          {index === 0 ? 'C17' : `C17.${index + 1}`}
                        </span>
                        <OtherHeadSelect
                          value={currentDesc}
                          options={savedOtherHeads.credit}
                          disabled={isLocked}
                          hasError={isError}
                          theme="emerald"
                          language={language}
                          placeholder={`${t('customHeadName')} * (எ.கா. பழைய சாக்கு விற்பனை)`}
                          onChange={val => handleHeadDescChange(key, val)}
                        />
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <FormulaInput
                          value={currentVal || ''}
                          onChange={val => handleHeadAmountChange(key, val)}
                          disabled={isLocked}
                          placeholder="0.00"
                          className="w-32 sm:w-36"
                        />
                        {otherCreditKeys.length > 1 && !isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOtherCredit(key)}
                            title="Remove item"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    {isError && (
                      <span className="text-[10px] text-red-600 font-semibold block mt-1">
                        ⚠️ {t('descriptionRequired')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Total Credit Strip */}
          <div className="p-3.5 rounded-xl bg-emerald-100/80 border border-emerald-300 flex items-center justify-between">
            <span className="font-bold text-sm text-emerald-900">
              {t('totalCredit')} (C01 - C17):
            </span>
            <span className="text-lg font-black text-emerald-950 font-mono">
              {formatCurrency(liveTotals.totalCredit)}
            </span>
          </div>
        </div>
      )}

      {/* SECTION 3: DEBIT HEADS (D01 to D29) */}
      {activeSection === 'debit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-bold text-base text-red-800 flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-red-600" />
                {t('sectionDebit')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Payments, member disbursements, allowances, and society expenses.
              </p>
            </div>

            <button
              onClick={() => setShowAllDebitHeads(!showAllDebitHeads)}
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition self-start sm:self-auto"
            >
              {showAllDebitHeads ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showAllDebitHeads ? t('hideZeroHeads') : t('showZeroHeads')}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {fixedDebitHeads.map(head => {
              const currentVal = headAmounts[head.code]?.amount || 0;
              const currentDesc = headAmounts[head.code]?.description || '';

              // If filter applied and value is 0, hide (except D01)
              if (!showAllDebitHeads && currentVal === 0 && head.code !== 'D01') {
                return null;
              }

              return (
                <div
                  key={head.code}
                  className={`p-3 rounded-xl border transition ${
                    currentVal > 0
                      ? 'bg-red-50/40 border-red-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-xs bg-red-100 text-red-800 px-2 py-1 rounded-md shrink-0">
                        {head.code}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-xs sm:text-sm text-slate-800 block truncate">
                          {language === 'ta' ? head.nameTa : head.nameEn}
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate">
                          {language === 'ta' ? head.nameEn : head.nameTa}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <FormulaInput
                        value={currentVal || ''}
                        onChange={val => handleHeadAmountChange(head.code, val)}
                        disabled={isLocked}
                        placeholder="0.00"
                        className="w-32 sm:w-36"
                      />
                    </div>
                  </div>

                  {currentDesc && (
                    <div className="mt-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={currentDesc}
                        onChange={e => handleHeadDescChange(head.code, e.target.value)}
                        placeholder={t('headDescription')}
                        className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-300 bg-white focus:ring-red-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Custom Multiple Other Debit Heads Section */}
          <div className="mt-4 pt-3 border-t-2 border-red-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-red-900 flex items-center gap-1.5">
                  <span>{t('otherDebitTitle')}</span>
                  <span className="text-[10px] font-bold bg-red-200 text-red-800 px-2 py-0.5 rounded-full">
                    {otherDebitKeys.length}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  {language === 'ta' ? 'தேவைக்கேற்ப பல இதர செலவு தலைப்புகளை சேர்க்கலாம்' : 'Add custom other debit heads with custom title & amount'}
                </p>
              </div>

              {!isLocked && (
                <button
                  type="button"
                  onClick={handleAddOtherDebit}
                  title={t('addOtherDebit')}
                  aria-label={t('addOtherDebit')}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-sm transition active:scale-90"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.5} />
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {otherDebitKeys.map((key, index) => {
                const currentVal = headAmounts[key]?.amount || 0;
                const currentDesc = headAmounts[key]?.description || '';
                const isError = currentVal > 0 && !currentDesc.trim();

                return (
                  <div
                    key={key}
                    className={`p-3 rounded-xl border transition ${
                      currentVal > 0 ? 'bg-red-50/60 border-red-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="font-mono font-bold text-xs bg-red-100 text-red-800 px-2 py-1 rounded-md shrink-0">
                          {index === 0 ? 'D29' : `D29.${index + 1}`}
                        </span>
                        <OtherHeadSelect
                          value={currentDesc}
                          options={savedOtherHeads.debit}
                          disabled={isLocked}
                          hasError={isError}
                          theme="red"
                          language={language}
                          placeholder={`${t('customHeadName')} * (எ.கா. கொடி நாள் நிதி / வெள்ளை அடித்தல்)`}
                          onChange={val => handleHeadDescChange(key, val)}
                        />
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <FormulaInput
                          value={currentVal || ''}
                          onChange={val => handleHeadAmountChange(key, val)}
                          disabled={isLocked}
                          placeholder="0.00"
                          className="w-32 sm:w-36"
                        />
                        {otherDebitKeys.length > 1 && !isLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOtherDebit(key)}
                            title="Remove item"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    {isError && (
                      <span className="text-[10px] text-red-600 font-semibold block mt-1">
                        ⚠️ {t('descriptionRequired')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Total Debit Strip */}
          <div className="p-3.5 rounded-xl bg-red-100/80 border border-red-300 flex items-center justify-between">
            <span className="font-bold text-sm text-red-900">
              {t('totalDebit')} (D01 - D29):
            </span>
            <span className="text-lg font-black text-red-950 font-mono">
              {formatCurrency(liveTotals.totalDebit)}
            </span>
          </div>
        </div>
      )}

      {/* SECTION 4: CALCULATION SUMMARY & REMARKS */}
      {activeSection === 'summary' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-fadeIn">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="font-bold text-base text-slate-800 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-500" />
              {t('sectionSummary')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Opening balance + Total Credit - Total Debit = Closing Cash Balance
            </p>
          </div>

          {/* Formula Table */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 font-medium">1. {t('openingBalShort')}:</span>
              <span className="font-bold text-slate-800">{formatCurrency(dayEntry.openingBalance)}</span>
            </div>
            <div className="flex items-center justify-between text-emerald-700">
              <span className="font-medium">2. (+) {t('totalCredit')}:</span>
              <span className="font-bold">+{formatCurrency(liveTotals.totalCredit)}</span>
            </div>
            <div className="flex items-center justify-between text-red-700">
              <span className="font-medium">3. (-) {t('totalDebit')}:</span>
              <span className="font-bold">-{formatCurrency(liveTotals.totalDebit)}</span>
            </div>
            <div className="border-t border-slate-300 pt-2 flex items-center justify-between font-black text-base">
              <span className="text-slate-900">{t('closingBalance')}:</span>
              <span className={liveTotals.isNegative ? 'text-red-600' : 'text-slate-900'}>
                {formatCurrency(liveTotals.closingBalance)}
              </span>
            </div>
          </div>

          {/* Daily Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t('dailyRemarks')}
            </label>
            <textarea
              rows={3}
              disabled={isLocked}
              value={dayEntry.remarks || ''}
              onChange={e => setDayEntry(prev => (prev ? { ...prev, remarks: e.target.value } : null))}
              placeholder="e.g. Special festival collection, bank deposit made, audit inspection..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
            ℹ️ {t('recalculationNotice')}
          </div>
        </div>
      )}

      {/* STICKY BOTTOM SAVE & BALANCE BAR */}
      <div className="fixed bottom-14 left-0 right-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200 shadow-xl px-3 py-2 sm:px-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          {/* Live Closing Balance Indicator */}
          <div className="min-w-0">
            <span className="text-[10px] sm:text-xs text-slate-500 block leading-tight font-medium">
              {t('closingBalance')}
            </span>
            <span
              className={`text-base sm:text-xl font-black block leading-none font-mono truncate ${
                liveTotals.isNegative ? 'text-red-600' : 'text-emerald-900'
              }`}
            >
              {formatCurrency(liveTotals.closingBalance)}
            </span>
          </div>

          {/* Save Action Buttons */}
          <div className="flex items-center gap-2">
            {!isLocked && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => executeSave('draft')}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  {t('saveAsDraft')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => executeSave('completed')}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition active:scale-95 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? t('saving') : t('markAsCompleted')}</span>
                </button>
              </>
            )}

            {isLocked && (
              <span className="text-xs text-amber-700 font-bold bg-amber-100 px-3 py-1.5 rounded-xl border border-amber-300">
                FY Locked (Read-Only)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Copy Previous Day Modal */}
      <ConfirmModal
        isOpen={isCopyModalOpen}
        title={t('copyPrevDay')}
        message={t('copyPrevDayConfirm')}
        confirmText={t('copyPrevDay')}
        onConfirm={handleCopyPreviousDay}
        onCancel={() => setIsCopyModalOpen(false)}
      />

      {/* Negative Balance Modal */}
      <NegativeBalanceModal
        isOpen={isNegativeModalOpen}
        closingBalance={liveTotals.closingBalance}
        onConfirm={() => performSave(savingStatus)}
        onCancel={() => setIsNegativeModalOpen(false)}
      />

      {/* Quick Add New Society Member Modal */}
      {(currentSociety?.id || currentFinancialYear.societyId || societySettings?.id) && (
        <MemberFormModal
          isOpen={isMemberModalOpen}
          societyId={(currentSociety?.id || currentFinancialYear.societyId || societySettings?.id)!}
          prefillQuery={memberPrefillQuery}
          language={language}
          onSaved={handleMemberCreated}
          onClose={() => {
            setIsMemberModalOpen(false);
            setMemberModalRowId(null);
            setMemberPrefillQuery('');
          }}
        />
      )}
    </div>
  );
};

