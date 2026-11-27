# 🥛 Milk Day Book
### பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

Offline-first desktop and mobile accounting suite for Primary Milk Producers Cooperative Societies (MPCS) across Windows, Linux, and Android.

[![Release](https://img.shields.io/badge/Release-v1.0.0-15803d?style=for-the-badge&logo=github)](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/tag/v1.0.0)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/tag/v1.0.0)
[![Mode](https://img.shields.io/badge/Storage-100%25%20Offline-0f766e?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop)
[![License](https://img.shields.io/badge/License-Freeware-475569?style=for-the-badge)](#license--contact)

![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/milk-day-book-hero.png)

<details>
<summary>📸 Preview bilingual Tamil Annual Reconciliation UI &amp; bordered TAU-Marutham A4 PDF export</summary>

| Tamil UI &amp; Annual Summary | Bordered TAU-Marutham Unicode PDF |
| :---: | :---: |
| ![Tamil Annual Summary screen showing zero-discrepancy April-to-March reconciliation](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/milk-day-book-tamil-annual.png) | ![Bordered A4 Day Book PDF exported using TAU-Marutham Tamil Unicode font](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/milk-day-book-pdf.png) |

</details>

---

## ⚡ Quickstart & Downloads (v1.0.0)

Download the package for your system from [GitHub Releases v1.0.0](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/tag/v1.0.0) and launch directly — no server setup, login, or internet connection required:

| Platform | Package | Size | When to Use | Download |
| :--- | :--- | ---: | :--- | :--- |
| **Windows** | **Lite Portable (`.exe`)** | **1.03 MiB** | Fastest start via built-in Edge WebView2 (Win 10/11) | [Milk.Day.Book.Lite.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/Milk.Day.Book.Lite.1.0.0.exe) |
| **Windows** | **Setup Wizard (`.exe`)** | 128.85 MiB | Guided installer with Start Menu &amp; Desktop shortcuts | [Milk.Day.Book.Setup.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/Milk.Day.Book.Setup.1.0.0.exe) |
| **Windows** | **Portable (`.exe`)** | 114.03 MiB | Self-contained Electron binary (USB / Windows 7+) | [Milk.Day.Book.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/Milk.Day.Book.1.0.0.exe) |
| **Linux** | **AppImage** | 137.67 MiB | Universal single-file executable for any distro | [Milk.Day.Book-1.0.0.AppImage](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/Milk.Day.Book-1.0.0.AppImage) |
| **Linux** | **Debian Package (`.deb`)** | 107.99 MiB | Native desktop integration on Ubuntu / Debian / Mint | [milk-day-book_1.0.0_amd64.deb](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/milk-day-book_1.0.0_amd64.deb) |
| **Linux** | **Archive (`.tar.gz`)** | 131.30 MiB | Portable extracted directory (`./milk-day-book`) | [milk-day-book-1.0.0.tar.gz](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/milk-day-book-1.0.0.tar.gz) |
| **Android** | **APK (`.apk`)** | 5.16 MiB | Android phones &amp; tablets (Android 8.0+) | [MilkDayBook.apk](https://github.com/Imagiyy/MilkDayBook-Desktop/releases/download/v1.0.0/MilkDayBook.apk) |

```bash
# Linux AppImage (runs cleanly with no root privileges)
chmod +x Milk.Day.Book-1.0.0.AppImage && ./Milk.Day.Book-1.0.0.AppImage

# Ubuntu / Debian / Linux Mint
sudo apt install ./milk-day-book_1.0.0_amd64.deb
```

<details>
<summary>🛠️ Platform installation notes, Lite vs Full runtime guide, and SHA-256 verification checksums</summary>

### Choosing Your Windows Download
- **`Milk.Day.Book.Lite.1.0.0.exe` (1.03 MiB):** Uses the Microsoft Edge WebView2 runtime already present on Windows 10/11. Ideal for low-bandwidth setups.
- **`Milk.Day.Book.Setup.1.0.0.exe` (128.85 MiB):** Standard NSIS guided Setup Wizard (`oneClick=false`) letting you pick the install path cleanly and add Start Menu / Desktop shortcuts.
- **`Milk.Day.Book.1.0.0.exe` (114.03 MiB):** Zero-install self-contained Electron bundle for offline USB drives or older Windows machines.

### Backup Before Upgrading
Use **Backup → Export JSON** inside the app before uninstalling or switching between Lite and Full desktop runtimes, as WebView2 and Electron store IndexedDB locally in separate app profiles.

### Official SHA-256 Checksums (`v1.0.0`)

| Asset | SHA-256 Digest |
| :--- | :--- |
| `Milk.Day.Book.Lite.1.0.0.exe` | `6b53964f2b5f2f88b007d63ba7b62ca01a3292dab1a4aa8e262312492d3241d2` |
| `Milk.Day.Book.1.0.0.exe` | `b6a97122a1666b98c6cb7103174b219b0e93ec9418f03f368ebeb93e6a8c1b58` |
| `Milk.Day.Book.Setup.1.0.0.exe` | `1906d01c7e9f7c4130cacc6c2076abc75856f52227cfc46ae4868825f86becf1` |
| `Milk.Day.Book-1.0.0.AppImage` | `7d22790bd1e63e69ec8e7a3cc93d0196d692a541d63f00d4fd6e3124f8841159` |
| `milk-day-book_1.0.0_amd64.deb` | `949b83e427ecead7307387bad2c6421ac1bfb5df7d60910e119a4e8ee5776c65` |
| `milk-day-book-1.0.0.tar.gz` | `1dc17e8e746bca7c091844c73bfbc66ab778325c8eb9abf8b4d0ce18df23480f` |
| `MilkDayBook.apk` | `52bac8385bdc7fd52ee5d7911b0e3e5bcf0704c8b190456755aaab6805675b23` |

</details>

---

## ✨ Key Features

- **Multi-Society Offline Accounting:** Maintain isolated ledgers, financial years (`1 April – 31 March`, including leap years), and year-end locks for multiple MPCS societies locally on one device.
- **Manual Milk Entries & Inline Formulas:** Add custom purchase and sales rows (e.g., morning/evening shifts, local booth vs dairy union dispatches), unlimited custom credit/debit heads (`+`), and inline math formulas (`=240 x 32` → `₹ 7,680.00`).
- **Automatic April-to-March Cascade:** Manual opening balances set on 1 April automatically flow across all 365/366 days (`Closing = Opening + Credit - Debit`) for zero-discrepancy Annual Statements.
- **Audit-Ready Tamil PDF & Excel Exports:** Generates cleanly framed bordered A4 PDF sheets rendered with official Tamil Virtual Academy **TAU-Marutham Unicode** font, plus UTF-8 BOM CSV exports for Microsoft Excel.
- **Instant Bilingual Switch (தமிழ் / English):** Toggle cleanly between authentic cooperative Tamil terminology and English across Windows, Linux, and Android with zero telemetry or mock startup clutter.

---

## 🛡️ Architecture & Data Privacy

- **100% Local Persistence:** All cooperative ledgers, transactions, and settings stay inside browser/desktop IndexedDB on your machine — zero cloud sync, tracking, or external API calls.
- **Dual Windows Runtimes:** Run identically via the ultra-lightweight `1.03 MiB` Edge WebView2 wrapper or the standalone Electron + Chromium runtime.
- **Portable JSON Snapshots:** Move ledgers seamlessly between Desktop and Android devices via encrypted/plain JSON export & restore.

---

## 📄 License & Contact

**Freeware — All Rights Reserved © 2026 [Imagiyy](mailto:contact@imagiyy.dev).**  
This public repository hosts official documentation and compiled binary releases only (the application source code is maintained privately).

- **Bug Reports & Feature Requests:** Open an issue in [Imagiyy/MilkDayBook-Desktop/issues](https://github.com/Imagiyy/MilkDayBook-Desktop/issues)
- **Direct Contact:** `contact@imagiyy.dev`

