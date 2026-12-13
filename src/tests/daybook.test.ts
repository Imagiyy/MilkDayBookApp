import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { 
  db, 
  createFinancialYear, 
  saveDayEntryWithHeads, 
  getAnnualReportData, 
  copyPreviousDayData,
  createSociety,
  getAllSocieties,
  deleteSociety,
  getMilkTotals,
  updateFinancialYearOpeningBalance,
  createMember,
  updateMember,
  deleteMember,
  getMembersForSociety,
  getMemberPurchaseReport,
  getSocietyBankAccounts,
  syncSocietyBankFields,
  buildMemberDisbursementReport,
  buildMemberIncentiveReport,
  getMemberIncentiveReport,
  getSavedOtherHeadDescriptions,
} from '../data/db';
import { buildMemberDisbursementPdfSections } from '../utils/pdfGenerator';
import {
  createFullBackup,
  restoreBackup,
  exportMemberReportToCsv,
  exportMemberIncentiveToCsv,
  exportHeadDetailToCsv,
  exportCategoryHeadsDetailToCsv,
} from '../utils/exportUtils';
import { 
  isFinancialYearLeap, 
  getDaysInFinancialYear, 
  generateDatesForFinancialYear,
  addDaysToDate,
  getInclusiveDaysCount,
  getMonthRange,
  isFullCalendarMonth,
  getFinancialYearMonths,
} from '../utils/dateUtils';
import { Decimal, formatCurrency } from '../utils/decimal';
import { uint8ArrayToBase64, normalizeMimeType } from '../utils/fileDownload';

