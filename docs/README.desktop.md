# 🥛 Milk Day Book (Desktop & Android)
### பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம் தினசரி குறிப்பேடு

Offline-first desktop and mobile accounting suite for Primary Milk Producers Cooperative Societies (MPCS) across Windows, Linux, and Android.

[![Release](https://img.shields.io/badge/Release-v1.0.0-15803d?style=for-the-badge&logo=github)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.0.0)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.0.0)
[![Mode](https://img.shields.io/badge/Storage-100%25%20Offline-0f766e?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android)
[![License](https://img.shields.io/badge/License-Freeware-475569?style=for-the-badge)](#license--contact)

![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book-hero.png)

<details>
<summary>📸 Preview bilingual Tamil Annual Reconciliation UI &amp; bordered TAU-Marutham A4 PDF export</summary>

| Tamil UI &amp; Annual Summary | Bordered TAU-Marutham Unicode PDF |
| :---: | :---: |
| ![Tamil Annual Summary screen showing zero-discrepancy April-to-March reconciliation](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book-tamil-annual.png) | ![Bordered A4 Day Book PDF exported using TAU-Marutham Tamil Unicode font](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book-pdf.png) |

</details>

---

## ⚡ Quickstart & Downloads (v1.0.0)

Download the package for your system from [GitHub Releases v1.0.0](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v1.0.0) and launch directly — no server setup, login, or internet connection required:

| Platform | Package | Size | When to Use | Download |
| :--- | :--- | ---: | :--- | :--- |
| **Windows** | **Lite Portable (`.exe`)** | **1.03 MiB** | Fastest start via built-in Edge WebView2 (Win 10/11) | [Milk.Day.Book.Lite.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/Milk.Day.Book.Lite.1.0.0.exe) |
| **Windows** | **Setup Wizard (`.exe`)** | 128.85 MiB | Guided installer with Start Menu &amp; Desktop shortcuts | [Milk.Day.Book.Setup.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/Milk.Day.Book.Setup.1.0.0.exe) |
| **Windows** | **Portable (`.exe`)** | 114.03 MiB | Self-contained Electron binary (USB / Windows 7+) | [Milk.Day.Book.1.0.0.exe](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/Milk.Day.Book.1.0.0.exe) |
| **Linux** | **AppImage** | 137.67 MiB | Universal single-file executable for any distro | [Milk.Day.Book-1.0.0.AppImage](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/Milk.Day.Book-1.0.0.AppImage) |
| **Linux** | **Debian Package (`.deb`)** | 107.99 MiB | Native desktop integration on Ubuntu / Debian / Mint | [milk-day-book_1.0.0_amd64.deb](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book_1.0.0_amd64.deb) |
| **Linux** | **Archive (`.tar.gz`)** | 131.30 MiB | Portable extracted directory (`./milk-day-book`) | [milk-day-book-1.0.0.tar.gz](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/milk-day-book-1.0.0.tar.gz) |
| **Android** | **APK (`.apk`)** | 5.16 MiB | Android phones &amp; tablets (Android 8.0+) | [MilkDayBook.apk](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v1.0.0/MilkDayBook.apk) |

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

### Installing on Android
1. Download `MilkDayBook.apk` on your Android 8.0+ phone or tablet.
2. Open the APK file and enable **Install unknown apps** if prompted.

### Backup Before Upgrading
Use **Backup → Export JSON** inside the app before uninstalling or switching between Lite and Full desktop runtimes, as WebView2 and Electron store IndexedDB locally in separate app profiles.

### Official SHA-256 Checksums (`v1.0.0`)

| Asset | SHA-256 Digest |
| :--- | :--- |
| `Milk.Day.Book.Lite.1.0.0.exe` | `708ccb89de99b0956a3f9fe3fe90cacdd8bacae7d0d939aeb11f01b8276db56a` |
| `Milk.Day.Book.1.0.0.exe` | `28e1dc6b56a59ff63f286c5bbad1d5e12ed4e8fd83690ffd3d73788f92f3103a` |
| `Milk.Day.Book.Setup.1.0.0.exe` | `f72d03bef155681cead4a0e3287eff6ac0a553c17ec9901b9148522f96177d65` |
| `Milk.Day.Book-1.0.0.AppImage` | `1620c28e5c9e52a4414ed269bf9c74e829c02d60c46b69b468537c7d11990d3c` |
| `milk-day-book_1.0.0_amd64.deb` | `5ba7a2a134fbb25a2a28d6ad5f23e9965ea7f97c156d147b17ff4098d2598221` |
| `milk-day-book-1.0.0.tar.gz` | `5a1f92e65597a79f41bed37406c2e2bdc705517288bbabf28ed5b9ad806a6461` |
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

**Freeware — All Rights Reserved © 2026 [Imagiyy](mailto:zuwiabrar@gmail.com).**  
This public repository hosts official documentation and compiled binary releases only (the application source code is maintained privately).

- **Bug Reports & Feature Requests:** Open an issue in [Imagiyy/MilkDayBook-Desktop-Android/issues](https://github.com/Imagiyy/MilkDayBook-Desktop-Android/issues)
- **Direct Contact:** [zuwiabrar@gmail.com](mailto:zuwiabrar@gmail.com)
