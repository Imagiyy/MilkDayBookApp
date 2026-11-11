import { Language } from '../types';

export const translations = {
  en: {
    // App Bar & Brand
    appTitle: 'Milk Day Book',
    appSubtitle: 'Milk Producers Cooperative Society',
    tagline: 'Cooperative Society Daily Accounting System',
    offlineBadge: 'Offline Local Storage',
    
    // Navigation Tabs
    navDaily: 'Daily Entry',
    navCalendar: 'Calendar / Days',
    navAnnual: 'Annual Report',
    navYears: 'Financial Years',
    navSettings: 'Settings',
    navBackup: 'Backup & Restore',

    // Financial Year
    financialYear: 'Financial Year',
    selectYear: 'Select Financial Year',
    createYear: 'Create Financial Year',
    startYear: 'Starting Year (1 April)',
    normalYear: 'Normal Year (365 days)',
    leapYear: 'Leap Year (366 days)',
    yearName: 'Financial Year Name',
    openingBalanceApril1: 'Opening Balance on 1 April',
    openingBalanceHint: 'Enter initial cash in hand as on 1 April',
    yearStatus: 'Status',
    statusOpen: 'Open',
    statusLocked: 'Locked',
    statusArchived: 'Archived',
    totalDaysLabel: 'Total Days',
    completedDaysLabel: 'Completed Days',
    draftDaysLabel: 'Drafts',
    needsReviewLabel: 'Needs Review',
    notStartedLabel: 'Not Started',
    lockYear: 'Lock Financial Year',
    unlockYear: 'Unlock Financial Year',
    lockConfirmText: 'Locking prevents unintentional edits. You can unlock it anytime with confirmation.',
    deleteYear: 'Delete Year',
    deleteYearConfirm: 'Are you sure you want to delete this financial year? All daily entries will be permanently deleted.',

    // Calendar & Day List
    searchDate: 'Search date (e.g. 14 Apr or 2026-04-14)...',
    filterAll: 'All Days',
    filterIncomplete: 'Pending Days',
    filterCompleted: 'Completed',
    filterNeedsReview: 'Needs Review',
    jumpToToday: 'Jump to Today',
    jumpToLatest: 'Latest Active',
    dayNumber: 'Day',
    date: 'Date',
    openingBalShort: 'Opening',
    creditShort: 'Credit (+)',
    debitShort: 'Debit (-)',
    closingBalShort: 'Closing',
    
    // Daily Entry Screen
    dailyEntryTitle: 'Daily Day Book',
    dayStatusNotStarted: 'Not Started',
    dayStatusDraft: 'Draft',
    dayStatusCompleted: 'Completed',
    dayStatusNeedsReview: 'Needs Review',
    markAsCompleted: 'Mark as Completed',
    saveAsDraft: 'Save as Draft',
    copyPrevDay: 'Copy Previous Day Entries',
    copyPrevDayConfirm: 'This will copy milk figures and non-zero heads from the previous day. Existing entries will be overwritten. Proceed?',
    prevDay: 'Previous Day',
    nextDay: 'Next Day',
    openingBalanceReadOnly: 'Opening Balance (Carried from previous day closing)',
    openingBalanceManual1Apr: 'Opening Balance (1 April Manual Entry)',

    // Sections
    sectionMilk: 'Milk Transactions',
    sectionCredit: 'Credit Receipts (+)',
    sectionDebit: 'Debit Payments (-)',
    sectionSummary: 'Calculation & Summary',

    // Milk Fields
    milkPurchaseLitres: 'Milk Purchase Litres',
    milkPurchaseAmount: 'Milk Purchase Amount',
    milkLocalSalesLitres: 'Milk Local Sales Litres',
    milkLocalSalesAmount: 'Milk Local Sales Amount',
    localSalesAutoNotice: 'Amount automatically credits to C01: Local Sale',
    milkUnionSalesLitres: 'Milk Union Sales Litres',
    milkUnionSalesAmount: 'Milk Union Sales Amount',
    freeGiftLitres: 'Employee Free Gift Litres',
    freeGiftAmount: 'Employee Free Gift Amount',
    freeGiftRemarks: 'Gift Details / Remarks',
    freeGiftAuditNotice: 'Free gift is recorded for audit/reporting and does not deduct cash by default.',
    
    // Milk Summary Cards
    totalMilkLitres: 'Total Litres Handled',
    milkBalanceLitres: 'Milk Balance (Purchase - Local - Union - Gift)',
    milkDeficitWarning: 'Notice: Sales + Gift exceeds Purchased litres!',

    // Heads
    headCode: 'Code',
    headName: 'Account Head',
    headAmount: 'Amount (₹)',
    headDescription: 'Description / Narration',
    descriptionRequired: 'Description is mandatory when amount is entered!',
    showZeroHeads: 'Show all account heads',
    hideZeroHeads: 'Hide zero value heads',
    onlyActiveHeads: 'Showing active heads with values',

    // Totals Bar
    totalCredit: 'Total Credit (Varavu)',
    totalDebit: 'Total Debit (Selavu)',
    closingBalance: 'Closing Balance',
    negativeBalanceWarning: 'Warning: Closing balance is negative! Society cash in hand should not be below zero.',
    negativeBalanceConfirm: 'Do you want to proceed and save with a negative balance?',
    recalculationNotice: 'Note: Saving earlier dates automatically recalculates all future opening and closing balances.',

    // Remarks
    dailyRemarks: 'Daily Remarks / Notes',
    saveEntry: 'Save Day Book',
    saving: 'Saving...',
    savedSuccess: 'Day Book saved successfully!',

    // Annual Report
    annualReportTitle: 'Annual Day Book Report',
    printReport: 'Print / Save PDF',
    exportCsv: 'Export CSV',
    exportJson: 'Export Backup JSON',
    reconciliationTitle: 'Closing Balance Reconciliation',
    reconciledSuccess: 'Balanced: Calculated Closing Balance matches 31 March Closing Balance!',
    reconciliationMismatch: 'Discrepancy detected: Please review entries between 1 April and 31 March.',
    annualCreditSummary: 'Annual Credit Heads Summary',
    annualDebitSummary: 'Annual Debit Heads Summary',
    milkYearSummary: 'Annual Milk Transaction Summary',
    societySummary: 'Society Details & Endorsement',
    secretarySignature: 'Secretary Signature',
    presidentSignature: 'President Signature',

    // Backup & Restore
    backupRestoreTitle: 'Backup & Restore Data',
    backupDescription: 'Your data is securely stored in this browser/device. Always create a backup file regularly to prevent data loss.',
    exportBackupButton: 'Download Complete JSON Backup',
    importBackupButton: 'Restore from Backup File',
    importBackupWarning: 'Restoring will replace existing financial year data with the file content. Ensure you have saved your current work.',
    demoDataTitle: 'Sample Demo Data',
    demoDataDesc: 'Load a complete financial year with sample milk transactions and account head entries to test all features.',
    loadDemoData: 'Load Sample Demo Data',
    confirmLoadDemo: 'Load sample data for FY 2026-2027? (Any existing 2026-2027 will be updated)',
    clearAllData: 'Clear All App Data',
    clearAllConfirm: 'DANGER: This will delete all financial years, daily entries, and settings. Are you completely sure?',

    // Settings
    settingsTitle: 'Society Profile & Settings',
    societyNameTa: 'Society Name (Tamil)',
    societyNameEn: 'Society Name (English)',
    regNo: 'Registration Number',
    societyAddress: 'Society Address',
    presidentName: 'President Name',
    secretaryName: 'Secretary Name',
    contactNumber: 'Phone / Mobile',
    securityPin: 'Security App PIN',
    enablePin: 'Enable PIN lock on launch',
    saveSettings: 'Save Society Settings',
    settingsSaved: 'Settings saved successfully!',

    // Multiple Societies
    switchSociety: 'Switch Society',
    allSocieties: 'All Societies',
    addSociety: 'Add New Society',
    deleteSociety: 'Delete Society',
    deleteSocietyConfirm: 'Are you sure you want to delete this society and all its financial years and daily entries?',
    societyCreated: 'New society created successfully!',
    currentSociety: 'Active Society',
    cannotDeleteLastSociety: 'Cannot delete the only remaining society.',

    // Multiple Others & Formula
    addOtherCredit: '+ Add Other Credit Heading',
    addOtherDebit: '+ Add Other Debit Heading',
    otherCreditTitle: 'Other Credit Receipts (Custom Heads)',
    otherDebitTitle: 'Other Debit Payments (Custom Heads)',
    customHeadName: 'Heading Name / Description',
    formulaHelper: 'Formula Calculator (e.g. =100 x 32)',
    formulaResult: 'Calculated Result',

    // Common Buttons
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    edit: 'Edit',
    delete: 'Delete',
    back: 'Back',
    all: 'All',
    search: 'Search',
    reset: 'Reset',
  },
  ta: {
    // App Bar & Brand
    appTitle: 'பால் தினசரி குறிப்பேடு',
    appSubtitle: 'பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்',
    tagline: 'கூட்டுறவு சங்க நாள் குறிப்பேடு & கணக்கு முறைமை',
    offlineBadge: 'ஆஃப்லைன் உள்ளக சேமிப்பு',

    // Navigation Tabs
    navDaily: 'தினசரி பதிவு',
    navCalendar: 'நாட்காட்டி / பட்டியல்',
    navAnnual: 'ஆண்டு அறிக்கை',
    navYears: 'நிதியாண்டுகள்',
    navSettings: 'அமைப்புகள்',
    navBackup: 'காப்பு & மீட்டல்',

    // Financial Year
    financialYear: 'நிதியாண்டு',
    selectYear: 'நிதியாண்டைத் தேர்ந்தெடுக்கவும்',
    createYear: 'புதிய நிதியாண்டு உருவாக்குக',
    startYear: 'தொடக்க ஆண்டு (ஏப்ரல் 1)',
    normalYear: 'சாதாரண ஆண்டு (365 நாட்கள்)',
    leapYear: 'லீப் ஆண்டு (366 நாட்கள்)',
    yearName: 'நிதியாண்டின் பெயர்',
    openingBalanceApril1: 'ஏப்ரல் 1 தொடக்க இருப்பு (ரூ.)',
    openingBalanceHint: 'ஏப்ரல் 1 அன்று உள்ள கையிருப்பு ரொக்கத்தை உள்ளிடவும்',
    yearStatus: 'நிலை',
    statusOpen: 'செயலில் (Open)',
    statusLocked: 'பூட்டப்பட்டது (Locked)',
    statusArchived: 'காப்பகப்படுத்தப்பட்டது',
    totalDaysLabel: 'மொத்த நாட்கள்',
    completedDaysLabel: 'முடிவடைந்த நாட்கள்',
    draftDaysLabel: 'வரைவு (Drafts)',
    needsReviewLabel: 'மறுஆய்வு தேவை',
    notStartedLabel: 'தொடங்கப்படாதவை',
    lockYear: 'நிதியாண்டைப் பூட்டு',
    unlockYear: 'நிதியாண்டைத் திற',
    lockConfirmText: 'பூட்டினால் தவறுதலாக எடிட் செய்வது தடுக்கப்படும். எப்போது வேண்டுமானாலும் மீண்டும் திறக்கலாம்.',
    deleteYear: 'நிதியாண்டை நீக்கு',
    deleteYearConfirm: 'இந்த நிதியாண்டை நிச்சயமாக நீக்க வேண்டுமா? அனைத்து தினசரி பதிவுகளும் நிரந்தரமாக நீக்கப்படும்.',

    // Calendar & Day List
    searchDate: 'தேதியைத் தேடுக (எ.கா. 14 Apr அல்லது 2026-04-14)...',
    filterAll: 'அனைத்து நாட்கள்',
    filterIncomplete: 'நிலுவை நாட்கள்',
    filterCompleted: 'முடிவடைந்தவை',
    filterNeedsReview: 'மறுஆய்வு தேவைப்படுபவை',
    jumpToToday: 'இன்றைய தேதிக்கு செல்க',
    jumpToLatest: 'கடைசி பதிவு',
    dayNumber: 'நாள்',
    date: 'தேதி',
    openingBalShort: 'தொடக்க இருப்பு',
    creditShort: 'வரவு (+)',
    debitShort: 'செலவு (-)',
    closingBalShort: 'இறுதி இருப்பு',

    // Daily Entry Screen
    dailyEntryTitle: 'தினசரி குறிப்பேடு பதிவு',
    dayStatusNotStarted: 'தொடங்கப்படவில்லை',
    dayStatusDraft: 'வரைவு (Draft)',
    dayStatusCompleted: 'முழுமை பெற்றது',
    dayStatusNeedsReview: 'மறுஆய்வு தேவை',
    markAsCompleted: 'முழுமை பெற்றதாக சேமிக்க',
    saveAsDraft: 'வரைவாக சேமிக்க',
    copyPrevDay: 'முந்தைய நாள் பதிவுகளை நகலெடு',
    copyPrevDayConfirm: 'முந்தைய நாளின் பால் அளவுகளும் வரவு செலவு தலைப்புகளும் நகலெடுக்கப்படும். தற்போதைய உள்ளீடுகள் மாற்றப்படும். தொடரலாமா?',
    prevDay: 'முந்தைய நாள்',
    nextDay: 'அடுத்த நாள்',
    openingBalanceReadOnly: 'தொடக்க இருப்பு (முந்தைய நாள் இறுதி இருப்பு தானாக வந்தது)',
    openingBalanceManual1Apr: 'தொடக்க இருப்பு (ஏப்ரல் 1 நேரடி உள்ளீடு)',

    // Sections
    sectionMilk: 'பால் கொடுக்கல் வாங்கல் விவரம்',
    sectionCredit: 'வரவு இனங்கள் (+)',
    sectionDebit: 'செலவு இனங்கள் (-)',
    sectionSummary: 'கணக்கீடு மற்றும் சுருக்கம்',

    // Milk Fields
    milkPurchaseLitres: 'பால் கொள்முதல் (லிட்டர்)',
    milkPurchaseAmount: 'கொள்முதல் தொகை (ரூ.)',
    milkLocalSalesLitres: 'உள்ளூர் விற்பனை (லிட்டர்)',
    milkLocalSalesAmount: 'உள்ளூர் விற்பனை தொகை (ரூ.)',
    localSalesAutoNotice: 'இந்த தொகை தானாக C01: உள்ளூர் விற்பனை வரவில் சேர்க்கப்படும்',
    milkUnionSalesLitres: 'ஒன்றிய விற்பனை (ஆவின்) லிட்டர்',
    milkUnionSalesAmount: 'ஒன்றிய விற்பனை தொகை (ரூ.)',
    freeGiftLitres: 'பணியாளர் இலவச பால் (லிட்டர்)',
    freeGiftAmount: 'இலவச பால் மதிப்பு (ரூ.)',
    freeGiftRemarks: 'இலவச பால் விவரம் / குறிப்பு',
    freeGiftAuditNotice: 'இலவச பால் தணிக்கை கணக்கீட்டிற்கு மட்டுமே; பண வரவில் சேராது.',

    // Milk Summary Cards
    totalMilkLitres: 'கையாளப்பட்ட மொத்த பால்',
    milkBalanceLitres: 'பால் இருப்பு (கொள்முதல் - உள்ளூர் - ஒன்றியம் - இலவசம்)',
    milkDeficitWarning: 'கவனம்: விற்பனை + இலவச பால் கொள்முதலை விட அதிகமாக உள்ளது!',

    // Heads
    headCode: 'குறியீடு',
    headName: 'கணக்கு தலைப்பு',
    headAmount: 'தொகை (ரூ.)',
    headDescription: 'விவரம் / விளக்கம்',
    descriptionRequired: 'தொகை உள்ளிடப்பட்டால் விளக்கம் கட்டாயம் தேவை!',
    showZeroHeads: 'அனைத்து தலைப்புகளையும் காட்டு',
    hideZeroHeads: 'பூஜ்ஜிய தலைப்புகளை மறை',
    onlyActiveHeads: 'தொகை உள்ள தலைப்புகள் மட்டும்',

    // Totals Bar
    totalCredit: 'மொத்த வரவு',
    totalDebit: 'மொத்த செலவு',
    closingBalance: 'இறுதி ரொக்க இருப்பு',
    negativeBalanceWarning: 'எச்சரிக்கை: இறுதி இருப்பு எதிர்மறையாக (மைனஸ்) உள்ளது! சங்க ரொக்க இருப்பு பூஜ்ஜியத்திற்கு கீழ் இருக்கக்கூடாது.',
    negativeBalanceConfirm: 'எதிர்மறை இருப்புடன் சேமிக்க நிச்சயமாக ஒப்புக்கொள்கிறீர்களா?',
    recalculationNotice: 'குறிப்பு: முந்தைய தேதியை மாற்றினால் அடுத்தடுத்த அனைத்து நாட்களின் தொடக்க/இறுதி இருப்பு தானாக மாறும்.',

    // Remarks
    dailyRemarks: 'தினசரி குறிப்புகள் / விவரிப்பு',
    saveEntry: 'குறிப்பேட்டை சேமிக்க',
    saving: 'சேமிக்கப்படுகிறது...',
    savedSuccess: 'குறிப்பேடு வெற்றிகரமாக சேமிக்கப்பட்டது!',

    // Annual Report
    annualReportTitle: 'ஆண்டு குறிப்பேடு இறுதி அறிக்கை',
    printReport: 'அச்சிடுக / PDF சேமி',
    exportCsv: 'CSV ஏற்றுமதி (Excel)',
    exportJson: 'JSON காப்புப்பதிவு',
    reconciliationTitle: 'இறுதி ரொக்க இருப்பு சரிபார்த்தல்',
    reconciledSuccess: 'சரிபார்க்கப்பட்டது: கணக்கிடப்பட்ட இறுதி இருப்பு மார்ச் 31 இருப்புடன் சரியாகப் பொருந்துகிறது!',
    reconciliationMismatch: 'முரண்பாடு உள்ளது: ஏப்ரல் 1 முதல் மார்ச் 31 வரையிலான பதிவுகளை சரிபார்க்கவும்.',
    annualCreditSummary: 'ஆண்டு வரவு தலைப்புகள் சுருக்கம்',
    annualDebitSummary: 'ஆண்டு செலவு தலைப்புகள் சுருக்கம்',
    milkYearSummary: 'ஆண்டு பால் கொடுக்கல் வாங்கல் சுருக்கம்',
    societySummary: 'சங்க விவரங்கள் & ஏற்புரை',
    secretarySignature: 'செயலாளர் கையொப்பம்',
    presidentSignature: 'தலைவர் கையொப்பம்',

    // Backup & Restore
    backupRestoreTitle: 'தரவு காப்பு & மீட்டெடுத்தல்',
    backupDescription: 'உங்கள் சங்கத்தின் அனைத்து தரவுகளும் இந்த சாதனத்தில் ஆஃப்லைனில் பாதுகாப்பாக உள்ளது. தரவு இழப்பைத் தவிர்க்க வழக்கமாக JSON காப்புக்கோப்பை பதிவிறக்கம் செய்து வைக்கவும்.',
    exportBackupButton: 'முழுமையான JSON காப்புக்கோப்பு பதிவிறக்கு',
    importBackupButton: 'காப்புக்கோப்பிலிருந்து மீட்டெடு',
    importBackupWarning: 'மீட்டெடுக்கும் போது தற்போதைய தரவுகள் காப்புக்கோப்பிலுள்ள தரவுகளால் மாற்றப்படும். உறுதி செய்து கொள்ளவும்.',
    demoDataTitle: 'மாதிரி சோதனைத் தரவு',
    demoDataDesc: 'அனைத்து அம்சங்களையும் சோதிக்க 2026-2027 நிதியாண்டிற்கான மாதிரி பால் பதிவுகளையும் வரவு செலவுகளையும் ஏற்றலாம்.',
    loadDemoData: 'மாதிரித் தரவை ஏற்று',
    confirmLoadDemo: '2026-2027 நிதியாண்டிற்கான மாதிரித் தரவை ஏற்றலாமா?',
    clearAllData: 'அனைத்து தரவுகளையும் அழிக்க',
    clearAllConfirm: 'ஆபத்து: இது அனைத்து நிதியாண்டுகள் மற்றும் பதிவுகளையும் நிரந்தரமாக நீக்கும். நிச்சயமாக அழிக்கவா?',

    // Settings
    settingsTitle: 'சங்க சுயவிவரம் மற்றும் அமைப்புகள்',
    societyNameTa: 'சங்கத்தின் பெயர் (தமிழ்)',
    societyNameEn: 'சங்கத்தின் பெயர் (ஆங்கிலம்)',
    regNo: 'பதிவு எண் (Reg. No.)',
    societyAddress: 'சங்க முகவரி',
    presidentName: 'தலைவர் பெயர்',
    secretaryName: 'செயலாளர் பெயர்',
    contactNumber: 'தொலைபேசி / கைபேசி',
    securityPin: 'பாதுகாப்பு பின் (PIN)',
    enablePin: 'தொடக்கத்தில் PIN பூட்டை இயக்கு',
    saveSettings: 'அமைப்புகளை சேமிக்க',
    settingsSaved: 'அமைப்புகள் சேமிக்கப்பட்டன!',

    // Multiple Societies
    switchSociety: 'சங்கத்தை மாற்றுக',
    allSocieties: 'அனைத்து சங்கங்கள்',
    addSociety: 'புதிய சங்கம் சேர்க்க',
    deleteSociety: 'சங்கத்தை நீக்குக',
    deleteSocietyConfirm: 'இந்த சங்கத்தையும் அதன் அனைத்து நிதியாண்டு கணக்குகளையும் நிரந்தரமாக நீக்க விரும்புகிறீர்களா?',
    societyCreated: 'புதிய சங்கம் வெற்றிகரமாக சேர்க்கப்பட்டது!',
    currentSociety: 'செயலில் உள்ள சங்கம்',
    cannotDeleteLastSociety: 'இருப்பில் உள்ள ஒரே சங்கத்தை நீக்க முடியாது.',

    // Multiple Others & Formula
    addOtherCredit: '+ பிற வரவு தலைப்பு சேர்க்க',
    addOtherDebit: '+ பிற செலவு தலைப்பு சேர்க்க',
    otherCreditTitle: 'இதர வரவு இனங்கள் (கூடுதல் தலைப்புகள்)',
    otherDebitTitle: 'இதர செலவு இனங்கள் (கூடுதல் தலைப்புகள்)',
    customHeadName: 'தலைப்பு பெயர் / விவரம்',
    formulaHelper: 'சூத்திரக் கணக்கீடு (எ.கா. =100 x 32)',
    formulaResult: 'கணக்கிடப்பட்ட தொகை',

    // Common Buttons
    save: 'சேமி',
    cancel: 'ரத்து செய்',
    confirm: 'உறுதி செய்',
    close: 'மூடு',
    edit: 'திருத்து',
    delete: 'நீக்கு',
    back: 'பின்செல்',
    all: 'அனைத்தும்',
    search: 'தேடு',
    reset: 'மீட்டமை',
  }
};

export function getTranslation(lang: Language, key: keyof typeof translations['en']): string {
  return translations[lang]?.[key] || translations['en'][key] || key;
}

