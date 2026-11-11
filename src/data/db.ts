import Dexie, { Table } from 'dexie';
import { FinancialYear, DayEntry, DayHeadAmount, SocietySettings, AnnualReportData, HeadSummary, MonthSummary } from '../types';
import { CREDIT_HEADS, DEBIT_HEADS, ALL_HEADS, getHeadByCode } from './accountHeads';
import { getDaysInFinancialYear, generateDatesForFinancialYear } from '../utils/dateUtils';
import { Decimal, safeSum, round2 } from '../utils/decimal';

export class MilkDayBookDatabase extends Dexie {
  financialYears!: Table<FinancialYear, number>;
  dayEntries!: Table<DayEntry, number>;
  dayHeadAmounts!: Table<DayHeadAmount, number>;
  societySettings!: Table<SocietySettings, number>;

  constructor() {
    super('MilkDayBookDB');
    this.version(1).stores({
      financialYears: '++id, startYear, startDate, status',
      dayEntries: '++id, financialYearId, date, dayNumber, status, [financialYearId+date]',
      dayHeadAmounts: '++id, dayEntryId, financialYearId, date, headCode, [financialYearId+date]',
      societySettings: '++id',
    });

    this.version(2).stores({
      financialYears: '++id, societyId, startYear, startDate, status, [societyId+startYear]',
      dayEntries: '++id, societyId, financialYearId, date, dayNumber, status, [financialYearId+date]',
      dayHeadAmounts: '++id, societyId, dayEntryId, financialYearId, date, headCode, [financialYearId+date]',
      societySettings: '++id, societyNameTa, societyNameEn',
    }).upgrade(async tx => {
      const firstSoc = await tx.table('societySettings').toCollection().first();
      const defaultSocId = firstSoc?.id || 1;
      await tx.table('financialYears').toCollection().modify((fy: any) => {
        if (!fy.societyId) fy.societyId = defaultSocId;
      });
      await tx.table('dayEntries').toCollection().modify((de: any) => {
        if (!de.societyId) de.societyId = defaultSocId;
      });
      await tx.table('dayHeadAmounts').toCollection().modify((dha: any) => {
        if (!dha.societyId) dha.societyId = defaultSocId;
      });
    });
  }
}

export const db = new MilkDayBookDatabase();

/**
 * Get all registered societies
 */
export async function getAllSocieties(): Promise<SocietySettings[]> {
  const list = await db.societySettings.toArray();
  if (list.length === 0) {
    const defaultSoc = await getOrCreateSocietySettings();
    return [defaultSoc];
  }
  return list;
}

/**
 * Initialize default society settings if not present
 */
export async function getOrCreateSocietySettings(societyId?: number): Promise<SocietySettings> {
  if (societyId) {
    const found = await db.societySettings.get(societyId);
    if (found) return found;
  }
  const existing = await db.societySettings.toCollection().first();
  if (existing) {
    return existing;
  }
  const now = new Date().toISOString();
  const defaultSettings: SocietySettings = {
    societyNameTa: 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்',
    societyNameEn: 'Milk Producers Cooperative Society',
    registrationNumber: '',
    addressTa: '',
    addressEn: '',
    secretaryName: '',
    presidentName: '',
    contactNumber: '',
    usePin: false,
    createdAt: now,
    updatedAt: now,
  };
  const id = await db.societySettings.add(defaultSettings);
  return { ...defaultSettings, id };
}

/**
 * Create a new society
 */
export async function createSociety(data: Partial<SocietySettings>): Promise<SocietySettings> {
  const now = new Date().toISOString();
  const newSoc: SocietySettings = {
    societyNameTa: data.societyNameTa?.trim() || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்',
    societyNameEn: data.societyNameEn?.trim() || 'Milk Producers Co-op Society',
    registrationNumber: data.registrationNumber?.trim() || '',
    addressTa: data.addressTa?.trim() || '',
    addressEn: data.addressEn?.trim() || '',
    secretaryName: data.secretaryName?.trim() || '',
    presidentName: data.presidentName?.trim() || '',
    contactNumber: data.contactNumber?.trim() || '',
    usePin: !!data.usePin,
    appPin: data.appPin || '',
    createdAt: now,
    updatedAt: now,
  };
  const id = await db.societySettings.add(newSoc);
  return { ...newSoc, id };
}

