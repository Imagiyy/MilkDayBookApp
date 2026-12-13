import Dexie, { Table } from 'dexie';
import {
  FinancialYear,
  DayEntry,
  DayHeadAmount,
  SocietySettings,
  AnnualReportData,
  AccountHead,
  HeadSummary,
  HeadDetailEntry,
  MonthSummary,
  MilkExtraEntry,
  Member,
  MemberPurchaseEntry,
  MemberPurchaseReport,
  MemberDisbursementReport,
  MemberDisbursementRow,
  MemberAggregatedRow,
  MemberReportDailyItem,
  MemberIncentiveReport,
  MemberIncentiveRow,
  SocietyBankAccount,
} from '../types';
import { CREDIT_HEADS, DEBIT_HEADS, ALL_HEADS, getHeadByCode } from './accountHeads';
import { getDaysInFinancialYear, generateDatesForFinancialYear, getInclusiveDaysCount } from '../utils/dateUtils';
import { Decimal, safeSum, round2 } from '../utils/decimal';

export class MilkDayBookDatabase extends Dexie {
  financialYears!: Table<FinancialYear, number>;
  dayEntries!: Table<DayEntry, number>;
  dayHeadAmounts!: Table<DayHeadAmount, number>;
  societySettings!: Table<SocietySettings, number>;
  members!: Table<Member, number>;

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

