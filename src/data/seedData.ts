import { db, createFinancialYear, saveDayEntryWithHeads } from './db';

export async function loadDemoFinancialYear(): Promise<number> {
  const startYear = 2026;
  const initialOpeningBalance = 15000.00;

  // Check if 2026 already exists, if so delete to re-seed cleanly
  const existing = await db.financialYears.where('startYear').equals(startYear).first();
  if (existing && existing.id) {
    await db.dayEntries.where('financialYearId').equals(existing.id).delete();
    await db.dayHeadAmounts.where('financialYearId').equals(existing.id).delete();
    await db.financialYears.delete(existing.id);
  }

  const fy = await createFinancialYear(startYear, initialOpeningBalance);
  const fyId = fy.id!;

  // Fetch all days created
  const days = await db.dayEntries.where('financialYearId').equals(fyId).sortBy('date');

  // Seed sample transactions for the first 10 days of April
  interface SampleDay {
    date: string;
    milkPurchaseLitres: number;
    milkPurchaseAmount: number;
    localSalesLitres: number;
    localSalesAmount: number;
    unionSalesLitres: number;
    unionSalesAmount: number;
    freeGiftLitres: number;
    freeGiftAmount: number;
    freeGiftRemarks?: string;
    heads: Record<string, { amount: number; description?: string }>;
    status: 'completed';
    remarks: string;
  }

  const sampleData: SampleDay[] = [
    {
      date: '2026-04-01',
      milkPurchaseLitres: 450.5,
      milkPurchaseAmount: 15767.50,
      localSalesLitres: 120.0,
      localSalesAmount: 5040.00,
      unionSalesLitres: 325.5,
      unionSalesAmount: 11718.00,
      freeGiftLitres: 5.0,
      freeGiftAmount: 175.00,
      freeGiftRemarks: 'Society staff daily allowance (2 staff)',
      heads: {
        'C01': { amount: 5040.00, description: '' }, // Auto local sale
        'C02': { amount: 3200.00, description: 'Cattle feed 4 bags sold' },
        'C07': { amount: 450.00, description: 'Mineral mixture 5 packets' },
        'D01': { amount: 14500.00, description: 'Member milk disbursement' },
        'D02': { amount: 250.00, description: 'Bleaching powder & soap' },
        'D11': { amount: 180.00, description: 'Receipt books & pens' },
      },
      status: 'completed' as const,
      remarks: 'Financial year opening day. Smooth milk collection.',
    },
    {
      date: '2026-04-02',
      milkPurchaseLitres: 462.0,
      milkPurchaseAmount: 16170.00,
      localSalesLitres: 125.0,
      localSalesAmount: 5250.00,
      unionSalesLitres: 332.0,
      unionSalesAmount: 11952.00,
      freeGiftLitres: 5.0,
      freeGiftAmount: 175.00,
      freeGiftRemarks: 'Daily staff quota',
      heads: {
        'C01': { amount: 5250.00, description: '' },
        'C03': { amount: 800.00, description: 'Ghee 2 kg local sale' },
        'D01': { amount: 6200.00, description: 'Daily milk payment' },
        'D15': { amount: 300.00, description: 'CF lorry unloading 50 bags' },
      },
      status: 'completed' as const,
      remarks: 'Regular collection. Ghee sold.',
    },
    {
      date: '2026-04-03',
      milkPurchaseLitres: 440.0,
      milkPurchaseAmount: 15400.00,
      localSalesLitres: 115.0,
      localSalesAmount: 4830.00,
      unionSalesLitres: 320.0,
      unionSalesAmount: 11520.00,
      freeGiftLitres: 5.0,
      freeGiftAmount: 175.00,
      heads: {
        'C01': { amount: 4830.00, description: '' },
        'C08': { amount: 210.00, description: 'Milk deficit recovery' },
        'C17': { amount: 350.00, description: 'Empty gunny bags sale' },
        'D01': { amount: 4500.00, description: 'Farmer disbursement' },
        'D13': { amount: 1450.00, description: 'Electricity bill for chiller' },
      },
      status: 'completed' as const,
      remarks: 'EB bill paid for chiller unit.',
    },
    {
      date: '2026-04-04',
      milkPurchaseLitres: 475.0,
      milkPurchaseAmount: 16625.00,
      localSalesLitres: 130.0,
      localSalesAmount: 5460.00,
      unionSalesLitres: 340.0,
      unionSalesAmount: 12240.00,
      freeGiftLitres: 5.0,
      freeGiftAmount: 175.00,
      heads: {
        'C01': { amount: 5460.00, description: '' },
        'C02': { amount: 4800.00, description: '6 bags cattle feed' },
        'D01': { amount: 5100.00, description: 'Milk disbursement' },
        'D28': { amount: 5000.00, description: 'Deposited to DCCB Bank' },
      },
      status: 'completed' as const,
      remarks: 'Cash deposit made to DCC Bank.',
    },
    {
      date: '2026-04-05',
      milkPurchaseLitres: 460.0,
      milkPurchaseAmount: 16100.00,
      localSalesLitres: 125.0,
      localSalesAmount: 5250.00,
      unionSalesLitres: 330.0,
      unionSalesAmount: 11880.00,
      freeGiftLitres: 5.0,
      freeGiftAmount: 175.00,
      heads: {
        'C01': { amount: 5250.00, description: '' },
        'D01': { amount: 4800.00, description: 'Milk payment' },
        'D05': { amount: 4500.00, description: 'Tester & helper monthly advance' },
        'D29': { amount: 200.00, description: 'Sample testing bottles purchase' },
      },
      status: 'completed' as const,
      remarks: 'Testing bottle replenishment.',
    },
  ];

  for (const item of sampleData) {
    const dayEntry = await db.dayEntries.where({ financialYearId: fyId, date: item.date }).first();
    if (dayEntry) {
      const entryToSave = {
        ...dayEntry,
        milkPurchaseLitres: item.milkPurchaseLitres,
        milkPurchaseAmount: item.milkPurchaseAmount,
        localSalesLitres: item.localSalesLitres,
        localSalesAmount: item.localSalesAmount,
        unionSalesLitres: item.unionSalesLitres,
        unionSalesAmount: item.unionSalesAmount,
        freeGiftLitres: item.freeGiftLitres,
        freeGiftAmount: item.freeGiftAmount,
        freeGiftRemarks: item.freeGiftRemarks,
        status: item.status,
        remarks: item.remarks,
      };

      await saveDayEntryWithHeads(entryToSave, item.heads);
    }
  }

  return fyId;
}
