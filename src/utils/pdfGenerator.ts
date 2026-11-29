import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  AnnualReportData,
  DayEntry,
  SocietySettings,
  SocietyBankAccount,
  MemberPurchaseReport,
  MemberIncentiveReport,
  HeadSummary,
} from '../types';
import { formatCurrency, formatLitres, Decimal } from './decimal';
import { getMilkTotals, getSocietyBankAccounts } from '../data/db';
import { formatDateShort, formatMonthYearLabel, isFullCalendarMonth } from './dateUtils';
import { isAndroidNative, saveBinaryToDownloads, DownloadResult } from './fileDownload';
import maruthamRegularDataUrl from '../assets/fonts/TAU-Marutham.ttf?inline';
import maruthamBoldDataUrl from '../assets/fonts/TAU-Marutham-Bold.ttf?inline';

const PAGE_WIDTH_PX = 794; // 210mm @ 96dpi
const PAGE_HEIGHT_PX = 1123; // 297mm @ 96dpi
const PDF_FONT_STACK = "'TAU-Marutham-PDF', 'TAU-Marutham', 'Inter', 'Noto Sans Tamil', sans-serif";

let fontsLoadedPromise: Promise<void> | null = null;

/**
 * Ensure official Tamil Virtual Academy TAU-Marutham Unicode TTF (Regular & Bold)
 * is injected and loaded in document.fonts for pixel-accurate HarfBuzz Tamil shaping.
 */
