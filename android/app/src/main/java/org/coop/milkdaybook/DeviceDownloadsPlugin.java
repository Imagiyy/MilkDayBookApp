package org.coop.milkdaybook;

import android.Manifest;
import android.app.DownloadManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Locale;

@CapacitorPlugin(
    name = "DeviceDownloads",
    permissions = {
        @Permission(
            strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE },
            alias = "storage"
        )
    }
)
public class DeviceDownloadsPlugin extends Plugin {

    @PluginMethod
    public void saveFileToDownloads(PluginCall call) {
        String rawFileName = call.getString("fileName");
        String rawMimeType = call.getString("mimeType", "application/octet-stream");
        String base64Data = call.getString("base64Data");

        if (rawFileName == null || rawFileName.trim().isEmpty()) {
            call.reject("Missing fileName");
            return;
        }
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing file data");
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "handleStoragePermission");
            return;
        }

        performSave(call, rawFileName, rawMimeType, base64Data);
    }

    @PermissionCallback
    private void handleStoragePermission(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            String rawFileName = call.getString("fileName");
            String rawMimeType = call.getString("mimeType", "application/octet-stream");
            String base64Data = call.getString("base64Data");
            performSave(call, rawFileName, rawMimeType, base64Data);
        } else {
            call.reject("Storage permission is required to save files to Downloads on this Android version.");
        }
    }

    private void performSave(PluginCall call, String rawFileName, String rawMimeType, String base64Data) {
        String safeFileName = sanitizeFileName(rawFileName);
        String resolvedMime = cleanMimeType(rawMimeType, safeFileName);

        byte[] bytes;
        try {
            String cleanBase64 = base64Data;
            int commaIdx = cleanBase64.indexOf(',');
            if (cleanBase64.startsWith("data:") && commaIdx != -1) {
                cleanBase64 = cleanBase64.substring(commaIdx + 1);
            }
            bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
        } catch (IllegalArgumentException ex) {
            call.reject("Invalid base64 file payload", ex);
            return;
        }

        try {
            JSObject result = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveViaMediaStore(bytes, safeFileName, resolvedMime)
                : saveViaLegacyDownloads(bytes, safeFileName, resolvedMime);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Failed to save file to Downloads: " + ex.getMessage(), ex);
        }
    }

    private JSObject saveViaMediaStore(byte[] bytes, String fileName, String mimeType) throws IOException {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new IOException("MediaStore.Downloads requires Android 10+");
        }

        ContentResolver resolver = getContext().getContentResolver();
        Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);

        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
        values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);

        Uri itemUri;
        try {
            itemUri = resolver.insert(collection, values);
        } catch (IllegalArgumentException ex) {
            ContentValues fallbackValues = new ContentValues();
            fallbackValues.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            fallbackValues.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            fallbackValues.put(MediaStore.Downloads.IS_PENDING, 1);
            itemUri = resolver.insert(collection, fallbackValues);
        }

        if (itemUri == null) {
            throw new IOException("Could not create entry in Android Downloads.");
        }

        boolean completed = false;
        try {
            try (OutputStream out = resolver.openOutputStream(itemUri)) {
                if (out == null) {
                    throw new IOException("Could not open Downloads output stream.");
                }
                out.write(bytes);
                out.flush();
            }

            ContentValues done = new ContentValues();
            done.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(itemUri, done, null, null);
            completed = true;
        } finally {
            if (!completed) {
                try {
                    resolver.delete(itemUri, null, null);
                } catch (Exception ignored) {}
            }
        }

        String actualName = queryDisplayName(resolver, itemUri, fileName);
        JSObject ret = new JSObject();
        ret.put("uri", itemUri.toString());
        ret.put("fileName", actualName);
        ret.put("folder", "Downloads");
        return ret;
    }

    @SuppressWarnings("deprecation")
    private JSObject saveViaLegacyDownloads(byte[] bytes, String fileName, String mimeType) throws IOException {
        File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!downloadsDir.exists() && !downloadsDir.mkdirs()) {
            throw new IOException("Could not access Downloads directory.");
        }

        File outFile = resolveUniqueFile(downloadsDir, fileName);
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(bytes);
            fos.flush();
        }

        MediaScannerConnection.scanFile(
            getContext(),
            new String[] { outFile.getAbsolutePath() },
            new String[] { mimeType },
            null
        );

        try {
            DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm != null) {
                dm.addCompletedDownload(
                    outFile.getName(),
                    outFile.getName(),
                    true,
                    mimeType,
                    outFile.getAbsolutePath(),
                    bytes.length,
                    true
                );
            }
        } catch (Exception ignored) {}

        JSObject ret = new JSObject();
        ret.put("uri", Uri.fromFile(outFile).toString());
        ret.put("fileName", outFile.getName());
        ret.put("folder", "Downloads");
        return ret;
    }

    private File resolveUniqueFile(File dir, String fileName) {
        File candidate = new File(dir, fileName);
        if (!candidate.exists()) {
            return candidate;
        }
        int dot = fileName.lastIndexOf('.');
        String base = dot > 0 ? fileName.substring(0, dot) : fileName;
        String ext = dot > 0 ? fileName.substring(dot) : "";
        int counter = 1;
        while (candidate.exists()) {
            candidate = new File(dir, base + " (" + counter + ")" + ext);
            counter++;
        }
        return candidate;
    }

    private String queryDisplayName(ContentResolver resolver, Uri uri, String fallbackName) {
        try (Cursor cursor = resolver.query(uri, new String[] { MediaStore.Downloads.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                String name = cursor.getString(0);
                if (name != null && !name.isEmpty()) {
                    return name;
                }
            }
        } catch (Exception ignored) {}
        return fallbackName;
    }

    private String sanitizeFileName(String rawName) {
        String cleaned = rawName == null ? "" : rawName.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
        if (cleaned.isEmpty()) {
            cleaned = "MilkDayBook_Export_" + System.currentTimeMillis();
        }
        return cleaned;
    }

    private String cleanMimeType(String rawMime, String fileName) {
        String mime = rawMime == null ? "" : rawMime.split(";")[0].trim().toLowerCase(Locale.ROOT);
        int dot = fileName.lastIndexOf('.');
        String ext = dot >= 0 && dot < fileName.length() - 1
            ? fileName.substring(dot + 1).toLowerCase(Locale.ROOT)
            : "";
        if ("pdf".equals(ext)) return "application/pdf";
        if ("csv".equals(ext)) return "text/csv";
        if ("json".equals(ext)) return "application/json";
        if ("xlsx".equals(ext)) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        if (mime.isEmpty() && !ext.isEmpty()) {
            String mapped = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (mapped != null && !mapped.isEmpty()) return mapped;
        }
        return mime.isEmpty() ? "application/octet-stream" : mime;
    }
}

