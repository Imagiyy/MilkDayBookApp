import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

export const ASSET_SPECS = [
  {
    key: 'winLite',
    localCandidates: ver => [`release-desktop/Milk.Day.Book.Lite.${ver}.exe`],
    releaseName: ver => `Milk.Day.Book.Lite.${ver}.exe`,
    platform: 'Windows',
    packageLabel: 'Lite Portable (`.exe`)',
    whenToUse: 'Fastest start via built-in Edge WebView2 (Win 10/11)',
    boldSize: true,
  },
  {
    key: 'winSetup',
    localCandidates: ver => [
      `release-desktop/Milk.Day.Book.Setup.${ver}.exe`,
      `release-desktop/Milk Day Book Setup ${ver}.exe`,
    ],
    releaseName: ver => `Milk.Day.Book.Setup.${ver}.exe`,
    platform: 'Windows',
    packageLabel: 'Setup Wizard (`.exe`)',
    whenToUse: 'Guided installer with Start Menu &amp; Desktop shortcuts',
    boldSize: false,
  },
  {
    key: 'winPortable',
    localCandidates: ver => [
      `release-desktop/Milk.Day.Book.${ver}.exe`,
      `release-desktop/Milk Day Book ${ver}.exe`,
    ],
    releaseName: ver => `Milk.Day.Book.${ver}.exe`,
    platform: 'Windows',
    packageLabel: 'Portable (`.exe`)',
    whenToUse: 'Self-contained Electron binary (USB / Windows 7+)',
    boldSize: false,
  },
  {
    key: 'linuxAppImage',
    localCandidates: ver => [
      `release-desktop/Milk.Day.Book-${ver}.AppImage`,
      `release-desktop/Milk Day Book-${ver}.AppImage`,
    ],
    releaseName: ver => `Milk.Day.Book-${ver}.AppImage`,
    platform: 'Linux',
    packageLabel: 'AppImage',
    whenToUse: 'Universal single-file executable for any distro',
    boldSize: false,
  },
  {
    key: 'linuxDeb',
    localCandidates: ver => [`release-desktop/milk-day-book_${ver}_amd64.deb`],
    releaseName: ver => `milk-day-book_${ver}_amd64.deb`,
    platform: 'Linux',
    packageLabel: 'Debian Package (`.deb`)',
    whenToUse: 'Native desktop integration on Ubuntu / Debian / Mint',
    boldSize: false,
  },
  {
    key: 'linuxTar',
    localCandidates: ver => [`release-desktop/milk-day-book-${ver}.tar.gz`],
    releaseName: ver => `milk-day-book-${ver}.tar.gz`,
    platform: 'Linux',
    packageLabel: 'Archive (`.tar.gz`)',
    whenToUse: 'Portable extracted directory (`./milk-day-book`)',
    boldSize: false,
  },
  {
    key: 'androidApk',
    localCandidates: () => ['MilkDayBook.apk', 'release-desktop/MilkDayBook.apk'],
    releaseName: () => 'MilkDayBook.apk',
    platform: 'Android',
    packageLabel: 'APK (`.apk`)',
    whenToUse: 'Android phones &amp; tablets (Android 8.0+)',
    boldSize: false,
  },
];

/**
 * Compute SHA-256 digest and size in MiB for a binary file.
 */
export function computeFileDigest(filePath) {
  const bytes = fs.statSync(filePath).size;
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(1024 * 1024);
  try {
    let n = 0;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, n));
    }
  } finally {
    fs.closeSync(fd);
  }
  return {
    bytes,
    sizeMiB: (bytes / (1024 * 1024)).toFixed(2),
    sha256: hash.digest('hex'),
  };
}

/**
 * Collect stats for all 7 expected installers from the repo root or custom staged directory.
 */
export function collectReleaseAssets(version, rootDir = ROOT_DIR) {
  const results = [];
  for (const spec of ASSET_SPECS) {
    const releaseName = spec.releaseName(version);
    const candidates = [
      path.join(rootDir, releaseName),
      ...spec.localCandidates(version).map(rel => path.join(rootDir, rel)),
    ];
    const foundPath = candidates.find(p => fs.existsSync(p));
    if (!foundPath) {
      throw new Error(`Missing release asset for ${releaseName}. Checked: ${candidates.join(', ')}`);
    }
    const digest = computeFileDigest(foundPath);
    results.push({
      ...spec,
      filePath: foundPath,
      releaseName,
      ...digest,
    });
  }
  return results;
}

/**
 * Synchronize version across package.json, build/build_lite.nsi, and android/app/build.gradle.
 */