    this.version(3).stores({
      financialYears: '++id, societyId, startYear, startDate, status, [societyId+startYear]',
      dayEntries: '++id, societyId, financialYearId, date, dayNumber, status, [financialYearId+date], [societyId+date]',
      dayHeadAmounts: '++id, societyId, dayEntryId, financialYearId, date, headCode, [financialYearId+date]',
      societySettings: '++id, societyNameTa, societyNameEn',
      members: '++id, societyId, memberNo, name, active, [societyId+memberNo]',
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
 * Normalize and return configured Society Bank Accounts (supporting both array and legacy single fields).
 */
export function getSocietyBankAccounts(society?: SocietySettings | null): SocietyBankAccount[] {
  if (!society) return [];
  const rawList = society.bankAccounts && society.bankAccounts.length > 0
    ? society.bankAccounts
    : (society.bankName || society.bankBranch || society.bankAccountNo || society.ifscCode)
      ? [
          {
            id: 'soc_bank_1',
            bankName: society.bankName || '',
            branchName: society.bankBranch || '',
            accountNo: society.bankAccountNo || '',
            ifscCode: society.ifscCode || '',
          },
        ]
      : [];

  return rawList
    .map((acc, idx) => ({
      id: acc.id || `soc_bank_${idx + 1}`,
      bankName: (acc.bankName || '').trim(),
      branchName: (acc.branchName || '').trim(),
      accountNo: (acc.accountNo || '').trim(),
      ifscCode: (acc.ifscCode || '').trim().toUpperCase(),
    }))
    .filter(acc => acc.bankName || acc.branchName || acc.accountNo || acc.ifscCode);
}

/**
 * Sync bankAccounts array and primary top-level bank fields on SocietySettings before persistence.
 */
export function syncSocietyBankFields(settings: SocietySettings): SocietySettings {
  const accounts = getSocietyBankAccounts(settings);
  const primary = accounts[0];
  return {
    ...settings,
    bankName: primary?.bankName || '',
    bankBranch: primary?.branchName || '',
    bankAccountNo: primary?.accountNo || '',
    ifscCode: primary?.ifscCode || '',
    bankAccounts: accounts,
  };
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
    bankName: '',
    bankBranch: '',
    bankAccountNo: '',
    ifscCode: '',
    bankAccounts: [],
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
  const baseSoc: SocietySettings = {
    societyNameTa: data.societyNameTa?.trim() || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்',
    societyNameEn: data.societyNameEn?.trim() || 'Milk Producers Co-op Society',
    registrationNumber: data.registrationNumber?.trim() || '',
    addressTa: data.addressTa?.trim() || '',
    addressEn: data.addressEn?.trim() || '',
    secretaryName: data.secretaryName?.trim() || '',
    presidentName: data.presidentName?.trim() || '',
    contactNumber: data.contactNumber?.trim() || '',
    bankName: data.bankName?.trim() || '',
    bankBranch: data.bankBranch?.trim() || '',
    bankAccountNo: data.bankAccountNo?.trim() || '',
    ifscCode: data.ifscCode?.trim().toUpperCase() || '',
    bankAccounts: data.bankAccounts,
    usePin: !!data.usePin,
    appPin: data.appPin || '',
    createdAt: now,
    updatedAt: now,
  };
  const newSoc = syncSocietyBankFields(baseSoc);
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

  await db.transaction('rw', [db.societySettings, db.financialYears, db.dayEntries, db.dayHeadAmounts, db.members], async () => {
    for (const fyId of fyIds) {
      await db.dayHeadAmounts.where('financialYearId').equals(fyId).delete();
      await db.dayEntries.where('financialYearId').equals(fyId).delete();
      await db.financialYears.delete(fyId);
    }
    await db.members.where('societyId').equals(societyId).delete();
    await db.societySettings.delete(societyId);
  });
}

export function getMilkTotals(entry: DayEntry): {
  purchaseLitres: number;
  purchaseAmount: number;
  localSalesLitres: number;
  localSalesAmount: number;
  unionSalesLitres: number;
  unionSalesAmount: number;
} {
  const memberPurchases = entry.memberPurchases || [];
  const extraPurchases = entry.extraMilkPurchases || [];
  const extraSales = entry.extraMilkSales || [];

  let memberPurchaseLitres = 0;
  let memberPurchaseAmount = new Decimal(0);
  for (const item of memberPurchases) {
    memberPurchaseLitres += item.litres || 0;
    memberPurchaseAmount = memberPurchaseAmount.add(item.amount || 0);
  }

  let extraPurchaseLitres = 0;
  let extraPurchaseAmount = new Decimal(0);
  for (const item of extraPurchases) {
    extraPurchaseLitres += item.litres || 0;
    extraPurchaseAmount = extraPurchaseAmount.add(item.amount || 0);
  }

  let extraLocalLitres = 0;
  let extraLocalAmount = new Decimal(0);
  let extraUnionLitres = 0;
  let extraUnionAmount = new Decimal(0);
  for (const item of extraSales) {
    if (item.category === 'union_sale') {
      extraUnionLitres += item.litres || 0;
      extraUnionAmount = extraUnionAmount.add(item.amount || 0);
    } else {
      extraLocalLitres += item.litres || 0;
      extraLocalAmount = extraLocalAmount.add(item.amount || 0);
    }
  }

  return {
    purchaseLitres: round2((entry.milkPurchaseLitres || 0) + memberPurchaseLitres + extraPurchaseLitres),
    purchaseAmount: memberPurchaseAmount
      .add(extraPurchaseAmount)
      .add(entry.milkPurchaseAmount || 0)
      .toNumber(),
    localSalesLitres: round2((entry.localSalesLitres || 0) + extraLocalLitres),
    localSalesAmount: extraLocalAmount.add(entry.localSalesAmount || 0).toNumber(),
    unionSalesLitres: round2((entry.unionSalesLitres || 0) + extraUnionLitres),
    unionSalesAmount: extraUnionAmount.add(entry.unionSalesAmount || 0).toNumber(),
  };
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
  const initialOpening = round2(openingBalance);

  const newFY: FinancialYear = {
    societyId: targetSocietyId,
    name: `${startYear}-${startYear + 1}`,
    startYear,
    startDate,
    endDate,
    openingBalance: initialOpening,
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
      // April 1 opening balance carries forward across all days until credits/debits change it
      openingBalance: initialOpening,
      milkPurchaseLitres: 0,
      milkPurchaseAmount: 0,
      memberPurchases: [],
      localSalesLitres: 0,
      localSalesAmount: 0,
      unionSalesLitres: 0,
      unionSalesAmount: 0,
      freeGiftLitres: 0,
      freeGiftAmount: 0,
      extraMilkPurchases: [],
      extraMilkSales: [],
      totalCredit: 0,
      totalDebit: 0,
      closingBalance: initialOpening,
      status: 'not_started',
      createdAt: now,
      updatedAt: now,
    }));

    await db.dayEntries.bulkAdd(initialEntries);
    return { ...newFY, id: fyId };
  });
}

/**
 * Update the 1 April manual opening balance for a financial year
 * and recalculate the opening & closing balance chain across all days.
 */