export async function ensureMaruthamPdfFonts(): Promise<void> {
  if (typeof document === 'undefined') return;
  if (fontsLoadedPromise) return fontsLoadedPromise;

  fontsLoadedPromise = (async () => {
    const styleId = 'marutham-pdf-font-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @font-face {
          font-family: 'TAU-Marutham-PDF';
          src: url('${maruthamRegularDataUrl}') format('truetype');
          font-weight: 400;
          font-style: normal;
          unicode-range: U+0B80-0BFF, U+200C-200D, U+25CC, U+0020-007E;
        }
        @font-face {
          font-family: 'TAU-Marutham-PDF';
          src: url('${maruthamBoldDataUrl}') format('truetype');
          font-weight: 700;
          font-style: normal;
          unicode-range: U+0B80-0BFF, U+200C-200D, U+25CC, U+0020-007E;
        }
      `;
      document.head.appendChild(style);
    }

    try {
      if (typeof FontFace !== 'undefined' && document.fonts) {
        const regFace = new FontFace('TAU-Marutham-PDF', `url(${maruthamRegularDataUrl})`, {
          weight: '400',
          style: 'normal',
          unicodeRange: 'U+0B80-0BFF, U+200C-200D, U+25CC, U+0020-007E',
        });
        const boldFace = new FontFace('TAU-Marutham-PDF', `url(${maruthamBoldDataUrl})`, {
          weight: '700',
          style: 'normal',
          unicodeRange: 'U+0B80-0BFF, U+200C-200D, U+25CC, U+0020-007E',
        });
        await Promise.all([regFace.load(), boldFace.load()]);
        document.fonts.add(regFace);
        document.fonts.add(boldFace);
        await document.fonts.ready;
      }
    } catch (err) {
      console.warn('TAU-Marutham FontFace API fallback to @font-face style:', err);
    }
  })();

  return fontsLoadedPromise;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface TableColumn {
  label: string;
  widthPct: number;
  align?: 'left' | 'center' | 'right';
}

interface PaginatedPage {
  root: HTMLDivElement;
  body: HTMLDivElement;
  footerPageEl: HTMLSpanElement;
}

/**
 * DOM-measured bordered A4 document builder.
 * Every element is strictly measured within an outer bordered A4 frame so text, tables,
 * and signatures never overflow or get clipped across page breaks.
 */
class BorderedA4DocumentBuilder {
  private sandbox: HTMLDivElement;
  private pages: PaginatedPage[] = [];
  private headerHtml: string;
  private footerLeftText: string;
  private generatedText: string;
  private currentPage!: PaginatedPage;

  constructor(headerHtml: string, footerLeftText: string, lang: 'ta' | 'en') {
    this.headerHtml = headerHtml;
    this.footerLeftText = footerLeftText;
    const nowStr = new Date().toLocaleDateString(lang === 'ta' ? 'en-IN' : 'en-GB');
    this.generatedText = lang === 'ta' ? `உருவாக்கப்பட்ட தேதி: ${nowStr}` : `Generated: ${nowStr}`;

    this.sandbox = document.createElement('div');
    this.sandbox.style.cssText = `
      position: fixed;
      left: -20000px;
      top: 0;
      width: ${PAGE_WIDTH_PX}px;
      background: #ffffff;
      font-family: ${PDF_FONT_STACK};
      color: #0f172a;
      z-index: -1;
      pointer-events: none;
    `;
    document.body.appendChild(this.sandbox);
    this.startNewPage();
  }

  private startNewPage(): PaginatedPage {
    const root = document.createElement('div');
    root.style.cssText = `
      width: ${PAGE_WIDTH_PX}px;
      height: ${PAGE_HEIGHT_PX}px;
      padding: 24px;
      box-sizing: border-box;
      background: #ffffff;
      font-family: ${PDF_FONT_STACK};
      color: #0f172a;
    `;

    const frame = document.createElement('div');
    frame.style.cssText = `
      width: 100%;
      height: 100%;
      border: 1.5px solid #15803d;
      border-radius: 4px;
      padding: 14px 16px 10px 16px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      background: #ffffff;
      overflow: hidden;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      flex-shrink: 0;
      border-bottom: 1.5px solid #15803d;
      padding-bottom: 8px;
      margin-bottom: 8px;
    `;
    header.innerHTML = this.headerHtml;

    const body = document.createElement('div');
    body.style.cssText = `
      flex: 1 1 0%;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    `;

    const footer = document.createElement('div');
    footer.style.cssText = `
      flex-shrink: 0;
      border-top: 1px solid #cbd5e1;
      padding-top: 6px;
      margin-top: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9px;
      line-height: 1.3;
      color: #475569;
    `;

    const footerLeft = document.createElement('span');
    footerLeft.textContent = this.footerLeftText;

    const footerRight = document.createElement('span');
    const footerPageEl = document.createElement('span');
    footerRight.innerHTML = `${escapeHtml(this.generatedText)} &nbsp;|&nbsp; `;
    footerRight.appendChild(footerPageEl);

    footer.append(footerLeft, footerRight);
    frame.append(header, body, footer);
    root.appendChild(frame);
    this.sandbox.appendChild(root);

    const page: PaginatedPage = { root, body, footerPageEl };
    this.pages.push(page);
    this.currentPage = page;
    return page;
  }

  private fitsCurrentPage(): boolean {
    const body = this.currentPage.body;
    // Allow 1px subpixel tolerance cleanly inside bordered box
    return body.scrollHeight <= body.clientHeight + 1;
  }

  addHtmlBlock(html: string): void {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;
    const node = wrapper.firstElementChild as HTMLElement | null;
    if (!node) return;

    this.currentPage.body.appendChild(node);
    if (!this.fitsCurrentPage() && this.currentPage.body.children.length > 1) {
      this.currentPage.body.removeChild(node);
      this.startNewPage();
      this.currentPage.body.appendChild(node);
    }
  }

  private createTableScaffold(
    sectionTitle: string | null,
    sectionColor: string,
    columns: TableColumn[],
    headerBg: string
  ): { container: HTMLDivElement; tbody: HTMLTableSectionElement; table: HTMLTableElement } {
    const container = document.createElement('div');
    container.style.cssText = 'margin-bottom: 10px; width: 100%; box-sizing: border-box;';

    if (sectionTitle) {
      const h = document.createElement('div');
      h.style.cssText = `
        font-size: 11.5px;
        font-weight: 700;
        color: ${sectionColor};
        margin-bottom: 6px;
        line-height: 1.5;
      `;
      h.textContent = sectionTitle;
      container.appendChild(h);
    }

    const isWide = columns.length >= 8;
    const cellPadding = isWide ? '3px 4px 5px 4px' : '3px 7px 6px 7px';

    const table = document.createElement('table');
    table.style.cssText = `
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: ${isWide ? '8.5px' : '9.5px'};
      line-height: 1.45;
      border: 1px solid #94a3b8;
    `;

    const colgroup = document.createElement('colgroup');
    columns.forEach(c => {
      const col = document.createElement('col');
      col.style.width = `${c.widthPct}%`;
      colgroup.appendChild(col);
    });
    table.appendChild(colgroup);

    const thead = document.createElement('thead');
    const tr = document.createElement('tr');
    columns.forEach(c => {
      const th = document.createElement('th');
      th.style.cssText = `
        background-color: ${headerBg};
        color: #ffffff;
        font-weight: 700;
        border: 1px solid #94a3b8;
        padding: ${cellPadding};
        text-align: ${c.align || 'left'};
        word-wrap: break-word;
        overflow-wrap: break-word;
        vertical-align: middle;
        line-height: 1.35;
      `;
      th.textContent = c.label;
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    table.appendChild(tbody);
    container.appendChild(table);

    return { container, tbody, table };
  }

  private buildRowElement(
    cells: string[],
    columns: TableColumn[],
    options?: { bg?: string; color?: string; bold?: boolean }
  ): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const bg = options?.bg || '#ffffff';
    const color = options?.color || '#0f172a';
    const weight = options?.bold ? '700' : '400';
    const isWide = columns.length >= 8;
    const cellPadding = isWide ? '3px 4px 5px 4px' : '3px 7px 6px 7px';
    tr.style.cssText = `background: ${bg}; color: ${color}; font-weight: ${weight};`;

    cells.forEach((cellHtml, idx) => {
      const col = columns[idx];
      const td = document.createElement('td');
      const isRight = col?.align === 'right';
      td.style.cssText = `
        background-color: ${bg};
        color: ${color};
        font-weight: ${weight};
        border: 1px solid #cbd5e1;
        padding: ${cellPadding};
        text-align: ${col?.align || 'left'};
        vertical-align: middle;
        word-wrap: break-word;
        overflow-wrap: anywhere;
        line-height: 1.35;
        ${isRight ? 'font-variant-numeric: tabular-nums; white-space: nowrap;' : ''}
      `;
      td.innerHTML = cellHtml;
      tr.appendChild(td);
    });
    return tr;
  }

  addPaginatedTable(opts: {
    title: string;
    continuedTitle?: string;
    titleColor: string;
    headerBg: string;
    columns: TableColumn[];
    rows: { cells: string[]; bg?: string; color?: string; bold?: boolean }[];
    footerRow?: { cells: string[]; bg: string; color: string };
  }): void {
    let scaffold = this.createTableScaffold(opts.title, opts.titleColor, opts.columns, opts.headerBg);
    this.currentPage.body.appendChild(scaffold.container);

    // Ensure at least table title + header + first row fit on current page
    const firstRowData = opts.rows[0];
    if (firstRowData) {
      const firstTr = this.buildRowElement(firstRowData.cells, opts.columns, firstRowData);
      scaffold.tbody.appendChild(firstTr);
      if (!this.fitsCurrentPage() && this.currentPage.body.children.length > 1) {
        this.currentPage.body.removeChild(scaffold.container);
        this.startNewPage();
        scaffold = this.createTableScaffold(opts.title, opts.titleColor, opts.columns, opts.headerBg);
        this.currentPage.body.appendChild(scaffold.container);
        scaffold.tbody.appendChild(firstTr);
      }
    }

    for (let i = 1; i < opts.rows.length; i++) {
      const row = opts.rows[i];
      const tr = this.buildRowElement(row.cells, opts.columns, row);
      scaffold.tbody.appendChild(tr);

      if (!this.fitsCurrentPage()) {
        scaffold.tbody.removeChild(tr);
        this.startNewPage();
        scaffold = this.createTableScaffold(
          opts.continuedTitle || `${opts.title} (cont.)`,
          opts.titleColor,
          opts.columns,
          opts.headerBg
        );
        this.currentPage.body.appendChild(scaffold.container);
        scaffold.tbody.appendChild(tr);
      }
    }

    if (opts.footerRow) {
      const footTr = this.buildRowElement(opts.footerRow.cells, opts.columns, {
        bg: opts.footerRow.bg,
        color: opts.footerRow.color,
        bold: true,
      });
      scaffold.tbody.appendChild(footTr);
      if (!this.fitsCurrentPage()) {
        scaffold.tbody.removeChild(footTr);
        this.startNewPage();
        scaffold = this.createTableScaffold(
          opts.continuedTitle || `${opts.title} (cont.)`,
          opts.titleColor,
          opts.columns,
          opts.headerBg
        );
        this.currentPage.body.appendChild(scaffold.container);
        scaffold.tbody.appendChild(footTr);
      }
    }
  }

  async savePdf(fileName: string): Promise<DownloadResult> {
    try {
      const total = this.pages.length;
      this.pages.forEach((p, idx) => {
        p.footerPageEl.textContent = `Page ${idx + 1} / ${total}`;
      });

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      for (let i = 0; i < this.pages.length; i++) {
        if (i > 0) doc.addPage();
        const canvas = await html2canvas(this.pages[i].root, {
          scale: 2.2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          width: PAGE_WIDTH_PX,
          height: PAGE_HEIGHT_PX,
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        doc.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }

      if (isAndroidNative()) {
        const pdfBytes = new Uint8Array(doc.output('arraybuffer'));
        return await saveBinaryToDownloads(pdfBytes, fileName, 'application/pdf');
      }

      doc.save(fileName);
      return {
        savedFileName: fileName,
        location: 'browser',
        folder: 'Downloads',
      };
    } finally {
      if (this.sandbox.parentNode) {
        this.sandbox.parentNode.removeChild(this.sandbox);
      }
    }
  }
}

function buildSocietyHeaderHtml(
  society: SocietySettings | undefined,
  documentTitle: string,
  subBadge: string,
  lang: 'ta' | 'en'
): string {
  const nameTa = society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்';
  const nameEn = society?.societyNameEn || 'Milk Producers Cooperative Society';
  const primaryTitle = lang === 'ta' ? nameTa : nameEn;
  const secondaryTitle = lang === 'ta' ? nameEn : nameTa;
  const regNo = society?.registrationNumber || 'N/A';
  const addr = lang === 'ta' ? (society?.addressTa || society?.addressEn || '') : (society?.addressEn || society?.addressTa || '');

  return `
    <div style="text-align: center;">
      <div style="font-size: 15px; font-weight: 700; color: #15803d; line-height: 1.45;">
        ${escapeHtml(primaryTitle)}
      </div>
      ${secondaryTitle && secondaryTitle !== primaryTitle ? `
        <div style="font-size: 10px; font-weight: 700; color: #334155; line-height: 1.35;">
          ${escapeHtml(secondaryTitle)}
        </div>
      ` : ''}
      <div style="font-size: 9px; color: #475569; margin-top: 2px; line-height: 1.35;">
        ${lang === 'ta' ? 'பதிவு எண்' : 'Reg No'}: <strong>${escapeHtml(regNo)}</strong>${addr ? ` &nbsp;|&nbsp; ${escapeHtml(addr)}` : ''}
      </div>
      <div style="margin-top: 6px; padding: 3px 10px 6px 10px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 3px; display: flex; align-items: center; justify-content: space-between;">
        <span style="font-size: 11px; font-weight: 700; color: #14532d; line-height: 1.5;">
          ${escapeHtml(documentTitle)}
        </span>
        <span style="font-size: 9.5px; font-weight: 700; color: #166534; font-variant-numeric: tabular-nums; line-height: 1.5;">
          ${escapeHtml(subBadge)}
        </span>
      </div>
    </div>
  `;
}

function buildSignaturesBlockHtml(society: SocietySettings | undefined, lang: 'ta' | 'en'): string {
  const secName = society?.secretaryName ? `(${escapeHtml(society.secretaryName)})` : '';
  const presName = society?.presidentName ? `(${escapeHtml(society.presidentName)})` : '';

  return `
    <div style="margin-top: 16px; padding-top: 28px; padding-bottom: 6px; border-top: 1px dashed #cbd5e1; width: 100%; box-sizing: border-box;">
      <div style="display: flex; justify-content: space-between; align-items: flex-end; font-size: 9.5px; color: #0f172a; padding: 0 12px;">
        <div style="text-align: center; width: 30%;">
          <div style="border-top: 1px solid #64748b; padding-top: 4px; font-weight: 700;">
            ${lang === 'ta' ? 'எழுதியவர் / கிளர்க்' : 'Prepared By / Clerk'}
          </div>
        </div>
        <div style="text-align: center; width: 30%;">
          <div style="border-top: 1px solid #64748b; padding-top: 4px; font-weight: 700;">
            ${lang === 'ta' ? 'செயலாளர்' : 'Secretary'}
          </div>
          ${secName ? `<div style="font-size: 8.5px; color: #475569; margin-top: 2px;">${secName}</div>` : ''}
        </div>
        <div style="text-align: center; width: 30%;">
          <div style="border-top: 1px solid #64748b; padding-top: 4px; font-weight: 700;">
            ${lang === 'ta' ? 'தலைவர்' : 'President'}
          </div>
          ${presName ? `<div style="font-size: 8.5px; color: #475569; margin-top: 2px;">${presName}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * Generate PDF for Daily Day Book with official TAU-Marutham Unicode Tamil font
 * and strict bordered alignment across pages.
 */
export async function generateDailyDayBookPdf(
  entry: DayEntry,
  headAmounts: Record<string, { amount: number; description?: string }>,
  society: SocietySettings,
  creditHeadsList: { code: string; nameEn: string; nameTa: string }[],
  debitHeadsList: { code: string; nameEn: string; nameTa: string }[],
  lang: 'ta' | 'en' = 'en'
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const sheetTitle = lang === 'ta'
    ? `தினசரி குறிப்பேடு (DAY BOOK) — ${entry.date}`
    : `DAILY DAY BOOK SHEET — ${entry.date}`;
  const subBadge = `${lang === 'ta' ? 'நாள்' : 'Day'} #${entry.dayNumber}  |  ${entry.status.toUpperCase()}`;

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(society, sheetTitle, subBadge, lang),
    `${lang === 'ta' ? society.societyNameTa : society.societyNameEn}  •  ${entry.date}`,
    lang
  );

  // 1. Cash Summary Bar Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'ரொக்க இருப்புச் சுருக்கம் (Cash Balance Summary)' : 'Cash Balance Summary',
    titleColor: '#0f172a',
    headerBg: '#1e293b',
    columns: [
      { label: lang === 'ta' ? 'தொடக்க இருப்பு' : 'Opening Balance', widthPct: 26, align: 'right' },
      { label: lang === 'ta' ? 'மொத்த வரவு (+)' : 'Total Credit (+)', widthPct: 25, align: 'right' },
      { label: lang === 'ta' ? 'மொத்த செலவு (-)' : 'Total Debit (-)', widthPct: 25, align: 'right' },
      { label: lang === 'ta' ? 'இறுதி இருப்பு' : 'Closing Balance', widthPct: 24, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(formatCurrency(entry.openingBalance)),
          escapeHtml(formatCurrency(entry.totalCredit)),
          escapeHtml(formatCurrency(entry.totalDebit)),
          escapeHtml(formatCurrency(entry.closingBalance)),
        ],
        bg: '#f8fafc',
        bold: true,
      },
    ],
  });

  // 2. Milk Transactions Table (including member-wise & extra manual Purchase & Sales rows)
  const mTotals = getMilkTotals(entry);
  const memberPurchases = entry.memberPurchases || [];
  const extraPurchases = entry.extraMilkPurchases || [];
  const hasPrimaryPurchase = (entry.milkPurchaseLitres || 0) > 0 || (entry.milkPurchaseAmount || 0) > 0;
  const hasMultiplePurchases =
    memberPurchases.length > 0 && (hasPrimaryPurchase || extraPurchases.length > 0 || memberPurchases.length > 1);

  const milkRows: { cells: string[]; bg?: string; color?: string; bold?: boolean }[] = [
    ...(hasPrimaryPurchase || (memberPurchases.length === 0 && extraPurchases.length === 0)
      ? [
          {
            cells: [
              escapeHtml(
                lang === 'ta'
                  ? memberPurchases.length > 0
                    ? 'பால் கொள்முதல் (பொது)'
                    : 'பால் கொள்முதல் (முதன்மை)'
                  : memberPurchases.length > 0
                  ? 'Milk Purchase (General)'
                  : 'Milk Purchase (Primary)'
              ),
              escapeHtml(formatLitres(entry.milkPurchaseLitres)),
              escapeHtml(formatCurrency(entry.milkPurchaseAmount)),
            ],
          },
        ]
      : []),
    ...memberPurchases.map((mp, idx) => ({
      cells: [
        escapeHtml(
          `${lang === 'ta' ? 'உறுப்பினர் கொள்முதல்' : 'Member'} [${mp.memberNo}] ${mp.memberName}`
        ),
        escapeHtml(formatLitres(mp.litres || 0)),
        escapeHtml(formatCurrency(mp.amount || 0)),
      ],
      bg: idx % 2 === 1 ? '#f0f9ff' : '#ecfeff',
    })),
    ...extraPurchases.map((p, idx) => ({
      cells: [
        escapeHtml(
          p.label
            ? `${lang === 'ta' ? 'பால் கொள்முதல்' : 'Milk Purchase'} — ${p.label}`
            : `${lang === 'ta' ? 'கூடுதல் கொள்முதல்' : 'Additional Purchase'} #${idx + 2}`
        ),
        escapeHtml(formatLitres(p.litres || 0)),
        escapeHtml(formatCurrency(p.amount || 0)),
      ],
      bg: '#ecfeff',
    })),
    ...(extraPurchases.length > 0 || hasMultiplePurchases || memberPurchases.length === 1
      ? [
        {
          cells: [
            escapeHtml(lang === 'ta' ? 'மொத்த பால் கொள்முதல்' : 'Total Milk Purchase'),
            escapeHtml(formatLitres(mTotals.purchaseLitres)),
            escapeHtml(formatCurrency(mTotals.purchaseAmount)),
          ],
          bg: '#cffafe',
          color: '#164e63',
          bold: true,
        },
      ]
      : []),
    {
      cells: [
        escapeHtml(lang === 'ta' ? 'உள்ளூர் விற்பனை (Local Sales → C01)' : 'Local Sales (→ C01)'),
        escapeHtml(formatLitres(entry.localSalesLitres)),
        escapeHtml(formatCurrency(entry.localSalesAmount)),
      ],
    },
    {
      cells: [
        escapeHtml(lang === 'ta' ? 'ஒன்றிய விற்பனை (ஆவின்)' : 'Union Sales (Aavin)'),
        escapeHtml(formatLitres(entry.unionSalesLitres)),
        escapeHtml(formatCurrency(entry.unionSalesAmount)),
      ],
    },
    ...(entry.extraMilkSales || []).map((s, idx) => {
      const catTag =
        s.category === 'union_sale'
          ? (lang === 'ta' ? 'ஒன்றியம்' : 'Union')
          : (lang === 'ta' ? 'உள்ளூர் → C01' : 'Local → C01');
      return {
        cells: [
          escapeHtml(
            s.label
              ? `${s.label} (${catTag})`
              : `${lang === 'ta' ? 'கூடுதல் விற்பனை' : 'Additional Sale'} #${idx + 3} (${catTag})`
          ),
          escapeHtml(formatLitres(s.litres || 0)),
          escapeHtml(formatCurrency(s.amount || 0)),
        ],
        bg: '#f0fdf4',
      };
    }),
    ...((entry.extraMilkSales || []).length > 0
      ? [
        {
          cells: [
            escapeHtml(lang === 'ta' ? 'மொத்த பால் விற்பனை' : 'Total Milk Sales'),
            escapeHtml(formatLitres(mTotals.localSalesLitres + mTotals.unionSalesLitres)),
            escapeHtml(
              formatCurrency(new Decimal(mTotals.localSalesAmount).add(mTotals.unionSalesAmount).toNumber())
            ),
          ],
          bg: '#dcfce7',
          color: '#14532d',
          bold: true,
        },
      ]
      : []),
    {
      cells: [
        escapeHtml(
          lang === 'ta'
            ? `பணியாளர் இலவச பால்${entry.freeGiftRemarks ? ` (${entry.freeGiftRemarks})` : ''}`
            : `Staff Free Gift${entry.freeGiftRemarks ? ` (${entry.freeGiftRemarks})` : ''}`
        ),
        escapeHtml(formatLitres(entry.freeGiftLitres)),
        escapeHtml(formatCurrency(entry.freeGiftAmount)),
      ],
    },
  ];

  builder.addPaginatedTable({
    title: lang === 'ta' ? 'பால் கொடுக்கல் வாங்கல் விவரம் (Milk Transactions)' : 'Milk Transactions',
    titleColor: '#0e7490',
    headerBg: '#15803d',
    columns: [
      { label: lang === 'ta' ? 'பிரிவு (Particulars)' : 'Particulars', widthPct: 54, align: 'left' },
      { label: lang === 'ta' ? 'அளவு (Litres)' : 'Litres', widthPct: 22, align: 'right' },
      { label: lang === 'ta' ? 'தொகை (Amount)' : 'Amount', widthPct: 24, align: 'right' },
    ],
    rows: milkRows,
  });

  // 3. Credit Heads Table
  const creditRows = [
    ...creditHeadsList
      .filter(h => h.code !== 'C17' && (headAmounts[h.code]?.amount || 0) > 0)
      .map((h, i) => ({
        cells: [
          escapeHtml(h.code),
          escapeHtml(lang === 'ta' ? h.nameTa : h.nameEn),
          escapeHtml(headAmounts[h.code]?.description || '-'),
          escapeHtml(formatCurrency(headAmounts[h.code]?.amount || 0)),
        ],
        bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
      })),
    ...Object.entries(headAmounts)
      .filter(([code, val]) => (code === 'C17' || code.startsWith('C17_')) && (val.amount || 0) > 0)
      .map(([_code, val], idx) => ({
        cells: [
          escapeHtml(idx === 0 ? 'C17' : `C17.${idx + 1}`),
          escapeHtml(val.description || (lang === 'ta' ? 'இதர வரவு' : 'Others-1')),
          escapeHtml(lang === 'ta' ? 'இதர வரவு' : 'Custom Head'),
          escapeHtml(formatCurrency(val.amount || 0)),
        ],
        bg: '#f0fdf4',
      })),
  ];

  builder.addPaginatedTable({
    title: lang === 'ta' ? 'வரவு இனங்கள் (Credit Receipts)' : 'Credit Receipts',
    titleColor: '#15803d',
    headerBg: '#16a34a',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 10, align: 'center' },
      { label: lang === 'ta' ? 'வரவு தலைப்பு' : 'Credit Head', widthPct: 40, align: 'left' },
      { label: lang === 'ta' ? 'விளக்கம்' : 'Description', widthPct: 30, align: 'left' },
      { label: lang === 'ta' ? 'தொகை' : 'Amount', widthPct: 20, align: 'right' },
    ],
    rows:
      creditRows.length > 0
        ? creditRows
        : [
          {
            cells: ['-', escapeHtml(lang === 'ta' ? 'வரவு பதிவுகள் இல்லை' : 'No credit transactions'), '-', escapeHtml(formatCurrency(0))],
          },
        ],
    footerRow: {
      cells: ['', escapeHtml(lang === 'ta' ? 'மொத்த வரவு (Total Credit)' : 'Total Credit'), '', escapeHtml(formatCurrency(entry.totalCredit))],
      bg: '#dcfce7',
      color: '#14532d',
    },
  });

  // 4. Debit Heads Table
  const debitRows = [
    ...debitHeadsList
      .filter(h => h.code !== 'D29' && (headAmounts[h.code]?.amount || 0) > 0)
      .map((h, i) => ({
        cells: [
          escapeHtml(h.code),
          escapeHtml(lang === 'ta' ? h.nameTa : h.nameEn),
          escapeHtml(headAmounts[h.code]?.description || '-'),
          escapeHtml(formatCurrency(headAmounts[h.code]?.amount || 0)),
        ],
        bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
      })),
    ...Object.entries(headAmounts)
      .filter(([code, val]) => (code === 'D29' || code.startsWith('D29_')) && (val.amount || 0) > 0)
      .map(([_code, val], idx) => ({
        cells: [
          escapeHtml(idx === 0 ? 'D29' : `D29.${idx + 1}`),
          escapeHtml(val.description || (lang === 'ta' ? 'இதர செலவுகள்' : 'Others')),
          escapeHtml(lang === 'ta' ? 'இதர செலவு' : 'Custom Head'),
          escapeHtml(formatCurrency(val.amount || 0)),
        ],
        bg: '#fef2f2',
      })),
  ];

  builder.addPaginatedTable({
    title: lang === 'ta' ? 'செலவு இனங்கள் (Debit Payments)' : 'Debit Payments',
    titleColor: '#b91c1c',
    headerBg: '#dc2626',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 10, align: 'center' },
      { label: lang === 'ta' ? 'செலவு தலைப்பு' : 'Debit Head', widthPct: 40, align: 'left' },
      { label: lang === 'ta' ? 'விளக்கம்' : 'Description', widthPct: 30, align: 'left' },
      { label: lang === 'ta' ? 'தொகை' : 'Amount', widthPct: 20, align: 'right' },
    ],
    rows:
      debitRows.length > 0
        ? debitRows
        : [
          {
            cells: ['-', escapeHtml(lang === 'ta' ? 'செலவு பதிவுகள் இல்லை' : 'No debit transactions'), '-', escapeHtml(formatCurrency(0))],
          },
        ],
    footerRow: {
      cells: ['', escapeHtml(lang === 'ta' ? 'மொத்த செலவு (Total Debit)' : 'Total Debit'), '', escapeHtml(formatCurrency(entry.totalDebit))],
      bg: '#fee2e2',
      color: '#7f1d1d',
    },
  });

  // Remarks (if any)
  if (entry.remarks && entry.remarks.trim().length > 0) {
    builder.addHtmlBlock(`
      <div style="margin-top: 6px; margin-bottom: 8px; padding: 7px 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 4px; font-size: 9.5px; line-height: 1.45; color: #78350f;">
        <strong>${lang === 'ta' ? 'குறிப்புகள்' : 'Remarks'}:</strong> ${escapeHtml(entry.remarks)}
      </div>
    `);
  }

  // Signatures kept strictly inside borders
  builder.addHtmlBlock(buildSignaturesBlockHtml(society, lang));

  return await builder.savePdf(`DayBook_${entry.date}.pdf`);
}

