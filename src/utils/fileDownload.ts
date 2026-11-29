import { Capacitor, registerPlugin } from '@capacitor/core';

interface DeviceDownloadsPlugin {
  saveFileToDownloads(options: {
    fileName: string;
    mimeType: string;
    base64Data: string;
  }): Promise<{ uri: string; fileName: string; folder: string }>;
}

const DeviceDownloads = registerPlugin<DeviceDownloadsPlugin>('DeviceDownloads');

export interface DownloadResult {
  savedFileName: string;
  location: 'android_downloads' | 'browser';
  folder: string;
}

export function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function normalizeMimeType(mimeType: string, fileName: string): string {
  const cleaned = (mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'json') return 'application/json';
  if (ext === 'xlsx') {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  return cleaned || 'application/octet-stream';
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x4000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    let str = '';
    for (let j = 0; j < slice.length; j++) {
      str += String.fromCharCode(slice[j]);
    }
    chunks.push(str);
  }
  return btoa(chunks.join(''));
}

function triggerBrowserBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Save raw bytes (e.g. PDF) to Android public Downloads folder natively on Android,
 * or via browser/Electron download anchor on desktop & web.
 */
export async function saveBinaryToDownloads(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string
): Promise<DownloadResult> {
  const cleanMime = normalizeMimeType(mimeType, fileName);

  if (isAndroidNative()) {
    const base64Data = uint8ArrayToBase64(bytes);
    const res = await DeviceDownloads.saveFileToDownloads({
      fileName,
      mimeType: cleanMime,
      base64Data,
    });
    return {
      savedFileName: res.fileName || fileName,
      location: 'android_downloads',
      folder: res.folder || 'Downloads',
    };
  }

  const arrayCopy = new Uint8Array(bytes.byteLength);
  arrayCopy.set(bytes);
  const blob = new Blob([arrayCopy], { type: mimeType || cleanMime });
  triggerBrowserBlobDownload(blob, fileName);
  return {
    savedFileName: fileName,
    location: 'browser',
    folder: 'Downloads',
  };
}

/**
 * Save UTF-8 text (e.g. CSV with BOM for Excel, or JSON backup) to Android public Downloads
 * folder natively on Android, or via browser/Electron download anchor on desktop & web.
 */
export async function saveTextToDownloads(
  content: string,
  fileName: string,
  mimeType: string
): Promise<DownloadResult> {
  if (isAndroidNative()) {
    const bytes = new TextEncoder().encode(content);
    return await saveBinaryToDownloads(bytes, fileName, mimeType);
  }

  const blob = new Blob([content], { type: mimeType });
  triggerBrowserBlobDownload(blob, fileName);
  return {
    savedFileName: fileName,
    location: 'browser',
    folder: 'Downloads',
  };
}

