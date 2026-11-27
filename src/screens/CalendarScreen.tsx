import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { db, repairFinancialYearBalances } from '../data/db';
import { DayEntry, EntryStatus } from '../types';
import { formatCurrency } from '../utils/decimal';
import { formatDateDisplay, getTodayString } from '../utils/dateUtils';
import { 
  Search, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  FileEdit, 
  ArrowRight,
  Filter,
  ChevronRight
} from 'lucide-react';

export const CalendarScreen: React.FC = () => {
  const {
    t,
    language,
    currentFinancialYear,
    setSelectedDate,
    setActiveTab,
  } = useApp();

  const [days, setDays] = useState<DayEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDays() {
      if (!currentFinancialYear?.id) return;
      setLoading(true);
      try {
        await repairFinancialYearBalances(currentFinancialYear.id);
        const loaded = await db.dayEntries
          .where('financialYearId')
          .equals(currentFinancialYear.id)
          .sortBy('date');
        setDays(loaded);
      } catch (err) {
        console.error('Error loading calendar days:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDays();
  }, [currentFinancialYear]);

  // Statistics
  const stats = useMemo(() => {
    let completed = 0;
    let drafts = 0;
    let needsReview = 0;
    let notStarted = 0;
    days.forEach(d => {
      if (d.status === 'completed') completed++;
      else if (d.status === 'draft') drafts++;
      else if (d.status === 'needs_review') needsReview++;
      else notStarted++;
    });
    return { completed, drafts, needsReview, notStarted, total: days.length };
  }, [days]);

  // Filtered days
  const filteredDays = useMemo(() => {
    return days.filter(d => {
      // Status filter
      if (filterStatus === 'incomplete' && d.status === 'completed') return false;
      if (filterStatus === 'completed' && d.status !== 'completed') return false;
      if (filterStatus === 'needs_review' && d.status !== 'needs_review') return false;
      if (filterStatus === 'draft' && d.status !== 'draft') return false;

      // Month filter
      if (selectedMonth !== 'all') {
        const m = d.date.split('-')[1];
        if (m !== selectedMonth) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesDate = d.date.includes(q);
        const matchesDayNum = `day ${d.dayNumber}`.includes(q) || `${d.dayNumber}` === q;
        const formattedDate = formatDateDisplay(d.date, language).toLowerCase();
        const matchesFormatted = formattedDate.includes(q);
        return matchesDate || matchesDayNum || matchesFormatted;
      }
      return true;
    });
  }, [days, filterStatus, selectedMonth, searchQuery, language]);

  const handleSelectDay = (date: string) => {
    setSelectedDate(date);
    setActiveTab('daily');
  };

  const getStatusBadge = (status: EntryStatus) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            {t('dayStatusCompleted')}
          </span>
        );
      case 'needs_review':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            {t('dayStatusNeedsReview')}
          </span>
        );
      case 'draft':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
            <FileEdit className="w-3 h-3 text-blue-600" />
            {t('dayStatusDraft')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            <Clock className="w-3 h-3 text-slate-400" />
            {t('dayStatusNotStarted')}
          </span>
        );
    }
  };

  if (!currentFinancialYear) {
    return (
      <div className="max-w-4xl mx-auto p-4 pb-24 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <CalendarIcon className="w-12 h-12 text-slate-400 mx-auto mb-2" />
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

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-24">
      {/* Search & Stats Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-emerald-600" />
              {t('navCalendar')} — FY {currentFinancialYear.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentFinancialYear.startDate} to {currentFinancialYear.endDate} ({stats.total} {language === 'ta' ? 'நாட்கள்' : 'Days'})
            </p>
          </div>

          {/* Quick jump to Today */}
          <button
            onClick={() => {
              const today = getTodayString();
              const hasToday = days.some(d => d.date === today);
              if (hasToday) {
                handleSelectDay(today);
              } else if (days.length > 0) {
                // Latest active or day 1
                const active = days.find(d => d.status !== 'completed') || days[0];
                handleSelectDay(active.date);
              }
            }}
            className="self-start sm:self-auto text-xs font-semibold px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition shadow-xs"
          >
            {t('jumpToToday')}
          </button>
        </div>

        {/* Progress Bar & Badges */}
        <div className="mb-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1">
            <span>Progress: {stats.completed} / {stats.total} days completed</span>
            <span>{Math.round((stats.completed / (stats.total || 1)) * 100)}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 transition-all duration-300"
              style={{ width: `${(stats.completed / stats.total) * 100}%` }}
              title="Completed"
            />
            <div
              className="bg-amber-400 transition-all duration-300"
              style={{ width: `${(stats.needsReview / stats.total) * 100}%` }}
              title="Needs Review"
            />
            <div
              className="bg-blue-400 transition-all duration-300"
              style={{ width: `${(stats.drafts / stats.total) * 100}%` }}
              title="Drafts"
            />
          </div>
        </div>

        {/* Search Input */}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t('searchDate')}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
        </div>

        {/* Month Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 scrollbar-none text-xs border-b border-slate-100">
          {[
            { key: 'all', labelEn: 'All Months', labelTa: 'அனைத்தும்' },
            { key: '04', labelEn: 'Apr', labelTa: 'ஏப்' },
            { key: '05', labelEn: 'May', labelTa: 'மே' },
            { key: '06', labelEn: 'Jun', labelTa: 'ஜூன்' },
            { key: '07', labelEn: 'Jul', labelTa: 'ஜூலை' },
            { key: '08', labelEn: 'Aug', labelTa: 'ஆக' },
            { key: '09', labelEn: 'Sep', labelTa: 'செப்' },
            { key: '10', labelEn: 'Oct', labelTa: 'அக்' },
            { key: '11', labelEn: 'Nov', labelTa: 'நவ' },
            { key: '12', labelEn: 'Dec', labelTa: 'டிச' },
            { key: '01', labelEn: 'Jan', labelTa: 'ஜன' },
            { key: '02', labelEn: 'Feb', labelTa: 'பிப்' },
            { key: '03', labelEn: 'Mar', labelTa: 'மார்' },
          ].map(m => (
            <button
              key={m.key}
              onClick={() => setSelectedMonth(m.key)}
              className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition text-[11px] ${
                selectedMonth === m.key
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {language === 'ta' ? m.labelTa : m.labelEn}
            </button>
          ))}
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
              filterStatus === 'all'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('filterAll')} ({stats.total})
          </button>
          <button
            onClick={() => setFilterStatus('incomplete')}
            className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
              filterStatus === 'incomplete'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('filterIncomplete')} ({stats.notStarted + stats.drafts + stats.needsReview})
          </button>
          <button
            onClick={() => setFilterStatus('completed')}
            className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
              filterStatus === 'completed'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t('filterCompleted')} ({stats.completed})
          </button>
          {stats.needsReview > 0 && (
            <button
              onClick={() => setFilterStatus('needs_review')}
              className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
                filterStatus === 'needs_review'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              {t('filterNeedsReview')} ({stats.needsReview})
            </button>
          )}
          {stats.drafts > 0 && (
            <button
              onClick={() => setFilterStatus('draft')}
              className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
                filterStatus === 'draft'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
              }`}
            >
              {t('draftDaysLabel')} ({stats.drafts})
            </button>
          )}
        </div>
      </div>

      {/* Days List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="p-8 text-center text-slate-500 font-medium">Loading days...</div>
        ) : filteredDays.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <CalendarIcon className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No dates match your search or filter.</p>
          </div>
        ) : (
          filteredDays.map(day => {
            const isNegativeClosing = day.closingBalance < 0;

            return (
              <div
                key={day.date}
                onClick={() => handleSelectDay(day.date)}
                className="bg-white rounded-xl border border-slate-200 hover:border-emerald-400 p-3 sm:p-4 shadow-2xs hover:shadow-sm cursor-pointer transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 active:scale-[0.99]"
              >
                {/* Date & Day Number */}
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 flex flex-col items-center justify-center shrink-0 border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500 leading-none">
                      {t('dayNumber')}
                    </span>
                    <span className="text-sm font-extrabold text-slate-800 leading-none mt-0.5">
                      {day.dayNumber}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm sm:text-base text-slate-800">
                        {formatDateDisplay(day.date, language)}
                      </span>
                      {getStatusBadge(day.status)}
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      {day.date}
                    </span>
                  </div>
                </div>

                {/* Balances Row */}
                <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block leading-none">
                      {t('openingBalShort')}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-700">
                      {formatCurrency(day.openingBalance)}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-emerald-600 block leading-none">
                      {t('creditShort')}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-emerald-700">
                      {formatCurrency(day.totalCredit)}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-red-600 block leading-none">
                      {t('debitShort')}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-red-700">
                      {formatCurrency(day.totalDebit)}
                    </span>
                  </div>

                  <div className="text-right min-w-[80px]">
                    <span className="text-[10px] text-slate-500 block leading-none">
                      {t('closingBalShort')}
                    </span>
                    <span
                      className={`text-xs sm:text-sm font-extrabold ${
                        isNegativeClosing ? 'text-red-600' : 'text-slate-900'
                      }`}
                    >
                      {formatCurrency(day.closingBalance)}
                    </span>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