/**
 * Generate PDF for Annual Report with official TAU-Marutham Unicode Tamil font
 * and strict bordered alignment across pages.
 */
export async function generateAnnualReportPdf(
  report: AnnualReportData,
  lang: 'ta' | 'en' = 'en'
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const heading = lang === 'ta'
    ? `ஆண்டு நாள் குறிப்பேடு அறிக்கை — நிதியாண்டு ${report.financialYear.name}`
    : `ANNUAL DAY BOOK STATEMENT — FY ${report.financialYear.name}`;
  const subBadge = `${report.financialYear.startDate} to ${report.financialYear.endDate}`;

  const socName = lang === 'ta'
    ? (report.society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்')
    : (report.society?.societyNameEn || 'Milk Producers Cooperative Society');

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(report.society, heading, subBadge, lang),
    `${socName}  •  FY ${report.financialYear.name}`,
    lang
  );

  // 1. FY Summary & Reconciliation Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'நிதியாண்டு ரொக்க இருப்புச் சுருக்கம் (Financial Summary)' : 'Financial Year Cash Summary',
    titleColor: '#15803d',
    headerBg: '#15803d',
    columns: [
      { label: lang === 'ta' ? 'விவரம் (Particulars)' : 'Description', widthPct: 58, align: 'left' },
      { label: lang === 'ta' ? 'மதிப்பு / தொகை (Value)' : 'Value / Amount', widthPct: 42, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'நிதியாண்டு கால அளவு' : 'Financial Year Period'),
          escapeHtml(`${report.financialYear.startDate} to ${report.financialYear.endDate} (${report.totalDays} ${lang === 'ta' ? 'நாட்கள்' : 'Days'})`),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'ஏப்ரல் 1 தொடக்க இருப்பு' : 'Opening Balance (1 April)'),
          escapeHtml(formatCurrency(report.openingBalanceOnApril1)),
        ],
        bg: '#f8fafc',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'ஆண்டு மொத்த வரவு (+)' : 'Annual Total Credit (+)'),
          escapeHtml(formatCurrency(report.annualTotalCredit)),
        ],
        color: '#15803d',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'ஆண்டு மொத்த செலவு (-)' : 'Annual Total Debit (-)'),
          escapeHtml(formatCurrency(report.annualTotalDebit)),
        ],
        bg: '#f8fafc',
        color: '#b91c1c',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'மார்ச் 31 இறுதி இருப்பு (கணக்கிடப்பட்ட இறுதி இருப்பு)' : 'Closing Balance (31 March)'),
          escapeHtml(formatCurrency(report.closingBalanceOnMarch31)),
        ],
        bg: '#f0fdf4',
        color: '#14532d',
        bold: true,
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'இருப்பு சமரசம் நிலை' : 'Reconciliation Status'),
          escapeHtml(
            report.isReconciled
              ? (lang === 'ta' ? 'சரிபார்க்கப்பட்டது (BALANCED)' : 'BALANCED & RECONCILED')
              : `MISMATCH (${formatCurrency(report.reconciliationDifference)})`
          ),
        ],
        color: report.isReconciled ? '#15803d' : '#b91c1c',
        bold: true,
      },
    ],
  });

  // 2. Annual Milk Summary Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'ஆண்டு பால் கொடுக்கல் வாங்கல் சுருக்கம் (Annual Milk Summary)' : 'Annual Milk Summary',
    titleColor: '#0e7490',
    headerBg: '#0e7490',
    columns: [
      { label: lang === 'ta' ? 'பிரிவு (Particulars)' : 'Particulars', widthPct: 48, align: 'left' },
      { label: lang === 'ta' ? 'மொத்த அளவு (Litres)' : 'Total Litres', widthPct: 25, align: 'right' },
      { label: lang === 'ta' ? 'மொத்த மதிப்பு (Amount)' : 'Total Amount', widthPct: 27, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'பால் கொள்முதல்' : 'Milk Purchase'),
          escapeHtml(formatLitres(report.totalMilkPurchaseLitres)),
          escapeHtml(formatCurrency(report.totalMilkPurchaseAmount)),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'உள்ளூர் பால் விற்பனை' : 'Local Sales'),
          escapeHtml(formatLitres(report.totalLocalSalesLitres)),
          escapeHtml(formatCurrency(report.totalLocalSalesAmount)),
        ],
        bg: '#f8fafc',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'ஒன்றிய விற்பனை (ஆவின்)' : 'Union Sales (Aavin)'),
          escapeHtml(formatLitres(report.totalUnionSalesLitres)),
          escapeHtml(formatCurrency(report.totalUnionSalesAmount)),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'பணியாளர் இலவச பால்' : 'Employee Free Gift'),
          escapeHtml(formatLitres(report.totalFreeGiftLitres)),
          escapeHtml(formatCurrency(report.totalFreeGiftAmount)),
        ],
        bg: '#f8fafc',
      },
    ],
  });

  // 3. Monthly Accounts Register (April to March)
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'மாதாந்திர பதிவேடு சுருக்கம் (Monthly Accounts Register)' : 'Monthly Accounts Register (April - March)',
    titleColor: '#4338ca',
    headerBg: '#4338ca',
    columns: [
      { label: lang === 'ta' ? 'மாதம்' : 'Month', widthPct: 18, align: 'left' },
      { label: lang === 'ta' ? 'தொடக்க இருப்பு' : 'Opening', widthPct: 17, align: 'right' },
      { label: lang === 'ta' ? 'பால் (லி.)' : 'Milk (L)', widthPct: 13, align: 'right' },
      { label: lang === 'ta' ? 'வரவு (+)' : 'Credit (+)', widthPct: 17, align: 'right' },
      { label: lang === 'ta' ? 'செலவு (-)' : 'Debit (-)', widthPct: 17, align: 'right' },
      { label: lang === 'ta' ? 'இறுதி இருப்பு' : 'Closing', widthPct: 18, align: 'right' },
    ],
    rows: report.monthSummaries.map((m, i) => ({
      cells: [
        escapeHtml(`${lang === 'ta' ? m.monthNameTa : m.monthNameEn} ${m.year}`),
        escapeHtml(formatCurrency(m.openingBalance)),
        escapeHtml(formatLitres(m.totalMilkPurchaseLitres)),
        escapeHtml(formatCurrency(m.totalCredit)),
        escapeHtml(formatCurrency(m.totalDebit)),
        escapeHtml(formatCurrency(m.closingBalance)),
      ],
      bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
    })),
    footerRow: {
      cells: [
        escapeHtml(lang === 'ta' ? 'ஆண்டு மொத்தம்' : 'Annual Total'),
        escapeHtml(formatCurrency(report.openingBalanceOnApril1)),
        escapeHtml(formatLitres(report.totalMilkPurchaseLitres)),
        escapeHtml(formatCurrency(report.annualTotalCredit)),
        escapeHtml(formatCurrency(report.annualTotalDebit)),
        escapeHtml(formatCurrency(report.closingBalanceOnMarch31)),
      ],
      bg: '#e0e7ff',
      color: '#1e1b4b',
    },
  });

  // 4. Credit Heads Summary Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'ஆண்டு வரவு இனங்கள் முழு விவரம் (Credit Heads C01 - C17)' : 'Annual Credit Heads Summary (C01 - C17)',
    titleColor: '#15803d',
    headerBg: '#16a34a',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 12, align: 'center' },
      { label: lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head', widthPct: 50, align: 'left' },
      { label: lang === 'ta' ? 'நாட்கள்' : 'Days', widthPct: 13, align: 'center' },
      { label: lang === 'ta' ? 'ஆண்டு மொத்த தொகை' : 'Annual Total', widthPct: 25, align: 'right' },
    ],
    rows: report.creditSummaries.map((s, i) => ({
      cells: [
        escapeHtml(s.head.code),
        escapeHtml(lang === 'ta' ? s.head.nameTa : s.head.nameEn),
        escapeHtml(String(s.entriesCount)),
        escapeHtml(formatCurrency(s.annualTotal)),
      ],
      bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
    })),
    footerRow: {
      cells: ['', escapeHtml(lang === 'ta' ? 'மொத்த வரவு (Total Credit)' : 'Total Credit'), '', escapeHtml(formatCurrency(report.annualTotalCredit))],
      bg: '#dcfce7',
      color: '#14532d',
    },
  });

  // 5. Debit Heads Summary Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'ஆண்டு செலவு இனங்கள் முழு விவரம் (Debit Heads D01 - D29)' : 'Annual Debit Heads Summary (D01 - D29)',
    titleColor: '#b91c1c',
    headerBg: '#dc2626',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 12, align: 'center' },
      { label: lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head', widthPct: 50, align: 'left' },
      { label: lang === 'ta' ? 'நாட்கள்' : 'Days', widthPct: 13, align: 'center' },
      { label: lang === 'ta' ? 'ஆண்டு மொத்த தொகை' : 'Annual Total', widthPct: 25, align: 'right' },
    ],
    rows: report.debitSummaries.map((s, i) => ({
      cells: [
        escapeHtml(s.head.code),
        escapeHtml(lang === 'ta' ? s.head.nameTa : s.head.nameEn),
        escapeHtml(String(s.entriesCount)),
        escapeHtml(formatCurrency(s.annualTotal)),
      ],
      bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
    })),
    footerRow: {
      cells: ['', escapeHtml(lang === 'ta' ? 'மொத்த செலவு (Total Debit)' : 'Total Debit'), '', escapeHtml(formatCurrency(report.annualTotalDebit))],
      bg: '#fee2e2',
      color: '#7f1d1d',
    },
  });

  // 6. Detailed Chronological Audit Ledger per Active Head (Date + Amount)
  addCategoryHeadDetailLedgers(builder, report.creditSummaries, 'credit', lang);
  addCategoryHeadDetailLedgers(builder, report.debitSummaries, 'debit', lang);

  // Signatures inside bordered frame
  builder.addHtmlBlock(buildSignaturesBlockHtml(report.society, lang));

  return await builder.savePdf(`AnnualReport_${report.financialYear.name}.pdf`);
}