/**
 * Delete a society and all its associated financial data
 */
export async function deleteSociety(societyId: number): Promise<void> {
  const all = await db.societySettings.toArray();
  if (all.length <= 1) {
    throw new Error('Cannot delete the only remaining society.');
  }

  const fys = await db.financialYears.where('societyId').equals(societyId).toArray();
  const fyIds = fys.map(f => f.id!).filter(Boolean);

  await db.transaction('rw', [db.societySettings, db.financialYears, db.dayEntries, db.dayHeadAmounts], async () => {
    for (const fyId of fyIds) {
      await db.dayHeadAmounts.where('financialYearId').equals(fyId).delete();
      await db.dayEntries.where('financialYearId').equals(fyId).delete();
      await db.financialYears.delete(fyId);
    }
    await db.societySettings.delete(societyId);
  });
}

/**
 * Create a new Financial Year and pre-populate all 365 or 366 dates
 */
export async function createFinancialYear(
  startYear: number,
  openingBalance: number,
  societyId?: number
): Promise<FinancialYear> {
  let targetSocietyId = societyId;
  if (!targetSocietyId) {
    const defaultSoc = await getOrCreateSocietySettings();
    targetSocietyId = defaultSoc.id!;
  }

  const existingYear = await db.financialYears
    .where('societyId')
    .equals(targetSocietyId)
    .and(fy => fy.startYear === startYear)
    .first();

  if (existingYear) {
    throw new Error(`Financial Year for ${startYear}-${startYear + 1} already exists for this society.`);
  }

  const startDate = `${startYear}-04-01`;
  const endDate = `${startYear + 1}-03-31`;
  const totalDays = getDaysInFinancialYear(startYear);
  const now = new Date().toISOString();

  const newFY: FinancialYear = {
    societyId: targetSocietyId,
    name: `${startYear}-${startYear + 1}`,
    startYear,
    startDate,
    endDate,
    openingBalance: round2(openingBalance),
    status: 'open',
    totalDays,
    createdAt: now,
    updatedAt: now,
  };

  return await db.transaction('rw', db.financialYears, db.dayEntries, async () => {
    const fyId = await db.financialYears.add(newFY);
    const dates = generateDatesForFinancialYear(startYear);

    const initialEntries: DayEntry[] = dates.map((date, index) => ({
      societyId: targetSocietyId,
      financialYearId: fyId,
      date,
      dayNumber: index + 1,
      // Only April 1 gets the initial opening balance. All other days start at 0 until calculated.
      openingBalance: index === 0 ? round2(openingBalance) : 0,
      milkPurchaseLitres: 0,
      milkPurchaseAmount: 0,
      localSalesLitres: 0,
      localSalesAmount: 0,
      unionSalesLitres: 0,
      unionSalesAmount: 0,
      freeGiftLitres: 0,
      freeGiftAmount: 0,
      totalCredit: 0,
      totalDebit: 0,
      closingBalance: index === 0 ? round2(openingBalance) : 0,
      status: 'not_started',
      createdAt: now,
      updatedAt: now,
    }));

    await db.dayEntries.bulkAdd(initialEntries);
    return { ...newFY, id: fyId };
  });
}

/**
 * Save or update a day entry and its account head amounts,
 * then automatically cascade recalculation for all subsequent days.
 */
