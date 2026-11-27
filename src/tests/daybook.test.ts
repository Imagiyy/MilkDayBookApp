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
  updateFinancialYearOpeningBalance
} from '../data/db';
import { 
  isFinancialYearLeap, 
  getDaysInFinancialYear, 
  generateDatesForFinancialYear 
} from '../utils/dateUtils';
import { Decimal, formatCurrency } from '../utils/decimal';

describe('Milk Producers Cooperative Society Day Book Tests', () => {
  beforeEach(async () => {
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
});