function addCategoryHeadDetailLedgers(
  builder: BorderedA4DocumentBuilder,
  summaries: HeadSummary[],
  category: 'credit' | 'debit',
  lang: 'ta' | 'en'
): void {
  const activeHeads = summaries.filter(s => s.entries.length > 0);
  if (activeHeads.length === 0) return;

  const isCredit = category === 'credit';
  const bannerBg = isCredit ? '#ecfdf5' : '#fef2f2';
  const bannerBorder = isCredit ? '#86efac' : '#fecaca';
  const bannerColor = isCredit ? '#14532d' : '#7f1d1d';
  const bannerTitle = isCredit
    ? lang === 'ta'
      ? 'ஆண்டு வரவு தலைப்புகள் — தேதி வாரியான முழு தணிக்கை விவரம் (Credit Details)'
      : 'CREDIT HEADS — FULL AUDIT YEAR DATE-BY-DATE LEDGER'
    : lang === 'ta'
    ? 'ஆண்டு செலவு தலைப்புகள் — தேதி வாரியான முழு தணிக்கை விவரம் (Debit Details)'
    : 'DEBIT HEADS — FULL AUDIT YEAR DATE-BY-DATE LEDGER';

  builder.addHtmlBlock(`
    <div style="margin: 8px 0 8px 0; padding: 6px 10px; background: ${bannerBg}; border: 1px solid ${bannerBorder}; border-radius: 4px; font-size: 10.5px; font-weight: 700; color: ${bannerColor};">
      ${escapeHtml(bannerTitle)}
    </div>
  `);

  for (const summary of activeHeads) {
    const headName = lang === 'ta' ? summary.head.nameTa : summary.head.nameEn;
    const altName = lang === 'ta' ? summary.head.nameEn : summary.head.nameTa;
    const tableTitle = `[${summary.head.code}] ${headName} (${altName}) — ${summary.entriesCount} ${
      lang === 'ta' ? 'பதிவுகள்' : 'Entries'
    }`;

    builder.addPaginatedTable({
      title: tableTitle,
      continuedTitle: `[${summary.head.code}] ${headName} (${lang === 'ta' ? 'தொடர்ச்சி' : 'cont.'})`,
      titleColor: isCredit ? '#15803d' : '#b91c1c',
      headerBg: isCredit ? '#16a34a' : '#dc2626',
      columns: [
        { label: lang === 'ta' ? 'வ.எண்' : 'S.No', widthPct: 9, align: 'center' },
        { label: lang === 'ta' ? 'தேதி' : 'Date', widthPct: 17, align: 'center' },
        { label: lang === 'ta' ? 'விவரம் / துணைக் குறியீடு' : 'Description / Ref', widthPct: 50, align: 'left' },
        { label: lang === 'ta' ? 'தொகை (ரூ.)' : 'Amount (₹)', widthPct: 24, align: 'right' },
      ],
      rows: summary.entries.map((entry, idx) => {
        const subRef =
          entry.headCode !== summary.head.code ? `[${entry.headCode}] ` : '';
        const descText = `${subRef}${entry.description || '-'}`;
        return {
          cells: [
            escapeHtml(String(idx + 1)),
            escapeHtml(formatDateShort(entry.date)),
            escapeHtml(descText),
            escapeHtml(formatCurrency(entry.amount)),
          ],
          bg: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
        };
      }),
      footerRow: {
        cells: [
          '',
          escapeHtml(`${summary.entriesCount} ${lang === 'ta' ? 'நாட்கள்' : 'entries'}`),
          escapeHtml(lang === 'ta' ? `${summary.head.code} ஆண்டு மொத்தம்` : `${summary.head.code} Annual Total`),
          escapeHtml(formatCurrency(summary.annualTotal)),
        ],
        bg: isCredit ? '#dcfce7' : '#fee2e2',
        color: isCredit ? '#14532d' : '#7f1d1d',
      },
    });
  }
}

