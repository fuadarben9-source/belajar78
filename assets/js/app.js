/* ==========================================================================
   SheetFlow — app logic
   Google Sheets (published CSV) → dashboard, plus Apps Script write support.
   ========================================================================== */
(() => {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Constants & helpers                                                 */
  /* ------------------------------------------------------------------ */

  const CFG_KEY = "sheetflow.config.v1";
  const THEME_KEY = "sheetflow.theme";
  const PER_PAGE = 8;

  /* Sumber data bawaan (bisa diganti lewat menu Pengaturan). */
  const DEFAULT_SHEET_URL =
    "https://docs.google.com/spreadsheets/d/1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ/edit?usp=sharing&ouid=104991492356466051741&rtpof=true&sd=true";
  const DEFAULT_CONFIG = { sheet: DEFAULT_SHEET_URL, tab: "", script: "" };

  /* Daftar sheet bawaan untuk spreadsheet default (fallback saat discovery gagal). */
  const DEFAULT_SHEETS = [
    { name: "Januari Last Change", gid: "2083150296" },
    { name: "Pivot Januari", gid: "1446276355" },
    { name: "TAB CASE", gid: "1684818780" },
    { name: "Januari Master", gid: "1137264643" },
    { name: "Februari", gid: "352207472" },
    { name: "Maret", gid: "983881496" },
    { name: "April", gid: "1346645772" },
    { name: "Juli 2024", gid: "64020032" },
    { name: "SITE", gid: "934519975" },
    { name: "Agustus 2024", gid: "879168791" },
    { name: "OKtober 2024", gid: "604586684" },
    { name: "November 2024", gid: "2065817081" },
    { name: "September 2024", gid: "1256418105" },
    { name: "Desember 2024", gid: "692771650" },
    { name: "Januari 2025", gid: "1525098890" },
    { name: "Februari 2025", gid: "1486659085" },
    { name: "Maret 2025", gid: "2032591794" },
    { name: "April 2025", gid: "1662357874" },
    { name: "Mei 2025", gid: "2113401398" },
    { name: "Juni 2025", gid: "1346315496" },
    { name: "Juli 2025", gid: "1382202030" },
    { name: "Agustus 2025", gid: "1470843484" },
    { name: "Oktober 2025", gid: "1786491890" },
    { name: "September 2025", gid: "1868424586" },
    { name: "November 2025", gid: "1599268334" },
    { name: "Desember 2025", gid: "117306550" },
    { name: "Januari 2026", gid: "1233714777" },
    { name: "Februari 2026", gid: "1642427072" },
    { name: "Maret 2026", gid: "488124602" },
    { name: "April 2026", gid: "1010113896" },
    { name: "Mei 2026", gid: "1450184688" },
    { name: "Juni 2026", gid: "1390986882" },
    { name: "Juli 2026", gid: "365434578" },
    { name: "Agustus 2026", gid: "1478879677" },
    { name: "September 2026", gid: "1972425158" },
    { name: "Oktober 2026", gid: "2027172564" },
    { name: "November 2026", gid: "806311921" },
  ];

  /* Nama kolom panjang ditampilkan lebih ringkas, kunci data tetap asli. */
  const HEADER_LABELS = {
    "Rekaputulasi Troubleshooting DIskominfo Kab. Blitar Bulan Januari 2024 No": "No",
    "Troubleshoot Categori": "Kategori Troubleshooting",
  };

  const displayHeader = (header) => HEADER_LABELS[header] || header;
  const cleanText = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));

  const escapeAttr = (value) => escapeHtml(value).replace(/`/g, "&#96;");

  const reduceMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isNum = (value) => {
    if (value === null || value === undefined || value === "") return false;
    return /^-?\d+([.,]\d+)?$/.test(String(value).trim());
  };

  const toNumber = (value) => {
    let text = String(value).trim().replace(/\s/g, "");
    if (text.includes(",") && text.includes(".")) {
      text = text.replace(/\./g, "").replace(",", ".");
    } else if (text.includes(",")) {
      text = text.replace(",", ".");
    }
    return Number(text);
  };

  const round = (value, decimals = 1) =>
    Number.isFinite(value) ? value.toFixed(decimals).replace(/\.0+$/, "") : "—";

  const compactNumber = (value) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return String(value);
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
  };

  const initials = (name) =>
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "?";

  const AVATAR_GRADIENTS = [
    "linear-gradient(135deg,#7b6cff,#a58bff)",
    "linear-gradient(135deg,#12b8a8,#4be0c8)",
    "linear-gradient(135deg,#ff7ac6,#ff9a8b)",
    "linear-gradient(135deg,#f0a12c,#f5c94c)",
    "linear-gradient(135deg,#4a8dff,#7ab8ff)",
    "linear-gradient(135deg,#8f5cf6,#c58bff)",
  ];

  const avatarGradient = (value) => {
    let hash = 0;
    for (const ch of String(value)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  };

  const relativeTime = (timestamp) => {
    if (!timestamp) return "—";
    const diff = Math.max(0, Date.now() - timestamp);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Baru saja";
    if (mins < 60) return `${mins} menit lalu`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} jam lalu`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} hari lalu`;
    return new Date(timestamp).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  /* ------------------------------------------------------------------ */
  /* Icons                                                               */
  /* ------------------------------------------------------------------ */

  const ICON = {
    rows: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    cols: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18v16H3z"/><path d="M9 4v16M15 4v16"/></svg>',
    avg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 4-6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  /* ------------------------------------------------------------------ */
  /* Demo data                                                           */
  /* ------------------------------------------------------------------ */

  const DEMO_HEADERS = ["Nama", "Divisi", "Email", "Kehadiran", "Skor", "Bergabung"];

  const DEMO_ROWS = [
    ["Alya Ramadhani", "Desain", "alya.r@example.com", "Hadir", 96, "2025-02-14"],
    ["Bima Pratama", "Teknik", "bima.p@example.com", "Hadir", 91, "2025-03-02"],
    ["Citra Nuraini", "Pemasaran", "citra.n@example.com", "Hadir", 88, "2025-03-18"],
    ["Dimas Saputra", "Produk", "dimas.s@example.com", "Izin", 84, "2025-04-01"],
    ["Eka Lestari", "Data", "eka.l@example.com", "Hadir", 93, "2025-04-12"],
    ["Farhan Akbar", "Teknik", "farhan.a@example.com", "Hadir", 79, "2025-05-06"],
    ["Gita Maharani", "Desain", "gita.m@example.com", "Sakit", 74, "2025-05-21"],
    ["Hendra Wijaya", "Operasional", "hendra.w@example.com", "Hadir", 87, "2025-06-03"],
    ["Intan Permata", "Pemasaran", "intan.p@example.com", "Hadir", 90, "2025-06-19"],
    ["Joko Susilo", "Produk", "joko.s@example.com", "Izin", 68, "2025-07-02"],
    ["Kirana Dewi", "Data", "kirana.d@example.com", "Hadir", 95, "2025-07-15"],
    ["Lukman Hakim", "Teknik", "lukman.h@example.com", "Hadir", 82, "2025-08-04"],
    ["Maya Anggraini", "Desain", "maya.a@example.com", "Hadir", 89, "2025-08-22"],
    ["Naufal Rizky", "Operasional", "naufal.r@example.com", "Sakit", 71, "2025-09-01"],
    ["Olivia Tan", "Pemasaran", "olivia.t@example.com", "Hadir", 92, "2025-09-17"],
    ["Putra Aditya", "Produk", "putra.a@example.com", "Hadir", 86, "2025-10-05"],
    ["Qori Amalia", "Data", "qori.a@example.com", "Izin", 77, "2025-10-20"],
    ["Rafi Kurnia", "Teknik", "rafi.k@example.com", "Hadir", 94, "2025-11-03"],
    ["Sinta Wulandari", "Desain", "sinta.w@example.com", "Hadir", 88, "2025-11-19"],
    ["Tegar Firmansyah", "Operasional", "tegar.f@example.com", "Hadir", 80, "2025-12-02"],
    ["Uma Safitri", "Pemasaran", "uma.s@example.com", "Hadir", 91, "2026-01-08"],
    ["Vino Alfarizi", "Produk", "vino.a@example.com", "Izin", 73, "2026-01-22"],
    ["Wulan Sari", "Data", "wulan.s@example.com", "Hadir", 97, "2026-02-10"],
    ["Yoga Pratama", "Teknik", "yoga.p@example.com", "Hadir", 85, "2026-02-27"],
  ];

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */

  const state = {
    headers: [],
    rows: [],
    numeric: new Set(),
    avatarCol: null,
    categoryCol: null,
    query: "",
    sortKey: null,
    sortDir: 1,
    page: 1,
    pageRows: [],
    mode: "demo",
    lastSync: null,
    loading: false,
    cfg: { sheet: "", tab: "", script: "" },
    sheets: [],
    activeSheet: null,
  };

  const camera = {
    stream: null,
    facing: "environment",
    photo: "",
    meta: "",
    busy: false,
  };

  /* ------------------------------------------------------------------ */
  /* Config & endpoints                                                  */
  /* ------------------------------------------------------------------ */

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      const parsed = JSON.parse(raw);
      let sheet = String(parsed.sheet || "").trim();
      const script = String(parsed.script || "").trim();

      // Migrasi: jika config masih memakai URL bawaan lama, ganti ke URL bawaan baru.
      const oldDefaults = [
        "https://docs.google.com/spreadsheets/d/1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ/edit?gid=2083150296#gid=2083150296",
        "https://docs.google.com/spreadsheets/d/1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ/edit?gid=2083150296",
        "https://docs.google.com/spreadsheets/d/e/2PACX-1vTyLs0qaQYg4fTwzXxFh23LukEZqcQwzUl5KDHiAR4UdsIUzD62juzuwJzZbRwHQA/pub?output=csv",
      ];
      const isOldDefault =
        oldDefaults.includes(sheet) ||
        (sheet.includes("/spreadsheets/d/1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ/") &&
          sheet !== DEFAULT_SHEET_URL);
      if (isOldDefault) sheet = DEFAULT_SHEET_URL;

      if (!sheet && !script) return { ...DEFAULT_CONFIG };
      return {
        sheet,
        tab: String(parsed.tab || ""),
        script,
      };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfig(cfg) {
    state.cfg = cfg;
    try {
      if (!cfg.sheet.trim() && !cfg.script.trim()) localStorage.removeItem(CFG_KEY);
      else localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch {
      /* storage can be unavailable — ignore */
    }
  }

  function gvizUrl(id, tab, gid) {
    const base = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv`;
    if (tab) return `${base}&sheet=${encodeURIComponent(tab)}`;
    if (gid) return `${base}&gid=${encodeURIComponent(gid)}`;
    return base;
  }

  function sheetIdFromConfig(cfg) {
    const raw = String((cfg && cfg.sheet) || "").trim();
    const m = raw.match(/\/spreadsheets\/d\/([\w-]{20,})/);
    if (m) return m[1];
    if (/^[\w-]{20,}$/.test(raw)) return raw;
    return "";
  }

  function gidFromUrl(url) {
    const raw = String(url || "");
    const m = raw.match(/[?&#]gid=([\w-]+)/i);
    return m ? m[1] : "";
  }

  function defaultSheetsFor(cfg) {
    const id = sheetIdFromConfig(cfg);
    if (id === "1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ") return DEFAULT_SHEETS.map((s) => ({ ...s }));
    // fallback: published 2PACX link previously used for same spreadsheet
    const raw = String((cfg && cfg.sheet) || "");
    if (raw.includes("2PACX-1vTyLs0qaQYg4fTwzXxFh23LukEZqcQwzUl5KDHiAR4UdsIUzD62juzuwJzZbRwHQA")) {
      return DEFAULT_SHEETS.map((s) => ({ ...s }));
    }
    return [];
  }

  async function discoverSheets(cfg) {
    const fallback = defaultSheetsFor(cfg);
    const id = sheetIdFromConfig(cfg);
    if (!id) return fallback;
    // Try htmlview (works when sheet is viewable by link; may be blocked by CORS in some browsers)
    try {
      const text = await fetchText(`https://docs.google.com/spreadsheets/d/${id}/htmlview`, {}, 12000);
      const items = [];
      const re = /items\.push\(\{name: "([^"]+)", pageUrl: "[^"]*gid=\\?(\d+)/g;
      let m;
      while ((m = re.exec(text))) items.push({ name: m[1], gid: m[2] });
      if (items.length) return items;
    } catch (_) {
      /* ignore - use fallback */
    }
    // Try the public worksheets feed-less approach: no reliable public endpoint without publish.
    return fallback;
  }

  function normalizeSheetSelection(sheets, cfg, current) {
    if (!sheets.length) return null;
    if (current && (current === "__all__" || sheets.some((s) => s.gid === current))) return current;
    const gid = gidFromUrl(cfg.sheet);
    if (gid && sheets.some((s) => s.gid === gid)) return gid;
    const tab = String(cfg.tab || "").trim().toLowerCase();
    if (tab) {
      const byName = sheets.find((s) => s.name.toLowerCase() === tab);
      if (byName) return byName.gid;
      const byGid = sheets.find((s) => s.gid === tab);
      if (byGid) return byGid.gid;
    }
    // Default: show all sheets combined when there are multiple.
    return sheets.length > 1 ? "__all__" : sheets[0].gid;
  }

  function buildPlan(cfg) {
    const script = cfg.script.trim().replace(/\/+$/, "");
    const writeUrl = script || null;
    const raw = cfg.sheet.trim();

    /* Tanpa URL spreadsheet: baca lewat Apps Script (jika ada). */
    if (!raw) {
      if (script) {
        return {
          mode: "script",
          readUrl: `${script}${script.includes("?") ? "&" : "?"}action=read`,
          writeUrl: script,
        };
      }
      return { mode: "demo" };
    }

    /* Ada URL spreadsheet: selalu baca dari sheet. Apps Script hanya
       dipakai untuk menulis (tambah data / foto). */
    if (/^https?:\/\//i.test(raw)) {
      if (/output=csv/i.test(raw)) {
        const gid = gidFromUrl(raw);
        return { mode: "csv", readUrl: raw, writeUrl, sheetId: "", gid, published: null, rawCsv: true };
      }

      const published = raw.match(/\/spreadsheets\/d\/e\/([\w-]+)/);
      if (published) {
        const gid = gidFromUrl(raw);
        const gidParam = gid ? `&gid=${encodeURIComponent(gid)}` : "";
        return {
          mode: "csv",
          readUrl: `https://docs.google.com/spreadsheets/d/e/${published[1]}/pub?output=csv&single=true${gidParam}`,
          writeUrl,
          sheetId: "",
          gid,
          published: published[1],
        };
      }

      const standard = raw.match(/\/spreadsheets\/d\/([\w-]{20,})/);
      if (standard) {
        const gid = gidFromUrl(raw);
        return {
          mode: "csv",
          readUrl: gvizUrl(standard[1], cfg.tab.trim(), gid),
          writeUrl,
          sheetId: standard[1],
          gid,
          published: null,
        };
      }

      return { mode: "invalid", writeUrl };
    }

    if (/^[\w-]{20,}$/.test(raw)) {
      return { mode: "csv", readUrl: gvizUrl(raw, cfg.tab.trim()), writeUrl, sheetId: raw, gid: "", published: null };
    }

    return { mode: "invalid", writeUrl };
  }

  function csvUrlForSheet(plan, cfg, gid) {
    if (plan.published) {
      const gidParam = gid ? `&gid=${encodeURIComponent(gid)}` : "";
      return `https://docs.google.com/spreadsheets/d/e/${plan.published}/pub?output=csv&single=true${gidParam}`;
    }
    const id = plan.sheetId || sheetIdFromConfig(cfg);
    if (id) return gvizUrl(id, "", gid || "");
    return plan.readUrl;
  }

  /* ------------------------------------------------------------------ */
  /* CSV parsing & fetching                                              */
  /* ------------------------------------------------------------------ */

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];

      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            quoted = false;
          }
        } else {
          field += ch;
        }
        continue;
      }

      if (ch === '"') quoted = true;
      else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r") {
        /* skip */
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ""));
  }

  const HEADER_HINTS =
    /\b(no|nomor|id|nama|name|perangkat|merk|merek|jumlah|qty|satuan|unit|harga|price|total|link|tautan|tanggal|hari|waktu|email|alamat|telepon|site|lokasi|problem|jobdesk|case|device|kategori|category|divisi|departemen|status|keterangan|catatan|skor|nilai)\b/i;

  /* Banyak sheet punya baris judul sebelum header asli. Deteksi header hanya
     dilakukan jika baris pertama tidak terlihat seperti header lengkap. */
  function detectHeaderRow(table) {
    const firstFilled = table[0].filter((cell) => String(cell ?? "").trim() !== "").length;
    if (firstFilled >= 3) return 0;

    const limit = Math.min(table.length, 10);
    let best = { index: 0, score: 0, hints: 0 };

    for (let i = 0; i < limit; i += 1) {
      const cells = table[i].map((cell) => String(cell ?? "").trim()).filter(Boolean);
      if (cells.length < 3) continue;

      const unique = new Set(cells.map((cell) => cell.toLowerCase())).size;
      if (unique < 3) continue;

      let hints = 0;
      let numeric = 0;
      let dates = 0;
      let long = 0;
      let urls = 0;

      cells.forEach((cell) => {
        if (HEADER_HINTS.test(cell)) hints += 1;
        if (/^-?[\d.,%]+$/.test(cell)) numeric += 1;
        if (
          /\b(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\b/i.test(cell) ||
          /^\d{4}-\d{2}-\d{2}$/.test(cell)
        ) {
          dates += 1;
        }
        if (cell.length > 50) long += 1;
        if (/^https?:\/\//i.test(cell) || /^www\./i.test(cell)) urls += 1;
      });

      if (hints < 2) continue;

      const score = unique + hints * 2 - numeric * 2 - dates * 2 - long - urls;
      if (score > best.score) best = { index: i, score, hints };
    }

    return best.hints >= 2 ? best.index : 0;
  }

  async function fetchText(url, options = {}, timeout = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal, redirect: "follow" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } finally {
      clearTimeout(timer);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Data normalisation                                                  */
  /* ------------------------------------------------------------------ */

  function makeUniqueHeaders(rawHeaders, width) {
    const count = new Map();
    const headers = [];
    for (let i = 0; i < width; i += 1) {
      let name = String(rawHeaders[i] ?? "").trim() || `Kolom ${i + 1}`;
      if (count.has(name)) {
        const next = count.get(name) + 1;
        count.set(name, next);
        name = `${name} (${next})`;
      } else {
        count.set(name, 1);
      }
      headers.push(name);
    }
    return headers;
  }

  const NUMERIC_HEADER = /skor|nilai|score|jumlah|total|harga|price|omzet|gaji|umur|usia|qty|kuantitas|stok|poin|rating/i;
  const ID_HEADER = /\b(no|nomor|id)\b\.?$/i;
  const NAME_HEADER = /nama|name|anggota|peserta|karyawan|member|siswa|pelanggan/i;
  const CATEGORY_HEADER = /divisi|kategori|departemen|tim|team|jabatan|role|status|kehadiran|kota|lokasi|kecamatan|provinsi|problem|case|device|troubleshoot/i;
  const CHIP_HEADER = /status|kehadiran|kondisi|kategori|divisi|prioritas|role|jabatan|tim|departemen|tingkat|level|problem|case|device|troubleshoot/i;

  const STATUS_TONE = {
    hadir: "ok", aktif: "ok", selesai: "ok", lunas: "ok", ya: "ok", sukses: "ok",
    approved: "ok", disetujui: "ok", valid: "ok", online: "ok",
    izin: "warn", pending: "warn", proses: "warn", menunggu: "warn", revisi: "warn",
    draft: "warn", cuti: "warn", offline: "warn",
    sakit: "bad", batal: "bad", gagal: "bad", tidak: "bad", ditolak: "bad",
    rejected: "bad", telat: "bad", expired: "bad", nonaktif: "bad",
    monitoring: "warn", configuration: "neutral", repairing: "ok", replacment: "bad",
    "adding part/device": "ok",
  };

  function applyData(rawHeaders, rawRows) {
    const maxWidth = Math.max(
      rawHeaders.length,
      ...rawRows.map((cells) => cells.length),
      0
    );

    /* Drop columns that have no header AND no data (Google Sheets often
       exports trailing formatted-but-empty columns). */
    const keptIndexes = [];
    for (let index = 0; index < maxWidth; index += 1) {
      const headerEmpty = String(rawHeaders[index] ?? "").trim() === "";
      const hasData = rawRows.some((cells) => String(cells[index] ?? "").trim() !== "");
      if (headerEmpty && !hasData) continue;
      keptIndexes.push(index);
    }

    const headers = makeUniqueHeaders(
      keptIndexes.map((index) => rawHeaders[index]),
      keptIndexes.length
    );

    const rows = rawRows
      .map((cells) => {
        const record = {};
        headers.forEach((header, position) => {
          record[header] = cleanText(cells[keptIndexes[position]]);
        });
        return record;
      })
      .filter((row) => {
        const filled = Object.values(row).filter((value) => value !== "").length;
        if (headers.length > 2 && filled <= 1) return false;
        return filled > 0;
      });

    state.headers = headers;
    state.rows = rows;

    state.numeric = new Set(
      headers.filter((header) => {
        const values = rows.map((row) => row[header]).filter((value) => value !== "");
        if (!values.length) return false;
        if (ID_HEADER.test(header)) return false;
        const numericCount = values.filter(isNum).length;
        return numericCount / values.length >= 0.6 || NUMERIC_HEADER.test(header);
      })
    );

    const textCols = headers.filter((header) => !state.numeric.has(header));
    const problemCol = headers.find((header) => /problem/i.test(header));
    const siteCol = headers.find((header) => /site|lokasi|tempat/i.test(header));
    state.avatarCol = siteCol || textCols[0] || headers[0] || null;
    state.categoryCol =
      problemCol ||
      textCols.find((header) => header !== state.avatarCol && CATEGORY_HEADER.test(header)) ||
      textCols.find((header) => header !== state.avatarCol) ||
      headers[0] ||
      null;

    state.page = 1;
    state.sortKey = null;
    state.sortDir = 1;

    renderAll();
  }

  function loadDemo({ silent = true } = {}) {
    state.mode = "demo";
    state.lastSync = null;
    applyData(DEMO_HEADERS, DEMO_ROWS);
    updateConnection();
    if (!silent) {
      toast("info", "Mode demo aktif", "Tempel link spreadsheet-mu untuk memakai data asli.");
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rendering — stats                                                    */
  /* ------------------------------------------------------------------ */

  function averageOf(header) {
    const values = state.rows.map((row) => row[header]).filter(isNum).map(toNumber);
    if (!values.length) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function renderStats() {
    const grid = $("#statsGrid");
    if (!grid) return;

    const total = state.rows.length;
    const columns = state.headers.length;
    const numericCol = state.headers.find((header) => state.numeric.has(header));
    const avg = numericCol ? averageOf(numericCol) : null;
    const uniqueValues = state.categoryCol
      ? new Set(state.rows.map((row) => row[state.categoryCol]).filter(Boolean)).size
      : 0;

    const cards = [
      {
        icon: ICON.rows,
        color: "var(--brand)",
        tag: "Baris",
        value: compactNumber(total),
        raw: total,
        label: "Total data",
      },
      {
        icon: ICON.cols,
        color: "var(--brand-2)",
        tag: "Kolom",
        value: compactNumber(columns),
        raw: columns,
        label: "Jumlah kolom",
      },
      {
        icon: ICON.avg,
        color: "var(--brand-3)",
        tag: avg !== null ? "Rata-rata" : "Kategori",
        value: avg !== null ? round(avg, 1) : compactNumber(uniqueValues),
        raw: avg !== null ? avg : uniqueValues,
        decimals: avg !== null ? 1 : 0,
        label:
          avg !== null && numericCol
            ? displayHeader(numericCol)
            : state.categoryCol
              ? displayHeader(state.categoryCol)
              : "Nilai unik",
      },
      {
        icon: ICON.clock,
        color: "var(--ok)",
        tag: state.mode === "demo" ? "Demo" : "Sinkron",
        value: state.lastSync ? relativeTime(state.lastSync).replace(" lalu", "") : "Demo",
        label: state.lastSync ? "Terakhir sinkron" : "Belum terhubung",
        plain: true,
      },
    ];

    grid.innerHTML = cards
      .map(
        (card) => `
        <article class="stat-card" style="--stat-color:${card.color}">
          <div class="stat-top">
            <span class="stat-icon" aria-hidden="true">${card.icon}</span>
            <span class="stat-tag">${escapeHtml(card.tag)}</span>
          </div>
          <div class="stat-value" ${card.plain ? "" : `data-count="${card.raw}" data-decimals="${card.decimals || 0}"`}>${escapeHtml(card.value)}</div>
          <div class="stat-label" title="${escapeAttr(card.label)}">${escapeHtml(card.label)}</div>
        </article>`
      )
      .join("");

    if (!reduceMotion()) {
      $$(".stat-value[data-count]", grid).forEach((el) => {
        const target = Number(el.dataset.count);
        const decimals = Number(el.dataset.decimals) || 0;
        if (!Number.isFinite(target)) return;
        animateValue(el, target, decimals);
      });
    }
  }

  function animateValue(el, target, decimals) {
    const duration = 750;
    const start = performance.now();
    const from = 0;

    const frame = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = from + (target - from) * eased;
      el.textContent = decimals
        ? Number(value).toFixed(1).replace(/\.0$/, "")
        : compactNumber(Math.round(value));
      if (progress < 1) requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Rendering — chart                                                   */
  /* ------------------------------------------------------------------ */

  function countBy(header) {
    const counts = new Map();
    state.rows.forEach((row) => {
      const value = row[header];
      if (!value) return;
      counts.set(value, (counts.get(value) || 0) + 1);
    });
    return counts;
  }

  function renderChart() {
    const container = $("#chartBars");
    const title = $("#chartTitle");
    const sub = $("#chartSub");
    if (!container || !title || !sub) return;

    const column = state.categoryCol;

    if (!column || !state.rows.length) {
      title.textContent = "Distribusi";
      sub.textContent = "belum ada data";
      container.innerHTML = '<div class="chart-empty">Belum ada data untuk divisualisasikan.</div>';
      return;
    }

    const counts = countBy(column);
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const top = entries.slice(0, 5);
    const max = top.length ? top[0][1] : 1;

    title.textContent = `Distribusi ${displayHeader(column)}`;
    sub.textContent = `${counts.size} nilai unik`;

    if (!top.length) {
      container.innerHTML = '<div class="chart-empty">Kolom ini masih kosong.</div>';
      return;
    }

    container.innerHTML = top
      .map(([label, count], index) => {
        const pct = Math.max(4, Math.round((count / max) * 100));
        const colors = [
          "linear-gradient(90deg,#6d5efc,#9d85ff)",
          "linear-gradient(90deg,#13c2b4,#5fe3d2)",
          "linear-gradient(90deg,#ff7ac6,#ffa4d6)",
          "linear-gradient(90deg,#f0a12c,#f7cf74)",
          "linear-gradient(90deg,#4a8dff,#83bdff)",
        ];
        return `
          <div class="chart-item">
            <div class="chart-label">
              <span title="${escapeAttr(label)}">${escapeHtml(label)}</span>
              <span class="chart-val">${count}</span>
            </div>
            <div class="chart-track">
              <span class="chart-fill" data-pct="${pct}" style="--bar-color:${colors[index % colors.length]}"></span>
            </div>
          </div>`;
      })
      .join("");

    requestAnimationFrame(() => {
      $$(".chart-fill", container).forEach((bar) => {
        bar.style.width = `${bar.dataset.pct}%`;
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Rendering — table                                                   */
  /* ------------------------------------------------------------------ */

  function filteredRows() {
    const query = state.query.trim().toLowerCase();
    let rows = state.rows;

    if (query) {
      rows = rows.filter((row) =>
        state.headers.some((header) => String(row[header]).toLowerCase().includes(query))
      );
    }

    if (state.sortKey) {
      const key = state.sortKey;
      const dir = state.sortDir;
      const numeric = state.numeric.has(key);
      rows = rows.slice().sort((a, b) => {
        if (numeric) return ((toNumber(a[key]) || 0) - (toNumber(b[key]) || 0)) * dir;
        return String(a[key]).localeCompare(String(b[key]), "id", { numeric: true }) * dir;
      });
    }

    return rows;
  }

  function toneFor(header, value) {
    if (STATUS_TONE[String(value).toLowerCase()]) return STATUS_TONE[String(value).toLowerCase()];
    if (CHIP_HEADER.test(header)) return "neutral";
    return null;
  }

  function renderTable() {
    const thead = $("#tableHead");
    const tbody = $("#tableBody");
    const stateEl = $("#tableState");
    if (!thead || !tbody || !stateEl) return;

    if (state.loading) {
      stateEl.hidden = false;
      stateEl.innerHTML = `
        <div class="state-inner">
          <div class="skeleton" style="height:14px;width:180px;margin:0 auto 12px"></div>
          <div class="skeleton" style="height:14px;width:240px;margin:0 auto 12px"></div>
          <div class="skeleton" style="height:14px;width:140px;margin:0 auto"></div>
          <p style="margin-top:16px">Memuat data dari Google Sheets…</p>
        </div>`;
      return;
    }

    if (!state.headers.length) {
      thead.innerHTML = "";
      tbody.innerHTML = "";
      stateEl.hidden = false;
      stateEl.innerHTML = `
        <div class="state-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 4h18v16H3z"/><path d="M3 9h18M9 4v16"/></svg>
          <strong>Belum ada data</strong>
          <p>Hubungkan spreadsheet untuk mulai menampilkan data di sini.</p>
        </div>`;
      $("#rowCount").textContent = "0 baris";
      $("#footInfo").textContent = "Menampilkan 0 data";
      $("#pageInfo").textContent = "1 / 1";
      $("#prevPage").disabled = true;
      $("#nextPage").disabled = true;
      return;
    }

    const rows = filteredRows();
    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    state.page = Math.min(state.page, totalPages);
    const start = (state.page - 1) * PER_PAGE;
    const pageRows = rows.slice(start, start + PER_PAGE);
    state.pageRows = pageRows;

    /* header */
    thead.innerHTML = `<tr>${state.headers
      .map((header) => {
        const active = state.sortKey === header;
        const indicator = active ? (state.sortDir === 1 ? "▲" : "▼") : "↕";
        const label = displayHeader(header);
        return `<th scope="col" data-col="${escapeAttr(header)}" ${active ? `data-sort="${state.sortDir}"` : ""} tabindex="0" role="button" aria-label="Urutkan berdasarkan ${escapeAttr(label)}" title="${escapeAttr(label)}">
          <span class="th-inner">${escapeHtml(label)}<span class="sort-ind" aria-hidden="true">${indicator}</span></span>
        </th>`;
      })
      .join("")}</tr>`;

    /* body */
    if (!pageRows.length) {
      tbody.innerHTML = "";
      stateEl.hidden = false;
      stateEl.innerHTML = `
        <div class="state-inner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>
          <strong>Tidak ditemukan</strong>
          <p>Coba kata kunci lain atau hapus filter pencarian.</p>
        </div>`;
    } else {
      stateEl.hidden = true;
      tbody.innerHTML = pageRows
        .map(
          (row, rowIndex) => `<tr class="data-row" data-row-index="${rowIndex}" tabindex="0">${state.headers
            .map((header) => {
              const value = row[header];
              const numeric = state.numeric.has(header);
              const cls = numeric ? ' class="is-num"' : "";

              if (header === state.avatarCol && value) {
                return `<td${cls}><span class="cell-person"><span class="cell-ava" style="background:${avatarGradient(value)}">${escapeHtml(initials(value))}</span><span class="cell-text" title="${escapeAttr(value)}">${escapeHtml(value)}</span></span></td>`;
              }

              const tone = toneFor(header, value);
              if (tone) {
                const toneClass = tone === "neutral" ? "badge-neutral" : `badge-${tone}`;
                return `<td${cls}><span class="chip ${toneClass}" title="${escapeAttr(value)}">${escapeHtml(value)}</span></td>`;
              }

              if (numeric) {
                return `<td class="is-num"><span class="cell-num">${escapeHtml(value || "—")}</span></td>`;
              }

              return `<td${cls} title="${escapeAttr(value)}"><span class="cell-text">${escapeHtml(value)}</span></td>`;
            })
            .join("")}</tr>`
        )
        .join("");
    }

    /* footer */
    const shownFrom = rows.length ? start + 1 : 0;
    const shownTo = Math.min(start + PER_PAGE, rows.length);
    $("#rowCount").textContent = `${compactNumber(state.rows.length)} baris`;
    $("#footInfo").textContent = queryActive()
      ? `Menampilkan ${shownFrom}–${shownTo} dari ${compactNumber(rows.length)} hasil filter`
      : `Menampilkan ${shownFrom}–${shownTo} dari ${compactNumber(rows.length)} data`;
    $("#pageInfo").textContent = `${state.page} / ${totalPages}`;
    $("#prevPage").disabled = state.page <= 1;
    $("#nextPage").disabled = state.page >= totalPages;
  }

  const queryActive = () => state.query.trim().length > 0;

  /* ------------------------------------------------------------------ */
  /* Rendering — connection                                             */
  /* ------------------------------------------------------------------ */

  function updateConnection() {
    const status = $("#connStatus");
    const modeEl = $("#connMode");
    const sourceEl = $("#connSource");
    const syncedEl = $("#connSynced");
    const descEl = $("#connDesc");
    const banner = $("#demoBanner");
    if (!status) return;

    const labels = {
      demo: "Demo",
      csv: "Terhubung",
      script: "Terhubung",
      invalid: "Tidak valid",
      error: "Gagal",
    };

    status.dataset.state = state.mode;
    status.innerHTML = `<span class="dot"></span> ${labels[state.mode] || "Demo"}`;

    const modeText = {
      demo: "Data demo",
      csv: "Google Sheets · CSV",
      script: "Apps Script",
      invalid: "URL tidak dikenali",
      error: "Koneksi gagal",
    };

    modeEl.textContent = modeText[state.mode] || "Data demo";
    sourceEl.textContent = state.mode === "demo" || state.mode === "invalid"
      ? "Data contoh bawaan"
      : state.cfg.sheet || state.cfg.script || "—";
    sourceEl.title = sourceEl.textContent;
    syncedEl.textContent = state.lastSync ? relativeTime(state.lastSync) : "—";

    if (state.mode === "demo") {
      descEl.textContent = "Belum ada spreadsheet terhubung. Data yang tampil adalah contoh, tambah data hanya tersimpan sementara.";
    } else if (state.mode === "error") {
      descEl.textContent = "Gagal memuat data. Pastikan sheet sudah dipublikasikan ke web (CSV) dan URL-nya benar.";
    } else if (state.mode === "invalid") {
      descEl.textContent = "URL spreadsheet tidak dikenali. Tempel link lengkap dari Google Sheets atau ID-nya saja.";
    } else if (state.mode === "script") {
      descEl.textContent = "Terhubung lewat Apps Script. Kamu bisa membaca dan menambah data langsung dari website.";
    } else if (buildPlan(state.cfg).writeUrl) {
      descEl.textContent = "Data dibaca dari Google Sheets (CSV). Kamu juga bisa menambah data dan mengirim foto lewat Apps Script.";
    } else {
      descEl.textContent = "Terhubung ke Google Sheets mode baca (CSV). Tambah data dan foto butuh URL Apps Script.";
    }

    if (banner) banner.hidden = state.mode !== "demo";
  }

  /* ------------------------------------------------------------------ */
  /* Render all                                                          */
  /* ------------------------------------------------------------------ */

  function findHeader(regex) {
    return state.headers.find((h) => regex.test(h)) || null;
  }

  function renderInsights() {
    const topEl = $("#insightTop");
    const fixEl = $("#insightFix");
    const subEl = $("#insightSub");
    const topBadge = $("#insightTopBadge");
    const fixBadge = $("#insightFixBadge");
    if (!topEl || !fixEl) return;

    const rows = state.rows || [];
    if (!rows.length) {
      topEl.innerHTML = '<li class="insight-empty">Belum ada data.</li>';
      fixEl.innerHTML = '<li class="insight-empty">Belum ada data.</li>';
      if (subEl) subEl.textContent = "belum ada data";
      if (topBadge) topBadge.textContent = "0";
      if (fixBadge) { fixBadge.textContent = "0"; fixBadge.className = "insight-badge"; }
      return;
    }

    const problemCol = findHeader(/problem|kendala|masalah|keluhan|gangguan/i) || state.categoryCol;
    const siteCol = findHeader(/site|lokasi|tempat|kantor|nama/i);
    const catCol = findHeader(/troubleshoot\s*categori|kategori\s*troubleshoot|kategori|status/i) || state.categoryCol;
    const caseCol = findHeader(/\bcase\b|kasus/i);

    // "Sering terkendala" - top problems/issues
    const issueKey = problemCol || caseCol || catCol || state.headers[0];
    const issueCounts = new Map();
    rows.forEach((row) => {
      const v = cleanText(row[issueKey]);
      if (!v) return;
      issueCounts.set(v, (issueCounts.get(v) || 0) + 1);
    });
    const topIssues = Array.from(issueCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxIssue = topIssues.length ? topIssues[0][1] : 0;

    if (!topIssues.length) {
      topEl.innerHTML = '<li class="insight-empty">Tidak ada data kendala.</li>';
      if (topBadge) topBadge.textContent = "0";
    } else {
      topEl.innerHTML = topIssues.map(([name, count]) => {
        const heat = count === maxIssue && count > 1 ? "hot" : (count >= Math.max(2, maxIssue * 0.5) ? "mid" : "");
        return `<li class="insight-item">
          <span class="insight-name" title="${escapeAttr(name)}">${escapeHtml(name)}</span>
          <span class="insight-count ${heat}">${count}</span>
        </li>`;
      }).join("");
      if (topBadge) topBadge.textContent = String(topIssues.length);
    }

    // "Perlu diperbaiki" - items needing repair/replacement/action or recurring site issues
    const fixPattern = /repair|replac|ganti|rusak|tambah|add|perbaikan|perbaiki|fix|broken|error|down|mati|putus|gangguan/i;
    const monitorPattern = /monitor|pantau/i;

    const fixRows = rows.filter((row) => {
      const cat = cleanText(row[catCol] || "").toLowerCase();
      const prob = cleanText(row[problemCol] || "").toLowerCase();
      const kase = cleanText(row[caseCol] || "").toLowerCase();
      return fixPattern.test(cat) || fixPattern.test(prob) || fixPattern.test(kase);
    });

    // Group fix rows by a meaningful label (problem/site recurring)
    const fixMap = new Map();
    fixRows.forEach((row) => {
      const problem = cleanText(row[problemCol] || row[caseCol] || "");
      const site = cleanText(row[siteCol] || "");
      const cat = cleanText(row[catCol] || "");
      let label = problem || cat || "Perlu penanganan";
      let meta = "";
      if (site && problem) meta = site;
      else if (site) { label = site; meta = problem || cat; }
      else if (cat && problem && cat !== problem) meta = cat;
      // normalize label a bit
      label = label.replace(/\s+/g, " ").trim();
      const key = (label + "||" + meta).toLowerCase();
      const prev = fixMap.get(key);
      if (prev) { prev.count += 1; if (!prev.meta && meta) prev.meta = meta; }
      else { fixMap.set(key, { label, meta, count: 1 }); }
    });

    let fixItems = Array.from(fixMap.values()).sort((a, b) => b.count - a.count).slice(0, 5);

    // Fallback: recurring site+problem combos (open issues that repeat)
    if (!fixItems.length) {
      const combo = new Map();
      rows.forEach((row) => {
        const problem = cleanText(row[problemCol] || "");
        const site = cleanText(row[siteCol] || "");
        if (!problem) return;
        const label = problem;
        const meta = site || "";
        const key = (label + "||" + meta).toLowerCase();
        const prev = combo.get(key);
        if (prev) prev.count += 1;
        else combo.set(key, { label, meta, count: 1 });
      });
      fixItems = Array.from(combo.values()).filter((x) => x.count > 1).sort((a, b) => b.count - a.count).slice(0, 5);
    }

    if (!fixItems.length) {
      fixEl.innerHTML = '<li class="insight-empty">Tidak ada item yang ditandai perlu diperbaiki.</li>';
      if (fixBadge) { fixBadge.textContent = "0"; fixBadge.className = "insight-badge"; }
    } else {
      fixEl.innerHTML = fixItems.map((item) => {
        const heat = item.count >= 5 ? "hot" : (item.count >= 2 ? "mid" : "");
        return `<li class="insight-item">
          <span class="insight-name" title="${escapeAttr(item.label + (item.meta ? ' - ' + item.meta : ''))}">
            ${escapeHtml(item.label)}
            ${item.meta ? `<span class="insight-meta">${escapeHtml(item.meta)}</span>` : ""}
          </span>
          <span class="insight-count ${heat}">${item.count}</span>
        </li>`;
      }).join("");
      if (fixBadge) {
        fixBadge.textContent = String(fixRows.length || fixItems.reduce((n, x) => n + x.count, 0));
        fixBadge.className = "insight-badge " + (fixRows.length >= 10 ? "danger" : "warn");
      }
    }

    if (subEl) {
      const sheetLabel = state.activeSheet === "__all__" && state.sheets.length > 1 ? " (semua sheet)" : "";
      subEl.textContent = `dari ${compactNumber(rows.length)} baris${sheetLabel}`;
    }
  }

  function renderAll() {
    renderStats();
    renderChart();
    renderTable();
    updateConnection();
    renderInsights();
  }

  /* ------------------------------------------------------------------ */
  /* Load data                                                           */
  /* ------------------------------------------------------------------ */

  function setLoading(loading) {
    state.loading = loading;
    ["#syncBtn", "#connSync"].forEach((selector) => {
      const btn = $(selector);
      if (btn) btn.disabled = loading;
    });
    renderTable();
  }

  function renderSheetPicker() {
    const wrap = $("#sheetPickWrap");
    const sel = $("#sheetSelect");
    if (!wrap || !sel) return;
    const sheets = state.sheets || [];
    if (!sheets.length) {
      wrap.hidden = true;
      sel.innerHTML = "";
      return;
    }
    wrap.hidden = false;
    const options = [];
    if (sheets.length > 1) {
      options.push(`<option value="__all__">Semua sheet (${sheets.length})</option>`);
    }
    sheets.forEach((s) => {
      options.push(`<option value="${escapeAttr(s.gid)}">${escapeHtml(s.name)}</option>`);
    });
    sel.innerHTML = options.join("");
    const val = state.activeSheet && (state.activeSheet === "__all__" || sheets.some((s) => s.gid === state.activeSheet))
      ? state.activeSheet
      : (sheets.length > 1 ? "__all__" : sheets[0].gid);
    sel.value = val;
  }

  function parseSheetCsv(text) {
    const table = parseCSV(text);
    if (!table.length) return { headers: [], rows: [] };
    const headerIndex = detectHeaderRow(table);
    const width = Math.max(...table.map((line) => line.length));
    const headers = Array.from({ length: width }, (_, i) => String(table[headerIndex][i] ?? "").trim());
    const rows = table.slice(headerIndex + 1);
    return { headers, rows };
  }

  function isIncidentTable(parsed) {
    const hs = (parsed.headers || []).map((h) => String(h || "").trim()).filter(Boolean);
    const norm = hs.map((h) => h.toLowerCase());
    const has = (re) => norm.some((h) => re.test(h));
    const hasIssue = has(/problem|kendala|masalah|jobdesk|uraian|case|kasus|troubleshoot|kategori/);
    const hasContext = has(/site|lokasi|tempat|kantor|hari|tanggal|date|\bno\b|nomor|reporter|progress|solusi|device/);
    return hasIssue && hasContext && hs.length >= 4;
  }

  function mergeSheetTables(tables) {
    // tables: [{name, headers, rows}]
    const normHeader = (h) => {
      const t = String(h || "").trim();
      if (!t) return "";
      if (/^no\.?$/i.test(t) || /rekap.*no/i.test(t)) return "No";
      if (/hari.*tanggal|^tanggal$/i.test(t)) return "Hari, Tanggal";
      if (/^site$/i.test(t) || /lokasi/i.test(t)) return "Site";
      if (/^problem$/i.test(t) || /kendala|masalah/i.test(t)) return "Problem";
      if (/^jobdesk$/i.test(t) || /uraian|pekerjaan/i.test(t)) return "Jobdesk";
      if (/^case$/i.test(t) || /kasus/i.test(t)) return "Case";
      if (/^device$/i.test(t) || /perangkat/i.test(t)) return "Device";
      if (/troubleshoot.*categori|kategori.*troubleshoot/i.test(t)) return "Troubleshoot Categori";
      return t;
    };

    const allHeaders = [];
    const seen = new Set();
    const addHeader = (h) => {
      const name = normHeader(h);
      if (!name || seen.has(name)) return;
      seen.add(name);
      allHeaders.push(name);
    };
    addHeader("Sheet");
    tables.forEach((t) => t.headers.forEach(addHeader));

    const mergedRows = [];
    tables.forEach((t) => {
      t.rows.forEach((cells) => {
        const record = {};
        allHeaders.forEach((h) => { record[h] = ""; });
        record["Sheet"] = t.name;
        t.headers.forEach((h, i) => {
          const key = normHeader(h);
          if (!key) return;
          const val = cleanText(cells[i]);
          if (val === "") return;
          // keep first non-empty value for the normalized key
          if (!record[key]) record[key] = val;
        });
        // skip fully empty rows
        const filled = Object.entries(record).filter(([k, v]) => k !== "Sheet" && v !== "").length;
        if (filled > 0) mergedRows.push(record);
      });
    });

    // Convert mergedRows (objects) back to headers/rows arrays for applyData
    const headers = allHeaders;
    const rows = mergedRows.map((r) => headers.map((h) => r[h] ?? ""));
    return { headers, rows };
  }

  async function loadData({ silent = false } = {}) {
    const plan = buildPlan(state.cfg);

    if (plan.mode === "demo") {
      state.sheets = [];
      state.activeSheet = null;
      renderSheetPicker();
      loadDemo({ silent: false });
      return;
    }

    if (plan.mode === "invalid") {
      state.mode = "invalid";
      state.sheets = [];
      state.activeSheet = null;
      renderSheetPicker();
      updateConnection();
      toast("error", "URL tidak valid", "Tempel link Google Sheets yang benar di Pengaturan.");
      return;
    }

    setLoading(true);
    try {
      let headers;
      let rows;

      if (plan.mode === "script") {
        const text = await fetchText(plan.readUrl);
        const data = JSON.parse(text);
        if (!data || data.ok === false) throw new Error(data && data.error ? data.error : "Respons tidak valid");
        headers = Array.isArray(data.headers) ? data.headers : [];
        rows = Array.isArray(data.rows) ? data.rows : [];
        state.sheets = [];
        state.activeSheet = null;
      } else {
        // Discover available sheets (for multi-sheet view)
        const sheetSource = String(state.cfg.sheet || "");
        if (!state.sheets.length || state._sheetsFor !== sheetSource) {
          state.sheets = await discoverSheets(state.cfg);
          state._sheetsFor = sheetSource;
          // reset selection when source changes
          state.activeSheet = null;
        }
        state.activeSheet = normalizeSheetSelection(state.sheets, state.cfg, state.activeSheet);
        renderSheetPicker();

        if (state.activeSheet === "__all__" && state.sheets.length > 1) {
          const tables = [];
          // Fetch sheets sequentially in small batches to avoid hammering
          const sheetList = state.sheets.slice();
          const batchSize = 4;
          for (let i = 0; i < sheetList.length; i += batchSize) {
            const batch = sheetList.slice(i, i + batchSize);
            const results = await Promise.all(batch.map(async (sh) => {
              try {
                const url = csvUrlForSheet(plan, state.cfg, sh.gid);
                const text = await fetchText(url);
                const parsed = parseSheetCsv(text);
                return { name: sh.name, headers: parsed.headers, rows: parsed.rows };
              } catch (e) {
                console.warn("[SheetFlow] gagal memuat sheet:", sh.name, e);
                return { name: sh.name, headers: [], rows: [] };
              }
            }));
            tables.push(...results);
          }
          const incidentTables = tables.filter((t) => isIncidentTable(t));
          const used = incidentTables.length ? incidentTables : tables.filter((t) => (t.headers || []).length);
          const merged = mergeSheetTables(used);
          headers = merged.headers;
          rows = merged.rows;
          state._skippedSheets = tables.length - used.length;
          if (!headers.length) throw new Error("Sheet kosong");
        } else {
          state._skippedSheets = 0;
          const selected = state.sheets.find((s) => s.gid === state.activeSheet);
          const url = selected ? csvUrlForSheet(plan, state.cfg, selected.gid) : plan.readUrl;
          const text = await fetchText(url);
          const parsed = parseSheetCsv(text);
          if (!parsed.headers.length) throw new Error("Sheet kosong");
          headers = parsed.headers;
          rows = parsed.rows;
        }
      }

      state.mode = plan.mode;
      state.lastSync = Date.now();
      applyData(headers, rows);

      if (!silent) {
        const sheetLabel = state.activeSheet === "__all__" && state.sheets.length > 1
          ? ` dari ${state.sheets.length} sheet`
          : (state.sheets.find((s) => s.gid === state.activeSheet) ? ` (${state.sheets.find((s) => s.gid === state.activeSheet).name})` : "");
        const skipNote = state._skippedSheets > 0 && state.activeSheet === "__all__" ? ` (${state._skippedSheets} sheet rekap dilewati)` : "";
        toast("success", "Data tersinkron", `${compactNumber(state.rows.length)} baris dimuat${sheetLabel}${skipNote}.`);
      }
    } catch (error) {
      console.error("[SheetFlow] gagal memuat:", error);
      state.mode = "error";
      updateConnection();
      toast(
        "error",
        "Gagal memuat data",
        "Pastikan sheet dipublikasikan ke web (CSV) atau gunakan URL Apps Script. Cek juga koneksi internet."
      );
    } finally {
      setLoading(false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Add data                                                            */
  /* ------------------------------------------------------------------ */

  function openDetail(row) {
    if (!row) return;

    const firstHeader = state.headers[0];
    const title = row[state.avatarCol] || row[firstHeader] || "Detail data";
    const sub = $("#detailSub");

    $("#detailTitle").textContent = cleanText(title);
    if (sub) {
      sub.textContent = `${firstHeader ? `${displayHeader(firstHeader)} ${row[firstHeader] || "—"}` : "Data"} · ${state.headers.length} kolom`;
    }

    $("#detailList").innerHTML = state.headers
      .map(
        (header) =>
          `<div><dt>${escapeHtml(displayHeader(header))}</dt><dd>${escapeHtml(row[header] || "—")}</dd></div>`
      )
      .join("");

    openModal("#detailModal");
  }

  function openAddModal() {
    if (!state.headers.length) {
      toast("info", "Belum ada kolom", "Hubungkan spreadsheet terlebih dahulu.");
      return;
    }

    const fields = state.headers
      .map((header, index) => {
        const numeric = state.numeric.has(header);
        const label = displayHeader(header);
        const wide = header.length > 20 ? " wide" : "";
        return `<div class="field${wide}">
          <label for="add-field-${index}">${escapeHtml(label)}</label>
          <input id="add-field-${index}" data-col="${escapeAttr(header)}" type="${numeric ? "number" : "text"}" ${numeric ? 'step="any"' : ""} autocomplete="off" ${index === 0 ? "required" : ""} />
        </div>`;
      })
      .join("");

    $("#addFields").innerHTML = fields;
    $("#addHint").textContent = buildPlan(state.cfg).writeUrl
      ? "Data akan dikirim dan ditambahkan ke Google Sheets."
      : "Mode demo/baca: data baru hanya tampil sementara di browser ini.";

    openModal("#addModal");
    setTimeout(() => {
      const first = $("#addFields input");
      if (first) first.focus();
    }, 100);
  }

  async function handleAddSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const record = {};
    $$("#addFields input").forEach((input) => {
      const value = input.value.trim();
      record[input.dataset.col] = state.numeric.has(input.dataset.col) && value !== "" ? Number(value) : value;
    });

    const plan = buildPlan(state.cfg);
    const submit = $("#addSubmit");
    submit.disabled = true;
    submit.textContent = "Menyimpan…";

    try {
      if (plan.writeUrl) {
        const text = await fetchText(plan.writeUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "append", row: record }),
        });
        let result = {};
        try {
          result = JSON.parse(text);
        } catch {
          /* some deployments return plain text */
        }
        if (result && result.ok === false) throw new Error(result.error || "Gagal menambah data");

        closeModal("#addModal");
        form.reset();
        await loadData({ silent: true });
        toast("success", "Data ditambahkan", "Baris baru sudah masuk ke Google Sheets.");
      } else {
        const row = {};
        state.headers.forEach((header) => {
          row[header] = record[header] ?? "";
        });
        state.rows.unshift(row);
        closeModal("#addModal");
        form.reset();
        renderAll();
        toast("info", "Ditambahkan (sementara)", "Hubungkan Apps Script agar data tersimpan permanen.");
      }
    } catch (error) {
      console.error("[SheetFlow] gagal menambah:", error);
      toast("error", "Gagal menambah data", friendlyWriteError(error));
    } finally {
      submit.disabled = false;
      submit.textContent = "Tambah data";
    }
  }

  /* ------------------------------------------------------------------ */
  /* Export                                                              */
  /* ------------------------------------------------------------------ */

  function exportCSV() {
    if (!state.rows.length) {
      toast("info", "Tidak ada data", "Belum ada data yang bisa diekspor.");
      return;
    }

    const escapeCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = [
      state.headers.map(escapeCell).join(","),
      ...state.rows.map((row) => state.headers.map((header) => escapeCell(row[header])).join(",")),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `sheetflow-data-${date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    toast("success", "CSV diekspor", `${state.rows.length} baris disimpan ke perangkatmu.`);
  }

  /* ------------------------------------------------------------------ */
  /* Modals                                                              */
  /* ------------------------------------------------------------------ */

  let lastFocused = null;

  function openModal(selector) {
    const modal = typeof selector === "string" ? $(selector) : selector;
    if (!modal) return;
    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const focusable =
        modal.querySelector("input:not([type=hidden]):not([disabled]), select, textarea") ||
        modal.querySelector("button, [tabindex]");
      if (focusable) focusable.focus();
    }, 80);
  }

  function closeModal(selector) {
    const modal = typeof selector === "string" ? $(selector) : selector;
    if (!modal) return;
    modal.hidden = true;
    if (modal.id === "cameraModal") closeCamera();
    if (!$$(".modal:not([hidden])").length) document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    lastFocused = null;
  }

  function openSettings() {
    if ($("#cameraModal") && !$("#cameraModal").hidden) closeModal("#cameraModal");
    $("#cfgSheet").value = state.cfg.sheet;
    $("#cfgTab").value = state.cfg.tab;
    $("#cfgScript").value = state.cfg.script;
    openModal("#settingsModal");
  }

  function scriptUrlProblem(url) {
    const raw = String(url || "").trim();
    if (!raw) return null;

    if (/docs\.google\.com|drive\.google\.com/i.test(raw)) {
      return "Itu link Google Sheets/Drive, bukan URL Apps Script. Buka Extensions > Apps Script > Deploy > New deployment > Web app, lalu salin URL yang berakhir /exec.";
    }

    /* Diperbolehkan untuk pengujian lokal. */
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(raw)) return null;

    if (!/^https:\/\/script\.google\.com\//i.test(raw)) {
      return "URL Apps Script harus berasal dari script.google.com. Salin dari Deploy > Manage deployments > Web app.";
    }

    if (!/\/macros\/s\/[^/]+\/(exec|dev)(?:[?#]|$)/i.test(raw)) {
      return "URL Apps Script harus berakhir /exec (atau /dev). Buka Deploy > Manage deployments, lalu salin URL Web app.";
    }

    return null;
  }

  function friendlyWriteError(error) {
    const message = String(error && error.message ? error.message : error || "");
    if (/HTTP 405/.test(message)) {
      return "Server menolak penulisan (405). Periksa Pengaturan: kolom URL Apps Script harus berisi URL Web app yang berakhir /exec, bukan link Publikasikan ke web/CSV.";
    }
    if (/HTTP 401|HTTP 403/.test(message)) {
      return "Akses ditolak. Deploy ulang Web app dengan Execute as: Me dan Who has access: Anyone.";
    }
    if (/HTTP 404/.test(message)) {
      return "URL Apps Script tidak ditemukan. Deploy ulang Web app, lalu salin URL /exec terbaru.";
    }
    return message || "Terjadi kesalahan.";
  }

  function handleSettingsSubmit(event) {
    event.preventDefault();
    const cfg = {
      sheet: $("#cfgSheet").value.trim(),
      tab: $("#cfgTab").value.trim(),
      script: $("#cfgScript").value.trim(),
    };

    if (!cfg.sheet && !cfg.script) {
      toast("error", "Masih kosong", "Tempel URL spreadsheet atau URL Apps Script terlebih dahulu.");
      return;
    }

    if (cfg.sheet && !/^https?:\/\//i.test(cfg.sheet) && !/^[\w-]{20,}$/.test(cfg.sheet)) {
      toast("error", "URL tidak valid", "Gunakan link lengkap Google Sheets atau ID spreadsheet.");
      return;
    }

    const scriptProblem = scriptUrlProblem(cfg.script);
    if (scriptProblem) {
      toast("error", "URL Apps Script salah", scriptProblem);
      return;
    }

    saveConfig(cfg);
    closeModal("#settingsModal");
    loadData();
  }

  /* ------------------------------------------------------------------ */
  /* Camera capture                                                      */
  /* ------------------------------------------------------------------ */

  function cameraEls() {
    return {
      modal: $("#cameraModal"),
      setup: $("#cameraSetup"),
      body: $("#cameraBody"),
      video: $("#cameraVideo"),
      preview: $("#cameraPreview"),
      status: $("#cameraStatus"),
      shutter: $("#cameraShutter"),
      retake: $("#cameraRetake"),
      switchBtn: $("#cameraSwitch"),
      send: $("#cameraSend"),
      meta: $("#cameraMeta"),
      hint: $("#cameraHint"),
      result: $("#cameraResult"),
      link: $("#cameraLink"),
    };
  }

  function cameraScriptReady() {
    const plan = buildPlan(state.cfg);
    return Boolean(plan.writeUrl);
  }

  function spreadsheetEditUrl() {
    const raw = String(state.cfg.sheet || "").trim();
    const standard = raw.match(/\/spreadsheets\/d\/([\w-]{20,})/);
    if (standard) return `https://docs.google.com/spreadsheets/d/${standard[1]}/edit`;
    if (/^[\w-]{20,}$/.test(raw)) return `https://docs.google.com/spreadsheets/d/${raw}/edit`;
    return "https://docs.google.com/spreadsheets/";
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function resetCameraUi() {
    const el = cameraEls();
    if (!el.modal) return;

    camera.photo = "";
    camera.meta = "";
    camera.busy = false;

    el.setup.hidden = true;
    el.body.hidden = false;
    el.video.hidden = false;
    el.preview.hidden = true;
    el.preview.removeAttribute("src");
    el.status.hidden = false;
    el.status.textContent = "Menyiapkan kamera...";
    el.shutter.disabled = true;
    el.retake.hidden = true;
    el.switchBtn.hidden = true;
    el.send.hidden = false;
    el.send.disabled = true;
    el.send.textContent = "Kirim ke Spreadsheet";
    el.meta.textContent = "";
    el.hint.textContent = "Foto otomatis dikompres sebelum dikirim. Maksimal 8 MB.";
    el.result.hidden = true;

    if (el.link) {
      el.link.href = "#";
      el.link.textContent = "Buka foto di Spreadsheet";
    }

    const location = $("#photoLocation");
    const note = $("#photoNote");
    if (location) location.value = "";
    if (note) note.value = "";
    const file = $("#cameraFile");
    if (file) file.value = "";
  }

  function openCamera() {
    const el = cameraEls();
    if (!el.modal) return;

    resetCameraUi();
    const ready = cameraScriptReady();
    el.setup.hidden = ready;
    el.body.hidden = !ready;
    el.send.hidden = !ready;

    const sheetLink = $("#openSheetLink");
    if (sheetLink) sheetLink.href = spreadsheetEditUrl();

    openModal("#cameraModal");
    if (ready) startCamera();
  }

  function closeCamera() {
    stopCamera();
    camera.photo = "";
    camera.busy = false;

    const preview = $("#cameraPreview");
    if (preview) {
      preview.hidden = true;
      preview.removeAttribute("src");
    }
  }

  function stopCamera() {
    if (camera.stream) {
      camera.stream.getTracks().forEach((track) => track.stop());
      camera.stream = null;
    }
    const video = $("#cameraVideo");
    if (video) video.srcObject = null;
  }

  function cameraErrorMessage(error) {
    const name = error && error.name ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      return "Izin kamera ditolak. Izinkan akses kamera di browser, atau gunakan tombol Unggah foto.";
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return "Kamera tidak ditemukan. Gunakan tombol Unggah foto dari galeri.";
    }
    if (name === "NotReadableError") {
      return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
    }
    const detail = error && error.message ? ` (${error.message})` : "";
    return `Kamera gagal dibuka${detail}. Gunakan tombol Unggah foto.`;
  }

  function cameraFail(message) {
    const el = cameraEls();
    el.video.hidden = true;
    el.status.hidden = false;
    el.status.textContent = message;
    el.shutter.disabled = true;
    el.switchBtn.hidden = true;
    el.hint.textContent = "Kamu tetap bisa mengirim foto lewat tombol Unggah foto.";
  }

  async function startCamera() {
    const el = cameraEls();
    if (!el.video) return;

    stopCamera();
    el.preview.hidden = true;
    el.video.hidden = false;
    el.status.hidden = false;
    el.status.textContent = "Meminta izin kamera...";
    el.shutter.disabled = true;
    el.retake.hidden = true;
    el.result.hidden = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraFail("Browser ini tidak mendukung kamera. Gunakan tombol Unggah foto.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: camera.facing },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
      });

      camera.stream = stream;
      el.video.srcObject = stream;
      await el.video.play();
      el.status.hidden = true;
      el.shutter.disabled = false;
      el.hint.textContent = "Posisikan objek di dalam bingkai, lalu tekan tombol bulat.";

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        el.switchBtn.hidden = devices.filter((device) => device.kind === "videoinput").length < 2;
      } catch {
        el.switchBtn.hidden = false;
      }
    } catch (error) {
      camera.stream = null;
      cameraFail(cameraErrorMessage(error));
    }
  }

  function switchCamera() {
    camera.facing = camera.facing === "environment" ? "user" : "environment";
    startCamera();
  }

  function renderPhoto(source, sourceWidth, sourceHeight) {
    const maxSide = 1440;
    const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, width, height);

    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.82),
      width,
      height,
    };
  }

  function applyPhoto(result) {
    const el = cameraEls();
    camera.photo = result.dataUrl;
    camera.meta = `${result.width} x ${result.height} - ${formatBytes(Math.round((result.dataUrl.length * 3) / 4))}`;

    el.preview.src = result.dataUrl;
    el.preview.hidden = false;
    el.video.hidden = true;
    el.status.hidden = true;
    el.shutter.disabled = true;
    el.retake.hidden = false;
    el.switchBtn.hidden = true;
    el.send.disabled = false;
    el.meta.textContent = camera.meta;
    el.result.hidden = true;
    el.hint.textContent = "Tambahkan lokasi dan keterangan (opsional), lalu kirim.";
    $("#photoLocation")?.focus();
  }

  function capturePhoto() {
    const el = cameraEls();
    const video = el.video;
    if (!camera.stream || !video || !video.videoWidth) {
      toast("info", "Kamera belum siap", "Tunggu sebentar lalu coba lagi.");
      return;
    }
    applyPhoto(renderPhoto(video, video.videoWidth, video.videoHeight));
    stopCamera();
  }

  function retakePhoto() {
    startCamera();
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Gagal membaca file."));
      reader.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("File bukan gambar yang didukung."));
      image.src = src;
    });
  }

  async function handleCameraFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    if (!/^image\//.test(file.type)) {
      toast("error", "Bukan gambar", "Pilih file foto (JPG atau PNG).");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast("error", "Foto terlalu besar", "Maksimal 15 MB sebelum dikompres.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const image = await loadImage(dataUrl);
      applyPhoto(renderPhoto(image, image.naturalWidth, image.naturalHeight));
      stopCamera();
    } catch (error) {
      toast("error", "Gagal memakai foto", error.message || "Coba file lain.");
    }
  }

  async function sendPhoto() {
    const el = cameraEls();
    const plan = buildPlan(state.cfg);

    if (!camera.photo || camera.busy) return;

    if (!plan.writeUrl) {
      toast("error", "Apps Script belum terhubung", "Atur URL Apps Script di Pengaturan terlebih dahulu.");
      return;
    }

    camera.busy = true;
    el.send.disabled = true;
    el.send.textContent = "Mengirim...";
    el.hint.textContent = "Mengunggah foto ke Google Drive...";
    el.result.hidden = true;

    try {
      const text = await fetchText(
        plan.writeUrl,
        {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "uploadPhoto",
            photo: camera.photo,
            location: $("#photoLocation")?.value.trim() || "",
            note: $("#photoNote")?.value.trim() || "",
          }),
        },
        60000
      );

      let result = {};
      try {
        result = JSON.parse(text);
      } catch {
        /* some deployments return plain text */
      }

      if (!result || result.ok === false) {
        throw new Error((result && result.error) || "Gagal mengirim foto.");
      }

      const link = result.sheetUrl || result.url || spreadsheetEditUrl();
      if (el.link) {
        el.link.href = link;
        el.link.textContent = result.sheetUrl ? "Buka tab Foto di Spreadsheet" : "Buka foto di Google Drive";
      }

      el.result.hidden = false;
      el.hint.textContent = "Foto tersimpan. Kamu bisa menutup jendela ini.";
      el.retake.hidden = true;
      camera.photo = "";
      toast("success", "Foto terkirim", "Foto masuk ke Google Drive dan tab Foto spreadsheet.");
    } catch (error) {
      console.error("[SheetFlow] gagal mengirim foto:", error);
      el.hint.textContent = "Gagal mengirim. Periksa URL Apps Script dan koneksi, lalu coba lagi.";
      toast("error", "Gagal mengirim foto", friendlyWriteError(error));
    } finally {
      camera.busy = false;
      el.send.textContent = "Kirim ke Spreadsheet";
      el.send.disabled = !camera.photo;
    }
  }

  async function copyScript() {
    try {
      const text = await fetchText("apps-script/Code.gs", {}, 10000);
      let copied = false;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch {
          /* fallback below */
        }
      }

      if (!copied) {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "readonly");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        copied = document.execCommand("copy");
        area.remove();
      }

      if (!copied) throw new Error("Clipboard tidak tersedia.");
      toast("success", "Kode disalin", "Buka Extensions > Apps Script, tempel kode, lalu Deploy sebagai Web app.");
    } catch (error) {
      console.warn("[SheetFlow] gagal menyalin script:", error);
      toast("error", "Salin manual", "Klik tombol Lihat kode, lalu salin semua isinya (Ctrl+A, Ctrl+C).");
    }
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  const TOAST_ICONS = { success: "✓", error: "!", info: "i" };

  function toast(type, title, message = "") {
    const container = $("#toasts");
    if (!container) return;

    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${TOAST_ICONS[type] || "i"}</span>
      <span class="toast-body">
        <span class="toast-title">${escapeHtml(title)}</span>
        ${message ? `<span class="toast-msg">${escapeHtml(message)}</span>` : ""}
      </span>`;

    const remove = () => {
      el.classList.add("is-out");
      setTimeout(() => el.remove(), 300);
    };

    el.addEventListener("click", remove);
    container.appendChild(el);
    setTimeout(remove, 5200);
  }

  /* ------------------------------------------------------------------ */
  /* Theme                                                               */
  /* ------------------------------------------------------------------ */

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const toggle = $("#themeToggle");
    if (toggle) toggle.setAttribute("aria-pressed", String(theme === "dark"));
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a0d18" : "#6d5efc");
  }

  function initTheme() {
    let stored = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {
      /* ignore */
    }
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(stored || (prefersDark ? "dark" : "light"));
  }

  /* ------------------------------------------------------------------ */
  /* Reveal animation                                                    */
  /* ------------------------------------------------------------------ */

  function initReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window) || reduceMotion()) {
      items.forEach((el) => el.classList.add("in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    items.forEach((el, index) => {
      el.style.transitionDelay = `${(index % 4) * 70}ms`;
      observer.observe(el);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Events                                                              */
  /* ------------------------------------------------------------------ */

  function initEvents() {
    $("#themeToggle")?.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme;
      applyTheme(current === "dark" ? "light" : "dark");
    });

    $("#syncBtn")?.addEventListener("click", () => loadData());
    $("#connSync")?.addEventListener("click", () => loadData());
    $("#exportBtn")?.addEventListener("click", exportCSV);
    $("#addBtn")?.addEventListener("click", openAddModal);
    $("#settingsForm")?.addEventListener("submit", handleSettingsSubmit);
    $("#addForm")?.addEventListener("submit", handleAddSubmit);

    /* camera */
    $("#cameraBtn")?.addEventListener("click", openCamera);
    $("#cameraShutter")?.addEventListener("click", capturePhoto);
    $("#cameraRetake")?.addEventListener("click", retakePhoto);
    $("#cameraSwitch")?.addEventListener("click", switchCamera);
    $("#cameraSend")?.addEventListener("click", sendPhoto);
    $("#cameraFile")?.addEventListener("change", handleCameraFile);
    $("#copyScript")?.addEventListener("click", copyScript);

    $("#useDemo")?.addEventListener("click", () => {
      saveConfig({ sheet: "", tab: "", script: "" });
      closeModal("#settingsModal");
      loadDemo({ silent: false });
    });

    /* search */
    let searchTimer = null;
    $("#searchInput")?.addEventListener("input", (event) => {
      clearTimeout(searchTimer);
      const value = event.target.value;
      searchTimer = setTimeout(() => {
        state.query = value;
        state.page = 1;
        renderTable();
      }, 140);
    });

    /* sheet picker */
    $("#sheetSelect")?.addEventListener("change", (event) => {
      state.activeSheet = event.target.value;
      state.query = "";
      const search = $("#searchInput");
      if (search) search.value = "";
      loadData({ silent: false });
    });

    /* row detail */
    $("#tableBody")?.addEventListener("click", (event) => {
      const tr = event.target.closest("tr[data-row-index]");
      if (!tr) return;
      openDetail(state.pageRows[Number(tr.dataset.rowIndex)]);
    });

    $("#tableBody")?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const tr = event.target.closest("tr[data-row-index]");
      if (!tr) return;
      event.preventDefault();
      openDetail(state.pageRows[Number(tr.dataset.rowIndex)]);
    });

    /* sorting (event delegation) */
    $("#tableHead")?.addEventListener("click", (event) => {
      const th = event.target.closest("th[data-col]");
      if (th) sortBy(th.dataset.col);
    });

    $("#tableHead")?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const th = event.target.closest("th[data-col]");
      if (!th) return;
      event.preventDefault();
      sortBy(th.dataset.col);
    });

    /* pagination */
    $("#prevPage")?.addEventListener("click", () => {
      if (state.page > 1) {
        state.page -= 1;
        renderTable();
      }
    });

    $("#nextPage")?.addEventListener("click", () => {
      state.page += 1;
      renderTable();
    });

    /* open settings anywhere */
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-open-settings]")) {
        event.preventDefault();
        openSettings();
      }
    });

    /* close modals */
    document.addEventListener("click", (event) => {
      const close = event.target.closest("[data-close]");
      if (close) {
        const modal = close.closest(".modal");
        if (modal) closeModal(modal);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const open = $(".modal:not([hidden])");
      if (open) closeModal(open);
    });

    /* header shadow */
    const header = $(".site-header");
    const onScroll = () => {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* relative time refresh */
    setInterval(() => {
      const syncedEl = $("#connSynced");
      if (syncedEl && state.lastSync) syncedEl.textContent = relativeTime(state.lastSync);
      const statLabel = $(".stat-card:last-child .stat-value");
      if (statLabel && state.mode !== "demo" && state.lastSync) {
        statLabel.textContent = relativeTime(state.lastSync).replace(" lalu", "");
      }
    }, 30000);

    /* year */
    const year = $("#year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  function sortBy(column) {
    if (!column) return;
    if (state.sortKey === column) {
      state.sortDir = state.sortDir === 1 ? -1 : 1;
    } else {
      state.sortKey = column;
      state.sortDir = 1;
    }
    state.page = 1;
    renderTable();
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    initTheme();
    initEvents();
    initReveal();

    state.cfg = loadConfig();
    const plan = buildPlan(state.cfg);

    if (plan.mode === "demo") {
      state.mode = "demo";
      applyData(DEMO_HEADERS, DEMO_ROWS);
      updateConnection();
    } else if (plan.mode === "invalid") {
      state.mode = "invalid";
      state.headers = [];
      state.rows = [];
      renderAll();
      toast("error", "URL tidak valid", "Periksa kembali link spreadsheet di Pengaturan.");
    } else {
      loadData({ silent: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
