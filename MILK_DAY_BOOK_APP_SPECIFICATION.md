# Milk Producers Cooperative Society Day Book

## 1. Purpose

This document defines a standalone mobile application for maintaining the daily day book of a Milk Producers Cooperative Society.

The application will:

- Record daily milk purchase and sales information.
- Maintain the daily opening and closing cash balance.
- Record credit receipts and debit payments under fixed accounting heads.
- Allow manual descriptions for “Others” entries.
- Support financial years with 365 or 366 days.
- Automatically carry the previous day’s closing balance into the next day.
- Produce annual totals for every credit and debit head.
- Calculate the final closing balance for the financial year.
- Work locally on the mobile device without requiring internet access.

The recommended financial year is **1 April to 31 March**.

---

## 2. Important accounting definitions

### 2.1 Financial year

Each financial year starts on **1 April** and ends on **31 March**.

Examples:

- Financial year 2026–27: 1 April 2026 to 31 March 2027.
- Financial year 2027–28: 1 April 2027 to 31 March 2028.

The application must automatically create:

- 365 days for a normal year.
- 366 days when the financial year contains 29 February.

### 2.2 Opening balance

The opening balance for **1 April** is entered manually by the user.

For every subsequent day:

```text
Opening Balance of Day N
    = Closing Balance of Day N - 1
```

### 2.3 Closing balance

The closing balance is calculated as:

```text
Closing Balance
    = Opening Balance
    + Total Credit
    - Total Debit
```

The result must be calculated automatically and must not be directly typed by the user.

### 2.4 Credit and debit

For this application:

- **Credit** means money received or added to the day book.
- **Debit** means money paid or deducted from the day book.

Milk sales and other receipts are recorded as credits. Payments and expenses are recorded as debits.

---

## 3. Daily milk transaction section

Every day must have the following milk transaction fields.

### 3.1 Milk purchase

| Field | Type | Required |
|---|---|---|
| Milk Purchase Litres | Decimal number | Yes |
| Milk Purchase Amount | Currency/decimal | Yes |

### 3.2 Local milk sales

| Field | Type | Required |
|---|---|---|
| Milk Local Sales Litres | Decimal number | Yes |
| Milk Local Sales Amount | Currency/decimal | Yes |

The local sales amount must automatically flow into the **Credit → Local Sale** head.

### 3.3 Milk union sales

| Field | Type | Required |
|---|---|---|
| Milk Union Sales Litres | Decimal number | Yes |
| Milk Union Sales Amount | Currency/decimal | Yes |

### 3.4 Free milk gift to employees

| Field | Type | Required |
|---|---|---|
| Free Gift Milk Litres | Decimal number | Yes |
| Free Gift Milk Amount | Currency/decimal | Yes |
| Gift Details/Remarks | Text | Optional |

The free gift amount is recorded for reporting and audit purposes. It should not be treated as cash received unless the society’s accounting policy specifically requires that treatment.

### 3.5 Milk section totals

The app should show:

```text
Total Milk Litres Purchased
Total Milk Litres Sold Locally
Total Milk Litres Sold to Union
Total Milk Litres Given as Employee Gift
Total Milk Purchase Amount
Total Milk Sales Amount
```

The application should display warnings if a value is negative or if a quantity appears inconsistent with the configured business rules.

---

## 4. Credit heads

The following credit heads must be available on every day.

| Code | Credit head | Input behavior |
|---|---|---|
| C01 | Local Sale | Automatically populated from Milk Local Sales Amount. User may edit only if authorized. |
| C02 | Cattle Feed Sales | Manual amount |
| C03 | By Products Sales | Manual amount |
| C04 | FSS Sales | Manual amount |
| C05 | Secretary Advance | Manual amount |
| C06 | Bank-1 Debit | Manual amount; retain the requested name, but confirm accounting treatment with the society |
| C07 | Mineral Mix Sales | Manual amount |
| C08 | Milk Deficit Collection | Manual amount |
| C09 | VCCB Loan | Manual amount |
| C10 | Excess | Manual amount |
| C11 | EPF Member Deduction | Manual amount |
| C12 | FBF Member Deduction | Manual amount |
| C13 | Anna Insurance | Manual amount |
| C14 | Member Advance | Manual amount |
| C15 | Staff Festival Advance | Manual amount |
| C16 | Paisa Varavu | Manual amount |
| C17 | Others-1 | Amount plus mandatory description |

