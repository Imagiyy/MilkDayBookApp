/**
 * Date Utilities for Milk Producers Cooperative Society Financial Year
 * Financial Year is always 1 April to 31 March.
 */

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Check if the financial year containing startYear (startYear to startYear+1)
 * includes a 29 February. (Feb belongs to startYear + 1).
 */
export function isFinancialYearLeap(startYear: number): boolean {
  return isLeapYear(startYear + 1);
}

export function getDaysInFinancialYear(startYear: number): number {
  return isFinancialYearLeap(startYear) ? 366 : 365;
}

/**
 * Generate all dates from 1 April of startYear to 31 March of startYear+1
 * in YYYY-MM-DD format.
 */
export function generateDatesForFinancialYear(startYear: number): string[] {
  const dates: string[] = [];
  const startDate = new Date(Date.UTC(startYear, 3, 1)); // 1 April (month 3 is April in 0-indexed)
  const endDate = new Date(Date.UTC(startYear + 1, 2, 31)); // 31 March (month 2 is March in 0-indexed)

  const current = new Date(startDate);
  while (current <= endDate) {
    const yyyy = current.getUTCFullYear();
    const mm = String(current.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(current.getUTCDate()).padStart(2, '0');
    dates.push(`${yyyy}-${mm}-${dd}`);
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

/**
 * Format date for display:
 * English: "14 Apr 2026, Tue"
 * Tamil: "14 ஏப் 2026, செவ்வாய்"
 */
export function formatDateDisplay(dateStr: string, lang: 'ta' | 'en' = 'en'): string {
  if (!dateStr) return '';
  const [yyyy, mm, dd] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(yyyy, mm - 1, dd));

  const monthEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthTa = ['ஜன', 'பிப்', 'மார்ச்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'];

  const dayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayTa = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];

  const monthName = lang === 'ta' ? monthTa[mm - 1] : monthEn[mm - 1];
  const dayName = lang === 'ta' ? dayTa[date.getUTCDay()] : dayEn[date.getUTCDay()];

  return `${dd} ${monthName} ${yyyy} (${dayName})`;
}

/**
 * Short date: DD/MM/YYYY
 */
export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const [yyyy, mm, dd] = dateStr.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Compare two dates in "YYYY-MM-DD"
 */
export function compareDates(dateA: string, dateB: string): number {
  return dateA.localeCompare(dateB);
}

/**
 * Today's date in "YYYY-MM-DD"
 */
export function getTodayString(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Suggest current financial year start year
 * If current month is Jan, Feb, Mar (0, 1, 2) -> startYear is previous year
 * Otherwise startYear is current year.
 */
export function getCurrentFinancialYearStart(): number {
  const now = new Date();
  const month = now.getMonth(); // 0 is Jan, 3 is Apr
  const year = now.getFullYear();
  if (month < 3) {
    return year - 1;
  }
  return year;
}

/**
 * Add signed calendar days to a "YYYY-MM-DD" date string using UTC arithmetic.
 */
export function addDaysToDate(dateStr: string, days: number): string {
  const [yyyy, mm, dd] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(yyyy, mm - 1, dd + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Inclusive calendar day count between two "YYYY-MM-DD" strings.
 */
export function getInclusiveDaysCount(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate) return 0;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const startMs = Date.UTC(fy, fm - 1, fd);
  const endMs = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((endMs - startMs) / 86400000) + 1);
}

/**
 * Return the last calendar date ("YYYY-MM-DD") of the month containing dateStr.
 */
export function getMonthEndDate(dateStr: string): string {
  const [yyyy, mm] = dateStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(yyyy, mm, 0));
  const y = lastDay.getUTCFullYear();
  const m = String(lastDay.getUTCMonth() + 1).padStart(2, '0');
  const d = String(lastDay.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Build quick dairy cooperative billing cycle ranges for the reference date's month.
 */
export function getBillingCyclePresets(
  referenceDate: string,
  intervalDays: 7 | 10 | 15
): { label: string; fromDate: string; toDate: string }[] {
  const [yyyy, mm] = referenceDate.split('-');
  const prefix = `${yyyy}-${mm}`;
  const monthEnd = getMonthEndDate(referenceDate);
  const lastDayNum = Number(monthEnd.slice(8, 10));

  if (intervalDays === 7) {
    return [
      { label: 'Days 1–7', fromDate: `${prefix}-01`, toDate: `${prefix}-07` },
      { label: 'Days 8–14', fromDate: `${prefix}-08`, toDate: `${prefix}-14` },
      { label: 'Days 15–21', fromDate: `${prefix}-15`, toDate: `${prefix}-21` },
      { label: `Days 22–${lastDayNum}`, fromDate: `${prefix}-22`, toDate: monthEnd },
    ];
  }

  if (intervalDays === 10) {
    return [
      { label: 'Days 1–10', fromDate: `${prefix}-01`, toDate: `${prefix}-10` },
      { label: 'Days 11–20', fromDate: `${prefix}-11`, toDate: `${prefix}-20` },
      { label: `Days 21–${lastDayNum}`, fromDate: `${prefix}-21`, toDate: monthEnd },
    ];
  }

  return [
    { label: 'Days 1–15', fromDate: `${prefix}-01`, toDate: `${prefix}-15` },
    { label: `Days 16–${lastDayNum}`, fromDate: `${prefix}-16`, toDate: monthEnd },
  ];
}