describe('Milk Producers Cooperative Society Day Book Tests', () => {
  beforeEach(async () => {
    await db.members.clear();
    await db.dayHeadAmounts.clear();
    await db.dayEntries.clear();
    await db.financialYears.clear();
  });

  // Test Case 1: Create a normal financial year and verify 365 dates
  it('TC1: Should create a normal financial year with exactly 365 dates', async () => {
    // FY 2026-27 (2026-04-01 to 2027-03-31; 2027 is not leap)
    expect(isFinancialYearLeap(2026)).toBe(false);
    expect(getDaysInFinancialYear(2026)).toBe(365);

    const dates = generateDatesForFinancialYear(2026);
    expect(dates.length).toBe(365);
    expect(dates[0]).toBe('2026-04-01');
    expect(dates[364]).toBe('2027-03-31');

    const fy = await createFinancialYear(2026, 10000);
    const dayEntries = await db.dayEntries.where('financialYearId').equals(fy.id!).toArray();
    expect(dayEntries.length).toBe(365);
  });

  // Test Case 2: Create a leap financial year and verify 366 dates
  it('TC2: Should create a leap financial year with exactly 366 dates (including 29 Feb)', async () => {
    // FY 2027-28 (2027-04-01 to 2028-03-31; 2028 is leap year with 29 Feb 2028)
    expect(isFinancialYearLeap(2027)).toBe(true);
    expect(getDaysInFinancialYear(2027)).toBe(366);

    const dates = generateDatesForFinancialYear(2027);
    expect(dates.length).toBe(366);
    expect(dates).toContain('2028-02-29');

    const fy = await createFinancialYear(2027, 5000);
    const dayEntries = await db.dayEntries.where('financialYearId').equals(fy.id!).toArray();
    expect(dayEntries.length).toBe(366);
  });

  // Test Case 3: Opening balance on 1 April carries forward across the financial year and reconciles immediately
  it('TC3: Opening balance on 1 April carries forward across the year and reconciles in Annual Report', async () => {
    const fy = await createFinancialYear(2026, 12500);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();
    const day2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();

    expect(day1?.openingBalance).toBe(12500);
    expect(day2?.openingBalance).toBe(12500);

    const report = await getAnnualReportData(fy.id!);
    expect(report.isReconciled).toBe(true);
    expect(report.openingBalanceOnApril1).toBe(12500);
    expect(report.closingBalanceOnMarch31).toBe(12500);
  });

  // Test Case 4: Enter credit and debit amounts and verify closing balance calculation
  it('TC4: Closing Balance = Opening Balance + Total Credit - Total Debit', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Opening = 10,000, Credit = 25,000, Debit = 18,500 -> Closing = 16,500
    const heads: Record<string, { amount: number; description?: string }> = {
      'C01': { amount: 15000 },
      'C02': { amount: 10000 },
      'D01': { amount: 12000 },
      'D05': { amount: 6500 },
    };

    const res = await saveDayEntryWithHeads(day1!, heads);
    expect(res.closingBalance).toBe(16500);

    const savedDay1 = await db.dayEntries.get(day1!.id!);
    expect(savedDay1?.totalCredit).toBe(25000);
    expect(savedDay1?.totalDebit).toBe(18500);
    expect(savedDay1?.closingBalance).toBe(16500);
  });

  // Test Case 5: Verify 2 April opening balance equals 1 April closing balance
  it('TC5: 2 April opening balance automatically equals 1 April closing balance', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    await saveDayEntryWithHeads(day1!, {
      'C01': { amount: 5000 },
      'D01': { amount: 2000 },
    });

    const day2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();
    expect(day2?.openingBalance).toBe(13000); // 10000 + 5000 - 2000
  });

  // Test Case 6: Edit 1 April and verify all later opening balances are recalculated
  it('TC6: Editing Day 1 cascades recalculation to Day 2 and later days', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();
    const day2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();

    // Save Day 1
    await saveDayEntryWithHeads(day1!, { 'C01': { amount: 5000 } }); // Closing: 15,000

    // Save Day 2
    const freshDay2 = await db.dayEntries.get(day2!.id!);
    expect(freshDay2?.openingBalance).toBe(15000);
    await saveDayEntryWithHeads(freshDay2!, { 'C01': { amount: 2000 } }); // Closing: 17,000

    // Now edit Day 1: Increase credit by 3,000 (total credit = 8,000)
    const freshDay1 = await db.dayEntries.get(day1!.id!);
    await saveDayEntryWithHeads(freshDay1!, { 'C01': { amount: 8000 } }); // New Day 1 closing: 18,000

    // Verify Day 2 opening balance was automatically updated to 18,000 and closing to 20,000!
    const updatedDay2 = await db.dayEntries.get(day2!.id!);
    expect(updatedDay2?.openingBalance).toBe(18000);
    expect(updatedDay2?.closingBalance).toBe(20000);
  });

  // Test Case 7: Enter local sales amount and verify it appears in Credit -> Local Sale
  it('TC7: Local sales amount automatically populates C01 Local Sale', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    const entryWithMilk = {
      ...day1!,
      localSalesAmount: 4200.50,
      localSalesLitres: 100,
    };

    // Save without explicitly setting C01
    await saveDayEntryWithHeads(entryWithMilk, {});

    const savedHead = await db.dayHeadAmounts
      .where({ financialYearId: fy.id!, date: '2026-04-01', headCode: 'C01' })
      .first();

    expect(savedHead?.amount).toBe(4200.50);
  });

  // Test Case 8: Enter a Credit Others-1 amount without a description and verify rejection
  it('TC8: Rejects Credit Others-1 (C17) when amount > 0 and description is missing', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    await expect(
      saveDayEntryWithHeads(day1!, {
        'C17': { amount: 500, description: '' }, // Empty description
      })
    ).rejects.toThrow(/Credit Others-1 \(C17\) requires a description/);
  });

  // Test Case 9: Enter a Debit Others amount without a description and verify rejection
  it('TC9: Rejects Debit Others (D29) when amount > 0 and description is missing', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    await expect(
      saveDayEntryWithHeads(day1!, {
        'D29': { amount: 300, description: '   ' }, // Whitespace description
      })
    ).rejects.toThrow(/Debit Others \(D29\) requires a description/);
  });

  // Test Case 10: Enter a zero-value day and verify balance carries forward unchanged
  it('TC10: Zero-value day carries balance forward unchanged', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Day 1: credit 5000 -> closing 15000
    await saveDayEntryWithHeads(day1!, { 'C01': { amount: 5000 } });

    // Day 2: zero transactions
    const day2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();
    await saveDayEntryWithHeads(day2!, {});

    const savedDay2 = await db.dayEntries.get(day2!.id!);
    expect(savedDay2?.openingBalance).toBe(15000);
    expect(savedDay2?.closingBalance).toBe(15000);

    const day3 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-03' }).first();
    expect(day3?.openingBalance).toBe(15000);
  });

  // Test Case 11: Create a negative closing balance and verify isNegative check
  it('TC11: Correctly detects and flags negative closing balance', async () => {
    const fy = await createFinancialYear(2026, 1000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Debit exceeds opening balance: 1000 - 3000 = -2000
    const res = await saveDayEntryWithHeads(day1!, {
      'D01': { amount: 3000 },
    });

    expect(res.closingBalance).toBe(-2000);
    const dec = new Decimal(res.closingBalance);
    expect(dec.isNegative()).toBe(true);
  });

  // Test Case 12 & 13: Annual report head totals and reconciliation
  it('TC12 & TC13: Annual report reconciles 1 April opening + annual credit - annual debit == 31 March closing', async () => {
    const fy = await createFinancialYear(2026, 20000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();
    const day2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();

    // Day 1
    await saveDayEntryWithHeads(day1!, {
      'C01': { amount: 5000 },
      'C02': { amount: 2000 },
      'D01': { amount: 4000 },
    });

    // Day 2
    const freshDay2 = await db.dayEntries.get(day2!.id!);
    await saveDayEntryWithHeads(freshDay2!, {
      'C01': { amount: 6000 },
      'D05': { amount: 3000 },
    });

    const report = await getAnnualReportData(fy.id!);
    expect(report.isReconciled).toBe(true);
    expect(report.annualTotalCredit).toBe(13000); // 5000 + 2000 + 6000
    expect(report.annualTotalDebit).toBe(7000); // 4000 + 3000
    expect(report.calculatedClosingBalance).toBe(26000); // 20000 + 13000 - 7000
  });

  // Test Case 14: Copy previous day
  it('TC14: Copy previous day data works correctly', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    const day1WithMilk = {
      ...day1!,
      milkPurchaseLitres: 500,
      milkPurchaseAmount: 17500,
      localSalesLitres: 100,
      localSalesAmount: 4200,
    };

    await saveDayEntryWithHeads(day1WithMilk, {
      'C01': { amount: 4200 },
      'C02': { amount: 1500 },
    });

    const copied = await copyPreviousDayData(fy.id!, '2026-04-02');
    expect(copied).not.toBeNull();
    expect(copied?.milkPurchaseLitres).toBe(500);
    expect(copied?.milkPurchaseAmount).toBe(17500);
    expect(copied?.headAmounts['C02']?.amount).toBe(1500);
  });

  // Test Case 15: Multiple societies support
  it('TC15: Multiple societies each store data separately with isolated financial years', async () => {
    const soc1 = await createSociety({
      societyNameTa: 'சங்கம் 1',
      societyNameEn: 'Society One',
      registrationNumber: 'MPCS/001',
    });
    const soc2 = await createSociety({
      societyNameTa: 'சங்கம் 2',
      societyNameEn: 'Society Two',
      registrationNumber: 'MPCS/002',
    });

    expect(soc1.id).toBeDefined();
    expect(soc2.id).toBeDefined();

    // Create same year (2026) for both societies with different opening balances
    const fy1 = await createFinancialYear(2026, 10000, soc1.id!);
    const fy2 = await createFinancialYear(2026, 25000, soc2.id!);

    expect(fy1.societyId).toBe(soc1.id);
    expect(fy2.societyId).toBe(soc2.id);

    // Verify day 1 opening balances are separate
    const day1Soc1 = await db.dayEntries.where({ financialYearId: fy1.id!, date: '2026-04-01' }).first();
    const day1Soc2 = await db.dayEntries.where({ financialYearId: fy2.id!, date: '2026-04-01' }).first();

    expect(day1Soc1?.openingBalance).toBe(10000);
    expect(day1Soc2?.openingBalance).toBe(25000);

    // Verify querying by society returns only its financial years
    const soc1Years = await db.financialYears.where('societyId').equals(soc1.id!).toArray();
    const soc2Years = await db.financialYears.where('societyId').equals(soc2.id!).toArray();

    expect(soc1Years.length).toBe(1);
    expect(soc2Years.length).toBe(1);
    expect(soc1Years[0].openingBalance).toBe(10000);
    expect(soc2Years[0].openingBalance).toBe(25000);
  });

  // Test Case 16: Multiple Other Credit & Debit items
  it('TC16: Multiple Other Credit and Debit items are supported, summed, and aggregated in annual reports', async () => {
    const fy = await createFinancialYear(2026, 5000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Save Day 1 with multiple others: C17 (450), C17_2 (800) and D29 (200), D29_2 (1500)
    await saveDayEntryWithHeads(day1!, {
      'C17': { amount: 450, description: 'Gunny bag auction' },
      'C17_2': { amount: 800, description: 'Scrap metal sales' },
      'D29': { amount: 200, description: 'Flag day donation' },
      'D29_2': { amount: 1500, description: 'Office whitewashing' },
    });

    const updatedDay1 = await db.dayEntries.get(day1!.id!);
    // Total credit = 450 + 800 = 1250
    expect(updatedDay1?.totalCredit).toBe(1250);
    // Total debit = 200 + 1500 = 1700
    expect(updatedDay1?.totalDebit).toBe(1700);
    // Closing = 5000 + 1250 - 1700 = 4550
    expect(updatedDay1?.closingBalance).toBe(4550);

    // Verify Annual Report aggregates them under C17 and D29
    const report = await getAnnualReportData(fy.id!);
    const c17Summary = report.creditSummaries.find(s => s.head.code === 'C17');
    const d29Summary = report.debitSummaries.find(s => s.head.code === 'D29');

    expect(c17Summary?.annualTotal).toBe(1250);
    expect(c17Summary?.descriptions?.length).toBe(2);
    expect(c17Summary?.descriptions?.some(d => d.description === 'Gunny bag auction')).toBe(true);
    expect(c17Summary?.descriptions?.some(d => d.description === 'Scrap metal sales')).toBe(true);

    expect(d29Summary?.annualTotal).toBe(1700);
    expect(d29Summary?.descriptions?.length).toBe(2);
    expect(d29Summary?.descriptions?.some(d => d.description === 'Office whitewashing')).toBe(true);
  });

  // Test Case 17: Additional manual Milk Purchase and Milk Sales entries
  it('TC17: Additional manual milk purchase and sales entries aggregate properly and local cash sales flow to C01', async () => {
    const fy = await createFinancialYear(2026, 10000);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    const entryWithExtras = {
      ...day1!,
      milkPurchaseLitres: 100,
      milkPurchaseAmount: 3200,
      localSalesLitres: 20,
      localSalesAmount: 900,
      unionSalesLitres: 70,
      unionSalesAmount: 2450,
      extraMilkPurchases: [
        { id: 'p2', label: 'Evening Cow Milk', litres: 45, amount: 1440, category: 'purchase' as const },
      ],
      extraMilkSales: [
        { id: 's3', label: 'Evening Local Cash', litres: 15, amount: 675, category: 'local_sale' as const },
        { id: 's4', label: 'Evening Union Dispatch', litres: 30, amount: 1050, category: 'union_sale' as const },
      ],
    };

    const mTotals = getMilkTotals(entryWithExtras);
    expect(mTotals.purchaseLitres).toBe(145);
    expect(mTotals.purchaseAmount).toBe(4640);
    expect(mTotals.localSalesLitres).toBe(35);
    expect(mTotals.localSalesAmount).toBe(1575);
    expect(mTotals.unionSalesLitres).toBe(100);
    expect(mTotals.unionSalesAmount).toBe(3500);

    await saveDayEntryWithHeads(entryWithExtras, {});
    const savedDay1 = await db.dayEntries.get(day1!.id!);
    expect(savedDay1?.totalCredit).toBe(1575); // 900 base local + 675 extra local -> C01
    expect(savedDay1?.closingBalance).toBe(11575);

    const report = await getAnnualReportData(fy.id!);
    expect(report.totalMilkPurchaseLitres).toBe(145);
    expect(report.totalMilkPurchaseAmount).toBe(4640);
    expect(report.totalLocalSalesLitres).toBe(35);
    expect(report.totalLocalSalesAmount).toBe(1575);
    expect(report.totalUnionSalesLitres).toBe(100);
    expect(report.totalUnionSalesAmount).toBe(3500);
    expect(report.isReconciled).toBe(true);
  });

  // Test Case 18: Manual April 1 opening balance updates FY + Annual Summary with zero false discrepancy
  it('TC18: Manual April 1 opening balance reflects accurately in Annual Summary without discrepancy', async () => {
    // Create FY initially with 0 (like app auto-initialization)
    const fy = await createFinancialYear(2026, 0);
    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Scenario A: User enters manual opening balance on April 1 and saves Day 1 with credits & debits
    await saveDayEntryWithHeads(
      { ...day1!, openingBalance: 15000, status: 'completed' },
      { C01: { amount: 4000 }, D01: { amount: 2500 } }
    );

    const reportA = await getAnnualReportData(fy.id!);
    expect(reportA.openingBalanceOnApril1).toBe(15000);
    expect(reportA.annualTotalCredit).toBe(4000);
    expect(reportA.annualTotalDebit).toBe(2500);
    expect(reportA.closingBalanceOnMarch31).toBe(16500);
    expect(reportA.calculatedClosingBalance).toBe(16500);
    expect(reportA.isReconciled).toBe(true);

    // Scenario B: Simulate updateFinancialYearOpeningBalance & legacy out-of-sync March 31 repair
    await updateFinancialYearOpeningBalance(fy.id!, 20000);
    // Deliberately break March 31 closing in DB to simulate legacy bug before auto-repair
    const march31 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2027-03-31' }).first();
    await db.dayEntries.update(march31!.id!, { openingBalance: 0, closingBalance: 0 });

    const reportB = await getAnnualReportData(fy.id!);
    expect(reportB.openingBalanceOnApril1).toBe(20000);
    expect(reportB.closingBalanceOnMarch31).toBe(21500); // 20000 + 4000 - 2500
    expect(reportB.calculatedClosingBalance).toBe(21500);
    expect(reportB.isReconciled).toBe(true);
  });

  // Test Case 19: Society Member CRUD, uniqueness, natural sorting & society isolation
  it('TC19: Society members support unique Member No per society, editing, and natural sorting', async () => {
    const soc1 = await createSociety({ societyNameTa: 'சங்கம் A', societyNameEn: 'Society A' });
    const soc2 = await createSociety({ societyNameTa: 'சங்கம் B', societyNameEn: 'Society B' });

    const m10 = await createMember({ societyId: soc1.id!, memberNo: '10', name: 'Selvam' });
    const m2 = await createMember({
      societyId: soc1.id!,
      memberNo: '2',
      name: 'Kumar',
      bankName: 'SBI',
      bankAccountNo: '1234567890',
      ifscCode: 'sbin0001234',
    });
    await createMember({ societyId: soc1.id!, memberNo: '1', name: 'முத்துக்குமார்' });

    // Same Member No "1" is allowed in a different society
    await createMember({ societyId: soc2.id!, memberNo: '1', name: 'Other Society Member' });

    // Duplicate Member No in same society rejects (case-insensitive)
    await expect(
      createMember({ societyId: soc1.id!, memberNo: '2', name: 'Duplicate' })
    ).rejects.toThrow(/already exists/);

    expect(m2.ifscCode).toBe('SBIN0001234');

    const sorted = await getMembersForSociety(soc1.id!);
    expect(sorted.map(m => m.memberNo)).toEqual(['1', '2', '10']);

    const updated = await updateMember(m10.id!, { bankAccountNo: '99887766', bankName: 'IOB' });
    expect(updated.bankAccountNo).toBe('99887766');

    await deleteMember(m2.id!);
    const remaining = await getMembersForSociety(soc1.id!);
    expect(remaining.map(m => m.memberNo)).toEqual(['1', '10']);
  });

  // Test Case 20: Daily Member Milk Purchases aggregate into daily totals, copyPreviousDayData & Annual Report
  it('TC20: Daily member milk purchases aggregate cleanly into DayEntry totals and Annual Report', async () => {
    const soc = await createSociety({ societyNameTa: 'சங்கம்', societyNameEn: 'Test MPCS' });
    const fy = await createFinancialYear(2026, 5000, soc.id!);
    const m1 = await createMember({ societyId: soc.id!, memberNo: '101', name: 'Anand' });
    const m2 = await createMember({ societyId: soc.id!, memberNo: '102', name: 'Bala' });

    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();

    // Missing member for positive entry must reject
    await expect(
      saveDayEntryWithHeads(
        {
          ...day1!,
          memberPurchases: [{ id: 'bad', memberNo: '', memberName: '', litres: 5, amount: 180 }],
        },
        {}
      )
    ).rejects.toThrow(/select a society member/i);

    // Zero-only loaded rows get stripped; positive member rows persist and sum
    await saveDayEntryWithHeads(
      {
        ...day1!,
        memberPurchases: [
          { id: 'r1', memberId: m1.id, memberNo: m1.memberNo, memberName: m1.name, litres: 12.5, amount: 450 },
          { id: 'r2', memberId: m2.id, memberNo: m2.memberNo, memberName: m2.name, litres: 0, amount: 0 },
        ],
        localSalesLitres: 10,
        localSalesAmount: 420,
      },
      {}
    );

    const savedDay1 = await db.dayEntries.get(day1!.id!);
    expect(savedDay1?.memberPurchases?.length).toBe(1);
    const totals = getMilkTotals(savedDay1!);
    expect(totals.purchaseLitres).toBe(12.5);
    expect(totals.purchaseAmount).toBe(450);

    const copied = await copyPreviousDayData(fy.id!, '2026-04-02');
    expect(copied?.memberPurchases.length).toBe(1);
    expect(copied?.memberPurchases[0].memberNo).toBe('101');
    expect(copied?.memberPurchases[0].id).not.toBe('r1');

    const annual = await getAnnualReportData(fy.id!);
    expect(annual.totalMilkPurchaseLitres).toBe(12.5);
    expect(annual.totalMilkPurchaseAmount).toBe(450);
  });

  // Test Case 21: 7 / 10 / 15-day interval aggregation across multiple dates & bank CSV export
  it('TC21: Aggregates member milk collection over 7, 10, and 15-day intervals (including AM/PM splits & updated bank details)', async () => {
    const soc = await createSociety({ societyNameTa: 'பால் சங்கம்', societyNameEn: 'Aavin MPCS' });
    const fy = await createFinancialYear(2026, 0, soc.id!);

    const m1 = await createMember({
      societyId: soc.id!,
      memberNo: '001',
      name: 'Arjun',
      bankName: 'SBI',
      bankAccountNo: '111122223333',
      ifscCode: 'SBIN0000101',
    });
    const m2 = await createMember({ societyId: soc.id!, memberNo: '002', name: 'Meena' });

    const setDay = async (date: string, rows: any[], extraLegacyLitres = 0, extraLegacyAmt = 0) => {
      const entry = await db.dayEntries.where({ financialYearId: fy.id!, date }).first();
      await saveDayEntryWithHeads(
        {
          ...entry!,
          milkPurchaseLitres: extraLegacyLitres,
          milkPurchaseAmount: extraLegacyAmt,
          memberPurchases: rows,
        },
        {}
      );
    };

    // Day 1 (2026-04-01): m1 morning + evening; m2 once
    await setDay('2026-04-01', [
      { id: 'd1a', memberId: m1.id, memberNo: '001', memberName: 'Arjun', litres: 10, amount: 350 },
      { id: 'd1b', memberId: m1.id, memberNo: '001', memberName: 'Arjun', litres: 8.5, amount: 297.5 },
      { id: 'd1c', memberId: m2.id, memberNo: '002', memberName: 'Meena', litres: 6, amount: 210 },
    ]);
    // Day 7 (2026-04-07)
    await setDay('2026-04-07', [
      { id: 'd7a', memberId: m1.id, memberNo: '001', memberName: 'Arjun', litres: 5, amount: 175 },
    ]);
    // Day 10 (2026-04-10)
    await setDay('2026-04-10', [
      { id: 'd10a', memberId: m2.id, memberNo: '002', memberName: 'Meena', litres: 14, amount: 490 },
    ], 3, 100);
    // Day 14 (2026-04-14)
    await setDay('2026-04-14', [
      { id: 'd14a', memberId: m1.id, memberNo: '001', memberName: 'Arjun', litres: 20, amount: 700 },
    ]);
    // Cross-month Day 1 (2026-05-02) for testing 15-day cross-month interval
    await setDay('2026-05-02', [
      { id: 'm5a', memberId: m2.id, memberNo: '002', memberName: 'Meena', litres: 11, amount: 385 },
    ]);

    // Update m2's bank account later and verify report picks up latest bank details
    await updateMember(m2.id!, { bankName: 'Indian Bank', bankAccountNo: '99001122', ifscCode: 'IDIB000A001' });

    // 7-day cycle: 2026-04-01 .. 2026-04-07
    const r7 = await getMemberPurchaseReport(soc.id!, '2026-04-01', addDaysToDate('2026-04-01', 6));
    expect(r7.intervalDays).toBe(7);
    expect(r7.totalMembers).toBe(2);
    expect(r7.totalLitres).toBe(29.5); // (10+8.5+5) + 6
    expect(r7.totalAmount).toBe(1032.5);
    expect(r7.rows[0].activeDays).toBe(2);
    expect(r7.rows[0].entriesCount).toBe(3);

    // 10-day cycle: 2026-04-01 .. 2026-04-10
    const r10 = await getMemberPurchaseReport(soc.id!, '2026-04-01', addDaysToDate('2026-04-01', 9));
    expect(r10.intervalDays).toBe(10);
    expect(r10.totalLitres).toBe(43.5);
    expect(r10.totalAmount).toBe(1522.5);
    expect(r10.unassignedLitres).toBe(3);
    expect(r10.unassignedAmount).toBe(100);
    const meena10 = r10.rows.find(r => r.memberNo === '002')!;
    expect(meena10.totalLitres).toBe(20);
    expect(meena10.totalAmount).toBe(700);
    expect(meena10.bankAccountNo).toBe('99001122');

    // 15-day cycle: 2026-04-01 .. 2026-04-15
    const r15 = await getMemberPurchaseReport(soc.id!, '2026-04-01', addDaysToDate('2026-04-01', 14));
    expect(r15.intervalDays).toBe(15);
    expect(r15.totalLitres).toBe(63.5);
    expect(r15.totalAmount).toBe(2222.5);

    // Cross-month 15-day interval (2026-04-20 .. 2026-05-04)
    const crossStart = '2026-04-20';
    const crossEnd = addDaysToDate(crossStart, 14);
    expect(getInclusiveDaysCount(crossStart, crossEnd)).toBe(15);
    const rCross = await getMemberPurchaseReport(soc.id!, crossStart, crossEnd);
    expect(rCross.totalMembers).toBe(1);
    expect(rCross.totalLitres).toBe(11);
    expect(rCross.totalAmount).toBe(385);

    const csv = exportMemberReportToCsv(r10, 'en');
    expect(csv).toContain('001');
    expect(csv).toContain('Arjun');
    expect(csv).toContain('99001122');
    expect(csv).toContain('1522.50');
  });

  // Test Case 22: Backup & Restore preserves members and daily member milk collections
  it('TC22: JSON Backup and Restore preserves society members and member collection rows', async () => {
    const soc = await createSociety({ societyNameTa: 'காப்பு சங்கம்', societyNameEn: 'Backup Soc' });
    const fy = await createFinancialYear(2026, 1000, soc.id!);
    const m = await createMember({
      societyId: soc.id!,
      memberNo: '55',
      name: 'Velu',
      bankAccountNo: '555666777',
    });

    const day1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();
    await saveDayEntryWithHeads(
      {
        ...day1!,
        memberPurchases: [{ id: 'mp55', memberId: m.id, memberNo: '55', memberName: 'Velu', litres: 15, amount: 525 }],
      },
      {}
    );

    const backupJson = await createFullBackup();
    await db.members.clear();
    await db.dayEntries.clear();
    await db.financialYears.clear();

    await restoreBackup(backupJson);
    const restoredMembers = await getMembersForSociety(soc.id!);
    expect(restoredMembers.length).toBe(1);
    expect(restoredMembers[0].bankAccountNo).toBe('555666777');

    const restoredReport = await getMemberPurchaseReport(soc.id!, '2026-04-01', '2026-04-10');
    expect(restoredReport.totalLitres).toBe(15);
    expect(restoredReport.totalAmount).toBe(525);
  });

  // Test Case 23: Full audit-year per-head date & amount entries and CSV audit exports
  it('TC23: Annual summary includes chronological date & amount details for every Credit and Debit head', async () => {
    const soc = await createSociety({ societyNameTa: 'தணிக்கை சங்கம்', societyNameEn: 'Audit Soc' });
    const fy = await createFinancialYear(2026, 20000, soc.id!);

    const saveDateHeads = async (
      date: string,
      heads: Record<string, { amount: number; description?: string }>
    ) => {
      const entry = await db.dayEntries.where({ financialYearId: fy.id!, date }).first();
      await saveDayEntryWithHeads(entry!, heads);
    };

    // Enter transactions out of chronological order (March -> April -> August)
    await saveDateHeads('2027-03-15', {
      C01: { amount: 2100 },
      D05: { amount: 4500, description: 'March staff salary' },
      D29: { amount: 300, description: 'Audit stationery' },
    });
    await saveDateHeads('2026-04-05', {
      C01: { amount: 1500 },
      D01: { amount: 8000 },
      D05: { amount: 4500, description: 'April staff salary' },
      C17: { amount: 500, description: 'Old bags' },
      C17_2: { amount: 250, description: 'Scrap' },
    });
    await saveDateHeads('2026-08-20', {
      C02: { amount: 1800, description: 'Cattle feed batch 2' },
      D13: { amount: 640, description: 'EB bill August' },
    });

    const annual = await getAnnualReportData(fy.id!);

    // C01 has 2 dated entries sorted chronologically across the full audit year
    const c01 = annual.creditSummaries.find(s => s.head.code === 'C01')!;
    expect(c01.annualTotal).toBe(3600);
    expect(c01.entriesCount).toBe(2);
    expect(c01.entries.map(e => [e.date, e.amount])).toEqual([
      ['2026-04-05', 1500],
      ['2027-03-15', 2100],
    ]);

    // C17 aggregates C17 & C17_2 with exact dates, amounts & sub-codes
    const c17 = annual.creditSummaries.find(s => s.head.code === 'C17')!;
    expect(c17.annualTotal).toBe(750);
    expect(c17.entries.length).toBe(2);
    expect(c17.entries.map(e => e.headCode)).toEqual(['C17', 'C17_2']);

    // D05 has April & March salary entries sorted chronologically
    const d05 = annual.debitSummaries.find(s => s.head.code === 'D05')!;
    expect(d05.annualTotal).toBe(9000);
    expect(d05.entries.map(e => e.date)).toEqual(['2026-04-05', '2027-03-15']);

    const headCsv = exportHeadDetailToCsv(annual.financialYear.name, d05, 'en');
    expect(headCsv).toContain('2026-04-05');
    expect(headCsv).toContain('2027-03-15');
    expect(headCsv).toContain('9000.00');

    const debitCatCsv = exportCategoryHeadsDetailToCsv(
      annual.financialYear.name,
      annual.debitSummaries,
      'debit',
      'en'
    );
    expect(debitCatCsv).toContain('D01');
    expect(debitCatCsv).toContain('8000.00');
    expect(debitCatCsv).toContain('D13');
    expect(debitCatCsv).toContain('EB bill August');
    expect(debitCatCsv).toContain('17940.00'); // 8000 + 9000 + 640 + 300
  });

  // Test Case 24: Society Bank Accounts persistence, normalization, backup/restore & report reflection
  it('TC24: Society Bank Accounts (bank, branch, accountNo, IFSC) persist, normalize, and reflect in member reports', async () => {
    const soc = await createSociety({
      societyNameTa: 'வங்கி சங்கம்',
      societyNameEn: 'Bank Test MPCS',
      bankAccounts: [
        {
          id: 'b1',
          bankName: '  State Bank of India ',
          branchName: ' Pollachi Main ',
          accountNo: ' 30001234567 ',
          ifscCode: ' sbin0000891 ',
        },
        {
          id: 'b2',
          bankName: 'Coimbatore DCCB',
          branchName: 'Kinathukadavu',
          accountNo: '40009876543',
          ifscCode: 'tnsc0010500',
        },
      ],
    });

    const accounts = getSocietyBankAccounts(soc);
    expect(accounts.length).toBe(2);
    expect(accounts[0].bankName).toBe('State Bank of India');
    expect(accounts[0].branchName).toBe('Pollachi Main');
    expect(accounts[0].accountNo).toBe('30001234567');
    expect(accounts[0].ifscCode).toBe('SBIN0000891');
    expect(accounts[1].ifscCode).toBe('TNSC0010500');

    // Legacy single-field fallback works even without bankAccounts array
    const legacyAccounts = getSocietyBankAccounts({
      societyNameTa: 'Legacy',
      societyNameEn: 'Legacy',
      registrationNumber: '',
      addressTa: '',
      addressEn: '',
      secretaryName: '',
      presidentName: '',
      contactNumber: '',
      usePin: false,
      bankName: 'Indian Bank',
      bankBranch: 'Salem',
      bankAccountNo: '9988776655',
      ifscCode: 'idib000s001',
    });
    expect(legacyAccounts.length).toBe(1);
    expect(legacyAccounts[0].branchName).toBe('Salem');
    expect(legacyAccounts[0].ifscCode).toBe('IDIB000S001');

    // Sync keeps top-level primary fields aligned with bankAccounts[0]
    const synced = syncSocietyBankFields({
      ...soc,
      bankAccounts: [accounts[1]],
    });
    expect(synced.bankName).toBe('Coimbatore DCCB');
    expect(synced.bankBranch).toBe('Kinathukadavu');
    expect(synced.bankAccountNo).toBe('40009876543');
    expect(synced.ifscCode).toBe('TNSC0010500');

    // Member report includes society with bank accounts
    await createFinancialYear(2026, 0, soc.id!);
    const report = await getMemberPurchaseReport(soc.id!, '2026-04-01', '2026-04-30');
    expect(getSocietyBankAccounts(report.society).length).toBe(2);

    // Backup & restore retains society bank accounts
    const backup = await createFullBackup();
    await db.societySettings.clear();
    await restoreBackup(backup);
    const restoredSoc = await db.societySettings.get(soc.id!);
    expect(getSocietyBankAccounts(restoredSoc).length).toBe(2);
    expect(getSocietyBankAccounts(restoredSoc)[0].ifscCode).toBe('SBIN0000891');
  });

  // Test Case 25: Month-wise & periodic Member Incentive Payout calculation and CSV export
  it('TC25: Computes month-wise and custom-period member incentive payouts from poured litres & common per-litre rate', async () => {
    const aprilRange = getMonthRange('2026-04');
    expect(aprilRange).toEqual({ fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(isFullCalendarMonth(aprilRange.fromDate, aprilRange.toDate)).toBe(true);
    expect(isFullCalendarMonth('2026-04-01', '2026-04-15')).toBe(false);

    // Leap Feb 2028 in FY 2027-28
    expect(getMonthRange('2028-02')).toEqual({ fromDate: '2028-02-01', toDate: '2028-02-29' });
    const fyMonths = getFinancialYearMonths(2026, 'en');
    expect(fyMonths.length).toBe(12);
    expect(fyMonths[0].monthKey).toBe('2026-04');
    expect(fyMonths[11].monthKey).toBe('2027-03');

    const soc = await createSociety({
      societyNameTa: 'ஊக்கத்தொகை சங்கம்',
      societyNameEn: 'Incentive MPCS',
      bankName: 'IOB',
      bankBranch: 'Erode',
      bankAccountNo: '1020304050',
      ifscCode: 'IOBA0000123',
    });
    const fy = await createFinancialYear(2026, 0, soc.id!);

    const m1 = await createMember({
      societyId: soc.id!,
      memberNo: '01',
      name: 'Karthik',
      bankName: 'SBI',
      bankAccountNo: '111222333444',
      ifscCode: 'SBIN0000111',
    });
    const m2 = await createMember({
      societyId: soc.id!,
      memberNo: '02',
      name: 'Devi',
      bankName: 'Indian Bank',
      bankAccountNo: '555666777888',
      ifscCode: 'IDIB0000222',
    });

    const saveCollection = async (date: string, memberRows: any[], legacyLitres = 0, legacyAmt = 0) => {
      const entry = await db.dayEntries.where({ financialYearId: fy.id!, date }).first();
      await saveDayEntryWithHeads(
        {
          ...entry!,
          milkPurchaseLitres: legacyLitres,
          milkPurchaseAmount: legacyAmt,
          memberPurchases: memberRows,
        },
        {}
      );
    };

    await saveCollection(
      '2026-04-05',
      [
        { id: 'c1', memberId: m1.id, memberNo: '01', memberName: 'Karthik', litres: 25.5, amount: 892.5 },
        { id: 'c2', memberId: m2.id, memberNo: '02', memberName: 'Devi', litres: 14.25, amount: 498.75 },
      ],
      10,
      350
    );
    await saveCollection('2026-04-22', [
      { id: 'c3', memberId: m1.id, memberNo: '01', memberName: 'Karthik', litres: 10.25, amount: 358.75 },
    ]);
    // Outside April (May 2026) - must not leak into April monthly incentive
    await saveCollection('2026-05-03', [
      { id: 'c4', memberId: m2.id, memberNo: '02', memberName: 'Devi', litres: 50, amount: 1750 },
    ]);

    await expect(
      getMemberIncentiveReport(soc.id!, aprilRange.fromDate, aprilRange.toDate, 0)
    ).rejects.toThrow(/positive incentive/i);

    const incApril = await getMemberIncentiveReport(
      soc.id!,
      aprilRange.fromDate,
      aprilRange.toDate,
      2.5
    );

    expect(incApril.totalMembers).toBe(2);
    expect(incApril.incentivePerLitre).toBe(2.5);
    expect(incApril.totalLitres).toBe(50); // Karthik 35.75 + Devi 14.25
    expect(incApril.unassignedLitres).toBe(10); // Excluded from individual member payout

    const karthik = incApril.rows.find(r => r.memberNo === '01')!;
    const devi = incApril.rows.find(r => r.memberNo === '02')!;
    expect(karthik.totalLitres).toBe(35.75);
    expect(karthik.incentiveAmount).toBe(89.38); // 35.75 * 2.5 = 89.375 -> 89.38
    expect(devi.totalLitres).toBe(14.25);
    expect(devi.incentiveAmount).toBe(35.63); // 14.25 * 2.5 = 35.625 -> 35.63
    expect(incApril.totalIncentiveAmount).toBe(125.01); // 89.38 + 35.63 exact table sum

    // Verify CSV contains separated Bank Name, Account No, IFSC Code & Incentive columns
    const csv = exportMemberIncentiveToCsv(incApril, 'en');
    expect(csv).toContain('Bank Name');
    expect(csv).toContain('Account No');
    expect(csv).toContain('IFSC Code');
    expect(csv).toContain('111222333444');
    expect(csv).toContain('SBIN0000111');
    expect(csv).toContain('89.38');
    expect(csv).toContain('125.01');

    // Pure builder with zero rate returns zero incentives cleanly
    const baseReport = await getMemberPurchaseReport(soc.id!, aprilRange.fromDate, aprilRange.toDate);
    const zeroInc = buildMemberIncentiveReport(baseReport, 0);
    expect(zeroInc.totalIncentiveAmount).toBe(0);
  });

  // Test Case 26: Binary & UTF-8 Tamil base64 encoding + MIME normalization for Android Downloads
  it('TC26: File download helpers preserve UTF-8 Tamil + BOM, multi-chunk binary payloads, and normalize MIME types', () => {
    expect(normalizeMimeType('text/csv;charset=utf-8;', 'Member_Disbursement.csv')).toBe('text/csv');
    expect(normalizeMimeType('', 'Report.pdf')).toBe('application/pdf');
    expect(normalizeMimeType('application/json', 'Backup.json')).toBe('application/json');

    // Multi-chunk binary payload (> 16KB chunk size) round-trips identically
    const largeBytes = new Uint8Array(40000);
    for (let i = 0; i < largeBytes.length; i++) {
      largeBytes[i] = (i * 31) & 0xff;
    }
    const b64Large = uint8ArrayToBase64(largeBytes);
    const decodedBin = atob(b64Large);
    expect(decodedBin.length).toBe(largeBytes.length);
    expect(decodedBin.charCodeAt(0)).toBe(largeBytes[0]);
    expect(decodedBin.charCodeAt(39999)).toBe(largeBytes[39999]);

    // UTF-8 BOM + Tamil script round-trip
    const tamilCsv = '\uFEFFவ.எண்,பெயர்\n1,முத்துக்குமார்';
    const utf8Bytes = new TextEncoder().encode(tamilCsv);
    const b64Tamil = uint8ArrayToBase64(utf8Bytes);
    const tamilBin = atob(b64Tamil);
    const decodedBytes = new Uint8Array(tamilBin.length);
    for (let i = 0; i < tamilBin.length; i++) {
      decodedBytes[i] = tamilBin.charCodeAt(i);
    }
    expect(Array.from(decodedBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const roundTripped = new TextDecoder('utf-8', { ignoreBOM: true }).decode(decodedBytes);
    expect(roundTripped).toBe(tamilCsv);
  });

  // Test Case 27: Bank payout manual per-member deductions, validation & CSV output
  it('TC27: buildMemberDisbursementReport applies per-member deductions accurately and enforces validation', async () => {
    const soc = await createSociety({
      societyNameTa: 'பட்டுவாடா சங்கம்',
      societyNameEn: 'Disbursement MPCS',
    });
    const fy = await createFinancialYear(2026, 0, soc.id!);

    const m1 = await createMember({
      societyId: soc.id!,
      memberNo: '01',
      name: 'Selvam',
      bankName: 'SBI',
      bankAccountNo: '900100200300',
      ifscCode: 'SBIN0000333',
    });
    const m2 = await createMember({
      societyId: soc.id!,
      memberNo: '02',
      name: 'Mala',
      bankName: 'Canara Bank',
      bankAccountNo: '800100200300',
      ifscCode: 'CNRB0000444',
    });
    const m3 = await createMember({
      societyId: soc.id!,
      memberNo: '03',
      name: 'Raja',
      bankName: 'IOB',
      bankAccountNo: '700100200300',
      ifscCode: 'IOBA0000555',
    });

    const entry = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-10' }).first();
    await saveDayEntryWithHeads(
      {
        ...entry!,
        memberPurchases: [
          { id: 'd1', memberId: m1.id, memberNo: '01', memberName: 'Selvam', litres: 25, amount: 892.55 },
          { id: 'd2', memberId: m2.id, memberNo: '02', memberName: 'Mala', litres: 12, amount: 420.00 },
          { id: 'd3', memberId: m3.id, memberNo: '03', memberName: 'Raja', litres: 10, amount: 350.25 },
        ],
      },
      {}
    );

    const purchaseReport = await getMemberPurchaseReport(soc.id!, '2026-04-01', '2026-04-10');
    const rSelvam = purchaseReport.rows.find(r => r.memberNo === '01')!;
    const rMala = purchaseReport.rows.find(r => r.memberNo === '02')!;
    const rRaja = purchaseReport.rows.find(r => r.memberNo === '03')!;

    // Apply partial deduction to Selvam, exact full deduction to Mala (net = 0), none to Raja
    const disbursement = buildMemberDisbursementReport(purchaseReport, {
      [rSelvam.key]: 142.30,
      [rMala.key]: 420.00,
    });

    expect(disbursement.totalDueAmount).toBe(1662.80);
    expect(disbursement.totalDeductionAmount).toBe(562.30);
    expect(disbursement.totalNetPayableAmount).toBe(1100.50);

    const rowSelvam = disbursement.rows.find(r => r.memberNo === '01')!;
    const rowMala = disbursement.rows.find(r => r.memberNo === '02')!;
    const rowRaja = disbursement.rows.find(r => r.memberNo === '03')!;

    expect(rowSelvam.dueAmount).toBe(892.55);
    expect(rowSelvam.deductionAmount).toBe(142.30);
    expect(rowSelvam.netPayableAmount).toBe(750.25);

    expect(rowMala.dueAmount).toBe(420.00);
    expect(rowMala.deductionAmount).toBe(420.00);
    expect(rowMala.netPayableAmount).toBe(0);

    expect(rowRaja.dueAmount).toBe(350.25);
    expect(rowRaja.deductionAmount).toBe(0);
    expect(rowRaja.netPayableAmount).toBe(350.25);

    // Reject negative deduction or deduction exceeding due amount
    expect(() =>
      buildMemberDisbursementReport(purchaseReport, { [rSelvam.key]: -10 })
    ).toThrow(/invalid deduction/i);
    expect(() =>
      buildMemberDisbursementReport(purchaseReport, { [rRaja.key]: 350.26 })
    ).toThrow(/exceed/i);

    // Verify Bank CSV includes separate Due, Deduction, and Disbursement columns & net totals
    const csv = exportMemberReportToCsv(disbursement, 'en');
    expect(csv).toContain('Due Amount (INR)');
    expect(csv).toContain('Deduction (INR)');
    expect(csv).toContain('Disbursement Amount (INR)');
    expect(csv).toContain('892.55');
    expect(csv).toContain('142.30');
    expect(csv).toContain('750.25');
    expect(csv).toContain('1662.80');
    expect(csv).toContain('562.30');
    expect(csv).toContain('1100.50');
  });

  // Test Case 28: Persisted Other Credit / Other Debit dropdown descriptions across days & societies
  it('TC28: getSavedOtherHeadDescriptions collects deduplicated custom credit and debit items across all days per society', async () => {
    const socA = await createSociety({
      societyNameTa: 'சங்கம் A',
      societyNameEn: 'Society A',
    });
    const socB = await createSociety({
      societyNameTa: 'சங்கம் B',
      societyNameEn: 'Society B',
    });
    const fyA = await createFinancialYear(2026, 0, socA.id!);
    const fyB = await createFinancialYear(2026, 0, socB.id!);

    const d1 = await db.dayEntries.where({ financialYearId: fyA.id!, date: '2026-04-01' }).first();
    const d2 = await db.dayEntries.where({ financialYearId: fyA.id!, date: '2026-04-05' }).first();
    const dB = await db.dayEntries.where({ financialYearId: fyB.id!, date: '2026-04-01' }).first();

    await saveDayEntryWithHeads(d1!, {
      C17: { amount: 400, description: '  gunny   bag sales ' },
      C17_2: { amount: 150, description: 'Old Register Sale' },
      D29: { amount: 200, description: 'Audit Stationery' },
    });

    await saveDayEntryWithHeads(d2!, {
      // Newer casing should win on deduplication
      C17: { amount: 300, description: 'Gunny Bag Sales' },
      D29: { amount: 120, description: 'Office Tea Expenses' },
      D29_2: { amount: 50, description: 'audit stationery' },
    });

    await saveDayEntryWithHeads(dB!, {
      C17: { amount: 900, description: 'Society B Grant' },
      D29: { amount: 100, description: 'Society B Rent' },
    });

    const savedA = await getSavedOtherHeadDescriptions(socA.id!, fyA.id!);
    expect(savedA.credit).toEqual(['Gunny Bag Sales', 'Old Register Sale']);
    expect(savedA.debit).toEqual(['audit stationery', 'Office Tea Expenses']);

    const savedB = await getSavedOtherHeadDescriptions(socB.id!, fyB.id!);
    expect(savedB.credit).toEqual(['Society B Grant']);
    expect(savedB.debit).toEqual(['Society B Rent']);
  });

  // Test Case 29: Two-section Milk Payment PDF layout (Milk/Gross/Deduct/Net vs Bank/Net/Approval Signatures)
  it('TC29: buildMemberDisbursementPdfSections separates Milk details from Bank remittance & approval signature columns', async () => {
    const soc = await createSociety({
      societyNameTa: 'பால் பிரிவு சங்கம்',
      societyNameEn: 'Two Section MPCS',
    });
    const fy = await createFinancialYear(2026, 0, soc.id!);

    const m1 = await createMember({
      societyId: soc.id!,
      memberNo: '01',
      name: 'Aravind',
      bankName: 'SBI',
      bankAccountNo: '123456789012',
      ifscCode: 'SBIN0000100',
    });

    const d1 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-01' }).first();
    const d2 = await db.dayEntries.where({ financialYearId: fy.id!, date: '2026-04-02' }).first();

    await saveDayEntryWithHeads(
      {
        ...d1!,
        memberPurchases: [
          { id: 'p1', memberId: m1.id, memberNo: '01', memberName: 'Aravind', litres: 10, amount: 350 },
        ],
      },
      {}
    );
    await saveDayEntryWithHeads(
      {
        ...d2!,
        memberPurchases: [
          { id: 'p2', memberId: m1.id, memberNo: '01', memberName: 'Aravind', litres: 15, amount: 525 },
        ],
      },
      {}
    );

    const purchaseReport = await getMemberPurchaseReport(soc.id!, '2026-04-01', '2026-04-10');
    const rowKey = purchaseReport.rows[0].key;
    const disbReport = buildMemberDisbursementReport(purchaseReport, { [rowKey]: 75 });

    const { section1, section2 } = buildMemberDisbursementPdfSections(disbReport, 'en');

    // Section 1 headers: Milk details, Gross, Deductions, Net (no bank columns)
    const s1Labels = section1.columns.map(c => c.label);
    expect(s1Labels).toContain('Days');
    expect(s1Labels).toContain('Pours');
    expect(s1Labels).toContain('Milk Qty (L)');
    expect(s1Labels).toContain('Avg Rate');
    expect(s1Labels).toContain('Gross (₹)');
    expect(s1Labels).toContain('Deductions (₹)');
    expect(s1Labels).toContain('Net (₹)');
    expect(s1Labels.join(' ')).not.toMatch(/Bank Name|IFSC|Secretary/i);

    const s1RowHtml = section1.rows[0].cells.join(' | ');
    expect(s1RowHtml).toContain('Aravind');
    expect(s1RowHtml).toContain('10.0 L');
    expect(s1RowHtml).toContain('15.0 L');
    expect(s1RowHtml).toContain('25.0 L');
    expect(s1RowHtml).toContain('35.00');
    expect(s1RowHtml).toContain('875.00');
    expect(s1RowHtml).toContain('75.00');
    expect(s1RowHtml).toContain('800.00');
    expect(s1RowHtml).not.toContain('SBIN0000100');

    // Section 2 headers: ONLY Name, Bank Name, Ac No, IFSC, Net Amount & Approval Signature columns
    const s2Labels = section2.columns.map(c => c.label);
    expect(s2Labels).toEqual([
      'S.No',
      'Member Name',
      'Bank Name',
      'Account No',
      'IFSC Code',
      'Net Amount (₹)',
      'Secretary Sign.',
      'President / E.O. Sign.',
    ]);

    const s2RowHtml = section2.rows[0].cells.join(' | ');
    expect(s2RowHtml).toContain('Aravind');
    expect(s2RowHtml).toContain('SBI');
    expect(s2RowHtml).toContain('123456789012');
    expect(s2RowHtml).toContain('SBIN0000100');
    expect(s2RowHtml).toContain('800.00');
    // Must not show gross, deductions, or milk litres in Section 2
    expect(s2RowHtml).not.toContain('875.00');
    expect(s2RowHtml).not.toContain('75.00');
    expect(s2RowHtml).not.toContain('25.0 L');

    expect(section2.footerRow.cells[5]).toContain('800.00');
  });
});

