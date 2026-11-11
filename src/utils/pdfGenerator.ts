import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AnnualReportData, DayEntry, SocietySettings } from '../types';
import { formatCurrency, formatLitres } from './decimal';
import { formatDateDisplay } from './dateUtils';

/**
 * Generate PDF for Daily Day Book
 */
export function generateDailyDayBookPdf(
  entry: DayEntry,
  headAmounts: Record<string, { amount: number; description?: string }>,
  society: SocietySettings,
  creditHeadsList: { code: string; nameEn: string; nameTa: string }[],
  debitHeadsList: { code: string; nameEn: string; nameTa: string }[],
  lang: 'ta' | 'en' = 'en'
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Header
  doc.setFontSize(14);
  doc.setTextColor(21, 128, 61); // emerald green
  const title = lang === 'ta' ? society.societyNameTa || society.societyNameEn : society.societyNameEn;
  doc.text(title, 105, 15, { align: 'center' });

  doc.setFontSize(10);
  doc.setTextColor(70, 70, 70);
  const sub = `Reg No: ${society.registrationNumber || 'N/A'} | ${society.addressEn || ''}`;
  doc.text(sub, 105, 21, { align: 'center' });

  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  const sheetTitle = lang === 'ta' 
    ? `தினசரி குறிப்பேடு (DAY BOOK) - ${entry.date}` 
    : `DAILY DAY BOOK - ${entry.date}`;
  doc.text(sheetTitle, 105, 29, { align: 'center' });

  // Opening Balance Box
  autoTable(doc, {
    startY: 33,
    theme: 'grid',
    head: [[
      lang === 'ta' ? 'தொடக்க இருப்பு (Opening Balance)' : 'Opening Balance',
      lang === 'ta' ? 'இறுதி இருப்பு (Closing Balance)' : 'Closing Balance',
      lang === 'ta' ? 'நிலை (Status)' : 'Status',
    ]],
    body: [[
      formatCurrency(entry.openingBalance),
      formatCurrency(entry.closingBalance),
      entry.status.toUpperCase(),
    ]],
    headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' },
    styles: { halign: 'center', fontSize: 10 },
  });

  // Milk Transaction Table
  const milkStartY = (doc as any).lastAutoTable.finalY + 4;
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text(lang === 'ta' ? 'பால் கொடுக்கல் வாங்கல் விவரம் (Milk Summary)' : 'Milk Transactions', 14, milkStartY + 4);

  autoTable(doc, {
    startY: milkStartY + 6,
    theme: 'grid',
    head: [[
      lang === 'ta' ? 'பிரிவு (Particulars)' : 'Particulars',
      lang === 'ta' ? 'அளவு (Litres)' : 'Litres',
      lang === 'ta' ? 'தொகை (Amount)' : 'Amount',
    ]],
    body: [
      [
        lang === 'ta' ? 'பால் கொள்முதல் (Purchase)' : 'Milk Purchase',
        formatLitres(entry.milkPurchaseLitres),
        formatCurrency(entry.milkPurchaseAmount),
      ],
      [
        lang === 'ta' ? 'உள்ளூர் விற்பனை (Local Sales)' : 'Local Sales',
        formatLitres(entry.localSalesLitres),
        formatCurrency(entry.localSalesAmount),
      ],
      [
        lang === 'ta' ? 'ஒன்றிய விற்பனை (Union Sales)' : 'Union Sales',
        formatLitres(entry.unionSalesLitres),
        formatCurrency(entry.unionSalesAmount),
      ],
      [
        lang === 'ta' ? 'இலவச பால் பரிசு (Staff Free Gift)' : 'Employee Free Gift',
        formatLitres(entry.freeGiftLitres),
        formatCurrency(entry.freeGiftAmount),
      ],
    ],
    headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255] },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 100 }, 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // Credit & Debit Heads Side-by-Side or Sequential
  const headsStartY = (doc as any).lastAutoTable.finalY + 5;

  const creditRows = [
    ...creditHeadsList
      .filter(h => h.code !== 'C17' && (headAmounts[h.code]?.amount || 0) > 0)
      .map(h => [
        h.code,
        lang === 'ta' ? h.nameTa : h.nameEn,
        headAmounts[h.code]?.description || '',
        formatCurrency(headAmounts[h.code]?.amount || 0),
      ]),
    ...Object.entries(headAmounts)
      .filter(([code, val]) => (code === 'C17' || code.startsWith('C17_')) && (val.amount || 0) > 0)
      .map(([code, val], idx) => [
        idx === 0 ? 'C17' : `C17.${idx + 1}`,
        val.description || (lang === 'ta' ? 'இதர வரவு' : 'Others-1'),
        val.description || '',
        formatCurrency(val.amount || 0),
      ]),
  ];

  const debitRows = [
    ...debitHeadsList
      .filter(h => h.code !== 'D29' && (headAmounts[h.code]?.amount || 0) > 0)
      .map(h => [
        h.code,
        lang === 'ta' ? h.nameTa : h.nameEn,
        headAmounts[h.code]?.description || '',
        formatCurrency(headAmounts[h.code]?.amount || 0),
      ]),
    ...Object.entries(headAmounts)
      .filter(([code, val]) => (code === 'D29' || code.startsWith('D29_')) && (val.amount || 0) > 0)
      .map(([code, val], idx) => [
        idx === 0 ? 'D29' : `D29.${idx + 1}`,
        val.description || (lang === 'ta' ? 'இதர செலவுகள்' : 'Others'),
        val.description || '',
        formatCurrency(val.amount || 0),
      ]),
  ];

  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text(lang === 'ta' ? 'வரவு இனங்கள் (Credit Receipts)' : 'Credit Receipts', 14, headsStartY + 4);

  autoTable(doc, {
    startY: headsStartY + 6,
    theme: 'grid',
    head: [[
      'Code',
      lang === 'ta' ? 'வரவு தலைப்பு' : 'Credit Head',
      lang === 'ta' ? 'விளக்கம்' : 'Description',
      lang === 'ta' ? 'தொகை' : 'Amount',
    ]],
    body: creditRows.length > 0 ? creditRows : [['-', 'No transactions', '', '₹ 0.00']],
    foot: [[
      '',
      lang === 'ta' ? 'மொத்த வரவு (Total Credit)' : 'Total Credit',
      '',
      formatCurrency(entry.totalCredit),
    ]],
    headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    footStyles: { fillColor: [240, 253, 244], textColor: [21, 128, 61], fontStyle: 'bold' },
    styles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 15 }, 1: { cellWidth: 60 }, 3: { halign: 'right' } },
  });

  const debitsStartY = (doc as any).lastAutoTable.finalY + 5;
  doc.setFontSize(11);
  doc.setTextColor(185, 28, 28);
  doc.text(lang === 'ta' ? 'செலவு இனங்கள் (Debit Payments)' : 'Debit Payments', 14, debitsStartY + 4);

  autoTable(doc, {
    startY: debitsStartY + 6,
    theme: 'grid',
    head: [[
      'Code',
      lang === 'ta' ? 'செலவு தலைப்பு' : 'Debit Head',
      lang === 'ta' ? 'விளக்கம்' : 'Description',
      lang === 'ta' ? 'தொகை' : 'Amount',
    ]],
    body: debitRows.length > 0 ? debitRows : [['-', 'No transactions', '', '₹ 0.00']],
    foot: [[
      '',
      lang === 'ta' ? 'மொத்த செலவு (Total Debit)' : 'Total Debit',
      '',
      formatCurrency(entry.totalDebit),
    ]],
    headStyles: { fillColor: [239, 68, 68], textColor: [255, 255, 255] },
    footStyles: { fillColor: [254, 242, 242], textColor: [185, 28, 28], fontStyle: 'bold' },
    styles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 15 }, 1: { cellWidth: 60 }, 3: { halign: 'right' } },
  });

  // Signatures at bottom
  const sigY = (doc as any).lastAutoTable.finalY + 18;
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text(lang === 'ta' ? 'எழுதியவர் / கிளர்க்' : 'Prepared By', 20, sigY);
  doc.text(lang === 'ta' ? 'செயலாளர்' : 'Secretary', 105, sigY, { align: 'center' });
  doc.text(lang === 'ta' ? 'தலைவர்' : 'President', 180, sigY, { align: 'right' });

  doc.save(`DayBook_${entry.date}.pdf`);
}

