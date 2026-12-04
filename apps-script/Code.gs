/**
 * SheetFlow — backend Apps Script (opsional)
 * ---------------------------------------------------------------------------
 * Gunakan script ini kalau kamu ingin website bisa MENAMBAH data ke spreadsheet,
 * termasuk mengirim foto dari kamera. Tanpa script ini, website tetap bisa
 * membaca data lewat link "Publikasikan ke web".
 *
 * Foto akan disimpan ke folder Drive "SheetFlow Photos" dan dicatat di tab
 * "Foto" (dibuat otomatis) lengkap dengan thumbnail, lokasi, dan keterangan.
 *
 * Cara pakai:
 *  1. Buka spreadsheet-mu → Extensions → Apps Script.
 *  2. Hapus isi Code.gs, tempel seluruh file ini, lalu Save.
 *  3. Deploy → New deployment → pilih "Web app".
 *       - Description : SheetFlow API
 *       - Execute as  : Me
 *       - Who has access : Anyone
 *  4. Authorize, lalu salin URL yang berakhiran /exec.
 *  5. Buka website SheetFlow → Pengaturan → tempel URL itu di
 *     "URL Apps Script Web App" → Simpan & Hubungkan.
 *
 * Catatan: setiap kali mengubah script, lakukan Deploy → Manage deployments
 * → Edit → Version: New version, agar perubahan aktif.
 */

/** Nama tab yang dipakai. Kosongkan untuk memakai sheet/tab pertama. */
const SHEET_NAME = "";

/** Nama kolom wajib (opsional). Biarkan kosong untuk menerima semua kolom. */
const REQUIRED_HEADERS = [];

/** Nama tab tempat foto dari kamera dicatat. Dibuat otomatis jika belum ada. */
const PHOTO_SHEET_NAME = "Foto";

/** Nama folder Drive untuk menyimpan file foto. */
const PHOTO_FOLDER_NAME = "SheetFlow Photos";

/** Batas ukuran foto setelah di-decode (8 MB). */
const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (SHEET_NAME) {
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error('Sheet "' + SHEET_NAME + '" tidak ditemukan.');
    return sheet;
  }
  return ss.getSheets()[0];
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function readTable_() {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getDisplayValues();

  if (!values.length || values[0].join("").trim() === "") {
    return { headers: [], rows: [] };
  }

  const headers = values[0].map(function (header, index) {
    const clean = String(header).trim();
    return clean || "Kolom " + (index + 1);
  });

  const rows = values
    .slice(1)
    .filter(function (row) {
      return row.some(function (cell) {
        return String(cell).trim() !== "";
      });
    });

  return { headers: headers, rows: rows };
}

function getPhotoSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const existing = ss.getSheetByName(PHOTO_SHEET_NAME);
  if (existing) return existing;

  const sheet = ss.insertSheet(PHOTO_SHEET_NAME);
  const headers = ["Waktu", "Foto", "Lokasi", "Keterangan", "Link"];
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange.setFontWeight("bold").setBackground("#6d5efc").setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 160);
  sheet.setColumnWidth(2, 170);
  sheet.setColumnWidth(3, 200);
  sheet.setColumnWidth(4, 260);
  sheet.setColumnWidth(5, 260);
  return sheet;
}

function getPhotoFolder_() {
  const folders = DriveApp.getFoldersByName(PHOTO_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(PHOTO_FOLDER_NAME);
}

function safeFileName_(text, fallback) {
  const cleaned = String(text || "")
    .replace(/[^\w\s.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 60);
}

function uploadPhoto_(body) {
  const match = String(body.photo || "").match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/
  );
  if (!match) throw new Error("Format foto tidak valid.");

  const mime = match[1].toLowerCase();
  const allowed = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  if (!allowed[mime]) throw new Error("Tipe gambar tidak didukung: " + mime);

  const bytes = Utilities.base64Decode(match[2]);
  if (!bytes.length) throw new Error("Foto kosong.");
  if (bytes.length > PHOTO_MAX_BYTES) {
    throw new Error("Ukuran foto terlalu besar. Maksimal 8 MB.");
  }

  const location = String(body.location || "").trim().slice(0, 200);
  const note = String(body.note || "").trim().slice(0, 500);
  const stamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone(),
    "yyyy-MM-dd HH:mm:ss"
  );
  const fileName =
    stamp.replace(/[: ]/g, "-") +
    " - " +
    safeFileName_(location, "Foto") +
    "." +
    allowed[mime];

  const folder = getPhotoFolder_();
  const file = folder.createFile(Utilities.newBlob(bytes, mime, fileName));

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareError) {
    /* Kebijakan Google Workspace bisa melarang link publik. Foto tetap
       tersimpan dan tetap tampil untuk pemilik spreadsheet. */
  }

  const thumb =
    "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1200";
  const sheet = getPhotoSheet_();
  const row = sheet.getLastRow() + 1;

  sheet.getRange(row, 1).setValue(stamp);
  sheet.getRange(row, 2).setFormula('=IMAGE("' + thumb.replace(/"/g, '""') + '")');
  sheet.getRange(row, 3).setValue(location);
  sheet.getRange(row, 4).setValue(note);
  sheet.getRange(row, 5).setValue(file.getUrl());
  sheet.setRowHeight(row, 100);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return json_({
    ok: true,
    message: "Foto berhasil dikirim.",
    url: file.getUrl(),
    preview: thumb,
    sheet: sheet.getName(),
    sheetUrl: ss.getUrl() + "#gid=" + sheet.getSheetId(),
    row: row,
  });
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "read";

    if (action === "read") {
      const table = readTable_();
      return json_({
        ok: true,
        headers: table.headers,
        rows: table.rows,
        updatedAt: new Date().toISOString(),
      });
    }

    return json_({ ok: false, error: "Aksi tidak dikenal: " + action });
  } catch (error) {
    return json_({ ok: false, error: String(error.message || error) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const body = JSON.parse(raw);
    const action = body.action || "append";

    if (action === "uploadPhoto") {
      return uploadPhoto_(body);
    }

    if (action !== "append") {
      return json_({ ok: false, error: "Aksi tidak didukung: " + action });
    }

    const sheet = getSheet_();
    const lastColumn = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0];

    if (!headers.length || headers.join("").trim() === "") {
      return json_({ ok: false, error: "Baris pertama sheet harus berisi nama kolom." });
    }

    const payload = body.row || {};

    REQUIRED_HEADERS.forEach(function (header) {
      if (!payload[header] || String(payload[header]).trim() === "") {
        throw new Error('Kolom "' + header + '" wajib diisi.');
      }
    });

    const newRow = headers.map(function (header) {
      const value = payload[header];
      return value === undefined || value === null ? "" : value;
    });

    sheet.appendRow(newRow);

    return json_({
      ok: true,
      message: "Baris berhasil ditambahkan.",
      row: newRow,
    });
  } catch (error) {
    return json_({ ok: false, error: String(error.message || error) });
  }
}