### 4.1 Credit total

```text
Total Credit
    = Local Sale
    + Cattle Feed Sales
    + By Products Sales
    + FSS Sales
    + Secretary Advance
    + Bank-1 Debit
    + Mineral Mix Sales
    + Milk Deficit Collection
    + VCCB Loan
    + Excess
    + EPF Member Deduction
    + FBF Member Deduction
    + Anna Insurance
    + Member Advance
    + Staff Festival Advance
    + Paisa Varavu
    + Others-1
```

Zero-value heads should remain visible but may be collapsed to keep the mobile screen easy to use.

---

## 5. Debit heads

The following debit heads must be available on every day.

| Code | Debit head | Input behavior |
|---|---|---|
| D01 | Disbursement | Manual amount |
| D02 | DR/Cleaning Materials | Manual amount |
| D03 | Leave Salary | Manual amount |
| D04 | Bicycle Allowances | Manual amount |
| D05 | Salary | Manual amount |
| D06 | Traveling Allowances | Manual amount |
| D07 | Omission | Manual amount |
| D08 | Daily Wage Worker | Manual amount |
| D09 | Typing/Print | Manual amount |
| D10 | Secretary Advance | Manual amount |
| D11 | Stationary | Manual amount |
| D12 | Books and Forms | Manual amount |
| D13 | EB Bill | Manual amount |
| D14 | Member Advance | Manual amount |
| D15 | CF Loading Charges | Manual amount |
| D16 | Pooja Expenses | Manual amount |
| D17 | Uniform | Manual amount |
| D18 | EPF Charges | Manual amount |
| D19 | Can Welding | Manual amount |
| D20 | Pongal Parisu | Manual amount |
| D21 | Deepavali | Manual amount |
| D22 | Audit Fees | Manual amount |
| D23 | Xerox | Manual amount |
| D24 | Furniture | Manual amount |
| D25 | BMC Hono | Manual amount |
| D26 | FBF Paid | Manual amount |
| D27 | EPF Paid | Manual amount |
| D28 | Bank Deposit | Manual amount |
| D29 | Others | Amount plus mandatory description |

The application should preserve the names supplied by the society. Names can later be corrected or renamed through an administrator settings screen without changing historical amounts.

### 5.1 Debit total

```text
Total Debit
    = Disbursement
    + DR/Cleaning Materials
    + Leave Salary
    + Bicycle Allowances
    + Salary
    + Traveling Allowances
    + Omission
    + Daily Wage Worker
    + Typing/Print
    + Secretary Advance
    + Stationary
    + Books and Forms
    + EB Bill
    + Member Advance
    + CF Loading Charges
    + Pooja Expenses
    + Uniform
    + EPF Charges
    + Can Welding
    + Pongal Parisu
    + Deepavali
    + Audit Fees
    + Xerox
    + Furniture
    + BMC Hono
    + FBF Paid
    + EPF Paid
    + Bank Deposit
    + Others
```

---

## 6. Daily day book calculation

For each date:

```text
Total Credit = sum of all credit heads
Total Debit  = sum of all debit heads

Closing Balance
    = Opening Balance + Total Credit - Total Debit
```

Example:

```text
Opening Balance = 10,000.00
Total Credit    = 25,000.00
Total Debit     = 18,500.00
Closing Balance = 10,000 + 25,000 - 18,500
                = 16,500.00
```

The next day will automatically show:

```text
Next Day Opening Balance = 16,500.00
```

### 6.1 Balance controls

The app should:

- Show negative closing balances in red.
- Display a warning before saving a day that creates a negative balance.
- Allow negative balances only if the user confirms and the society permits them.
- Recalculate all following opening balances when an earlier saved day is edited.
- Mark later dates as “needs review” after a previous date is changed.
- Never silently overwrite a manually entered 1 April opening balance.

---

## 7. Recommended mobile screens

### 7.1 Financial year screen

Functions:

