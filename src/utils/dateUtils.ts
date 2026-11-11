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

