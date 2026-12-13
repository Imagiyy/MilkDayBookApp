#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ROOT_DIR,
  syncVersionFiles,
  collectReleaseAssets,
  updateDesktopReadme,
  updateSourceReadme,
} from './update-readme-release-meta.mjs';

const PUBLIC_REPO = 'Imagiyy/MilkDayBook-Desktop-Android';
const PUBLIC_REMOTE_URL = `https://github.com/${PUBLIC_REPO}.git`;

function run(cmd, args, opts = {}) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`);
  }
}

function capture(cmd, args, opts = {}) {
  return execFileSync(cmd, args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    ...opts,
  }).trim();
}

function bumpSemver(current, mode) {
  const parts = current.split('.').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Unsupported semver "${current}"`);
  }
  let [maj, min, pat] = parts;
  if (mode === 'major') return `${maj + 1}.0.0`;
  if (mode === 'minor') return `${maj}.${min + 1}.0`;
  if (mode === 'patch') return `${maj}.${min}.${pat + 1}`;
  throw new Error(`Invalid --bump mode "${mode}" (use patch, minor, or major)`);
}

function readCurrentAndroidVersionCode() {
  const gradle = fs.readFileSync(path.join(ROOT_DIR, 'android/app/build.gradle'), 'utf8');
  const match = gradle.match(/versionCode (\d+)/);
  return match ? Number(match[1]) : 1;
}