- Create a financial year.
- Select an existing financial year.
- Show year status: Open, Locked, or Archived.
- Display the number of completed and pending days.
- Set the manually entered opening balance for 1 April.

### 7.2 Calendar/day list screen

Show all dates from 1 April to 31 March in a scrollable list or calendar.

Each date should show:

- Date.
- Entry status: Not started, Draft, Complete, or Needs review.
- Opening balance.
- Total credit.
- Total debit.
- Closing balance.

Provide quick actions:

- Add/edit day.
- Copy previous day structure.
- Search by date.
- Filter incomplete days.

### 7.3 Daily entry screen

Recommended order:

1. Date and entry status.
2. Opening balance, read-only except on 1 April.
3. Milk purchase and sales section.
4. Credit heads.
5. Debit heads.
6. Calculated totals.
7. Closing balance.
8. Remarks and save controls.

Use numeric keyboards for litres and amounts. Use a text keyboard for descriptions.

### 7.4 Annual report screen

Show:

- Total milk purchased litres and amount.
- Total local sales litres and amount.
- Total union sales litres and amount.
- Total employee gift litres and amount.
- Annual total for every credit head.
- Annual total for every debit head.
- Opening balance on 1 April.
- Total credit for the year.
- Total debit for the year.
- Calculated closing balance on 31 March.

### 7.5 Backup and restore screen

Provide:

- Export to JSON for complete backup and restore.
- Export to CSV for spreadsheet analysis.
- Optional PDF report generation.
- Import from a previous backup.
- Backup file date and application version.

Backups should be encrypted or protected by the device’s secure storage where supported.

---

## 8. Local data model

A simple local SQLite database is recommended.

### 8.1 `financial_years`

| Column | Type | Description |
|---|---|---|
| id | Integer | Primary key |
| start_date | Date | Always 1 April |
| end_date | Date | Always 31 March |
| opening_balance | Decimal | Manual opening balance on 1 April |
| status | Text | Open, Locked, or Archived |
| created_at | DateTime | Creation timestamp |
| updated_at | DateTime | Last modification timestamp |

### 8.2 `day_entries`

| Column | Type | Description |
|---|---|---|
| id | Integer | Primary key |
| financial_year_id | Integer | Parent financial year |
| entry_date | Date | Unique date within the year |
| opening_balance | Decimal | Calculated, except 1 April |
| milk_purchase_litres | Decimal | Milk purchased |
| milk_purchase_amount | Decimal | Purchase amount |
| local_sales_litres | Decimal | Local sales quantity |
| local_sales_amount | Decimal | Local sales amount |
| union_sales_litres | Decimal | Union sales quantity |
| union_sales_amount | Decimal | Union sales amount |
| free_gift_litres | Decimal | Employee gift quantity |
| free_gift_amount | Decimal | Employee gift amount |
| remarks | Text | Optional daily remarks |
| status | Text | Draft, Complete, or Needs review |
| created_at | DateTime | Creation timestamp |
| updated_at | DateTime | Last modification timestamp |

### 8.3 `account_heads`

| Column | Type | Description |
|---|---|---|
| id | Integer | Primary key |
| code | Text | Stable code such as C01 or D01 |
| name | Text | Display name |
| category | Text | Credit or Debit |
| sort_order | Integer | Display order |
| active | Boolean | Whether the head is available |
| requires_description | Boolean | True for Others heads |

### 8.4 `day_head_amounts`

| Column | Type | Description |
|---|---|---|
| id | Integer | Primary key |
| day_entry_id | Integer | Parent day |
| account_head_id | Integer | Credit/debit head |
| amount | Decimal | Amount |
| description | Text | Required for Others heads |

Use stable account head codes rather than using the display names in calculations. This prevents a name correction from breaking historical reports.

---

## 9. Data validation rules

### 9.1 Date rules

- Each financial year must have exactly one entry per date.
- Dates must be between 1 April and 31 March.
- 29 February must be included automatically in leap years.
- A locked year cannot be edited without administrator confirmation.

### 9.2 Amount rules

- Amount fields accept zero or positive values.
- Amounts must use two decimal places for currency.
- Litres may use a configurable precision, such as three decimal places.
- Blank amount fields should be treated as zero for calculation, but stored consistently.
- Non-numeric values must be rejected.

