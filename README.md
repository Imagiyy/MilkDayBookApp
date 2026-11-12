# Milk Producers Cooperative Society Day Book
# பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

A standalone, offline-first mobile web application (PWA) built specifically for Milk Producers Cooperative Societies (MPCS / ஆவின் தொடக்க பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கங்கள்) to record daily milk procurement, local sales, dairy union dispatches, and complete daily cash book accounting under standard cooperative account heads.

---

## 🌟 Key Features / முக்கிய சிறப்பம்சங்கள்

1. **இருமொழி ஆதரவு (Bilingual Support)**
   - Instant 1-click toggle between **தமிழ் (Tamil)** and **English**.
   - Standard cooperative accounting terminology (e.g., *உள்ளூர் விற்பனை, மாட்டுத் தீவனம், பால் பட்டுவாடா, விடுபட்டவை, வங்கி செலுத்துகை, முதலியன*).

2. **100% ஆஃப்லைன் பயன்பாடு (100% Offline Capability)**
   - Works completely without internet connection.
   - All data is securely stored inside the device's local database (IndexedDB via Dexie.js).
   - Installable as a standalone app on Android & iOS ("Add to Home Screen").

3. **நிதியாண்டு மேலாண்மை (Financial Year 1 April to 31 March)**
   - Automatic 365 days for standard financial years.
   - Automatic 366 days for leap years (including 29 February).
   - Manual opening balance on 1 April as initial cash in hand.
   - Lock & Unlock capability to prevent accidental overwrites of finalized financial years.

4. **தானியங்கி தொடக்க & இறுதி இருப்பு (Automated Carry-Forward & Recalculation)**
   - `Closing Balance = Opening Balance + Total Credit - Total Debit`.
   - Day N Opening Balance = Day N-1 Closing Balance automatically.
   - **Cascade Recalculation**: Editing any previous date automatically updates all subsequent dates throughout the remaining financial year and marks altered finalized days as *Needs Review*.

5. **பால் கொடுக்கல் வாங்கல் பிரிவு (Daily Milk Transactions)**
   - Milk Purchase Litres & Milk Purchase Amount.
   - Milk Local Sales Litres & Amount (automatically credits to **C01: Local Sale**).
   - Milk Union (Aavin) Sales Litres & Amount.
   - Free Gift Milk to Employees (Litres, Value & Remarks for audit/reporting).
   - Real-time Milk Quantity Balance & Deficit checking.

6. **நிலையான கணக்கு தலைப்புகள் (Fixed Cooperative Account Heads)**
   - **17 Credit Heads (C01 to C17)**: Local Sale, Cattle Feed Sales, By Products Sales, FSS Sales, Secretary Advance, Bank-1 Debit, Mineral Mix Sales, Milk Deficit Collection, VCCB Loan, Excess, EPF Member Deduction, FBF Member Deduction, Anna Insurance, Member Advance, Staff Festival Advance, Paisa Varavu, Others-1.
   - **29 Debit Heads (D01 to D29)**: Disbursement, DR/Cleaning Materials, Leave Salary, Bicycle Allowances, Salary, Traveling Allowances, Omission, Daily Wage Worker, Typing/Print, Secretary Advance, Stationary, Books and Forms, EB Bill, Member Advance, CF Loading Charges, Pooja Expenses, Uniform, EPF Charges, Can Welding, Pongal Parisu, Deepavali, Audit Fees, Xerox, Furniture, BMC Hono, FBF Paid, EPF Paid, Bank Deposit, Others.
   - Mandatory narration/description validation for **C17 (Others-1)** and **D29 (Others)**.

7. **அறிக்கைகள் & ஏற்றுமதி (Reports & Exports)**
   - **Daily Day Book Sheet**: Print or export single day's day book to PDF.
   - **Annual Report**: Complete annual summary with Milk summary, head-wise totals for all 46 heads, active days count, and reconciliation certificate.
   - **Excel Export**: Export full day book with UTF-8 BOM to CSV for Microsoft Excel.
   - **Complete Backup & Restore**: Download and restore full encrypted JSON backups.
   - **Sample Demo Data**: 1-click loading of realistic sample data for FY 2026-2027.

---

## 🚀 Getting Started / தொடங்குதல்

### Prerequisites
- Node.js (v18+ recommended)
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:3000` (or the URL displayed in the terminal).

### 3. Run the Automated Test Suite (13 Test Cases from Spec)
```bash
npm test
```

### 4. Build for Production
```bash
npm run build
```
The compiled, optimized production files will be in the `dist/` directory.

---

## 📱 Installing on Mobile Devices (PWA)
1. Open the app URL in Google Chrome (Android) or Safari (iOS).
2. Tap the browser menu (or Share button on iPhone).
3. Select **"Add to Home Screen"** / **"Install App"**.
4. The Milk Day Book app icon will appear on your phone screen and launch in standalone full-screen mode completely offline!

