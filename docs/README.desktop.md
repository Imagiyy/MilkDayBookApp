# 🥛 Milk Day Book (Desktop & Android)
### பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

Offline-first desktop and mobile accounting suite for Primary Milk Producers Cooperative Societies (MPCS) across Windows, Linux, and Android.

<!-- RELEASE_HERO_START -->
[![Release](https://img.shields.io/badge/Release-v1.1.2-15803d?style=for-the-badge&logo=github)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.2)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.2)
[![Mode](https://img.shields.io/badge/Storage-100%25%20Offline-0f766e?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android)
[![License](https://img.shields.io/badge/License-Freeware-475569?style=for-the-badge)](#license--contact)

![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/milk-day-book-hero.png)

<details>
<summary>📸 Preview bilingual Tamil Annual Reconciliation UI &amp; bordered TAU-Marutham A4 PDF export</summary>

| Tamil UI &amp; Annual Summary | Bordered TAU-Marutham Unicode PDF |
| :---: | :---: |
| ![Tamil Annual Summary screen showing zero-discrepancy April-to-March reconciliation](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/milk-day-book-tamil-annual.png) | ![Bordered A4 Day Book PDF exported using TAU-Marutham Tamil Unicode font](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/milk-day-book-pdf.png) |

</details>
<!-- RELEASE_HERO_END -->

---

<!-- RELEASE_DOWNLOADS_START -->
## ⚡ Quickstart & Downloads (v1.1.2)

Download the package for your system from [GitHub Releases v1.1.2](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.1.2) and launch directly — no server setup, login, or internet connection required:

| Platform | Package | Size | When to Use | Download |
| :--- | :--- | ---: | :--- | :--- |
| **Windows** | **Lite Portable (`.exe`)** | **1.06 MiB** | Fastest start via built-in Edge WebView2 (Win 10/11) | [Milk.Day.Book.Lite.1.1.2.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/Milk.Day.Book.Lite.1.1.2.exe) |
| **Windows** | **Setup Wizard (`.exe`)** | 128.87 MiB | Guided installer with Start Menu &amp; Desktop shortcuts | [Milk.Day.Book.Setup.1.1.2.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/Milk.Day.Book.Setup.1.1.2.exe) |
| **Windows** | **Portable (`.exe`)** | 114.06 MiB | Self-contained Electron binary (USB / Windows 7+) | [Milk.Day.Book.1.1.2.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/Milk.Day.Book.1.1.2.exe) |
| **Linux** | **AppImage** | 137.70 MiB | Universal single-file executable for any distro | [Milk.Day.Book-1.1.2.AppImage](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/Milk.Day.Book-1.1.2.AppImage) |
| **Linux** | **Debian Package (`.deb`)** | 108.07 MiB | Native desktop integration on Ubuntu / Debian / Mint | [milk-day-book_1.1.2_amd64.deb](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/milk-day-book_1.1.2_amd64.deb) |
| **Linux** | **Archive (`.tar.gz`)** | 131.33 MiB | Portable extracted directory (`./milk-day-book`) | [milk-day-book-1.1.2.tar.gz](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/milk-day-book-1.1.2.tar.gz) |
| **Android** | **APK (`.apk`)** | 5.10 MiB | Android phones &amp; tablets (Android 8.0+) | [MilkDayBook.apk](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.1.2/MilkDayBook.apk) |

```bash
# Linux AppImage (runs cleanly with no root privileges)
chmod +x Milk.Day.Book-1.1.2.AppImage && ./Milk.Day.Book-1.1.2.AppImage

# Ubuntu / Debian / Linux Mint
sudo apt install ./milk-day-book_1.1.2_amd64.deb
```
<!-- RELEASE_DOWNLOADS_END -->

<!-- RELEASE_DETAILS_START -->
<details>
<summary>🛠️ Platform installation notes, Lite vs Full runtime guide, and SHA-256 verification checksums</summary>

### Choosing Your Windows Download
- **`Milk.Day.Book.Lite.1.1.2.exe` (1.06 MiB):** Uses the Microsoft Edge WebView2 runtime already present on Windows 10/11. Ideal for low-bandwidth setups.
- **`Milk.Day.Book.Setup.1.1.2.exe` (128.87 MiB):** Standard NSIS guided Setup Wizard (`oneClick=false`) letting you pick the install path cleanly and add Start Menu / Desktop shortcuts.
- **`Milk.Day.Book.1.1.2.exe` (114.06 MiB):** Zero-install self-contained Electron bundle for offline USB drives or older Windows machines.

### Installing on Android
1. Download `MilkDayBook.apk` on your Android 8.0+ phone or tablet.
2. Open the APK file and enable **Install unknown apps** if prompted.

### Backup Before Upgrading
Use **Backup → Export JSON** inside the app before uninstalling or switching between Lite and Full desktop runtimes, as WebView2 and Electron store IndexedDB locally in separate app profiles.

### Official SHA-256 Checksums (`v1.1.2`)

| Asset | SHA-256 Digest |
| :--- | :--- |
| `Milk.Day.Book.Lite.1.1.2.exe` | `adc03f92b2c9c17777db79197d4775176902ce9220409e3c2b70db3d892f4fb9` |
| `Milk.Day.Book.Setup.1.1.2.exe` | `7b8c74942b3043db129ac4d901d5ade616f5d4df88eddeb8a33e9244477c8e14` |
| `Milk.Day.Book.1.1.2.exe` | `7a0378c088504387dac77f65c339e51af7f61add432dbf1dd8a8a4c81681b9c3` |
| `Milk.Day.Book-1.1.2.AppImage` | `3837a7dd0adc211c5530e0f4d7dc5947f207310087741445442f0ce0abe78fd6` |
| `milk-day-book_1.1.2_amd64.deb` | `d0affe3483efaa60c12a27ee339cec80339f7ca268d5e0c7b81d775598d54135` |
| `milk-day-book-1.1.2.tar.gz` | `3f7cd42ff466c81f54c8414952716461f68b9985850ad2315bd3252b4b4b7ee9` |
| `MilkDayBook.apk` | `096ea6eed1ef350fd0b33cb23933e39294acd5d1c2196b5f77807a86395961dd` |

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
- **Dual Windows Runtimes:** Run identically via the ultra-lightweight `1.06 MiB` Edge WebView2 wrapper or the standalone Electron + Chromium runtime.
- **Portable JSON Snapshots:** Move ledgers seamlessly between Desktop and Android devices via JSON export & restore.

---

## 📄 License & Contact

**Freeware — All Rights Reserved © 2026 [Imagiyy](mailto:zuwiabrar@gmail.com).**  
This public repository hosts official documentation and compiled binary releases only (the application source code is maintained privately).

- **Bug Reports & Feature Requests:** Open an issue in [Imagiyy/MilkDayBook-Desktop-Android/issues](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/issues)
- **Direct Contact:** [zuwiabrar@gmail.com](mailto:zuwiabrar@gmail.com)