### 9.3 “Others” rules

- Credit Others-1 requires a description when its amount is greater than zero.
- Debit Others requires a description when its amount is greater than zero.
- The description must appear in daily and annual reports.

### 9.4 Audit rules

For reliable records, store:

- Created date and time.
- Last modified date and time.
- User/device identifier if multiple users are supported.
- An edit history for locked or finalized entries.

---

## 10. Annual calculation

At year end, calculate:

```text
Annual Opening Balance
    = Opening Balance on 1 April

Annual Total Credit
    = Sum of each daily credit total

Annual Total Debit
    = Sum of each daily debit total

Annual Closing Balance
    = Annual Opening Balance
    + Annual Total Credit
    - Annual Total Debit
```

The annual report must also show a head-wise total:

```text
Credit head annual total
    = Sum of that head for all dates in the financial year

Debit head annual total
    = Sum of that head for all dates in the financial year
```

The annual closing balance should match the calculated closing balance of 31 March. If they do not match, the application must show an error and identify the affected dates.

---

## 11. Suggested report layout

### 11.1 Daily report

```text
Milk Producers Cooperative Society
Day Book - [Date]

Opening Balance                         0.00

Credit:
  Local Sale                            0.00
  Cattle Feed Sales                     0.00
  ...
Total Credit                            0.00

Debit:
  Disbursement                          0.00
  Cleaning Materials                    0.00
  ...
Total Debit                             0.00

Closing Balance                         0.00
```

### 11.2 Annual report

The report should contain:

1. Financial year summary.
2. Milk quantity and amount summary.
3. Credit head totals.
4. Debit head totals.
5. Daily balance register.
6. Opening, total credit, total debit, and closing balance reconciliation.
7. Notes and “Others” descriptions.

---

## 12. Recommended technology

For a standalone mobile app, use:

- **Flutter** for Android and iOS support from one codebase.
- **SQLite** using a Flutter SQLite package for local storage.
- A decimal-safe money implementation. Do not use binary floating-point arithmetic for final currency calculations.
- Device-local file storage for backups and exports.

If Android is the only target, native Kotlin with Room database is also appropriate. Flutter is recommended when future iOS support is possible.

The first release should work entirely offline. Synchronization and multi-user support can be added later as a separate feature.

---

## 13. Application structure

Recommended modules:

```text
lib/
  main.dart
  app/
    app.dart
    routes.dart
    theme.dart
  data/
    database.dart
    financial_year_repository.dart
    day_entry_repository.dart
    report_repository.dart
  models/
    financial_year.dart
    day_entry.dart
    account_head.dart
    day_head_amount.dart
  services/
    balance_calculator.dart
    annual_report_service.dart
    backup_service.dart
    export_service.dart
  screens/
    financial_year_screen.dart
    calendar_screen.dart
    daily_entry_screen.dart
    annual_report_screen.dart
    backup_restore_screen.dart
  widgets/
    amount_field.dart
    litres_field.dart
    account_head_section.dart
    balance_summary.dart
```

Keep calculation logic in services rather than inside screen widgets. This makes the calculations easier to test and prevents different screens from producing different totals.

---

## 14. Save and recalculation workflow

When saving a daily entry:

1. Validate the date and all numeric values.
2. Validate descriptions for both Others heads.
3. Save the daily milk values.
4. Save all non-zero credit and debit head amounts.
5. Calculate total credit.
6. Calculate total debit.
7. Calculate the closing balance.
8. Save the closing balance or calculate it from stored values.
9. Recalculate opening balances for all later dates.
10. Mark later dates as “Needs review” if the edit changed their opening balance.
11. Display a save confirmation with the new closing balance.

The save operation should use a database transaction so that a partial save cannot leave the day book inconsistent.

---

## 15. Example calculation pseudocode