/**
 * Download an individual Credit/Debit head's full audit-year date & amount PDF statement.
 */
export async function generateHeadDetailPdf(
  report: AnnualReportData,
  summary: HeadSummary,
  lang: 'ta' | 'en' = 'en'
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const isCredit = summary.head.category === 'credit';
  const headName = lang === 'ta' ? summary.head.nameTa : summary.head.nameEn;
  const heading =
    lang === 'ta'
      ? `கணக்கு தலைப்பு தணிக்கை அறிக்கை — [${summary.head.code}] ${headName}`
      : `ACCOUNT HEAD AUDIT LEDGER — [${summary.head.code}] ${headName}`;
  const subBadge = `FY ${report.financialYear.name} (${formatDateShort(report.financialYear.startDate)} - ${formatDateShort(report.financialYear.endDate)})`;

  const socName =
    lang === 'ta'
      ? report.society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்'
      : report.society?.societyNameEn || 'Milk Producers Cooperative Society';

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(report.society, heading, subBadge, lang),
    `${socName}  •  ${summary.head.code}  •  FY ${report.financialYear.name}`,
    lang
  );

  // Head Summary Metadata Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'தலைப்புச் சுருக்கம் (Head Audit Summary)' : 'Head Audit Summary',
    titleColor: isCredit ? '#15803d' : '#b91c1c',
    headerBg: isCredit ? '#15803d' : '#b91c1c',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 14, align: 'center' },
      { label: lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head', widthPct: 44, align: 'left' },
      { label: lang === 'ta' ? 'பதிவுகள்' : 'Entries', widthPct: 14, align: 'center' },
      { label: lang === 'ta' ? 'ஆண்டு மொத்தம் (ரூ.)' : 'Annual Total (₹)', widthPct: 28, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(summary.head.code),
          escapeHtml(`${summary.head.nameTa} / ${summary.head.nameEn}`),
          escapeHtml(String(summary.entriesCount)),
          escapeHtml(formatCurrency(summary.annualTotal)),
        ],
        bg: isCredit ? '#f0fdf4' : '#fef2f2',
        bold: true,
      },
    ],
  });

  // Chronological Ledger Entries
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'தேதி வாரியான பரிவர்த்தனை பட்டியல்' : 'Date-by-Date Audit Transactions',
    continuedTitle:
      lang === 'ta' ? 'தேதி வாரியான பரிவர்த்தனை பட்டியல் (தொடர்ச்சி)' : 'Date-by-Date Transactions (cont.)',
    titleColor: isCredit ? '#15803d' : '#b91c1c',
    headerBg: isCredit ? '#16a34a' : '#dc2626',
    columns: [
      { label: lang === 'ta' ? 'வ.எண்' : 'S.No', widthPct: 9, align: 'center' },
      { label: lang === 'ta' ? 'தேதி' : 'Date', widthPct: 18, align: 'center' },
      { label: lang === 'ta' ? 'விவரம் / விளக்கம்' : 'Description / Narration', widthPct: 49, align: 'left' },
      { label: lang === 'ta' ? 'தொகை (ரூ.)' : 'Amount (₹)', widthPct: 24, align: 'right' },
    ],
    rows:
      summary.entries.length > 0
        ? summary.entries.map((entry, idx) => ({
            cells: [
              escapeHtml(String(idx + 1)),
              escapeHtml(formatDateShort(entry.date)),
              escapeHtml(
                `${entry.headCode !== summary.head.code ? `[${entry.headCode}] ` : ''}${
                  entry.description || '-'
                }`
              ),
              escapeHtml(formatCurrency(entry.amount)),
            ],
            bg: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
          }))
        : [
            {
              cells: [
                '-',
                '-',
                escapeHtml(
                  lang === 'ta'
                    ? 'இந்த நிதியாண்டில் இப்பிரிவில் பதிவுகள் இல்லை'
                    : 'No transactions recorded under this head in this financial year'
                ),
                escapeHtml(formatCurrency(0)),
              ],
            },
          ],
    footerRow: {
      cells: [
        '',
        escapeHtml(String(summary.entriesCount)),
        escapeHtml(lang === 'ta' ? 'ஆண்டு மொத்த தொகை' : 'Full Audit Year Total'),
        escapeHtml(formatCurrency(summary.annualTotal)),
      ],
      bg: isCredit ? '#dcfce7' : '#fee2e2',
      color: isCredit ? '#14532d' : '#7f1d1d',
    },
  });

  builder.addHtmlBlock(buildSignaturesBlockHtml(report.society, lang));
  return await builder.savePdf(`HeadAudit_${summary.head.code}_${report.financialYear.name}.pdf`);
}

