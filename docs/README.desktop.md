# 🥛 Milk Day Book (Desktop & Android)
### பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

Offline-first desktop and mobile accounting suite for Primary Milk Producers Cooperative Societies (MPCS) across Windows, Linux, and Android.

<!-- RELEASE_HERO_START -->
[![Release](https://img.shields.io/badge/Release-v1.1.0-15803d?style=for-the-badge&logo=github)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.0)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.0)
[![Mode](https://img.shields.io/badge/Storage-100%25%20Offline-0f766e?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android)
[![License](https://img.shields.io/badge/License-Freeware-475569?style=for-the-badge)](#license--contact)

![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/milk-day-book-hero.png)

<details>
<summary>📸 Preview bilingual Tamil Annual Reconciliation UI &amp; bordered TAU-Marutham A4 PDF export</summary>

| Tamil UI &amp; Annual Summary | Bordered TAU-Marutham Unicode PDF |
| :---: | :---: |
| ![Tamil Annual Summary screen showing zero-discrepancy April-to-March reconciliation](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/milk-day-book-tamil-annual.png) | ![Bordered A4 Day Book PDF exported using TAU-Marutham Tamil Unicode font](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/milk-day-book-pdf.png) |

</details>
<!-- RELEASE_HERO_END -->

---

<!-- RELEASE_DOWNLOADS_START -->
## ⚡ Quickstart & Downloads (v1.1.0)

Download the package for your system from [GitHub Releases v1.1.0](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.0) and launch directly — no server setup, login, or internet connection required:

| Platform | Package | Size | When to Use | Download |
| :--- | :--- | ---: | :--- | :--- |
| **Windows** | **Lite Portable (`.exe`)** | **1.05 MiB** | Fastest start via built-in Edge WebView2 (Win 10/11) | [Milk.Day.Book.Lite.1.1.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/Milk.Day.Book.Lite.1.1.0.exe) |
| **Windows** | **Setup Wizard (`.exe`)** | 128.86 MiB | Guided installer with Start Menu &amp; Desktop shortcuts | [Milk.Day.Book.Setup.1.1.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/Milk.Day.Book.Setup.1.1.0.exe) |
| **Windows** | **Portable (`.exe`)** | 114.05 MiB | Self-contained Electron binary (USB / Windows 7+) | [Milk.Day.Book.1.1.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/Milk.Day.Book.1.1.0.exe) |
| **Linux** | **AppImage** | 137.69 MiB | Universal single-file executable for any distro | [Milk.Day.Book-1.1.0.AppImage](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/Milk.Day.Book-1.1.0.AppImage) |
| **Linux** | **Debian Package (`.deb`)** | 108.03 MiB | Native desktop integration on Ubuntu / Debian / Mint | [milk-day-book_1.1.0_amd64.deb](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/milk-day-book_1.1.0_amd64.deb) |
| **Linux** | **Archive (`.tar.gz`)** | 131.32 MiB | Portable extracted directory (`./milk-day-book`) | [milk-day-book-1.1.0.tar.gz](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/milk-day-book-1.1.0.tar.gz) |
| **Android** | **APK (`.apk`)** | 5.08 MiB | Android phones &amp; tablets (Android 8.0+) | [MilkDayBook.apk](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.0/MilkDayBook.apk) |

```bash
# Linux AppImage (runs cleanly with no root privileges)
chmod +x Milk.Day.Book-1.1.0.AppImage && ./Milk.Day.Book-1.1.0.AppImage

# Ubuntu / Debian / Linux Mint
sudo apt install ./milk-day-book_1.1.0_amd64.deb
```
<!-- RELEASE_DOWNLOADS_END -->

<!-- RELEASE_DETAILS_START -->
<details>
<summary>🛠️ Platform installation notes, Lite vs Full runtime guide, and SHA-256 verification checksums</summary>

### Choosing Your Windows Download
- **`Milk.Day.Book.Lite.1.1.0.exe` (1.05 MiB):** Uses the Microsoft Edge WebView2 runtime already present on Windows 10/11. Ideal for low-bandwidth setups.
- **`Milk.Day.Book.Setup.1.1.0.exe` (128.86 MiB):** Standard NSIS guided Setup Wizard (`oneClick=false`) letting you pick the install path cleanly and add Start Menu / Desktop shortcuts.
- **`Milk.Day.Book.1.1.0.exe` (114.05 MiB):** Zero-install self-contained Electron bundle for offline USB drives or older Windows machines.

### Installing on Android
1. Download `MilkDayBook.apk` on your Android 8.0+ phone or tablet.
2. Open the APK file and enable **Install unknown apps** if prompted.

### Backup Before Upgrading
Use **Backup → Export JSON** inside the app before uninstalling or switching between Lite and Full desktop runtimes, as WebView2 and Electron store IndexedDB locally in separate app profiles.

### Official SHA-256 Checksums (`v1.1.0`)

| Asset | SHA-256 Digest |
| :--- | :--- |
| `Milk.Day.Book.Lite.1.1.0.exe` | `a85f7a395c9045c4ee2b58a46ae7ef6e9acef6c4ff1b1704e68b12669b2a2c4e` |
| `Milk.Day.Book.Setup.1.1.0.exe` | `044f175704ddb408a4ffb4c584c8453c7d9f033d085be0711d9eb74cd63797af` |
| `Milk.Day.Book.1.1.0.exe` | `62b932c9380f0789aa3608ed17c5271f75d6ed1c3a8300d507ddddd6871899a3` |
| `Milk.Day.Book-1.1.0.AppImage` | `19abf9efb708ca9cc1728a303b3d9188cd28cfee91aa7e5c9c1385508c597463` |
| `milk-day-book_1.1.0_amd64.deb` | `0e895bd68b66b94584ee2237605809beba473c0e7629206352a6b874dac3e2a5` |
| `milk-day-book-1.1.0.tar.gz` | `b35663a4307068df3cd350b195c268ff5fdebb9e3fda5ce0b7786778a512de45` |
| `MilkDayBook.apk` | `e92c807676129c41717603aab0c6321006d4eedd3f742ed78c84673250767a7f` |

</details>
<!-- RELEASE_DETAILS_END -->

---

## ✨ Key Features

- **Member Milk Collection & Bank Payouts (7 / 10 / 15 Days):** Select society members by Member No or Name from a searchable dropdown right inside the daily Purchase section, add new members on the fly (with optional Bank A/C & IFSC), and download **7-, 10-, or 15-day** aggregated purchase statements as PDF or Bank CSV.
- **Full Audit-Year Credit & Debit Head Ledgers:** Expand any Credit (`C01–C17`) or Debit (`D01–D29`) head in Annual Report to view every chronological transaction with date & amount, or download per-head and full-category audit PDFs/CSVs.
- **Multi-Society Offline Accounting & Cascade:** Maintain isolated ledgers, financial years (`1 April – 31 March`, leap-year safe), manual 1 April opening balance cascades, and inline formulas (`=240 x 32` → `₹ 7,680.00`).
- **Audit-Ready Tamil PDF & Excel Exports:** Generates cleanly framed bordered A4 PDF sheets rendered with official Tamil Virtual Academy **TAU-Marutham Unicode** font, plus UTF-8 BOM CSV exports for Microsoft Excel.
- **Instant Bilingual Switch (தமிழ் / English):** Toggle cleanly between cooperative Tamil terminology and English across Windows, Linux, and Android with zero telemetry.

---

## 🛡️ Architecture & Data Privacy

- **100% Local Persistence:** All cooperative ledgers, member profiles, transactions, and settings stay inside browser/desktop IndexedDB on your machine — zero cloud sync, tracking, or external API calls.
- **Dual Windows Runtimes:** Run identically via the ultra-lightweight `1.05 MiB` Edge WebView2 wrapper or the standalone Electron + Chromium runtime.
- **Portable JSON Snapshots:** Move ledgers seamlessly between Desktop and Android devices via JSON export & restore.

---

## 📄 License & Contact

**Freeware — All Rights Reserved © 2026 [Imagiyy](mailto:zuwiabrar@gmail.com).**  
This public repository hosts official documentation and compiled binary releases only (the application source code is maintained privately).

- **Bug Reports & Feature Requests:** Open an issue in [Imagiyy/MilkDayBook-Desktop-Android/issues](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/issues)
- **Direct Contact:** [zuwiabrar@gmail.com](mailto:zuwiabrar@gmail.com)