/**
 * Generate PDF for Annual Report
 */
export function generateAnnualReportPdf(
  report: AnnualReportData,
  society: SocietySettings,
  lang: 'ta' | 'en' = 'en'
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Title
  doc.setFontSize(16);
  doc.setTextColor(21, 128, 61);
  const socName = lang === 'ta' ? society.societyNameTa || society.societyNameEn : society.societyNameEn;
  doc.text(socName, 105, 14, { align: 'center' });

  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.text(`Reg No: ${society.registrationNumber} | Address: ${society.addressEn}`, 105, 20, { align: 'center' });

  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  const heading = lang === 'ta'
    ? `ஆண்டு நாள் குறிப்பேடு அறிக்கை (ANNUAL DAY BOOK REPORT) : ${report.financialYear.name}`
    : `ANNUAL DAY BOOK STATEMENT : ${report.financialYear.name}`;
  doc.text(heading, 105, 28, { align: 'center' });

  // FY Summary Table
  autoTable(doc, {
    startY: 32,
    theme: 'grid',
    head: [[
      lang === 'ta' ? 'விவரம் (Description)' : 'Item',
      lang === 'ta' ? 'மதிப்பு / தொகை (Value)' : 'Value',
    ]],
    body: [
      [
        lang === 'ta' ? 'நிதியாண்டு கால அளவு' : 'Financial Year Period',
        `${report.financialYear.startDate} to ${report.financialYear.endDate} (${report.totalDays} Days)`,
      ],
      [
        lang === 'ta' ? 'ஏப்ரல் 1 தொடக்க இருப்பு' : 'Opening Balance (1 April)',
        formatCurrency(report.openingBalanceOnApril1),
      ],
      [
        lang === 'ta' ? 'ஆண்டு மொத்த வரவு (+)' : 'Annual Total Credit (+)',
        formatCurrency(report.annualTotalCredit),
      ],
      [
        lang === 'ta' ? 'ஆண்டு மொத்த செலவு (-)' : 'Annual Total Debit (-)',
        formatCurrency(report.annualTotalDebit),
      ],
      [
        lang === 'ta' ? 'மார்ச் 31 இறுதி இருப்பு' : 'Closing Balance (31 March)',
        formatCurrency(report.closingBalanceOnMarch31),
      ],
      [
        lang === 'ta' ? 'இருப்பு சமரசம் நிலை' : 'Reconciliation Status',
        report.isReconciled ? 'BALANCED & RECONCILED' : `MISMATCH (${formatCurrency(report.reconciliationDifference)})`,
      ],
    ],
    headStyles: { fillColor: [21, 128, 61], textColor: [255, 255, 255] },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 100, fontStyle: 'bold' }, 1: { halign: 'right' } },
  });

  // Annual Milk Transaction Summary
  const milkStartY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text(lang === 'ta' ? 'ஆண்டு பால் கொடுக்கல் வாங்கல் சுருக்கம்' : 'Annual Milk Summary', 14, milkStartY + 2);

  autoTable(doc, {
    startY: milkStartY + 4,
    theme: 'grid',
    head: [[
      lang === 'ta' ? 'பிரிவு' : 'Particulars',
      lang === 'ta' ? 'மொத்த அளவு (Litres)' : 'Total Litres',
      lang === 'ta' ? 'மொத்த மதிப்பு (Amount)' : 'Total Amount',
    ]],
    body: [
      [
        lang === 'ta' ? 'பால் கொள்முதல்' : 'Milk Purchase',
        formatLitres(report.totalMilkPurchaseLitres),
        formatCurrency(report.totalMilkPurchaseAmount),
      ],
      [
        lang === 'ta' ? 'உள்ளூர் பால் விற்பனை' : 'Local Sales',
        formatLitres(report.totalLocalSalesLitres),
        formatCurrency(report.totalLocalSalesAmount),
      ],
      [
        lang === 'ta' ? 'ஒன்றிய விற்பனை (ஆவின்)' : 'Union Sales',
        formatLitres(report.totalUnionSalesLitres),
        formatCurrency(report.totalUnionSalesAmount),
      ],
      [
        lang === 'ta' ? 'பணியாளர் இலவச பால்' : 'Employee Free Gift',
        formatLitres(report.totalFreeGiftLitres),
        formatCurrency(report.totalFreeGiftAmount),
      ],
    ],
    headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    styles: { fontSize: 8 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  });

  // Credit Heads Table
  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(21, 128, 61);
  doc.text(lang === 'ta' ? 'ஆண்டு வரவு இனங்கள் முழு விவரம் (Credit Heads Summary)' : 'Annual Credit Heads Summary', 14, 15);

  const creditRows = report.creditSummaries.map(s => [
    s.head.code,
    lang === 'ta' ? s.head.nameTa : s.head.nameEn,
    String(s.entriesCount),
    formatCurrency(s.annualTotal),
  ]);

  autoTable(doc, {
    startY: 18,
    theme: 'grid',
    head: [[
      'Code',
      lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head',
      lang === 'ta' ? 'நாட்கள்' : 'Days Active',
      lang === 'ta' ? 'ஆண்டு மொத்த தொகை' : 'Annual Total Amount',
    ]],
    body: creditRows,
    foot: [[
      '',
      lang === 'ta' ? 'மொத்த வரவு' : 'Total Credit',
      '',
      formatCurrency(report.annualTotalCredit),
    ]],
    headStyles: { fillColor: [22, 163, 74], textColor: [255, 255, 255] },
    footStyles: { fillColor: [240, 253, 244], textColor: [21, 128, 61], fontStyle: 'bold' },
    styles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 15 }, 2: { halign: 'center' }, 3: { halign: 'right' } },
  });

  // Debit Heads Table
  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(185, 28, 28);
  doc.text(lang === 'ta' ? 'ஆண்டு செலவு இனங்கள் முழு விவரம் (Debit Heads Summary)' : 'Annual Debit Heads Summary', 14, 15);

  const debitRows = report.debitSummaries.map(s => [
    s.head.code,
    lang === 'ta' ? s.head.nameTa : s.head.nameEn,
    String(s.entriesCount),
    formatCurrency(s.annualTotal),
  ]);

  autoTable(doc, {
    startY: 18,
    theme: 'grid',
    head: [[
      'Code',
      lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head',
      lang === 'ta' ? 'நாட்கள்' : 'Days Active',
      lang === 'ta' ? 'ஆண்டு மொத்த தொகை' : 'Annual Total Amount',
    ]],
    body: debitRows,
    foot: [[
      '',
      lang === 'ta' ? 'மொத்த செலவு' : 'Total Debit',
      '',
      formatCurrency(report.annualTotalDebit),
    ]],
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
    footStyles: { fillColor: [254, 242, 242], textColor: [185, 28, 28], fontStyle: 'bold' },
    styles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 15 }, 2: { halign: 'center' }, 3: { halign: 'right' } },
  });

  // Signatures on last page
  const sigY = (doc as any).lastAutoTable.finalY + 20;
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text(lang === 'ta' ? 'கிளார்க் / கணக்காளர்' : 'Accountant', 20, sigY);
  doc.text(lang === 'ta' ? 'செயலாளர்' : 'Secretary', 105, sigY, { align: 'center' });
  doc.text(lang === 'ta' ? 'தலைவர்' : 'President', 180, sigY, { align: 'right' });

  doc.save(`AnnualReport_${report.financialYear.name}.pdf`);
}

