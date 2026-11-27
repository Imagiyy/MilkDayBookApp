# 🥛 Milk Day Book (Source Repository)
### பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

Offline-first desktop and Android accounting suite built with Electron, React, TypeScript, Dexie.js, and Capacitor for Primary Milk Producers Cooperative Societies (MPCS).

[![Version](https://img.shields.io/badge/Version-v1.0.0-15803d?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.0.0)
[![Visibility](https://img.shields.io/badge/Repo-Private%20Source-334155?style=for-the-badge)](#license--contact)
[![Tests](https://img.shields.io/badge/Vitest-25%20Passing-0f766e?style=for-the-badge)](#quickstart)
[![License](https://img.shields.io/badge/Copyright-Imagiyy%202026-475569?style=for-the-badge)](#license--contact)

![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book-hero.png)

---

## 🚀 Quickstart

Prerequisites: **Node.js ≥ 18** and **npm ≥ 9**.

```bash
# 1. Clone private source repository and install packages
git clone https://github.com/Imagiyy/MilkDayBookApp.git
cd MilkDayBookApp && npm install

# 2. Run unit test suite (25 tests across ledger & formula engine)
npm test

# 3. Launch live development Desktop app (Vite + Electron)
npm run desktop:dev
```

> **Environment Variables:** Zero `.env` keys required — all state persists client-side inside IndexedDB (`MilkDayBookDB`). Only Android APK builds (`npm run build:apk`) require a local JDK `JAVA_HOME` for Gradle.

---

## ✨ Key Capabilities

- **Multi-Society Ledger Isolation:** Per-society financial years (`1 April – 31 March`, leap-year safe), locking controls, and zero-mock first launch.
- **Manual Milk Entries & Custom Heads (`+`):** Unlimited additional purchase/sales rows (`local_sale` → `C01` cash or `union_sale`) alongside custom `C17` Credit / `D29` Debit heads.
- **Formula Input & April 1 Balance Cascade:** Inline expression evaluation (`=240 x 32`) plus `repairFinancialYearBalances` ensuring April 1 manual opening balances reconcile across all 365/366 days without false discrepancies.
- **TAU-Marutham Bordered A4 PDFs & UTF-8 BOM CSV:** Embedded Tamil Virtual Academy `TAU-Marutham` Regular/Bold TTF shaping via `html2canvas` → `jsPDF` inside bordered A4 pagination frames.
- **Cross-Platform Delivery:** Single codebase shipping Windows Lite (`1.03 MiB` Edge WebView2 NSIS), Windows Electron Portable/Setup, Linux `.AppImage`/`.deb`/`.tar.gz`, and Capacitor Android APK.

For full cooperative domain rules, account-head mappings (`C01–C17`, `D01–D29`), and functional requirements, see [MILK_DAY_BOOK_APP_SPECIFICATION.md](MILK_DAY_BOOK_APP_SPECIFICATION.md).

---

## 🏗️ Tech Stack & Architecture

| Layer | Technology | Entrypoint / Module |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, TypeScript 5.6, Vite 6, Tailwind CSS 3.4 | [src/App.tsx](src/App.tsx), [src/screens/](src/screens/) |
| **Offline Database** | Dexie.js 4 (`IndexedDB`) + Decimal precision helpers | [src/data/db.ts](src/data/db.ts), [src/utils/decimal.ts](src/utils/decimal.ts) |
| **PDF & Excel Engine** | `html2canvas` + `jsPDF 2.5` + bundled `TAU-Marutham` TTF | [src/utils/pdfGenerator.ts](src/utils/pdfGenerator.ts), [src/utils/exportUtils.ts](src/utils/exportUtils.ts) |
| **Desktop Shell** | Electron 45 + `electron-builder` + custom Lite NSIS script | [electron/main.cjs](electron/main.cjs), [build/build_lite.nsi](build/build_lite.nsi) |
| **Mobile Wrapper** | Capacitor 8 Android | [capacitor.config.ts](capacitor.config.ts), [android/](android/) |
| **Testing** | Vitest 5.1 (`fake-indexeddb`) | [src/tests/](src/tests/) |

```text
milkdaybook/
├── electron/                 # Electron main & context-isolated preload bridge
├── build/                    # App icons and standalone Lite NSIS script (build_lite.nsi)
├── public/fonts/             # TAU-Marutham Unicode Regular & Bold TTF fonts
├── src/
│   ├── components/           # FormulaInput, Header, SocietyModal, BottomNav, modals
│   ├── data/                 # Dexie schema, balance repair/cascade, 46 account heads
│   ├── screens/              # DailyEntry, Calendar, AnnualReport, FinancialYears, Backup, Settings
│   ├── tests/                # Unit tests (formulaEvaluator + daybook ledger flows)
│   └── utils/                # Bordered A4 PDF builder, CSV/JSON export, Tamil/English i18n
└── docs/README.desktop.md    # Public README template published to Imagiyy/MilkDayBook-Desktop-Android
```

---

## 📦 Local Builds & Release Publishing

<details>
<summary>Show desktop, Lite NSIS, Android APK build scripts, and public release notes</summary>

### Available Build & Verification Scripts (`package.json`)

```bash
npm run build                 # Type-check & production Vite bundle into dist/
npm test                      # Run all 25 unit tests via Vitest
npm run desktop               # Build & launch local Electron bundle
npm run desktop:build:linux   # Build AppImage, .deb, and .tar.gz into release-desktop/
npm run desktop:build:win     # Build Windows Portable & guided NSIS Setup (.exe)
npm run desktop:build:lite    # Build 1.03 MiB Edge WebView2 EXE via makensis build/build_lite.nsi
npm run build:apk             # Sync Capacitor assets & assemble debug APK into MilkDayBook.apk
```

### Public Release Workflow (`Imagiyy/MilkDayBook-Desktop-Android`)
- The public repository (`Imagiyy/MilkDayBook-Desktop-Android`) intentionally contains **only `README.md`** (sourced from [docs/README.desktop.md](docs/README.desktop.md)) pushed as an orphan single-commit tree. **Never push application source code to `desktop` / `MilkDayBook-Desktop-Android`.**
- Compiled desktop and Android installers plus screenshots are uploaded directly as binary assets to the GitHub Release (`v1.0.0`).

</details>

---

## 📄 License & Contact

**All Rights Reserved © 2026 Imagiyy** (`package.json` marked `"private": true`).  
Public compiled binaries are published at [Imagiyy/MilkDayBook-Desktop-Android](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.0.0).  
**Maintainer:** Imagiyy · **Direct Contact:** [zuwiabrar@gmail.com](mailto:zuwiabrar@gmail.com)
