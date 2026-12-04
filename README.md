# SheetFlow

Ubah Google Spreadsheet menjadi dashboard website yang menarik — tanpa backend, tanpa build tools. Cukup buka `index.html` atau deploy ke GitHub Pages.

![status](https://img.shields.io/badge/status-siap%20pakai-6d5efc)

## Sumber data bawaan

Website ini otomatis tersambung ke spreadsheet:

**Rekapitulasi Troubleshooting Diskominfo Kab. Blitar — Januari 2024**
`https://docs.google.com/spreadsheets/d/1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ/edit?gid=2083150296`

- ID spreadsheet: `1sZOXVbtwQwN9vt4Ninw7h2FFlgatvAyJ`
- Tab/gid: `2083150296`
- 76 baris data, 8 kolom (No, Hari/Tanggal, Site, Problem, Jobdesk, Case, Device, Kategori)

Ganti sumber kapan saja lewat menu **Pengaturan**. Dukungan `?gid=` pada URL sudah otomatis, jadi tab tertentu bisa langsung dipilih.

## Fitur

- Membaca data langsung dari Google Sheets (link biasa dengan `gid`, atau **Publikasikan ke web → CSV**).
- Opsional: menambah data dari website memakai **Google Apps Script**.
- Tabel interaktif: pencarian, sortir per kolom, pagination, avatar, badge status.
- Klik baris untuk membuka **detail lengkap** (teks panjang seperti Jobdesk tampil utuh).
- Statistik otomatis: total baris, jumlah kolom, rata-rata kolom angka, waktu sinkron.
- Grafik distribusi kategori (top 5) tanpa library tambahan.
- Ekspor data ke CSV.
- Tema terang/gelap (mengikuti preferensi sistem) + animasi halus.
- Responsif untuk HP, tablet, dan desktop.
- **Mode demo** dengan data contoh agar tampilan langsung terlihat tanpa setup.

## Struktur

```
index.html
assets/
  css/style.css
  js/app.js
  img/favicon.svg
apps-script/
  Code.gs        # backend opsional (baca + tambah data)
```

## Cara pakai

### 1. Baca data dari Google Sheets (wajib untuk data asli)

1. Buka spreadsheet-mu. Pastikan **baris pertama berisi nama kolom**, misalnya: `Nama | Divisi | Email | Skor`.
2. Menu **File → Bagikan → Publikasikan ke web**.
3. Pilih sheet yang diinginkan, format **Comma-separated values (.csv)**, lalu klik **Publikasikan** dan salin link-nya.
4. Buka website → **Pengaturan** → tempel link di kolom pertama → **Simpan & Hubungkan**.

Alternatif: tempel ID spreadsheet (bagian panjang di antara `/d/` dan `/edit`) dan isi nama tab bila perlu.

> Catatan: mode CSV bersifat **baca saja**. Sheet harus dapat diakses publik (read-only).

### 2. Agar website bisa menambah data (opsional)

1. Di spreadsheet: **Extensions → Apps Script**.
2. Hapus isi `Code.gs`, tempel seluruh isi `apps-script/Code.gs` dari repo ini, lalu **Save**.
3. **Deploy → New deployment → Web app** dengan pengaturan:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Klik **Deploy**, izinkan akses, lalu salin URL yang berakhiran `/exec`.
5. Di website: **Pengaturan** → tempel URL tersebut di **URL Apps Script Web App** → simpan.

Setelah itu tombol **Tambah** akan menulis baris baru ke spreadsheet dan tabel otomatis disinkronkan.

> Setiap mengubah script, deploy ulang lewat **Manage deployments → Edit → New version**.

## Menjalankan secara lokal

Cukup buka `index.html` di browser. Kalau ingin memakai server lokal:

```bash
# Python
python -m http.server 8080

# atau Node.js
npx serve .
```

Lalu buka `http://localhost:8080`.

## Deploy ke GitHub Pages

1. Push repo ini ke GitHub (branch `main`).
2. Buka **Settings → Pages**.
3. Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Simpan. Situs akan tersedia di `https://<username>.github.io/<nama-repo>/`.

Repo ini: `https://github.com/fuadarben9-source/belajar78` → `https://fuadarben9-source.github.io/belajar78/`.

## Tips

- Nama kolom yang mengandung kata seperti **Skor/Nilai/Jumlah** otomatis dianggap angka.
- Kolom **Status/Kehadiran** otomatis tampil sebagai badge berwarna (Hadir/Izin/Sakit, dll).
- Kolom **Divisi/Kategori/Departemen** dipakai untuk grafik distribusi.
- Konfigurasi disimpan di `localStorage` browser; tidak ada data yang dikirim ke server lain selain Google.

## Lisensi

Bebas dipakai dan dimodifikasi.
