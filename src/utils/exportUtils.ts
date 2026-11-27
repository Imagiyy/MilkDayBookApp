import { db, getMilkTotals } from '../data/db';
import { FinancialYear, DayEntry, DayHeadAmount, SocietySettings } from '../types';
import { ALL_HEADS, getHeadByCode } from '../data/accountHeads';

export interface BackupData {
  version: string;
  exportDate: string;
  societySettings: SocietySettings[];
  financialYears: FinancialYear[];
  dayEntries: DayEntry[];
  dayHeadAmounts: DayHeadAmount[];
}

/**
 * Generate complete JSON backup of the entire local database
 */
export async function createFullBackup(): Promise<string> {
  const financialYears = await db.financialYears.toArray();
  const dayEntries = await db.dayEntries.toArray();
  const dayHeadAmounts = await db.dayHeadAmounts.toArray();
  const societySettings = await db.societySettings.toArray();

  const backup: BackupData = {
    version: '1.0.0',
    exportDate: new Date().toISOString(),
    societySettings,
    financialYears,
    dayEntries,
    dayHeadAmounts,
  };

  return JSON.stringify(backup, null, 2);
}

/**
 * Download a string content as a file on client side
 */
export function downloadFile(content: string, fileName: string, contentType: string) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Restore data from JSON backup
 */
export async function restoreBackup(jsonString: string): Promise<{ success: boolean; count: number }> {
  const data: BackupData = JSON.parse(jsonString);

  if (!data.financialYears || !Array.isArray(data.financialYears)) {
    throw new Error('Invalid backup file format: Missing financial years data.');
  }

  return await db.transaction('rw', [db.financialYears, db.dayEntries, db.dayHeadAmounts, db.societySettings], async () => {
    // Clear existing
    await db.dayHeadAmounts.clear();
    await db.dayEntries.clear();
    await db.financialYears.clear();

    if (data.societySettings && data.societySettings.length > 0) {
      await db.societySettings.clear();
      await db.societySettings.bulkAdd(data.societySettings);
    }

    await db.financialYears.bulkAdd(data.financialYears);
    await db.dayEntries.bulkAdd(data.dayEntries);
    await db.dayHeadAmounts.bulkAdd(data.dayHeadAmounts);

    return {
      success: true,
      count: data.financialYears.length,
    };
  });
}

/**
 * Export Day Book of a Financial Year to CSV
 */
export async function exportYearToCsv(financialYearId: number, lang: 'ta' | 'en' = 'en'): Promise<string> {
  const fy = await db.financialYears.get(financialYearId);
  if (!fy) throw new Error('Financial Year not found');

  const days = await db.dayEntries
    .where('financialYearId')
    .equals(financialYearId)
    .sortBy('date');

  const allHeadRecs = await db.dayHeadAmounts
    .where('financialYearId')
    .equals(financialYearId)
    .toArray();

  // Head codes list
  const headCodes = ALL_HEADS.map(h => h.code);

  // CSV Headers
  const baseHeaders = [
    lang === 'ta' ? 'நாள் எண்' : 'Day No',
    lang === 'ta' ? 'தேதி' : 'Date',
    lang === 'ta' ? 'நிலை' : 'Status',
    lang === 'ta' ? 'தொடக்க இருப்பு' : 'Opening Balance',
    lang === 'ta' ? 'கொள்முதல் லிட்டர்' : 'Purchase Litres',
    lang === 'ta' ? 'கொள்முதல் தொகை' : 'Purchase Amount',
    lang === 'ta' ? 'உள்ளூர் விற்பனை லிட்டர்' : 'Local Sales Litres',
    lang === 'ta' ? 'உள்ளூர் விற்பனை தொகை' : 'Local Sales Amount',
    lang === 'ta' ? 'ஒன்றிய விற்பனை லிட்டர்' : 'Union Sales Litres',
    lang === 'ta' ? 'ஒன்றிய விற்பனை தொகை' : 'Union Sales Amount',
    lang === 'ta' ? 'இலவச பால் லிட்டர்' : 'Free Gift Litres',
    lang === 'ta' ? 'மொத்த வரவு' : 'Total Credit',
    lang === 'ta' ? 'மொத்த செலவு' : 'Total Debit',
    lang === 'ta' ? 'இறுதி இருப்பு' : 'Closing Balance',
  ];

  const headHeaders = ALL_HEADS.map(h => `${h.code} - ${lang === 'ta' ? h.nameTa : h.nameEn}`);
  const csvHeaders = [...baseHeaders, ...headHeaders, lang === 'ta' ? 'குறிப்புகள்' : 'Remarks'];

  const rows: string[][] = [];
  rows.push(csvHeaders);

  for (const day of days) {
    const dayHeads = allHeadRecs.filter(r => r.date === day.date);
    const headAmountsMap: Record<string, number> = {};
    for (const h of dayHeads) {
      headAmountsMap[h.headCode] = h.amount;
    }

    const mTotals = getMilkTotals(day);
    const row = [
      String(day.dayNumber),
      day.date,
      day.status,
      day.openingBalance.toFixed(2),
      mTotals.purchaseLitres.toFixed(2),
      mTotals.purchaseAmount.toFixed(2),
      mTotals.localSalesLitres.toFixed(2),
      mTotals.localSalesAmount.toFixed(2),
      mTotals.unionSalesLitres.toFixed(2),
      mTotals.unionSalesAmount.toFixed(2),
      day.freeGiftLitres.toFixed(2),
      day.totalCredit.toFixed(2),
      day.totalDebit.toFixed(2),
      day.closingBalance.toFixed(2),
      ...headCodes.map(code => {
        if (code === 'C17') {
          const sum = dayHeads
            .filter(r => r.headCode === 'C17' || r.headCode.startsWith('C17_'))
            .reduce((a, b) => a + b.amount, 0);
          return sum.toFixed(2);
        }
        if (code === 'D29') {
          const sum = dayHeads
            .filter(r => r.headCode === 'D29' || r.headCode.startsWith('D29_'))
            .reduce((a, b) => a + b.amount, 0);
          return sum.toFixed(2);
        }
        return (headAmountsMap[code] || 0).toFixed(2);
      }),
      `"${(day.remarks || '').replace(/"/g, '""')}"`,
    ];
    rows.push(row);
  }

  // Add BOM for UTF-8 Excel support (crucial for Tamil script in Excel)
  const csvContent = '\uFEFF' + rows.map(r => r.join(',')).join('\n');
  return csvContent;
}