export async function saveDayEntryWithHeads(
  entry: DayEntry,
  headAmounts: Record<string, { amount: number; description?: string }>
): Promise<{ success: boolean; closingBalance: number; recalculatedCount: number }> {
  // Validate Others heads: description required if amount > 0
  for (const [code, data] of Object.entries(headAmounts)) {
    if ((code.startsWith('C17') || code.startsWith('D29')) && (data.amount || 0) > 0 && !data.description?.trim()) {
      if (code === 'C17') {
        throw new Error('Credit Others-1 (C17) requires a description when amount is entered.');
      } else if (code === 'D29') {
        throw new Error('Debit Others (D29) requires a description when amount is entered.');
      } else {
        throw new Error(`${code.startsWith('C') ? 'Credit Others-1' : 'Debit Others'} (${code}) requires a description when amount is entered.`);
      }
    }
  }

  // Ensure C01 (Local Sale) is set from localSalesAmount if localSalesAmount is positive
  if (entry.localSalesAmount > 0 && (!headAmounts['C01'] || headAmounts['C01'].amount === 0)) {
    headAmounts['C01'] = {
      amount: entry.localSalesAmount,
      description: headAmounts['C01']?.description || '',
    };
  }

  // Calculate total credit using Decimal by summing all heads starting with C
  let totalCreditDec = new Decimal(0);
  for (const [code, val] of Object.entries(headAmounts)) {
    if (code.startsWith('C') && (val.amount || 0) > 0) {
      totalCreditDec = totalCreditDec.add(val.amount);
    }
  }

  // Calculate total debit using Decimal by summing all heads starting with D
  let totalDebitDec = new Decimal(0);
  for (const [code, val] of Object.entries(headAmounts)) {
    if (code.startsWith('D') && (val.amount || 0) > 0) {
      totalDebitDec = totalDebitDec.add(val.amount);
    }
  }

  const openingDec = new Decimal(entry.openingBalance);
  const closingDec = openingDec.add(totalCreditDec).sub(totalDebitDec);

  const updatedEntry: DayEntry = {
    ...entry,
    totalCredit: totalCreditDec.toNumber(),
    totalDebit: totalDebitDec.toNumber(),
    closingBalance: closingDec.toNumber(),
    updatedAt: new Date().toISOString(),
  };

  return await db.transaction('rw', [db.dayEntries, db.dayHeadAmounts, db.financialYears], async () => {
    // 1. Update or create the day entry
    if (updatedEntry.id) {
      await db.dayEntries.put(updatedEntry);
    } else {
      const existing = await db.dayEntries
        .where({ financialYearId: updatedEntry.financialYearId, date: updatedEntry.date })
        .first();
      if (existing) {
        updatedEntry.id = existing.id;
        await db.dayEntries.put(updatedEntry);
      } else {
        updatedEntry.id = await db.dayEntries.add(updatedEntry);
      }
    }

    // 2. Clear old head amounts for this day and insert active ones
    await db.dayHeadAmounts
      .where({ financialYearId: updatedEntry.financialYearId, date: updatedEntry.date })
      .delete();

    const headRecordsToInsert: DayHeadAmount[] = [];
    for (const [headCode, data] of Object.entries(headAmounts)) {
      if (data.amount > 0 || (data.description && data.description.trim().length > 0)) {
        headRecordsToInsert.push({
          societyId: updatedEntry.societyId,
          dayEntryId: updatedEntry.id!,
          financialYearId: updatedEntry.financialYearId,
          date: updatedEntry.date,
          headCode,
          amount: round2(data.amount),
          description: data.description?.trim(),
        });
      }
    }

    if (headRecordsToInsert.length > 0) {
      await db.dayHeadAmounts.bulkAdd(headRecordsToInsert);
    }

    // 3. Cascade recalculate all subsequent days in the financial year
    const allDaysInYear = await db.dayEntries
      .where('financialYearId')
      .equals(updatedEntry.financialYearId)
      .sortBy('date');

    const currentIndex = allDaysInYear.findIndex(d => d.date === updatedEntry.date);
    let previousClosing = updatedEntry.closingBalance;
    let recalculatedCount = 0;

    if (currentIndex !== -1 && currentIndex < allDaysInYear.length - 1) {
      const daysToUpdate: DayEntry[] = [];

      for (let i = currentIndex + 1; i < allDaysInYear.length; i++) {
        const nextDay = allDaysInYear[i];
        const oldOpening = nextDay.openingBalance;
        const newOpening = previousClosing;

        const creditDec = new Decimal(nextDay.totalCredit || 0);
        const debitDec = new Decimal(nextDay.totalDebit || 0);
        const newClosing = new Decimal(newOpening).add(creditDec).sub(debitDec).toNumber();

        let newStatus = nextDay.status;
        // Mark as needs_review if opening balance changed on an already completed day
        if (oldOpening !== newOpening && nextDay.status === 'completed') {
          newStatus = 'needs_review';
        }

        nextDay.openingBalance = newOpening;
        nextDay.closingBalance = newClosing;
        nextDay.status = newStatus;
        nextDay.updatedAt = new Date().toISOString();

        daysToUpdate.push(nextDay);
        previousClosing = newClosing;
        recalculatedCount++;
      }

      if (daysToUpdate.length > 0) {
        await db.dayEntries.bulkPut(daysToUpdate);
      }
    }

    return {
      success: true,
      closingBalance: updatedEntry.closingBalance,
      recalculatedCount,
    };
  });
}

