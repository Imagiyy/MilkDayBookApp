export type Language = 'ta' | 'en';

export type EntryStatus = 'not_started' | 'draft' | 'completed' | 'needs_review';

export type YearStatus = 'open' | 'locked' | 'archived';

export type HeadCategory = 'credit' | 'debit';

export interface AccountHead {
  code: string;
  nameEn: string;
  nameTa: string;
  category: HeadCategory;
  sortOrder: number;
  active: boolean;
  requiresDescription: boolean;
  autoPopulatedFrom?: 'localSalesAmount';
}

export interface FinancialYear {
  id?: number;
  societyId?: number;
  name: string; // e.g. "2026-2027"
  startYear: number; // e.g. 2026
  startDate: string; // "YYYY-04-01"
  endDate: string; // "YYYY-03-31"
  openingBalance: number; // 1 April manual opening balance
  status: YearStatus;
  totalDays: number; // 365 or 366
  createdAt: string;
  updatedAt: string;
}

export interface DayHeadAmount {
  id?: number;
  societyId?: number;
  dayEntryId?: number;
  financialYearId: number;
  date: string; // "YYYY-MM-DD"
  headCode: string;
  amount: number;
  description?: string;
}

export interface MilkExtraEntry {
  id: string;
  label: string;
  litres: number;
  amount: number;
  category?: 'purchase' | 'local_sale' | 'union_sale';
}

export interface Member {
  id?: number;
  societyId: number;
  memberNo: string;
  name: string;
  phone?: string;
  bankName?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemberPurchaseEntry {
  id: string;
  memberId?: number;
  memberNo: string;
  memberName: string;
  litres: number;
  amount: number;
}

export interface MemberReportDailyItem {
  date: string;
  litres: number;
  amount: number;
  entriesCount: number;
}

export interface MemberAggregatedRow {
  key: string;
  memberId?: number;
  memberNo: string;
  memberName: string;
  phone?: string;
  bankName?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  activeDays: number;
  entriesCount: number;
  totalLitres: number;
  totalAmount: number;
  dailyBreakdown: MemberReportDailyItem[];
}

export interface MemberPurchaseReport {
  society?: SocietySettings;
  fromDate: string;
  toDate: string;
  intervalDays: number;
  totalMembers: number;
  totalEntries: number;
  totalLitres: number;
  totalAmount: number;
  unassignedLitres: number;
  unassignedAmount: number;
  rows: MemberAggregatedRow[];
}

export interface MemberDisbursementRow extends MemberAggregatedRow {
  dueAmount: number;
  deductionAmount: number;
  netPayableAmount: number;
}

export interface MemberDisbursementReport {
  society?: SocietySettings;
  fromDate: string;
  toDate: string;
  intervalDays: number;
  totalMembers: number;
  totalEntries: number;
  totalLitres: number;
  totalDueAmount: number;
  totalDeductionAmount: number;
  totalNetPayableAmount: number;
  unassignedLitres: number;
  unassignedAmount: number;
  rows: MemberDisbursementRow[];
}

export interface MemberIncentiveRow extends MemberAggregatedRow {
  incentivePerLitre: number;
  incentiveAmount: number;
}

export interface MemberIncentiveReport {
  society?: SocietySettings;
  fromDate: string;
  toDate: string;
  intervalDays: number;
  incentivePerLitre: number;
  totalMembers: number;
  totalEntries: number;
  totalLitres: number;
  totalPurchaseAmount: number;
  totalIncentiveAmount: number;
  unassignedLitres: number;
  unassignedAmount: number;
  rows: MemberIncentiveRow[];
}

export interface DayEntry {
  id?: number;
  societyId?: number;
  financialYearId: number;
  date: string; // "YYYY-MM-DD"
  dayNumber: number; // 1 to 365/366
  openingBalance: number;
  
  // Milk Section
  milkPurchaseLitres: number;
  milkPurchaseAmount: number;
  memberPurchases?: MemberPurchaseEntry[];
  localSalesLitres: number;
  localSalesAmount: number;
  unionSalesLitres: number;
  unionSalesAmount: number;
  freeGiftLitres: number;
  freeGiftAmount: number;
  freeGiftRemarks?: string;
  extraMilkPurchases?: MilkExtraEntry[];
  extraMilkSales?: MilkExtraEntry[];

  // Head Totals
  totalCredit: number;
  totalDebit: number;
  closingBalance: number;
  
  status: EntryStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocietyBankAccount {
  id: string;
  bankName: string;
  branchName: string;
  accountNo: string;
  ifscCode: string;
}

export interface SocietySettings {
  id?: number;
  societyNameTa: string;
  societyNameEn: string;
  registrationNumber: string;
  addressTa: string;
  addressEn: string;
  secretaryName: string;
  presidentName: string;
  contactNumber: string;
  bankName?: string;
  bankBranch?: string;
  bankAccountNo?: string;
  ifscCode?: string;
  bankAccounts?: SocietyBankAccount[];
  appPin?: string;
  usePin: boolean;
  customHeadNames?: Record<string, { nameEn?: string; nameTa?: string }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface OtherHeadItem {
  key: string; // e.g. "C17", "C17_2", "D29", "D29_2"
  category: 'credit' | 'debit';
  description: string; // custom heading name
  amount: number;
}

export interface MonthSummary {
  monthKey: string; // e.g. "2026-04"
  monthNameEn: string;
  monthNameTa: string;
  year: number;
  daysCount: number;
  completedDays: number;
  openingBalance: number;
  closingBalance: number;
  totalMilkPurchaseLitres: number;
  totalMilkPurchaseAmount: number;
  totalLocalSalesLitres: number;
  totalLocalSalesAmount: number;
  totalUnionSalesLitres: number;
  totalUnionSalesAmount: number;
  totalCredit: number;
  totalDebit: number;
}

export interface HeadDetailEntry {
  date: string;
  amount: number;
  description?: string;
  headCode: string;
}

export interface HeadSummary {
  head: AccountHead;
  annualTotal: number;
  entriesCount: number;
  descriptions?: { date: string; amount: number; description: string }[];
  entries: HeadDetailEntry[];
}

export interface AnnualReportData {
  financialYear: FinancialYear;
  society?: SocietySettings;
  totalDays: number;
  completedDays: number;
  draftDays: number;
  notStartedDays: number;
  needsReviewDays: number;
  
  // Opening & Closing
  openingBalanceOnApril1: number;
  closingBalanceOnMarch31: number;
  annualTotalCredit: number;
  annualTotalDebit: number;
  calculatedClosingBalance: number;
  isReconciled: boolean;
  reconciliationDifference: number;

  // Milk Summary
  totalMilkPurchaseLitres: number;
  totalMilkPurchaseAmount: number;
  totalLocalSalesLitres: number;
  totalLocalSalesAmount: number;
  totalUnionSalesLitres: number;
  totalUnionSalesAmount: number;
  totalFreeGiftLitres: number;
  totalFreeGiftAmount: number;
  
  // Head summaries
  creditSummaries: HeadSummary[];
  debitSummaries: HeadSummary[];
  monthSummaries: MonthSummary[];
}

