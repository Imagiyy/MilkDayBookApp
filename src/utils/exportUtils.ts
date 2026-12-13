import { db, getMilkTotals, buildMemberDisbursementReport } from '../data/db';
import {
  FinancialYear,
  DayEntry,
  DayHeadAmount,
  SocietySettings,
  Member,
  MemberPurchaseReport,
  MemberDisbursementReport,
  MemberIncentiveReport,
  HeadSummary,
} from '../types';
import { ALL_HEADS } from '../data/accountHeads';
import { saveTextToDownloads, DownloadResult } from './fileDownload';

export interface BackupData {
  version: string;
  exportDate: string;
  societySettings: SocietySettings[];
  members?: Member[];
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
  const members = await db.members.toArray();

  const backup: BackupData = {
    version: '1.1.1',
    exportDate: new Date().toISOString(),
    societySettings,
    members,
    financialYears,
    dayEntries,
    dayHeadAmounts,
  };

  return JSON.stringify(backup, null, 2);
}

/**
 * Download a string content as a file (directly into Android Downloads on Android, or via browser/Electron download).
 */
export async function downloadFile(
  content: string,
  fileName: string,
  contentType: string
): Promise<DownloadResult> {
  return await saveTextToDownloads(content, fileName, contentType);
}

/**
 * Restore data from JSON backup
 */
