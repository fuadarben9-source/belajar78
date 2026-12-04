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
- **Kamera langsung di website**: jepret foto, tambahkan lokasi/keterangan, lalu kirim ke Google Drive dan tab **Foto** di spreadsheet.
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
  Code.gs        # backend opsional (baca, tambah data, upload foto)
```

## Cara pakai

### 1. Baca data dari Google Sheets (wajib untuk data asli)

1. Buka spreadsheet-mu. Pastikan **baris pertama berisi nama kolom**, misalnya: `Nama | Divisi | Email | Skor`.
2. Menu **File → Bagikan → Publikasikan ke web**.
3. Pilih sheet yang diinginkan, format **Comma-separated values (.csv)**, lalu klik **Publikasikan** dan salin link-nya.
4. Buka website → **Pengaturan** → tempel link di kolom pertama → **Simpan & Hubungkan**.

Alternatif: tempel ID spreadsheet (bagian panjang di antara `/d/` dan `/edit`) dan isi nama tab bila perlu.

> Catatan: mode CSV bersifat **baca saja**. Sheet harus dapat diakses publik (read-only).
>
> Jika baris pertama berisi judul laporan (bukan nama kolom), website otomatis mencari baris header yang cocok di beberapa baris pertama.
>
> Jika URL spreadsheet **dan** URL Apps Script sama-sama diisi, data tetap dibaca dari spreadsheet (CSV) dan Apps Script hanya dipakai untuk menulis (tambah data/foto). Ini membuat sinkronisasi tetap jalan meskipun Apps Script bermasalah.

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

### Troubleshooting

- **HTTP 405 saat menambah data / mengirim foto**: kolom **URL Apps Script Web App** berisi link yang salah (misalnya link **Publikasikan ke web → CSV** yang hanya menerima GET). Pastikan URL-nya berasal dari `script.google.com/macros/s/.../exec`. Website kini menolak URL seperti itu di Pengaturan.
- **HTTP 403/401**: deploy ulang dengan *Execute as: Me* dan *Who has access: Anyone*, lalu setujui izin first-run.
- **HTTP 404**: deployment lama sudah terhapus. Buat **New deployment** dan salin URL `/exec` yang baru.

### 3. Mengirim foto dari kamera ke spreadsheet

Kamera memakai Apps Script yang sama, jadi selesaikan langkah 2 terlebih dahulu.

1. Klik tombol **Kamera** di toolbar tabel.
2. Izinkan browser memakai kamera (di HP bisa memilih kamera depan/belakang).
3. Jepret foto, isi **Lokasi/Site** dan **Keterangan** (opsional), lalu klik **Kirim ke Spreadsheet**.
4. Foto otomatis:
   - diunggah ke folder Drive **SheetFlow Photos**;
   - dicatat di tab **Foto** (dibuat otomatis) dengan kolom Waktu, Foto, Lokasi, Keterangan, Link;
   - ditampilkan sebagai thumbnail di kolom **Foto**.

Foto dikompres di browser (maksimal sisi 1440 px, JPEG) sebelum dikirim, jadi hemat kuota. Batas ukuran di server 8 MB.

> Kamera browser hanya aktif di **HTTPS** atau **localhost**. Jika izin kamera ditolak, gunakan tombol **Unggah foto** untuk memilih foto dari galeri.
>
> Jika tombol **Kamera** menampilkan panduan, berarti URL Apps Script belum diisi. Klik **Salin kode Apps Script** di panduan tersebut, tempel ke editor Apps Script, lalu deploy.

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
- Foto dari kamera disimpan di Google Drive; pastikan kuota Drive mencukupi.
- Konfigurasi disimpan di `localStorage` browser; tidak ada data yang dikirim ke server lain selain Google.

## Lisensi

Bebas dipakai dan dimodifikasi.