/**
 * Load head amounts map for a given date
 */
export async function getHeadAmountsForDate(
  financialYearId: number,
  date: string
): Promise<Record<string, { amount: number; description?: string }>> {
  const records = await db.dayHeadAmounts
    .where({ financialYearId, date })
    .toArray();

  const map: Record<string, { amount: number; description?: string }> = {};
  for (const r of records) {
    map[r.headCode] = {
      amount: r.amount,
      description: r.description || '',
    };
  }
  return map;
}

/**
 * Copy entries from previous day
 */
export async function copyPreviousDayData(
  financialYearId: number,
  currentDate: string
): Promise<{
  milkPurchaseLitres: number;
  milkPurchaseAmount: number;
  localSalesLitres: number;
  localSalesAmount: number;
  unionSalesLitres: number;
  unionSalesAmount: number;
  freeGiftLitres: number;
  freeGiftAmount: number;
  headAmounts: Record<string, { amount: number; description?: string }>;
} | null> {
  const allDays = await db.dayEntries
    .where('financialYearId')
    .equals(financialYearId)
    .sortBy('date');

  const idx = allDays.findIndex(d => d.date === currentDate);
  if (idx <= 0) {
    return null; // No previous day
  }

  const prevDay = allDays[idx - 1];
  const prevHeads = await getHeadAmountsForDate(financialYearId, prevDay.date);

  return {
    milkPurchaseLitres: prevDay.milkPurchaseLitres,
    milkPurchaseAmount: prevDay.milkPurchaseAmount,
    localSalesLitres: prevDay.localSalesLitres,
    localSalesAmount: prevDay.localSalesAmount,
    unionSalesLitres: prevDay.unionSalesLitres,
    unionSalesAmount: prevDay.unionSalesAmount,
    freeGiftLitres: prevDay.freeGiftLitres,
    freeGiftAmount: prevDay.freeGiftAmount,
    headAmounts: prevHeads,
  };
}

/**
 * Generate full Annual Report Data
 */