export async function restoreBackup(jsonString: string): Promise<{ success: boolean; count: number }> {
  const data: BackupData = JSON.parse(jsonString);

  if (!data.financialYears || !Array.isArray(data.financialYears)) {
    throw new Error('Invalid backup file format: Missing financial years data.');
  }

  return await db.transaction(
    'rw',
    [db.financialYears, db.dayEntries, db.dayHeadAmounts, db.societySettings, db.members],
    async () => {
      // Clear existing
      await db.dayHeadAmounts.clear();
      await db.dayEntries.clear();
      await db.financialYears.clear();
      await db.members.clear();

      if (data.societySettings && data.societySettings.length > 0) {
        await db.societySettings.clear();
        await db.societySettings.bulkAdd(data.societySettings);
      }

      if (data.members && data.members.length > 0) {
        await db.members.bulkAdd(data.members);
      }

      await db.financialYears.bulkAdd(data.financialYears);
      await db.dayEntries.bulkAdd(data.dayEntries);
      await db.dayHeadAmounts.bulkAdd(data.dayHeadAmounts);

      return {
        success: true,
        count: data.financialYears.length,
      };
    }
  );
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

function escapeCsvCell(val: string): string {
  return `"${String(val || '').replace(/"/g, '""')}"`;
}

/**
 * Export 7/10/15-day Member Purchase & Bank Disbursement report (with deductions) to UTF-8 BOM CSV
 */
export function exportMemberReportToCsv(
  report: MemberPurchaseReport | MemberDisbursementReport,
  lang: 'ta' | 'en' = 'en'
): string {
  const disb =
    'totalNetPayableAmount' in report
      ? report
      : buildMemberDisbursementReport(report, {});

  const headers = [
    lang === 'ta' ? 'வ.எண்' : 'S.No',
    lang === 'ta' ? 'உறுப்பினர் எண்' : 'Member No',
    lang === 'ta' ? 'உறுப்பினர் பெயர்' : 'Member Name',
    lang === 'ta' ? 'வங்கி பெயர்' : 'Bank Name',
    lang === 'ta' ? 'வங்கி கணக்கு எண்' : 'Account No',
    'IFSC Code',
    lang === 'ta' ? 'தொலைபேசி' : 'Phone',
    lang === 'ta' ? 'நாட்கள்' : 'Collection Days',
    lang === 'ta' ? 'பதிவுகள்' : 'Entries',
    lang === 'ta' ? 'மொத்த பால் (லி.)' : 'Total Quantity (Litres)',
    lang === 'ta' ? 'மொத்த தொகை (ரூ.)' : 'Due Amount (INR)',
    lang === 'ta' ? 'பிடித்தம் (ரூ.)' : 'Deduction (INR)',
    lang === 'ta' ? 'பட்டுவாடா தொகை (ரூ.)' : 'Disbursement Amount (INR)',
  ];

  const rows: string[][] = [headers];
  disb.rows.forEach((r, idx) => {
    rows.push([
      String(idx + 1),
      escapeCsvCell(r.memberNo),
      escapeCsvCell(r.memberName),
      escapeCsvCell(r.bankName || ''),
      escapeCsvCell(r.bankAccountNo || ''),
      escapeCsvCell(r.ifscCode || ''),
      escapeCsvCell(r.phone || ''),
      String(r.activeDays),
      String(r.entriesCount),
      r.totalLitres.toFixed(2),
      r.dueAmount.toFixed(2),
      r.deductionAmount.toFixed(2),
      r.netPayableAmount.toFixed(2),
    ]);
  });

  rows.push([
    '',
    '',
    escapeCsvCell(lang === 'ta' ? 'மொத்தம் (Total)' : 'Total'),
    '',
    '',
    '',
    '',
    '',
    String(disb.totalEntries),
    disb.totalLitres.toFixed(2),
    disb.totalDueAmount.toFixed(2),
    disb.totalDeductionAmount.toFixed(2),
    disb.totalNetPayableAmount.toFixed(2),
  ]);

  return '\uFEFF' + rows.map(r => r.join(',')).join('\n');
}

/**
 * Export Periodic / Monthly Member Milk Incentive Payout report to UTF-8 BOM CSV
 */
export function exportMemberIncentiveToCsv(
  report: MemberIncentiveReport,
  lang: 'ta' | 'en' = 'en'
): string {
  const headers = [
    lang === 'ta' ? 'வ.எண்' : 'S.No',
    lang === 'ta' ? 'உறுப்பினர் எண்' : 'Member No',
    lang === 'ta' ? 'உறுப்பினர் பெயர்' : 'Member Name',
    lang === 'ta' ? 'வங்கி பெயர்' : 'Bank Name',
    lang === 'ta' ? 'வங்கி கணக்கு எண்' : 'Account No',
    'IFSC Code',
    lang === 'ta' ? 'நாட்கள்' : 'Collection Days',
    lang === 'ta' ? 'மொத்த பால் (லி.)' : 'Poured Litres',
    lang === 'ta' ? 'லிட்டர் ஊக்கத்தொகை (ரூ.)' : 'Rate / Litre (INR)',
    lang === 'ta' ? 'ஊக்கத்தொகை (ரூ.)' : 'Incentive Amount (INR)',
  ];

  const rows: string[][] = [headers];
  report.rows.forEach((r, idx) => {
    rows.push([
      String(idx + 1),
      escapeCsvCell(r.memberNo),
      escapeCsvCell(r.memberName),
      escapeCsvCell(r.bankName || ''),
      escapeCsvCell(r.bankAccountNo || ''),
      escapeCsvCell(r.ifscCode || ''),
      String(r.activeDays),
      r.totalLitres.toFixed(2),
      r.incentivePerLitre.toFixed(2),
      r.incentiveAmount.toFixed(2),
    ]);
  });

  rows.push([
    '',
    '',
    escapeCsvCell(lang === 'ta' ? 'மொத்த ஊக்கத்தொகை (Total)' : 'Total Incentive Payable'),
    '',
    '',
    '',
    '',
    report.totalLitres.toFixed(2),
    report.incentivePerLitre.toFixed(2),
    report.totalIncentiveAmount.toFixed(2),
  ]);

  return '\uFEFF' + rows.map(r => r.join(',')).join('\n');
}

/**
 * Export full audit-year chronological date & amount entries for a single Credit/Debit head to CSV.
 */
export function exportHeadDetailToCsv(
  fyName: string,
  summary: HeadSummary,
  lang: 'ta' | 'en' = 'en'
): string {
  const headTitle = `${summary.head.code} - ${lang === 'ta' ? summary.head.nameTa : summary.head.nameEn}`;
  const headers = [
    lang === 'ta' ? 'வ.எண்' : 'S.No',
    lang === 'ta' ? 'நிதியாண்டு' : 'Financial Year',
    lang === 'ta' ? 'குறியீடு' : 'Code',
    lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head',
    lang === 'ta' ? 'தேதி' : 'Date',
    lang === 'ta' ? 'விவரம் / விளக்கம்' : 'Description / Narration',
    lang === 'ta' ? 'தொகை (ரூ.)' : 'Amount (INR)',
  ];

  const rows: string[][] = [headers];
  summary.entries.forEach((entry, idx) => {
    rows.push([
      String(idx + 1),
      escapeCsvCell(fyName),
      escapeCsvCell(entry.headCode),
      escapeCsvCell(headTitle),
      escapeCsvCell(entry.date),
      escapeCsvCell(entry.description || ''),
      entry.amount.toFixed(2),
    ]);
  });

  rows.push([
    '',
    escapeCsvCell(fyName),
    escapeCsvCell(summary.head.code),
    escapeCsvCell(lang === 'ta' ? 'ஆண்டு மொத்தம்' : 'Annual Total'),
    '',
    escapeCsvCell(`${summary.entriesCount} ${lang === 'ta' ? 'பதிவுகள்' : 'entries'}`),
    summary.annualTotal.toFixed(2),
  ]);

  return '\uFEFF' + rows.map(r => r.join(',')).join('\n');
}

/**
 * Export full audit-year dated ledger entries across all heads in Credit or Debit category to CSV.
 */
export function exportCategoryHeadsDetailToCsv(
  fyName: string,
  summaries: HeadSummary[],
  category: 'credit' | 'debit',
  lang: 'ta' | 'en' = 'en'
): string {
  const headers = [
    lang === 'ta' ? 'வ.எண்' : 'S.No',
    lang === 'ta' ? 'நிதியாண்டு' : 'Financial Year',
    lang === 'ta' ? 'வகை' : 'Category',
    lang === 'ta' ? 'குறியீடு' : 'Head Code',
    lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head',
    lang === 'ta' ? 'தேதி' : 'Date',
    lang === 'ta' ? 'விவரம் / விளக்கம்' : 'Description / Narration',
    lang === 'ta' ? 'தொகை (ரூ.)' : 'Amount (INR)',
  ];

  const rows: string[][] = [headers];
  let sno = 1;
  let grandTotal = 0;

  for (const summary of summaries) {
    if (summary.entries.length === 0) continue;
    const headName = lang === 'ta' ? summary.head.nameTa : summary.head.nameEn;
    for (const entry of summary.entries) {
      rows.push([
        String(sno++),
        escapeCsvCell(fyName),
        escapeCsvCell(category === 'credit' ? 'Credit' : 'Debit'),
        escapeCsvCell(entry.headCode),
        escapeCsvCell(headName),
        escapeCsvCell(entry.date),
        escapeCsvCell(entry.description || ''),
        entry.amount.toFixed(2),
      ]);
      grandTotal += entry.amount;
    }
    rows.push([
      '',
      escapeCsvCell(fyName),
      escapeCsvCell(category === 'credit' ? 'Credit' : 'Debit'),
      escapeCsvCell(summary.head.code),
      escapeCsvCell(`${headName} — ${lang === 'ta' ? 'உப மொத்தம்' : 'Subtotal'}`),
      '',
      escapeCsvCell(`${summary.entriesCount} ${lang === 'ta' ? 'பதிவுகள்' : 'entries'}`),
      summary.annualTotal.toFixed(2),
    ]);
  }

  rows.push([
    '',
    escapeCsvCell(fyName),
    escapeCsvCell(category === 'credit' ? 'Credit' : 'Debit'),
    '',
    escapeCsvCell(
      category === 'credit'
        ? lang === 'ta'
          ? 'மொத்த வரவு'
          : 'Total Credit'
        : lang === 'ta'
        ? 'மொத்த செலவு'
        : 'Total Debit'
    ),
    '',
    '',
    grandTotal.toFixed(2),
  ]);

  return '\uFEFF' + rows.map(r => r.join(',')).join('\n');
}