export function syncVersionFiles(version, androidVersionCode, rootDir = ROOT_DIR) {
  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (pkg.version !== version) {
    pkg.version = version;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  }

  const lockPath = path.join(rootDir, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    let lockChanged = false;
    if (lock.version !== version) {
      lock.version = version;
      lockChanged = true;
    }
    if (lock.packages?.[''] && lock.packages[''].version !== version) {
      lock.packages[''].version = version;
      lockChanged = true;
    }
    if (lockChanged) {
      fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
    }
  }

  const nsiPath = path.join(rootDir, 'build/build_lite.nsi');
  let nsi = fs.readFileSync(nsiPath, 'utf8');
  nsi = nsi.replace(/!define APP_VERSION "[^"]+"/, `!define APP_VERSION "${version}"`);
  nsi = nsi.replace(
    /OutFile "\.\.\/release-desktop\/Milk\.Day\.Book\.Lite\.[^"]+\.exe"/,
    `OutFile "../release-desktop/Milk.Day.Book.Lite.${version}.exe"`
  );
  fs.writeFileSync(nsiPath, nsi);

  const gradlePath = path.join(rootDir, 'android/app/build.gradle');
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  const androidVerName = version.endsWith('.0') ? version.slice(0, -2) : version;
  if (androidVersionCode) {
    gradle = gradle.replace(/versionCode \d+/, `versionCode ${androidVersionCode}`);
  }
  gradle = gradle.replace(/versionName "[^"]+"/, `versionName "${androidVerName}"`);
  fs.writeFileSync(gradlePath, gradle);
}

function replaceMarkedSection(content, startMarker, endMarker, innerContent) {
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing or invalid markers: ${startMarker} / ${endMarker}`);
  }
  return (
    content.slice(0, startIdx + startMarker.length) +
    '\n' +
    innerContent.trimEnd() +
    '\n' +
    content.slice(endIdx)
  );
}

/**
 * Update docs/README.desktop.md with exact version, download links, MiB sizes, and SHA-256 digests.
 */
export function updateDesktopReadme(version, assets, rootDir = ROOT_DIR) {
  const readmePath = path.join(rootDir, 'docs/README.desktop.md');
  let md = fs.readFileSync(readmePath, 'utf8');
  const base = `https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/download/v${version}`;
  const tagUrl = `https://github.com/Imagiyy/MilkDayBook-Desktop-Android/releases/tag/v${version}`;

  const byKey = Object.fromEntries(assets.map(a => [a.key, a]));

  const heroBlock = [
    `[![Release](https://img.shields.io/badge/Release-v${version}-15803d?style=for-the-badge&logo=github)](${tagUrl})`,
    `[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=for-the-badge)](${tagUrl})`,
    `[![Mode](https://img.shields.io/badge/Storage-100%25%20Offline-0f766e?style=for-the-badge)](https://github.com/Imagiyy/MilkDayBook-Desktop-Android)`,
    `[![License](https://img.shields.io/badge/License-Freeware-475569?style=for-the-badge)](#license--contact)`,
    '',
    `![Milk Day Book Daily Entry screen showing 1 April Opening Balance, manual milk entries, and formula calculations](${base}/milk-day-book-hero.png)`,
    '',
    `<details>`,
    `<summary>📸 Preview bilingual Tamil Annual Reconciliation UI &amp; bordered TAU-Marutham A4 PDF export</summary>`,
    '',
    `| Tamil UI &amp; Annual Summary | Bordered TAU-Marutham Unicode PDF |`,
    `| :---: | :---: |`,
    `| ![Tamil Annual Summary screen showing zero-discrepancy April-to-March reconciliation](${base}/milk-day-book-tamil-annual.png) | ![Bordered A4 Day Book PDF exported using TAU-Marutham Tamil Unicode font](${base}/milk-day-book-pdf.png) |`,
    '',
    `</details>`,
  ].join('\n');

  const downloadsRows = assets
    .map(a => {
      const sizeStr = a.boldSize ? `**${a.sizeMiB} MiB**` : `${a.sizeMiB} MiB`;
      return `| **${a.platform}** | **${a.packageLabel}** | ${sizeStr} | ${a.whenToUse} | [${a.releaseName}](${base}/${a.releaseName}) |`;
    })
    .join('\n');

  const downloadsBlock = [
    `## ⚡ Quickstart & Downloads (v${version})`,
    '',
    `Download the package for your system from [GitHub Releases v${version}](${tagUrl}) and launch directly — no server setup, login, or internet connection required:`,
    '',
    `| Platform | Package | Size | When to Use | Download |`,
    `| :--- | :--- | ---: | :--- | :--- |`,
    downloadsRows,
    '',
    '```bash',
    '# Linux AppImage (runs cleanly with no root privileges)',
    `chmod +x ${byKey.linuxAppImage.releaseName} && ./${byKey.linuxAppImage.releaseName}`,
    '',
    '# Ubuntu / Debian / Linux Mint',
    `sudo apt install ./${byKey.linuxDeb.releaseName}`,
    '```',
  ].join('\n');

  const detailsBlock = [
    `<details>`,
    `<summary>🛠️ Platform installation notes, Lite vs Full runtime guide, and SHA-256 verification checksums</summary>`,
    '',
    `### Choosing Your Windows Download`,
    `- **\`${byKey.winLite.releaseName}\` (${byKey.winLite.sizeMiB} MiB):** Uses the Microsoft Edge WebView2 runtime already present on Windows 10/11. Ideal for low-bandwidth setups.`,
    `- **\`${byKey.winSetup.releaseName}\` (${byKey.winSetup.sizeMiB} MiB):** Standard NSIS guided Setup Wizard (\`oneClick=false\`) letting you pick the install path cleanly and add Start Menu / Desktop shortcuts.`,
    `- **\`${byKey.winPortable.releaseName}\` (${byKey.winPortable.sizeMiB} MiB):** Zero-install self-contained Electron bundle for offline USB drives or older Windows machines.`,
    '',
    `### Installing on Android`,
    `1. Download \`${byKey.androidApk.releaseName}\` on your Android 8.0+ phone or tablet.`,
    `2. Open the APK file and enable **Install unknown apps** if prompted.`,
    '',
    `### Backup Before Upgrading`,
    `Use **Backup → Export JSON** inside the app before uninstalling or switching between Lite and Full desktop runtimes, as WebView2 and Electron store IndexedDB locally in separate app profiles.`,
    '',
    `### Official SHA-256 Checksums (\`v${version}\`)`,
    '',
    `| Asset | SHA-256 Digest |`,
    `| :--- | :--- |`,
    ...assets.map(a => `| \`${a.releaseName}\` | \`${a.sha256}\` |`),
    '',
    `</details>`,
  ].join('\n');

  md = replaceMarkedSection(md, '<!-- RELEASE_HERO_START -->', '<!-- RELEASE_HERO_END -->', heroBlock);
  md = replaceMarkedSection(md, '<!-- RELEASE_DOWNLOADS_START -->', '<!-- RELEASE_DOWNLOADS_END -->', downloadsBlock);
  md = replaceMarkedSection(md, '<!-- RELEASE_DETAILS_START -->', '<!-- RELEASE_DETAILS_END -->', detailsBlock);
  md = md.replace(
    /ultra-lightweight `[0-9.]+ MiB` Edge WebView2/,
    `ultra-lightweight \`${byKey.winLite.sizeMiB} MiB\` Edge WebView2`
  );

  fs.writeFileSync(readmePath, md);
}