export async function updateFinancialYearOpeningBalance(
  financialYearId: number,
  newOpeningBalance: number
): Promise<void> {
  const cleanOpening = round2(newOpeningBalance);
  const now = new Date().toISOString();

  await db.transaction('rw', [db.financialYears, db.dayEntries], async () => {
    await db.financialYears.update(financialYearId, {
      openingBalance: cleanOpening,
      updatedAt: now,
    });

    const days = await db.dayEntries
      .where('financialYearId')
      .equals(financialYearId)
      .sortBy('date');

    if (days.length === 0) return;

    let prevClosing = cleanOpening;
    const daysToUpdate: DayEntry[] = [];

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const expectedOpening = i === 0 ? cleanOpening : prevClosing;
      const expectedClosing = new Decimal(expectedOpening)
        .add(day.totalCredit || 0)
        .sub(day.totalDebit || 0)
        .toNumber();

      if (
        Math.abs((day.openingBalance || 0) - expectedOpening) >= 0.005 ||
        Math.abs((day.closingBalance || 0) - expectedClosing) >= 0.005
      ) {
        daysToUpdate.push({
          ...day,
          openingBalance: expectedOpening,
          closingBalance: expectedClosing,
          updatedAt: now,
        });
      }
      prevClosing = expectedClosing;
    }

    if (daysToUpdate.length > 0) {
      await db.dayEntries.bulkPut(daysToUpdate);
    }
  });
}

/**
 * Ensure April 1 opening balance (including manual edits on Day 1) and the full
 * day-by-day opening/closing chain are synchronized and consistent across the FY.
 */