```text
function calculateDay(day):
    creditTotal = 0
    debitTotal = 0

    for head in day.creditHeads:
        creditTotal = creditTotal + head.amount

    for head in day.debitHeads:
        debitTotal = debitTotal + head.amount

    closingBalance =
        day.openingBalance + creditTotal - debitTotal

    return {
        creditTotal: creditTotal,
        debitTotal: debitTotal,
        closingBalance: closingBalance
    }

function recalculateYear(financialYear):
    previousClosingBalance = financialYear.openingBalance

    for day in datesFromApril1ToMarch31(financialYear):
        day.openingBalance = previousClosingBalance
        result = calculateDay(day)
        day.closingBalance = result.closingBalance
        previousClosingBalance = day.closingBalance
        save(day)

    return previousClosingBalance
```

For production code, use a decimal arithmetic type suitable for currency rather than ordinary floating-point values.

---

## 16. Security and reliability

- Protect the app with device authentication or an optional app PIN.
- Keep backups in a user-selected location.
- Do not transmit data to an external server in the offline version.
- Confirm before deleting a day or financial year.
- Use soft delete or an audit trail for finalized records.
- Include a database migration mechanism for future app versions.
- Provide a visible last-backup date.
- Warn users when a backup has never been created.

---

## 17. Development phases

### Phase 1: Foundation

- Create the Flutter project.
- Add local SQLite storage.
- Create financial year and account head tables.
- Seed all credit and debit heads.

### Phase 2: Daily entry

- Create financial year screen.
- Add manual 1 April opening balance.
- Generate all dates for the year.
- Build daily milk entry form.
- Build credit and debit entry sections.
- Implement daily calculations.

### Phase 3: Carry-forward logic

- Automatically carry closing balance to the next day.
- Recalculate later days after edits.
- Add incomplete and needs-review status.

### Phase 4: Reports and exports

- Add annual head-wise totals.
- Add daily and annual reports.
- Add CSV, JSON, and PDF export.
- Add backup and restore.

### Phase 5: Testing and release

- Test normal and leap financial years.
- Test editing an earlier day.
- Test zero values and negative balance warnings.
- Test Others descriptions.
- Test backup restoration.
- Test the app with airplane mode enabled.
- Build and install the Android release package.

---

## 18. Essential test cases

1. Create a normal financial year and verify 365 dates.
2. Create a leap financial year and verify 366 dates.
3. Enter an opening balance on 1 April and verify it is used only for that day.
4. Enter credit and debit amounts and verify the closing balance.
5. Verify 2 April opening balance equals 1 April closing balance.
6. Edit 1 April and verify all later opening balances are recalculated.
7. Enter local sales amount and verify it appears in Credit → Local Sale.
8. Enter a Credit Others-1 amount without a description and verify saving is rejected.
9. Enter a Debit Others amount without a description and verify saving is rejected.
10. Enter a zero-value day and verify the balance carries forward unchanged.
11. Create a negative closing balance and verify the warning.
12. Verify annual head totals equal the sum of daily values.
13. Verify annual closing balance equals the 31 March closing balance.
14. Export and restore a backup and compare all totals.
15. Lock a financial year and verify that normal editing is prevented.

---

## 19. Clarifications to confirm before final development

The following items should be confirmed with the society before the production version:

- Whether “Bank-1 Debit” is truly a credit head or should be moved to debit.
- Whether free employee milk gifts should affect cash balance or only appear in the milk report.
- Whether Milk Union Sales Amount is a cash credit on the same day.
- Whether Secretary Advance and Member Advance should be treated as receipts or liabilities.
- Whether “Excess” and “Omission” have specific meanings or require separate descriptions.
- The required currency and number of decimal places.
- Whether multiple users or user login are required.
- Whether the final day book must follow a government or cooperative department print format.
- Whether the app should support Tamil, English, or both.

These are accounting-policy decisions. The application should allow the society to confirm them before locking the final calculation behavior.

---

## 20. Final functional result

After implementation, the user will be able to:

1. Create a financial year from 1 April to 31 March.
2. Enter the opening balance manually for 1 April.
3. Enter daily milk purchase, sales, and employee gift details.
4. Enter receipts under the configured credit heads.
5. Enter expenses under the configured debit heads.
6. Add descriptions for both Others heads.
7. Automatically calculate daily credit, debit, and closing balances.
8. Carry each closing balance to the next day as its opening balance.
9. Review all 365/366 days.
10. Generate annual totals and a final closing balance.
11. Back up, restore, and export the complete day book.