export async function getAnnualReportData(financialYearId: number): Promise<AnnualReportData> {
  const fy = await db.financialYears.get(financialYearId);
  if (!fy) {
    throw new Error('Financial Year not found');
  }

  const days = await db.dayEntries
    .where('financialYearId')
    .equals(financialYearId)
    .sortBy('date');

  const allHeadRecords = await db.dayHeadAmounts
    .where('financialYearId')
    .equals(financialYearId)
    .toArray();

  let completedDays = 0;
  let draftDays = 0;
  let needsReviewDays = 0;
  let notStartedDays = 0;

  let totalMilkPurchaseLitres = 0;
  let totalMilkPurchaseAmount = new Decimal(0);
  let totalLocalSalesLitres = 0;
  let totalLocalSalesAmount = new Decimal(0);
  let totalUnionSalesLitres = 0;
  let totalUnionSalesAmount = new Decimal(0);
  let totalFreeGiftLitres = 0;
  let totalFreeGiftAmount = new Decimal(0);

  let annualTotalCredit = new Decimal(0);
  let annualTotalDebit = new Decimal(0);

  for (const d of days) {
    if (d.status === 'completed') completedDays++;
    else if (d.status === 'draft') draftDays++;
    else if (d.status === 'needs_review') needsReviewDays++;
    else notStartedDays++;

    totalMilkPurchaseLitres += d.milkPurchaseLitres || 0;
    totalMilkPurchaseAmount = totalMilkPurchaseAmount.add(d.milkPurchaseAmount || 0);

    totalLocalSalesLitres += d.localSalesLitres || 0;
    totalLocalSalesAmount = totalLocalSalesAmount.add(d.localSalesAmount || 0);

    totalUnionSalesLitres += d.unionSalesLitres || 0;
    totalUnionSalesAmount = totalUnionSalesAmount.add(d.unionSalesAmount || 0);

    totalFreeGiftLitres += d.freeGiftLitres || 0;
    totalFreeGiftAmount = totalFreeGiftAmount.add(d.freeGiftAmount || 0);

    annualTotalCredit = annualTotalCredit.add(d.totalCredit || 0);
    annualTotalDebit = annualTotalDebit.add(d.totalDebit || 0);
  }

  // Calculate Head Summaries
  const creditSummaries: HeadSummary[] = CREDIT_HEADS.map(head => {
    // For C17 (Others-1), aggregate both C17 and any custom other entries (C17_*)
    const headRecs = allHeadRecords.filter(r => 
      head.code === 'C17' 
        ? (r.headCode === 'C17' || r.headCode.startsWith('C17_')) 
        : r.headCode === head.code
    );
    let total = new Decimal(0);
    const descriptions: { date: string; amount: number; description: string }[] = [];

    for (const r of headRecs) {
      if (r.amount > 0) {
        total = total.add(r.amount);
        if (r.description) {
          descriptions.push({ date: r.date, amount: r.amount, description: r.description });
        }
      }
    }

    return {
      head,
      annualTotal: total.toNumber(),
      entriesCount: headRecs.filter(r => r.amount > 0).length,
      descriptions,
    };
  });

  const debitSummaries: HeadSummary[] = DEBIT_HEADS.map(head => {
    // For D29 (Others), aggregate both D29 and any custom other entries (D29_*)
    const headRecs = allHeadRecords.filter(r => 
      head.code === 'D29' 
        ? (r.headCode === 'D29' || r.headCode.startsWith('D29_')) 
        : r.headCode === head.code
    );
    let total = new Decimal(0);
    const descriptions: { date: string; amount: number; description: string }[] = [];

    for (const r of headRecs) {
      if (r.amount > 0) {
        total = total.add(r.amount);
        if (r.description) {
          descriptions.push({ date: r.date, amount: r.amount, description: r.description });
        }
      }
    }

    return {
      head,
      annualTotal: total.toNumber(),
      entriesCount: headRecs.filter(r => r.amount > 0).length,
      descriptions,
    };
  });

  const openingBalanceOnApril1 = fy.openingBalance;
  const march31Day = days[days.length - 1];
  const closingBalanceOnMarch31 = march31Day ? march31Day.closingBalance : 0;

  const calculatedClosingBalance = new Decimal(openingBalanceOnApril1)
    .add(annualTotalCredit)
    .sub(annualTotalDebit)
    .toNumber();

  const diff = Math.abs(calculatedClosingBalance - closingBalanceOnMarch31);
  const isReconciled = diff < 0.01;

  // Calculate Month Summaries (April to March)
  const monthOrder = [
    { key: '04', nameEn: 'April', nameTa: 'ஏப்ரல்', yearOffset: 0 },
    { key: '05', nameEn: 'May', nameTa: 'மே', yearOffset: 0 },
    { key: '06', nameEn: 'June', nameTa: 'ஜூன்', yearOffset: 0 },
    { key: '07', nameEn: 'July', nameTa: 'ஜூலை', yearOffset: 0 },
    { key: '08', nameEn: 'August', nameTa: 'ஆகஸ்ட்', yearOffset: 0 },
    { key: '09', nameEn: 'September', nameTa: 'செப்டம்பர்', yearOffset: 0 },
    { key: '10', nameEn: 'October', nameTa: 'அக்டோபர்', yearOffset: 0 },
    { key: '11', nameEn: 'November', nameTa: 'நவம்பர்', yearOffset: 0 },
    { key: '12', nameEn: 'December', nameTa: 'டிசம்பர்', yearOffset: 0 },
    { key: '01', nameEn: 'January', nameTa: 'ஜனவரி', yearOffset: 1 },
    { key: '02', nameEn: 'February', nameTa: 'பிப்ரவரி', yearOffset: 1 },
    { key: '03', nameEn: 'March', nameTa: 'மார்ச்', yearOffset: 1 },
  ];

  const monthSummaries: MonthSummary[] = monthOrder.map(m => {
    const yr = fy.startYear + m.yearOffset;
    const prefix = `${yr}-${m.key}`;
    const mDays = days.filter(d => d.date.startsWith(prefix));

    let mMilkPurchaseLitres = 0;
    let mMilkPurchaseAmount = new Decimal(0);
    let mLocalSalesLitres = 0;
    let mLocalSalesAmount = new Decimal(0);
    let mUnionSalesLitres = 0;
    let mUnionSalesAmount = new Decimal(0);
    let mCredit = new Decimal(0);
    let mDebit = new Decimal(0);
    let completedCount = 0;

    for (const d of mDays) {
      if (d.status === 'completed') completedCount++;
      mMilkPurchaseLitres += d.milkPurchaseLitres || 0;
      mMilkPurchaseAmount = mMilkPurchaseAmount.add(d.milkPurchaseAmount || 0);
      mLocalSalesLitres += d.localSalesLitres || 0;
      mLocalSalesAmount = mLocalSalesAmount.add(d.localSalesAmount || 0);
      mUnionSalesLitres += d.unionSalesLitres || 0;
      mUnionSalesAmount = mUnionSalesAmount.add(d.unionSalesAmount || 0);
      mCredit = mCredit.add(d.totalCredit || 0);
      mDebit = mDebit.add(d.totalDebit || 0);
    }

    const firstDay = mDays[0];
    const lastDay = mDays[mDays.length - 1];

    return {
      monthKey: prefix,
      monthNameEn: m.nameEn,
      monthNameTa: m.nameTa,
      year: yr,
      daysCount: mDays.length,
      completedDays: completedCount,
      openingBalance: firstDay ? firstDay.openingBalance : 0,
      closingBalance: lastDay ? lastDay.closingBalance : 0,
      totalMilkPurchaseLitres: mMilkPurchaseLitres,
      totalMilkPurchaseAmount: mMilkPurchaseAmount.toNumber(),
      totalLocalSalesLitres: mLocalSalesLitres,
      totalLocalSalesAmount: mLocalSalesAmount.toNumber(),
      totalUnionSalesLitres: mUnionSalesLitres,
      totalUnionSalesAmount: mUnionSalesAmount.toNumber(),
      totalCredit: mCredit.toNumber(),
      totalDebit: mDebit.toNumber(),
    };
  });

  return {
    financialYear: fy,
    totalDays: days.length,
    completedDays,
    draftDays,
    needsReviewDays,
    notStartedDays,
    openingBalanceOnApril1,
    closingBalanceOnMarch31,
    annualTotalCredit: annualTotalCredit.toNumber(),
    annualTotalDebit: annualTotalDebit.toNumber(),
    calculatedClosingBalance,
    isReconciled,
    reconciliationDifference: diff,
    totalMilkPurchaseLitres,
    totalMilkPurchaseAmount: totalMilkPurchaseAmount.toNumber(),
    totalLocalSalesLitres,
    totalLocalSalesAmount: totalLocalSalesAmount.toNumber(),
    totalUnionSalesLitres,
    totalUnionSalesAmount: totalUnionSalesAmount.toNumber(),
    totalFreeGiftLitres,
    totalFreeGiftAmount: totalFreeGiftAmount.toNumber(),
    creditSummaries,
    debitSummaries,
    monthSummaries,
  };
}