/**
 * Download full audit-year dated details for all Credit OR all Debit heads in one PDF.
 */
export async function generateCategoryHeadsDetailPdf(
  report: AnnualReportData,
  category: 'credit' | 'debit',
  lang: 'ta' | 'en' = 'en'
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const isCredit = category === 'credit';
  const summaries = isCredit ? report.creditSummaries : report.debitSummaries;
  const totalAmount = isCredit ? report.annualTotalCredit : report.annualTotalDebit;
  const heading = isCredit
    ? lang === 'ta'
      ? `ஆண்டு வரவு தலைப்புகள் முழு தணிக்கை அறிக்கை (C01 - C17) — ${report.financialYear.name}`
      : `ANNUAL CREDIT HEADS FULL AUDIT LEDGER (C01 - C17) — FY ${report.financialYear.name}`
    : lang === 'ta'
    ? `ஆண்டு செலவு தலைப்புகள் முழு தணிக்கை அறிக்கை (D01 - D29) — ${report.financialYear.name}`
    : `ANNUAL DEBIT HEADS FULL AUDIT LEDGER (D01 - D29) — FY ${report.financialYear.name}`;
  const subBadge = `${formatDateShort(report.financialYear.startDate)} - ${formatDateShort(report.financialYear.endDate)}`;

  const socName =
    lang === 'ta'
      ? report.society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்'
      : report.society?.societyNameEn || 'Milk Producers Cooperative Society';

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(report.society, heading, subBadge, lang),
    `${socName}  •  FY ${report.financialYear.name}`,
    lang
  );

  // Summary index first
  builder.addPaginatedTable({
    title: isCredit
      ? lang === 'ta'
        ? 'வரவு தலைப்புகள் சுருக்கம் (C01 - C17)'
        : 'Credit Heads Annual Index (C01 - C17)'
      : lang === 'ta'
      ? 'செலவு தலைப்புகள் சுருக்கம் (D01 - D29)'
      : 'Debit Heads Annual Index (D01 - D29)',
    titleColor: isCredit ? '#15803d' : '#b91c1c',
    headerBg: isCredit ? '#15803d' : '#b91c1c',
    columns: [
      { label: lang === 'ta' ? 'குறியீடு' : 'Code', widthPct: 12, align: 'center' },
      { label: lang === 'ta' ? 'கணக்கு தலைப்பு' : 'Account Head', widthPct: 50, align: 'left' },
      { label: lang === 'ta' ? 'நாட்கள்' : 'Entries', widthPct: 13, align: 'center' },
      { label: lang === 'ta' ? 'ஆண்டு மொத்தம்' : 'Annual Total', widthPct: 25, align: 'right' },
    ],
    rows: summaries.map((s, i) => ({
      cells: [
        escapeHtml(s.head.code),
        escapeHtml(lang === 'ta' ? s.head.nameTa : s.head.nameEn),
        escapeHtml(String(s.entriesCount)),
        escapeHtml(formatCurrency(s.annualTotal)),
      ],
      bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
    })),
    footerRow: {
      cells: [
        '',
        escapeHtml(isCredit ? (lang === 'ta' ? 'மொத்த வரவு' : 'Total Credit') : lang === 'ta' ? 'மொத்த செலவு' : 'Total Debit'),
        '',
        escapeHtml(formatCurrency(totalAmount)),
      ],
      bg: isCredit ? '#dcfce7' : '#fee2e2',
      color: isCredit ? '#14532d' : '#7f1d1d',
    },
  });

  // Per-head chronological dated tables
  addCategoryHeadDetailLedgers(builder, summaries, category, lang);
  builder.addHtmlBlock(buildSignaturesBlockHtml(report.society, lang));

  return await builder.savePdf(
    `${isCredit ? 'Credit' : 'Debit'}_AuditLedger_${report.financialYear.name}.pdf`
  );
}

function addSocietyBankAccountsTable(
  builder: BorderedA4DocumentBuilder,
  society: SocietySettings | undefined,
  lang: 'ta' | 'en',
  selectedAccounts?: SocietyBankAccount[]
): SocietyBankAccount[] {
  const accounts =
    selectedAccounts && selectedAccounts.length > 0
      ? selectedAccounts
      : getSocietyBankAccounts(society);

  const rows =
    accounts.length > 0
      ? accounts.map((acc, idx) => ({
          cells: [
            escapeHtml(acc.bankName || '-'),
            escapeHtml(acc.branchName || '-'),
            escapeHtml(acc.accountNo || '-'),
            escapeHtml(acc.ifscCode || '-'),
          ],
          bg: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
        }))
      : [
          {
            cells: ['-', '-', '-', '-'],
            bg: '#f8fafc',
          },
        ];

  builder.addPaginatedTable({
    title:
      lang === 'ta'
        ? 'சங்கத்தின் வங்கி கணக்கு விவரம் (Society Bank Account)'
        : 'Society Bank Account Details (Source Account)',
    titleColor: '#0f766e',
    headerBg: '#0f766e',
    columns: [
      { label: lang === 'ta' ? 'வங்கி பெயர்' : 'Bank Name', widthPct: 28, align: 'left' },
      { label: lang === 'ta' ? 'கிளை' : 'Branch', widthPct: 24, align: 'left' },
      { label: lang === 'ta' ? 'கணக்கு எண்' : 'Account Number', widthPct: 28, align: 'left' },
      { label: lang === 'ta' ? 'IFSC எண்' : 'IFSC Code', widthPct: 20, align: 'left' },
    ],
    rows,
  });

  return accounts;
}

