# BUKU HARIAN KIRANA — *Cerita Hari Ini, Kenangan Selamanya.*

Diary pribadi berbentuk PWA (HTML/CSS/JS murni, tanpa framework & tanpa CDN). Data disimpan di perangkat (IndexedDB), bisa dipakai tanpa internet, dan dipasang ke Android lewat GitHub Pages.

## Fitur
Dashboard • Diary (editor, draft otomatis, kategori, mood, favorit, pencarian, filter) • Foto & video (thumbnail, keterangan, bingkai, tautan ke diary) • Mood tracker • Kalender (acara, ulang tahun) • Kenangan keluarga (6 album + catatan) • Surat masa depan (amplop, hitung mundur, segel) • Stiker & dekorasi scrapbook • PIN + enkripsi AES-256-GCM • **Ekspor PDF** (satu cerita / seluruh / bulan / tahun, A4 & buku A5, cover, daftar isi, foto) • **Backup & Restore** (ZIP + JSON, validasi CRC) • **Cloud backup opsional** (Supabase, terenkripsi di perangkat) • PWA (offline, pasang, pembaruan versi).

## Struktur
```
index.html  manifest.json  sw.js  offline.html
css/style.css
js/  crypto.js cfile.js db.js zip.js app.js diary.js media.js deco.js mood.js kalender.js
     keluarga.js surat.js backup.js cloud.js pdf.js ekspor.js pwa.js
icons/  icon.svg icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png
docs/supabase-setup.sql        tests/  (uji otomatis)        LAPORAN-AUDIT.md
```

## Deployment ke GitHub Pages
1. Buat repository baru di GitHub (mis. `buku-harian-kirana`).
2. Unggah **isi folder ini** (bukan ZIP-nya) sehingga `index.html` berada di root repository. Folder `tests/` boleh dihapus dari repository publik.
3. *Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.*
4. Tunggu 1–3 menit, buka `https://USERNAME.github.io/buku-harian-kirana/` di **Chrome Android**.
5. Buka sekali dengan internet (agar semua berkas tersimpan), lalu menu ⋮ → **Instal aplikasi** (atau tombol “Pasang aplikasi” di Pengaturan).
6. Selanjutnya aplikasi bisa dibuka tanpa internet.

> Semua path bersifat relatif, jadi aman di subfolder GitHub Pages. HTTPS wajib dan sudah disediakan GitHub Pages. Jangan membuka lewat `file://` (service worker & penyimpanan tidak berjalan).

### Merilis pembaruan
1. Ubah kode, lalu naikkan versi di **dua tempat yang sama**: `VERSION` di `sw.js` dan `APP_VERSION` di `js/pwa.js` (mis. `1.0.1`). Jika menambah berkas baru, tambahkan ke daftar `PRE` di `sw.js`.
2. Commit & push. Pengguna akan melihat banner “Versi baru tersedia → Perbarui” saat membuka aplikasi. Data tidak terpengaruh.

## Backup & pemulihan
*Pengaturan → Backup & Restore.* Backup ZIP berisi `backup.json` + `media/` + `thumbs/`. Teks yang dikunci PIN tetap terenkripsi di dalamnya; **foto/video di dalam backup tidak terenkripsi**. Setiap file diperiksa (struktur + CRC) sebelum dipulihkan, dan pemulihan baru berjalan setelah Anda mencentang persetujuan. Pemulihan bersifat atomik: bila gagal di tengah, data lama tetap utuh.

## Cloud backup (opsional, Supabase)
1. Buat proyek gratis di supabase.com. 2. Jalankan `docs/supabase-setup.sql` di SQL Editor. 3. Di aplikasi: *Pengaturan → Cloud*, isi **Project URL** dan kunci **anon/publishable** (kunci service_role/secret akan ditolak aplikasi). 4. Daftar akun, lalu **matikan “Allow new users to sign up”** di Dashboard. 5. Pakai “Sinkronkan”. Cadangan dienkripsi di perangkat dengan *kata sandi cloud* yang **tidak disimpan** (lupa = tidak bisa dibuka). Bila HP dan cloud sama-sama berubah, aplikasi menampilkan dialog konflik (tanpa penggabungan otomatis).

## Menjalankan uji otomatis
Butuh Node + Playwright (Chromium). `bash tests/run-all.sh` menjalankan 14 bagian uji end-to-end di Chromium emulasi Android; `node tests/static-audit.js` untuk audit statis. Lihat `LAPORAN-AUDIT.md`.
