/**
 * SheetFlow — backend Apps Script (opsional)
 * ---------------------------------------------------------------------------
 * Gunakan script ini kalau kamu ingin website bisa MENAMBAH data ke spreadsheet.
 * Tanpa script ini, website tetap bisa membaca data lewat link "Publikasikan ke web".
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