/**
 * Update private source README.md version/test/size references cleanly.
 */
export function updateSourceReadme(version, testCount, liteSizeMiB, rootDir = ROOT_DIR) {
  const readmePath = path.join(rootDir, 'README.md');
  let md = fs.readFileSync(readmePath, 'utf8');
  md = md.replace(/Version-v[0-9]+\.[0-9]+\.[0-9]+/g, `Version-v${version}`);
  md = md.replace(/releases\/tag\/v[0-9]+\.[0-9]+\.[0-9]+/g, `releases/tag/v${version}`);
  md = md.replace(/releases\/download\/v[0-9]+\.[0-9]+\.[0-9]+/g, `releases/download/v${version}`);
  md = md.replace(/Release \(`v[0-9]+\.[0-9]+\.[0-9]+`\)/g, `Release (\`v${version}\`)`);
  if (typeof testCount === 'number' && testCount > 0) {
    md = md.replace(/Vitest-\d+%20Passing/g, `Vitest-${testCount}%20Passing`);
    md = md.replace(/Run unit test suite \(\d+ tests/g, `Run unit test suite (${testCount} tests`);
    md = md.replace(/Run all \d+ unit tests/g, `Run all ${testCount} unit tests`);
  }
  if (liteSizeMiB) {
    md = md.replace(/Windows Lite \(`[0-9.]+ MiB`/g, `Windows Lite (\`${liteSizeMiB} MiB\``);
    md = md.replace(/Build [0-9.]+ MiB Edge WebView2 EXE/g, `Build ${liteSizeMiB} MiB Edge WebView2 EXE`);
  }
  fs.writeFileSync(readmePath, md);
}

// CLI entrypoint when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const getArg = name => {
    const idx = args.indexOf(name);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  const syncOnlyVersion = getArg('--sync-version');
  if (syncOnlyVersion) {
    syncVersionFiles(syncOnlyVersion, undefined, ROOT_DIR);
    console.log(`Synchronized build configs to v${syncOnlyVersion}.`);
    process.exit(0);
  }

  const version = getArg('--version') || pkg.version;
  const assetsRoot = getArg('--assets-root') ? path.resolve(getArg('--assets-root')) : ROOT_DIR;
  const testCount = getArg('--tests') ? Number(getArg('--tests')) : undefined;

  const stats = collectReleaseAssets(version, assetsRoot);
  updateDesktopReadme(version, stats, ROOT_DIR);
  const lite = stats.find(s => s.key === 'winLite');
  updateSourceReadme(version, testCount, lite?.sizeMiB, ROOT_DIR);
  console.log(`Updated READMEs for v${version} (${stats.length} assets verified).`);
}