function formatSocietyBankSummaryLine(accounts: SocietyBankAccount[], lang: 'ta' | 'en'): string {
  if (accounts.length === 0) return '';
  const formatted = accounts
    .map(acc => {
      const bankBranch = [acc.bankName, acc.branchName ? `(${acc.branchName})` : '']
        .filter(Boolean)
        .join(' ');
      return [
        bankBranch,
        acc.accountNo ? `A/C: ${acc.accountNo}` : '',
        acc.ifscCode ? `IFSC: ${acc.ifscCode}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
    })
    .filter(Boolean)
    .join(' | ');

  if (!formatted) return '';
  const prefix = lang === 'ta' ? 'சங்க வங்கி கணக்கு' : 'Society Bank A/C';
  return `<div style="margin-top: 3px; font-weight: 700; color: #0f766e;">${escapeHtml(prefix)}: ${escapeHtml(formatted)}</div>`;
}

/**
 * Generate A4 Member Milk Purchase & Bank Disbursement Statement PDF (7 / 10 / 15 Days)
 * using TAU-Marutham Unicode Tamil font inside a strictly bordered layout.
 */
export async function generateMemberDisbursementPdf(
  report: MemberPurchaseReport,
  lang: 'ta' | 'en' = 'en',
  intervalLabel?: string,
  selectedSocietyBankAccounts?: SocietyBankAccount[]
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const fromDisplay = formatDateShort(report.fromDate);
  const toDisplay = formatDateShort(report.toDate);
  const periodLabel = intervalLabel
    ? `${intervalLabel} (${fromDisplay} - ${toDisplay})`
    : `${fromDisplay} - ${toDisplay} (${report.intervalDays} ${lang === 'ta' ? 'நாட்கள்' : 'Days'})`;

  const heading =
    lang === 'ta'
      ? 'உறுப்பினர் பால் கொள்முதல் & வங்கி பட்டுவாடா அறிக்கை'
      : 'MEMBER MILK PURCHASE & BANK DISBURSEMENT STATEMENT';

  const socName =
    lang === 'ta'
      ? report.society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்'
      : report.society?.societyNameEn || 'Milk Producers Cooperative Society';

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(report.society, heading, periodLabel, lang),
    `${socName}  •  ${periodLabel}`,
    lang
  );

  // 1. Society Bank Account Details (from Society Profile)
  const usedSocietyBanks = addSocietyBankAccountsTable(
    builder,
    report.society,
    lang,
    selectedSocietyBankAccounts
  );

  // 2. Disbursement Period Summary Table
  builder.addPaginatedTable({
    title: lang === 'ta' ? 'பட்டுவாடா கால சுருக்கம் (Disbursement Summary)' : 'Disbursement Period Summary',
    titleColor: '#0e7490',
    headerBg: '#0e7490',
    columns: [
      { label: lang === 'ta' ? 'விவரம்' : 'Summary Item', widthPct: 52, align: 'left' },
      { label: lang === 'ta' ? 'மதிப்பு / தொகை' : 'Value / Total', widthPct: 48, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'கால அளவு (கணக்கு சுழற்சி)' : 'Collection Period'),
          escapeHtml(`${fromDisplay} to ${toDisplay} (${report.intervalDays} ${lang === 'ta' ? 'நாட்கள்' : 'Days'})`),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'பணம் பெறும் உறுப்பினர்கள் / பதிவுகள்' : 'Active Members / Collection Entries'),
          escapeHtml(`${report.totalMembers} ${lang === 'ta' ? 'உறுப்பினர்கள்' : 'Members'} / ${report.totalEntries} ${lang === 'ta' ? 'பதிவுகள்' : 'Entries'}`),
        ],
        bg: '#f8fafc',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'மொத்த கொள்முதல் பால் அளவு' : 'Total Milk Quantity Collected'),
          escapeHtml(formatLitres(report.totalLitres)),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'வங்கி மூலம் வழங்க வேண்டிய மொத்தத் தொகை' : 'Total Amount Payable via Bank'),
          escapeHtml(formatCurrency(report.totalAmount)),
        ],
        bg: '#dcfce7',
        color: '#14532d',
        bold: true,
      },
    ],
  });

  // 3. Member-wise Aggregated Bank Disbursement Schedule (Bank Name, Account No, IFSC in separate columns)
  const memberRows =
    report.rows.length > 0
      ? report.rows.map((r, i) => ({
          cells: [
            escapeHtml(String(i + 1)),
            escapeHtml(r.memberNo),
            escapeHtml(r.memberName),
            escapeHtml(r.bankName || '-'),
            escapeHtml(r.bankAccountNo || '-'),
            escapeHtml(r.ifscCode || '-'),
            escapeHtml(String(r.activeDays)),
            escapeHtml(formatLitres(r.totalLitres)),
            escapeHtml(formatCurrency(r.totalAmount)),
          ],
          bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
        }))
      : [
          {
            cells: [
              '-',
              '-',
              escapeHtml(
                lang === 'ta'
                  ? 'இந்தக் காலத்தில் உறுப்பினர் பால் கொள்முதல் பதிவுகள் இல்லை'
                  : 'No member milk purchases recorded for this interval'
              ),
              '-',
              '-',
              '-',
              '0',
              escapeHtml(formatLitres(0)),
              escapeHtml(formatCurrency(0)),
            ],
          },
        ];

  builder.addPaginatedTable({
    title:
      lang === 'ta'
        ? 'உறுப்பினர் வாரியான கொள்முதல் & வங்கி பட்டுவாடா பட்டியல்'
        : 'Member-wise Purchase & Bank Payment Schedule',
    continuedTitle:
      lang === 'ta'
        ? 'உறுப்பினர் வாரியான பட்டுவாடா பட்டியல் (தொடர்ச்சி)'
        : 'Member-wise Bank Payment Schedule (cont.)',
    titleColor: '#15803d',
    headerBg: '#15803d',
    columns: [
      { label: lang === 'ta' ? 'வ.எண்' : 'S.No', widthPct: 5, align: 'center' },
      { label: lang === 'ta' ? 'எண்' : 'Mem No', widthPct: 7, align: 'center' },
      { label: lang === 'ta' ? 'உறுப்பினர் பெயர்' : 'Member Name', widthPct: 18, align: 'left' },
      { label: lang === 'ta' ? 'வங்கி பெயர்' : 'Bank Name', widthPct: 13, align: 'left' },
      { label: lang === 'ta' ? 'கணக்கு எண்' : 'Account No', widthPct: 16, align: 'left' },
      { label: lang === 'ta' ? 'IFSC' : 'IFSC Code', widthPct: 13, align: 'left' },
      { label: lang === 'ta' ? 'நாள்' : 'Days', widthPct: 5, align: 'center' },
      { label: lang === 'ta' ? 'பால் (லி.)' : 'Qty (L)', widthPct: 10, align: 'right' },
      { label: lang === 'ta' ? 'தொகை (ரூ.)' : 'Payable (₹)', widthPct: 13, align: 'right' },
    ],
    rows: memberRows,
    footerRow: {
      cells: [
        '',
        escapeHtml(String(report.totalMembers)),
        escapeHtml(lang === 'ta' ? 'மொத்தம் (Grand Total)' : 'Grand Total Payable'),
        '',
        '',
        '',
        escapeHtml(String(report.totalEntries)),
        escapeHtml(formatLitres(report.totalLitres)),
        escapeHtml(formatCurrency(report.totalAmount)),
      ],
      bg: '#dcfce7',
      color: '#14532d',
    },
  });

  if (report.unassignedLitres > 0 || report.unassignedAmount > 0) {
    builder.addHtmlBlock(`
      <div style="margin-top: 6px; margin-bottom: 6px; padding: 6px 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 4px; font-size: 9px; line-height: 1.4; color: #78350f;">
        <strong>${escapeHtml(lang === 'ta' ? 'குறிப்பு (பொது கொள்முதல்)' : 'Note (General / Unassigned Purchase)')}:</strong>
        ${escapeHtml(formatLitres(report.unassignedLitres))} | ${escapeHtml(formatCurrency(report.unassignedAmount))}
        ${escapeHtml(lang === 'ta' ? 'உறுப்பினர் பெயரில்லாத பொது கொள்முதலாக பதியப்பட்டுள்ளது.' : 'recorded without member assignment during this period.')}
      </div>
    `);
  }

  builder.addHtmlBlock(`
    <div style="margin-top: 8px; padding: 7px 10px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 4px; font-size: 9px; line-height: 1.45; color: #14532d;">
      <strong>${escapeHtml(lang === 'ta' ? 'வங்கி பட்டுவாடா சான்று' : 'Bank Disbursement Authorization')}:</strong>
      ${escapeHtml(
        lang === 'ta'
          ? `மேற்கண்ட ${report.totalMembers} உறுப்பினர்களுக்கு மொத்தம் ${formatCurrency(report.totalAmount)} (${formatLitres(report.totalLitres)}) வங்கி மூலம் பட்டுவாடா செய்ய பரிந்துரைக்கப்படுகிறது.`
          : `Certified for bank disbursement / NEFT transfer of ${formatCurrency(report.totalAmount)} across ${report.totalMembers} members for ${formatLitres(report.totalLitres)} collected between ${fromDisplay} and ${toDisplay}.`
      )}
      ${formatSocietyBankSummaryLine(usedSocietyBanks, lang)}
    </div>
  `);

  builder.addHtmlBlock(buildSignaturesBlockHtml(report.society, lang));

  return await builder.savePdf(`Member_Disbursement_${report.fromDate}_to_${report.toDate}.pdf`);
}

/**
 * Generate A4 Member Monthly / Periodic Incentive Payout Statement PDF
 * calculating member incentive = poured litres * common per-litre rate.
 */
export async function generateMemberIncentivePdf(
  report: MemberIncentiveReport,
  lang: 'ta' | 'en' = 'en',
  periodLabel?: string,
  selectedSocietyBankAccounts?: SocietyBankAccount[]
): Promise<DownloadResult> {
  await ensureMaruthamPdfFonts();

  const fromDisplay = formatDateShort(report.fromDate);
  const toDisplay = formatDateShort(report.toDate);
  const isMonth = isFullCalendarMonth(report.fromDate, report.toDate);
  const monthText = isMonth ? formatMonthYearLabel(report.fromDate, lang) : '';

  const rateText = `${formatCurrency(report.incentivePerLitre)} / ${lang === 'ta' ? 'லி.' : 'L'}`;
  const computedPeriod = periodLabel
    ? periodLabel
    : monthText
    ? `${monthText} (${fromDisplay} - ${toDisplay})`
    : `${fromDisplay} - ${toDisplay} (${report.intervalDays} ${lang === 'ta' ? 'நாட்கள்' : 'Days'})`;
  const subBadge = `${computedPeriod}  •  ${rateText}`;

  const heading =
    lang === 'ta'
      ? 'உறுப்பினர் பால் ஊக்கத்தொகை பட்டுவாடா அறிக்கை'
      : 'MEMBER MILK INCENTIVE PAYOUT STATEMENT';

  const socName =
    lang === 'ta'
      ? report.society?.societyNameTa || 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்'
      : report.society?.societyNameEn || 'Milk Producers Cooperative Society';

  const builder = new BorderedA4DocumentBuilder(
    buildSocietyHeaderHtml(report.society, heading, subBadge, lang),
    `${socName}  •  ${computedPeriod}  •  ${rateText}`,
    lang
  );

  // 1. Society Bank Account Details (from Society Profile)
  const usedSocietyBanks = addSocietyBankAccountsTable(
    builder,
    report.society,
    lang,
    selectedSocietyBankAccounts
  );

  // 2. Incentive Payout Summary Table
  builder.addPaginatedTable({
    title:
      lang === 'ta'
        ? 'ஊக்கத்தொகை கால & வீதச் சுருக்கம் (Incentive Payout Summary)'
        : 'Incentive Payout Summary',
    titleColor: '#7c2d12',
    headerBg: '#b45309',
    columns: [
      { label: lang === 'ta' ? 'விவரம்' : 'Summary Item', widthPct: 52, align: 'left' },
      { label: lang === 'ta' ? 'மதிப்பு / தொகை' : 'Value / Total', widthPct: 48, align: 'right' },
    ],
    rows: [
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'ஊக்கத்தொகை காலம் (Period)' : 'Incentive Period'),
          escapeHtml(
            monthText
              ? `${monthText} (${fromDisplay} to ${toDisplay})`
              : `${fromDisplay} to ${toDisplay} (${report.intervalDays} ${lang === 'ta' ? 'நாட்கள்' : 'Days'})`
          ),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'அனைவருக்கும் பொது ஊக்கத்தொகை வீதம் (லிட்டருக்கு)' : 'Common Incentive Rate per Litre'),
          escapeHtml(rateText),
        ],
        bg: '#fffbeb',
        bold: true,
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'உறுப்பினர்கள் / பதிவுகள்' : 'Eligible Members / Collection Entries'),
          escapeHtml(`${report.totalMembers} ${lang === 'ta' ? 'உறுப்பினர்கள்' : 'Members'} / ${report.totalEntries} ${lang === 'ta' ? 'பதிவுகள்' : 'Entries'}`),
        ],
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'மொத்த ஊற்றிய பால் அளவு' : 'Total Milk Poured (Litres)'),
          escapeHtml(formatLitres(report.totalLitres)),
        ],
        bg: '#f8fafc',
      },
      {
        cells: [
          escapeHtml(lang === 'ta' ? 'வழங்க வேண்டிய மொத்த ஊக்கத்தொகை' : 'Total Incentive Amount Payable'),
          escapeHtml(formatCurrency(report.totalIncentiveAmount)),
        ],
        bg: '#fef3c7',
        color: '#78350f',
        bold: true,
      },
    ],
  });

  // 3. Member-wise Incentive Schedule Table
  const incentiveRows =
    report.rows.length > 0
      ? report.rows.map((r, i) => ({
          cells: [
            escapeHtml(String(i + 1)),
            escapeHtml(r.memberNo),
            escapeHtml(r.memberName),
            escapeHtml(r.bankName || '-'),
            escapeHtml(r.bankAccountNo || '-'),
            escapeHtml(r.ifscCode || '-'),
            escapeHtml(formatLitres(r.totalLitres)),
            escapeHtml(formatCurrency(r.incentivePerLitre)),
            escapeHtml(formatCurrency(r.incentiveAmount)),
          ],
          bg: i % 2 === 1 ? '#f8fafc' : '#ffffff',
        }))
      : [
          {
            cells: [
              '-',
              '-',
              escapeHtml(
                lang === 'ta'
                  ? 'இந்தக் காலத்தில் உறுப்பினர் பால் கொள்முதல் பதிவுகள் இல்லை'
                  : 'No member milk collections recorded for this period'
              ),
              '-',
              '-',
              '-',
              escapeHtml(formatLitres(0)),
              escapeHtml(formatCurrency(report.incentivePerLitre)),
              escapeHtml(formatCurrency(0)),
            ],
          },
        ];

  builder.addPaginatedTable({
    title:
      lang === 'ta'
        ? 'உறுப்பினர் வாரியான பால் அளவு & ஊக்கத்தொகை பட்டுவாடா பட்டியல்'
        : 'Member-wise Poured Litres & Incentive Payout Schedule',
    continuedTitle:
      lang === 'ta'
        ? 'உறுப்பினர் வாரியான ஊக்கத்தொகை பட்டியல் (தொடர்ச்சி)'
        : 'Member-wise Incentive Payout Schedule (cont.)',
    titleColor: '#92400e',
    headerBg: '#b45309',
    columns: [
      { label: lang === 'ta' ? 'வ.எண்' : 'S.No', widthPct: 5, align: 'center' },
      { label: lang === 'ta' ? 'எண்' : 'Mem No', widthPct: 7, align: 'center' },
      { label: lang === 'ta' ? 'உறுப்பினர் பெயர்' : 'Member Name', widthPct: 17, align: 'left' },
      { label: lang === 'ta' ? 'வங்கி பெயர்' : 'Bank Name', widthPct: 13, align: 'left' },
      { label: lang === 'ta' ? 'கணக்கு எண்' : 'Account No', widthPct: 15, align: 'left' },
      { label: lang === 'ta' ? 'IFSC' : 'IFSC Code', widthPct: 12, align: 'left' },
      { label: lang === 'ta' ? 'பால் (லி.)' : 'Poured (L)', widthPct: 10, align: 'right' },
      { label: lang === 'ta' ? 'வீதம்/லி.' : 'Rate/L', widthPct: 8, align: 'right' },
      { label: lang === 'ta' ? 'ஊக்கத்தொகை' : 'Incentive (₹)', widthPct: 13, align: 'right' },
    ],
    rows: incentiveRows,
    footerRow: {
      cells: [
        '',
        escapeHtml(String(report.totalMembers)),
        escapeHtml(lang === 'ta' ? 'மொத்த ஊக்கத்தொகை' : 'Grand Total Incentive'),
        '',
        '',
        '',
        escapeHtml(formatLitres(report.totalLitres)),
        escapeHtml(formatCurrency(report.incentivePerLitre)),
        escapeHtml(formatCurrency(report.totalIncentiveAmount)),
      ],
      bg: '#fef3c7',
      color: '#78350f',
    },
  });

  if (report.unassignedLitres > 0 || report.unassignedAmount > 0) {
    builder.addHtmlBlock(`
      <div style="margin-top: 6px; margin-bottom: 6px; padding: 6px 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 4px; font-size: 9px; line-height: 1.4; color: #78350f;">
        <strong>${escapeHtml(lang === 'ta' ? 'குறிப்பு (பொது கொள்முதல்)' : 'Note (General / Unassigned Purchase)')}:</strong>
        ${escapeHtml(formatLitres(report.unassignedLitres))} | ${escapeHtml(formatCurrency(report.unassignedAmount))}
        ${escapeHtml(lang === 'ta' ? 'உறுப்பினர் பெயரில்லாத பொது கொள்முதலாக உள்ளதால் ஊக்கத்தொகையில் சேர்க்கப்படவில்லை.' : 'recorded without member assignment and excluded from member incentive payout.')}
      </div>
    `);
  }

  builder.addHtmlBlock(`
    <div style="margin-top: 8px; padding: 7px 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 4px; font-size: 9px; line-height: 1.45; color: #78350f;">
      <strong>${escapeHtml(lang === 'ta' ? 'ஊக்கத்தொகை பட்டுவாடா சான்று' : 'Incentive Payout Authorization')}:</strong>
      ${escapeHtml(
        lang === 'ta'
          ? `மேற்கண்ட ${report.totalMembers} உறுப்பினர்களுக்கு ${formatLitres(report.totalLitres)} பாலுக்கு லிட்டர் ஒன்றுக்கு ${formatCurrency(report.incentivePerLitre)} வீதம் மொத்த ஊக்கத்தொகை ${formatCurrency(report.totalIncentiveAmount)} பட்டுவாடா செய்ய பரிந்துரைக்கப்படுகிறது.`
          : `Certified for incentive disbursement of ${formatCurrency(report.totalIncentiveAmount)} across ${report.totalMembers} members for ${formatLitres(report.totalLitres)} poured between ${fromDisplay} and ${toDisplay} at ${formatCurrency(report.incentivePerLitre)} per litre.`
      )}
      ${formatSocietyBankSummaryLine(usedSocietyBanks, lang)}
    </div>
  `);

  builder.addHtmlBlock(buildSignaturesBlockHtml(report.society, lang));

  return await builder.savePdf(`Member_Incentive_${report.fromDate}_to_${report.toDate}.pdf`);
}