function parseTestCount(output) {
  const clean = output.replace(/\x1B\[[0-9;]*[mK]/g, '');
  const m = clean.match(/Tests\s+(\d+)\s+passed\s+\((\d+)\)/);
  return m ? Number(m[1]) : undefined;
}

function main() {
  const argv = process.argv.slice(2);
  const getArg = flag => {
    const idx = argv.indexOf(flag);
    return idx !== -1 && idx + 1 < argv.length ? argv[idx + 1] : undefined;
  };
  const hasFlag = flag => argv.includes(flag);

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  const currentVersion = pkg.version;
  const bumpMode = getArg('--bump');
  const explicitVersion = getArg('--version');
  const targetVersion = explicitVersion || (bumpMode ? bumpSemver(currentVersion, bumpMode) : currentVersion);
  const dryRun = hasFlag('--dry-run');
  const pruneOld = hasFlag('--prune-old');
  const skipTests = hasFlag('--skip-tests');

  const currentCode = readCurrentAndroidVersionCode();
  const nextCode = targetVersion !== currentVersion ? currentCode + 1 : currentCode;

  console.log(`Milk Day Book release target: v${targetVersion} (Android versionCode ${nextCode})`);
  if (dryRun) {
    console.log('[dry-run] Verified configuration without modifying files, building, or pushing.');
    return;
  }

  // 1. Run tests first
  let passedTests;
  if (!skipTests) {
    console.log('\n[1/6] Running Vitest test suite & type check...');
    const testOut = capture('npm', ['run', 'test']);
    process.stdout.write(testOut + '\n');
    passedTests = parseTestCount(testOut);
    run('npx', ['tsc', '--noEmit']);
  }

  // 2. Sync versions across package.json, NSIS Lite, and Gradle
  console.log(`\n[2/6] Synchronizing version ${targetVersion}...`);
  syncVersionFiles(targetVersion, nextCode, ROOT_DIR);

  // 3. Clean & rebuild all 7 desktop + Android deliverables
  console.log('\n[3/6] Building Linux, Windows Full, Windows Lite & Android APK...');
  fs.rmSync(path.join(ROOT_DIR, 'release-desktop'), { recursive: true, force: true });
  fs.rmSync(path.join(ROOT_DIR, 'MilkDayBook.apk'), { force: true });
  run('npm', ['run', 'desktop:build:linux']);
  run('npm', ['run', 'desktop:build:win']);
  run('npm', ['run', 'desktop:build:lite']);
  run('npm', ['run', 'build:apk']);

  // 4. Collect checksums & update both READMEs
  console.log('\n[4/6] Computing SHA-256 digests and updating READMEs...');
  const stats = collectReleaseAssets(targetVersion, ROOT_DIR);
  updateDesktopReadme(targetVersion, stats, ROOT_DIR);
  const lite = stats.find(s => s.key === 'winLite');
  updateSourceReadme(targetVersion, passedTests, lite?.sizeMiB, ROOT_DIR);

  // 5. Commit & push source changes to origin (if anything changed)
  console.log('\n[5/6] Syncing private source repository (MilkDayBookApp)...');
  run('git', ['add', '-A']);
  const status = capture('git', ['status', '--porcelain']);
  if (status.length > 0) {
    run('git', ['commit', '-m', `chore(release): publish v${targetVersion} desktop & Android packages`]);
  }
  run('git', ['push', 'origin', 'master']);

  // 6. Push orphan README.md to public repo & upload v<version> GitHub Release
  console.log(`\n[6/6] Publishing to ${PUBLIC_REPO} (v${targetVersion})...`);
  const tmpPub = fs.mkdtempSync(path.join(os.tmpdir(), 'mdb-pub-'));
  const tmpStage = fs.mkdtempSync(path.join(os.tmpdir(), 'mdb-stage-'));
  try {
    fs.copyFileSync(path.join(ROOT_DIR, 'docs/README.desktop.md'), path.join(tmpPub, 'README.md'));
    run('git', ['-C', tmpPub, 'init', '-b', 'master'], { cwd: tmpPub });
    run('git', ['-C', tmpPub, 'add', 'README.md'], { cwd: tmpPub });
    run('git', ['-C', tmpPub, 'commit', '-m', `docs: release Milk Day Book v${targetVersion}`], { cwd: tmpPub });
    run('git', ['-C', tmpPub, 'remote', 'add', 'desktop', PUBLIC_REMOTE_URL], { cwd: tmpPub });
    run('git', ['-C', tmpPub, 'push', '--force', 'desktop', 'master'], { cwd: tmpPub });

    // Preserve screenshot previews from current Latest release if any
    const currentLatestTag = capture('gh', [
      'release',
      'list',
      '--repo',
      PUBLIC_REPO,
      '--limit',
      '1',
      '--json',
      'tagName',
      '--jq',
      '.[0].tagName // ""',
    ]);
    if (currentLatestTag) {
      try {
        run('gh', [
          'release',
          'download',
          currentLatestTag,
          '--repo',
          PUBLIC_REPO,
          '-p',
          '*.png',
          '-D',
          tmpStage,
          '--clobber',
        ]);
      } catch {
        // Optional screenshot carry-over
      }
    }

    for (const asset of stats) {
      fs.copyFileSync(asset.filePath, path.join(tmpStage, asset.releaseName));
    }
    const stagedFiles = fs.readdirSync(tmpStage).map(name => path.join(tmpStage, name));

    const tag = `v${targetVersion}`;
    let existingTag = '';
    try {
      existingTag = capture('gh', [
        'release',
        'view',
        tag,
        '--repo',
        PUBLIC_REPO,
        '--json',
        'tagName',
        '--jq',
        '.tagName // ""',
      ]);
    } catch {
      existingTag = '';
    }

    if (existingTag === tag) {
      run('gh', ['release', 'upload', tag, '--repo', PUBLIC_REPO, '--clobber', ...stagedFiles]);
      run('gh', ['release', 'edit', tag, '--repo', PUBLIC_REPO, '--latest']);
    } else {
      run('gh', [
        'release',
        'create',
        tag,
        '--repo',
        PUBLIC_REPO,
        '--target',
        'master',
        '--title',
        `${tag} – Milk Day Book Desktop & Mobile`,
        '--notes',
        `Updated Windows (Lite, Setup, Portable), Linux (AppImage, .deb, .tar.gz), and Android APK builds for ${tag}.`,
        '--latest',
        ...stagedFiles,
      ]);
    }

    if (pruneOld) {
      const oldTagsRaw = capture('gh', [
        'release',
        'list',
        '--repo',
        PUBLIC_REPO,
        '--json',
        'tagName',
        '--jq',
        '.[].tagName',
      ]);
      for (const oldTag of oldTagsRaw.split(/\r?\n/).filter(Boolean)) {
        if (oldTag !== tag) {
          run('gh', ['release', 'delete', oldTag, '--repo', PUBLIC_REPO, '--cleanup-tag', '--yes']);
        }
      }
    }
  } finally {
    fs.rmSync(tmpPub, { recursive: true, force: true });
    fs.rmSync(tmpStage, { recursive: true, force: true });
  }

  console.log(`\nDone! Released v${targetVersion} cleanly to ${PUBLIC_REPO}.`);
}

main();