export async function repairFinancialYearBalances(financialYearId: number): Promise<void> {
  await db.transaction('rw', [db.financialYears, db.dayEntries], async () => {
    const fy = await db.financialYears.get(financialYearId);
    if (!fy) return;

    const days = await db.dayEntries
      .where('financialYearId')
      .equals(financialYearId)
      .sortBy('date');

    if (days.length === 0) return;

    const day1 = days[0];
    let authoritativeOpening = round2(fy.openingBalance || 0);

    // If Day 1 was manually edited (or holds a manual opening balance when FY had 0),
    // treat Day 1's openingBalance as the authoritative April 1 opening balance.
    if (Math.abs((day1.openingBalance || 0) - authoritativeOpening) >= 0.005) {
      if (day1.status !== 'not_started' || (authoritativeOpening === 0 && (day1.openingBalance || 0) !== 0)) {
        authoritativeOpening = round2(day1.openingBalance || 0);
        await db.financialYears.update(financialYearId, {
          openingBalance: authoritativeOpening,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    let prevClosing = authoritativeOpening;
    const daysToUpdate: DayEntry[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const expectedOpening = i === 0 ? authoritativeOpening : prevClosing;
      const expectedClosing = new Decimal(expectedOpening)
        .add(day.totalCredit || 0)
        .sub(day.totalDebit || 0)
        .toNumber();

      if (
        Math.abs((day.openingBalance || 0) - expectedOpening) >= 0.005 ||
        Math.abs((day.closingBalance || 0) - expectedClosing) >= 0.005
      ) {
        daysToUpdate.push({
          ...day,
          openingBalance: expectedOpening,
          closingBalance: expectedClosing,
          updatedAt: now,
        });
      }
      prevClosing = expectedClosing;
    }

    if (daysToUpdate.length > 0) {
      await db.dayEntries.bulkPut(daysToUpdate);
    }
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

  // Clean empty / zero-collection member rows, and reject positive entries missing a member
  const cleanedMemberPurchases = (entry.memberPurchases || []).filter(
    item => (item.litres || 0) > 0 || (item.amount || 0) > 0
  );
  for (const item of cleanedMemberPurchases) {
    if (!item.memberNo?.trim() && !item.memberName?.trim()) {
      throw new Error('Please select a society member for each purchase row with quantity or amount.');
    }
  }

  // Clean empty extra milk rows before persisting
  const cleanedExtraPurchases = (entry.extraMilkPurchases || []).filter(
    item => item.label.trim().length > 0 || (item.litres || 0) > 0 || (item.amount || 0) > 0
  );
  const cleanedExtraSales = (entry.extraMilkSales || []).filter(
    item => item.label.trim().length > 0 || (item.litres || 0) > 0 || (item.amount || 0) > 0
  );

  const normalizedEntry: DayEntry = {
    ...entry,
    memberPurchases: cleanedMemberPurchases,
    extraMilkPurchases: cleanedExtraPurchases,
    extraMilkSales: cleanedExtraSales,
  };

  const milkTotals = getMilkTotals(normalizedEntry);

  // Ensure C01 (Local Sale) is set from total localSalesAmount (base + extra local sales) if C01 wasn't set
  if (milkTotals.localSalesAmount > 0 && (!headAmounts['C01'] || headAmounts['C01'].amount === 0)) {
    headAmounts['C01'] = {
      amount: milkTotals.localSalesAmount,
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

  const cleanOpening = round2(normalizedEntry.openingBalance || 0);
  const openingDec = new Decimal(cleanOpening);
  const closingDec = openingDec.add(totalCreditDec).sub(totalDebitDec);

  const updatedEntry: DayEntry = {
    ...normalizedEntry,
    openingBalance: cleanOpening,
    totalCredit: totalCreditDec.toNumber(),
    totalDebit: totalDebitDec.toNumber(),
    closingBalance: closingDec.toNumber(),
    updatedAt: new Date().toISOString(),
  };

  return await db.transaction('rw', [db.dayEntries, db.dayHeadAmounts, db.financialYears], async () => {
    const fy = await db.financialYears.get(updatedEntry.financialYearId);
    const isAprilFirstEntry = updatedEntry.dayNumber === 1 || (fy && updatedEntry.date === fy.startDate);

    if (isAprilFirstEntry && fy) {
      await db.financialYears.update(updatedEntry.financialYearId, {
        openingBalance: cleanOpening,
        updatedAt: updatedEntry.updatedAt,
      });
    }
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
  memberPurchases: MemberPurchaseEntry[];
  localSalesLitres: number;
  localSalesAmount: number;
  unionSalesLitres: number;
  unionSalesAmount: number;
  freeGiftLitres: number;
  freeGiftAmount: number;
  extraMilkPurchases: MilkExtraEntry[];
  extraMilkSales: MilkExtraEntry[];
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
  const now = Date.now();

  return {
    milkPurchaseLitres: prevDay.milkPurchaseLitres,
    milkPurchaseAmount: prevDay.milkPurchaseAmount,
    memberPurchases: (prevDay.memberPurchases || []).map((item, i) => ({
      ...item,
      id: `memp_${now}_${i}`,
    })),
    localSalesLitres: prevDay.localSalesLitres,
    localSalesAmount: prevDay.localSalesAmount,
    unionSalesLitres: prevDay.unionSalesLitres,
    unionSalesAmount: prevDay.unionSalesAmount,
    freeGiftLitres: prevDay.freeGiftLitres,
    freeGiftAmount: prevDay.freeGiftAmount,
    extraMilkPurchases: (prevDay.extraMilkPurchases || []).map((item, i) => ({
      ...item,
      id: `mp_${now}_${i}`,
    })),
    extraMilkSales: (prevDay.extraMilkSales || []).map((item, i) => ({
      ...item,
      id: `ms_${now}_${i}`,
    })),
    headAmounts: prevHeads,
  };
}

/**
 * Aggregate annual totals and full chronological dated entries for each Credit/Debit head.
 */
function buildHeadSummaries(
  headsList: AccountHead[],
  othersBaseCode: 'C17' | 'D29',
  allHeadRecords: DayHeadAmount[]
): HeadSummary[] {
  return headsList.map(head => {
    const headRecs = allHeadRecords.filter(r =>
      head.code === othersBaseCode
        ? r.headCode === othersBaseCode || r.headCode.startsWith(`${othersBaseCode}_`)
        : r.headCode === head.code
    );

    const positiveRecs = headRecs
      .filter(r => (r.amount || 0) > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || a.headCode.localeCompare(b.headCode));

    let total = new Decimal(0);
    const descriptions: { date: string; amount: number; description: string }[] = [];
    const entries: HeadDetailEntry[] = [];

    for (const r of positiveRecs) {
      total = total.add(r.amount);
      entries.push({
        date: r.date,
        amount: r.amount,
        description: r.description || '',
        headCode: r.headCode,
      });
      if (r.description) {
        descriptions.push({ date: r.date, amount: r.amount, description: r.description });
      }
    }

    return {
      head,
      annualTotal: total.toNumber(),
      entriesCount: entries.length,
      descriptions,
      entries,
    };
  });
}

/**
 * Generate full Annual Report Data
 */
export async function getAnnualReportData(financialYearId: number): Promise<AnnualReportData> {
  await repairFinancialYearBalances(financialYearId);

  const fy = await db.financialYears.get(financialYearId);
  if (!fy) {
    throw new Error('Financial Year not found');
  }

  const society = fy.societyId
    ? await db.societySettings.get(fy.societyId)
    : await db.societySettings.toCollection().first();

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

    const mTotals = getMilkTotals(d);
    totalMilkPurchaseLitres += mTotals.purchaseLitres;
    totalMilkPurchaseAmount = totalMilkPurchaseAmount.add(mTotals.purchaseAmount);

    totalLocalSalesLitres += mTotals.localSalesLitres;
    totalLocalSalesAmount = totalLocalSalesAmount.add(mTotals.localSalesAmount);

    totalUnionSalesLitres += mTotals.unionSalesLitres;
    totalUnionSalesAmount = totalUnionSalesAmount.add(mTotals.unionSalesAmount);

    totalFreeGiftLitres += d.freeGiftLitres || 0;
    totalFreeGiftAmount = totalFreeGiftAmount.add(d.freeGiftAmount || 0);

    annualTotalCredit = annualTotalCredit.add(d.totalCredit || 0);
    annualTotalDebit = annualTotalDebit.add(d.totalDebit || 0);
  }

  // Calculate Head Summaries with full chronological date + amount ledger entries
  const creditSummaries = buildHeadSummaries(CREDIT_HEADS, 'C17', allHeadRecords);
  const debitSummaries = buildHeadSummaries(DEBIT_HEADS, 'D29', allHeadRecords);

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
      const mTotals = getMilkTotals(d);
      mMilkPurchaseLitres += mTotals.purchaseLitres;
      mMilkPurchaseAmount = mMilkPurchaseAmount.add(mTotals.purchaseAmount);
      mLocalSalesLitres += mTotals.localSalesLitres;
      mLocalSalesAmount = mLocalSalesAmount.add(mTotals.localSalesAmount);
      mUnionSalesLitres += mTotals.unionSalesLitres;
      mUnionSalesAmount = mUnionSalesAmount.add(mTotals.unionSalesAmount);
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
    society,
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

/**
 * List society members sorted naturally by Member No.
 */
export async function getMembersForSociety(societyId: number): Promise<Member[]> {
  const list = await db.members.where('societyId').equals(societyId).toArray();
  return list.sort((a, b) =>
    a.memberNo.localeCompare(b.memberNo, undefined, { numeric: true, sensitivity: 'base' })
  );
}

/**
 * Create a new society member, enforcing unique Member No within the society.
 */
export async function createMember(data: {
  societyId: number;
  memberNo: string;
  name: string;
  phone?: string;
  bankName?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  active?: boolean;
}): Promise<Member> {
  const memberNo = (data.memberNo || '').trim();
  const name = (data.name || '').trim();

  if (!memberNo) {
    throw new Error('Member No is required.');
  }
  if (!name) {
    throw new Error('Member Name is required.');
  }

  const existing = await db.members
    .where('societyId')
    .equals(data.societyId)
    .and(m => m.memberNo.trim().toLowerCase() === memberNo.toLowerCase())
    .first();

  if (existing) {
    throw new Error(`Member No "${memberNo}" already exists (${existing.name}).`);
  }

  const now = new Date().toISOString();
  const newMember: Member = {
    societyId: data.societyId,
    memberNo,
    name,
    phone: data.phone?.trim() || '',
    bankName: data.bankName?.trim() || '',
    bankAccountNo: data.bankAccountNo?.trim() || '',
    ifscCode: data.ifscCode?.trim().toUpperCase() || '',
    active: data.active !== undefined ? data.active : true,
    createdAt: now,
    updatedAt: now,
  };

  const id = await db.members.add(newMember);
  return { ...newMember, id };
}

/**
 * Update an existing society member while preserving Member No uniqueness.
 */
export async function updateMember(id: number, patch: Partial<Member>): Promise<Member> {
  const current = await db.members.get(id);
  if (!current) {
    throw new Error('Member not found.');
  }

  const nextNo = (patch.memberNo !== undefined ? patch.memberNo : current.memberNo).trim();
  const nextName = (patch.name !== undefined ? patch.name : current.name).trim();

  if (!nextNo) {
    throw new Error('Member No is required.');
  }
  if (!nextName) {
    throw new Error('Member Name is required.');
  }

  const duplicate = await db.members
    .where('societyId')
    .equals(current.societyId)
    .and(m => m.id !== id && m.memberNo.trim().toLowerCase() === nextNo.toLowerCase())
    .first();

  if (duplicate) {
    throw new Error(`Member No "${nextNo}" is already assigned to ${duplicate.name}.`);
  }

  const updated: Member = {
    ...current,
    ...patch,
    memberNo: nextNo,
    name: nextName,
    phone: (patch.phone !== undefined ? patch.phone : current.phone || '').trim(),
    bankName: (patch.bankName !== undefined ? patch.bankName : current.bankName || '').trim(),
    bankAccountNo: (patch.bankAccountNo !== undefined ? patch.bankAccountNo : current.bankAccountNo || '').trim(),
    ifscCode: (patch.ifscCode !== undefined ? patch.ifscCode : current.ifscCode || '').trim().toUpperCase(),
    updatedAt: new Date().toISOString(),
  };

  await db.members.put(updated);
  return updated;
}

/**
 * Delete a society member from the master list (historical day book rows retain snapshots).
 */
export async function deleteMember(id: number): Promise<void> {
  await db.members.delete(id);
}

/**
 * Aggregate daily milk collection per member across any date interval (e.g. 7, 10, 15 days)
 * for payment disbursement & bank report generation.
 */
export async function getMemberPurchaseReport(
  societyId: number,
  fromDate: string,
  toDate: string
): Promise<MemberPurchaseReport> {
  if (!fromDate || !toDate || fromDate > toDate) {
    throw new Error('Invalid date interval: From Date must be on or before To Date.');
  }

  const society = await db.societySettings.get(societyId);
  const membersList = await getMembersForSociety(societyId);
  const memberById = new Map<number, Member>();
  const memberByNo = new Map<string, Member>();
  for (const m of membersList) {
    if (m.id) memberById.set(m.id, m);
    memberByNo.set(m.memberNo.trim().toLowerCase(), m);
  }

  const entries = await db.dayEntries
    .where('[societyId+date]')
    .between([societyId, fromDate], [societyId, toDate], true, true)
    .sortBy('date');

  interface Acc {
    key: string;
    memberId?: number;
    memberNo: string;
    memberName: string;
    phone?: string;
    bankName?: string;
    bankAccountNo?: string;
    ifscCode?: string;
    litres: number;
    amount: Decimal;
    entriesCount: number;
    dailyMap: Map<string, { litres: number; amount: Decimal; entriesCount: number }>;
  }

  const accMap = new Map<string, Acc>();
  let unassignedLitres = 0;
  let unassignedAmount = new Decimal(0);

  for (const day of entries) {
    // Track any legacy / non-member general purchases for full reconciliation
    const dayLegacyLitres =
      (day.milkPurchaseLitres || 0) +
      (day.extraMilkPurchases || []).reduce((s, x) => s + (x.litres || 0), 0);
    if (dayLegacyLitres > 0 || (day.milkPurchaseAmount || 0) > 0 || (day.extraMilkPurchases || []).length > 0) {
      unassignedLitres = round2(unassignedLitres + dayLegacyLitres);
      unassignedAmount = unassignedAmount.add(day.milkPurchaseAmount || 0);
      for (const extra of day.extraMilkPurchases || []) {
        unassignedAmount = unassignedAmount.add(extra.amount || 0);
      }
    }

    for (const item of day.memberPurchases || []) {
      const qty = item.litres || 0;
      const amt = item.amount || 0;
      if (qty === 0 && amt === 0) continue;

      const resolved =
        (item.memberId ? memberById.get(item.memberId) : undefined) ||
        (item.memberNo ? memberByNo.get(item.memberNo.trim().toLowerCase()) : undefined);

      const cleanNo = (resolved?.memberNo || item.memberNo || '').trim();
      const cleanName = (resolved?.name || item.memberName || '').trim();
      const key = resolved?.id
        ? `id:${resolved.id}`
        : `snap:${cleanNo.toLowerCase()}|${cleanName.toLowerCase()}`;

      let acc = accMap.get(key);
      if (!acc) {
        acc = {
          key,
          memberId: resolved?.id ?? item.memberId,
          memberNo: cleanNo || '-',
          memberName: cleanName || (cleanNo ? `Member #${cleanNo}` : 'Unnamed Member'),
          phone: resolved?.phone || '',
          bankName: resolved?.bankName || '',
          bankAccountNo: resolved?.bankAccountNo || '',
          ifscCode: resolved?.ifscCode || '',
          litres: 0,
          amount: new Decimal(0),
          entriesCount: 0,
          dailyMap: new Map(),
        };
        accMap.set(key, acc);
      }

      acc.litres = round2(acc.litres + qty);
      acc.amount = acc.amount.add(amt);
      acc.entriesCount += 1;

      const dayRec = acc.dailyMap.get(day.date) || {
        litres: 0,
        amount: new Decimal(0),
        entriesCount: 0,
      };
      dayRec.litres = round2(dayRec.litres + qty);
      dayRec.amount = dayRec.amount.add(amt);
      dayRec.entriesCount += 1;
      acc.dailyMap.set(day.date, dayRec);
    }
  }

  let totalLitres = 0;
  let totalAmount = new Decimal(0);
  let totalEntries = 0;

  const rows: MemberAggregatedRow[] = Array.from(accMap.values())
    .map(acc => {
      const dailyBreakdown: MemberReportDailyItem[] = Array.from(acc.dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, d]) => ({
          date,
          litres: round2(d.litres),
          amount: d.amount.toNumber(),
          entriesCount: d.entriesCount,
        }));

      const rowAmount = acc.amount.toNumber();
      totalLitres = round2(totalLitres + acc.litres);
      totalAmount = totalAmount.add(rowAmount);
      totalEntries += acc.entriesCount;

      return {
        key: acc.key,
        memberId: acc.memberId,
        memberNo: acc.memberNo,
        memberName: acc.memberName,
        phone: acc.phone,
        bankName: acc.bankName,
        bankAccountNo: acc.bankAccountNo,
        ifscCode: acc.ifscCode,
        activeDays: dailyBreakdown.length,
        entriesCount: acc.entriesCount,
        totalLitres: acc.litres,
        totalAmount: rowAmount,
        dailyBreakdown,
      };
    })
    .sort((a, b) =>
      a.memberNo.localeCompare(b.memberNo, undefined, { numeric: true, sensitivity: 'base' })
    );

  return {
    society,
    fromDate,
    toDate,
    intervalDays: getInclusiveDaysCount(fromDate, toDate),
    totalMembers: rows.length,
    totalEntries,
    totalLitres,
    totalAmount: totalAmount.toNumber(),
    unassignedLitres,
    unassignedAmount: unassignedAmount.toNumber(),
    rows,
  };
}

/**
 * Compute per-member manual deductions and final net bank disbursement amounts
 * from an aggregated MemberPurchaseReport.
 */
export function buildMemberDisbursementReport(
  purchaseReport: MemberPurchaseReport,
  deductionsByMemberKey: Record<string, number> = {}
): MemberDisbursementReport {
  const rows: MemberDisbursementRow[] = purchaseReport.rows.map(r => {
    const rawDed = deductionsByMemberKey[r.key] ?? 0;
    if (!Number.isFinite(rawDed) || rawDed < 0) {
      throw new Error(`Invalid deduction amount for ${r.memberNo} - ${r.memberName}.`);
    }
    const dueAmount = round2(r.totalAmount);
    const deductionAmount = round2(rawDed);
    if (deductionAmount - dueAmount > 0.005) {
      throw new Error(
        `Deduction (${deductionAmount.toFixed(2)}) exceeds due amount (${dueAmount.toFixed(2)}) for ${r.memberNo} - ${r.memberName}.`
      );
    }
    const netPayableAmount = new Decimal(dueAmount).sub(deductionAmount).toNumber();
    return {
      ...r,
      dueAmount,
      deductionAmount,
      netPayableAmount,
    };
  });

  const totalDueAmount = safeSum(rows.map(r => r.dueAmount));
  const totalDeductionAmount = safeSum(rows.map(r => r.deductionAmount));
  const totalNetPayableAmount = safeSum(rows.map(r => r.netPayableAmount));

  return {
    society: purchaseReport.society,
    fromDate: purchaseReport.fromDate,
    toDate: purchaseReport.toDate,
    intervalDays: purchaseReport.intervalDays,
    totalMembers: purchaseReport.totalMembers,
    totalEntries: purchaseReport.totalEntries,
    totalLitres: purchaseReport.totalLitres,
    totalDueAmount,
    totalDeductionAmount,
    totalNetPayableAmount,
    unassignedLitres: purchaseReport.unassignedLitres,
    unassignedAmount: purchaseReport.unassignedAmount,
    rows,
  };
}

/**
 * Compute common per-litre member incentive payout from an aggregated MemberPurchaseReport.
 */
export function buildMemberIncentiveReport(
  purchaseReport: MemberPurchaseReport,
  incentivePerLitre: number
): MemberIncentiveReport {
  if (!Number.isFinite(incentivePerLitre) || incentivePerLitre < 0) {
    throw new Error('Incentive amount per litre must be zero or positive.');
  }

  const cleanRate = Math.round((incentivePerLitre + Number.EPSILON) * 1000) / 1000;
  const rows: MemberIncentiveRow[] = purchaseReport.rows.map(r => {
    const incentiveAmount = round2(Math.round((r.totalLitres * cleanRate + 1e-9) * 100) / 100);
    return {
      ...r,
      incentivePerLitre: cleanRate,
      incentiveAmount,
    };
  });

  const totalIncentiveAmount = safeSum(rows.map(r => r.incentiveAmount));

  return {
    society: purchaseReport.society,
    fromDate: purchaseReport.fromDate,
    toDate: purchaseReport.toDate,
    intervalDays: purchaseReport.intervalDays,
    incentivePerLitre: cleanRate,
    totalMembers: purchaseReport.totalMembers,
    totalEntries: purchaseReport.totalEntries,
    totalLitres: purchaseReport.totalLitres,
    totalPurchaseAmount: purchaseReport.totalAmount,
    totalIncentiveAmount,
    unassignedLitres: purchaseReport.unassignedLitres,
    unassignedAmount: purchaseReport.unassignedAmount,
    rows,
  };
}

/**
 * Aggregate poured litres for a society over [fromDate, toDate] and compute per-litre incentive payout.
 */
export async function getMemberIncentiveReport(
  societyId: number,
  fromDate: string,
  toDate: string,
  incentivePerLitre: number
): Promise<MemberIncentiveReport> {
  if (!Number.isFinite(incentivePerLitre) || incentivePerLitre <= 0) {
    throw new Error('Please enter a valid positive incentive amount per litre.');
  }
  const purchaseReport = await getMemberPurchaseReport(societyId, fromDate, toDate);
  return buildMemberIncentiveReport(purchaseReport, incentivePerLitre);
}

/**
 * Collect distinct previously entered custom head descriptions across all days
 * for Other Credit Receipts (C17 / C17_*) and Other Debit Payments (D29 / D29_*).
 */
export async function getSavedOtherHeadDescriptions(
  societyId?: number,
  financialYearId?: number
): Promise<{ credit: string[]; debit: string[] }> {
  let records: DayHeadAmount[] = [];
  if (societyId) {
    records = await db.dayHeadAmounts.where('societyId').equals(societyId).toArray();
  }
  if (records.length === 0 && financialYearId) {
    records = await db.dayHeadAmounts.where('financialYearId').equals(financialYearId).toArray();
  }

  // Process newest records first so the latest capitalization/spelling is kept on dedupe
  const ordered = [...records].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  const creditMap = new Map<string, string>();
  const debitMap = new Map<string, string>();

  for (const r of ordered) {
    const cleaned = (r.description || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const normKey = cleaned.toLowerCase();
    if (r.headCode === 'C17' || r.headCode.startsWith('C17_')) {
      if (!creditMap.has(normKey)) creditMap.set(normKey, cleaned);
    } else if (r.headCode === 'D29' || r.headCode.startsWith('D29_')) {
      if (!debitMap.has(normKey)) debitMap.set(normKey, cleaned);
    }
  }

  const byLabel = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
  return {
    credit: Array.from(creditMap.values()).sort(byLabel),
    debit: Array.from(debitMap.values()).sort(byLabel),
  };
}

