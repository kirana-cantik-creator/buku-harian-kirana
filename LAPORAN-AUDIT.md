# Laporan Audit — Buku Harian Kirana v1.0.0 (Tahap 16–20)

Tanggal: 16 Desember 2026. Semua uji dijalankan di **Chromium asli (Playwright, emulasi Pixel 7, layar 360×640 dan 412×915)** terhadap kode di ZIP ini.
Total: **230 pemeriksaan end-to-end lulus** (A31 B29 C15 C2 5 D19 E33 F31 G15 H7 I6 M16 X23) + **9 pemeriksaan audit statis lulus**.
**Ini BUKAN klaim “100% berhasil”.** Pengujian di perangkat Android nyata dan di server Supabase asli belum dilakukan (lihat bagian 5).

## 1. Fitur yang berhasil (terbukti oleh uji)
| Area | Bukti |
|---|---|
| Navigasi & tombol | 20 rute dibuka tanpa galat; semua tautan `#/…` valid; semua tombol punya aksi (A) |
| Diary, draft, favorit, pencarian, filter | alur lewat UI: simpan, draft pulih, edit, cari, filter (B) |
| Foto & video | upload banyak file lewat input file, thumbnail foto & video, keterangan, bingkai, tautan diary/album, putar video, hapus meta+blob (B) |
| Kalender, keluarga, surat, dekorasi, mood | ulang tahun berulang, album+catatan, surat tersegel (isi tidak ada di DOM) & buka lewat konfirmasi, stiker digeser dengan pointer sungguhan (B) |
| PIN & enkripsi | data terenkripsi di database, PIN tidak tersimpan, PIN salah/jeda, kunci otomatis, ganti PIN mengenkripsi ulang semua data (C) |
| **PDF (T16)** | satu cerita / seluruh / bulan / tahun; A4 595×842 pt dan buku A5 420×595 pt; cover; daftar isi dengan nomor halaman cocok; nomor halaman; foto tercetak; valid `qpdf --check`, jumlah halaman cocok `pdfinfo`; dilihat langsung (D) |
| **Backup/Restore (T17)** | ZIP valid menurut Python `zipfile`; foto/video identik byte-per-byte; teks rahasia tetap terenkripsi; 9 jenis file rusak ditolak; peringatan + persetujuan sebelum menimpa; restore atomik; restore ke perangkat kosong identik (E) |
| **Cloud (T18)** | kunci service_role/secret ditolak; akun; backup terenkripsi (server hanya melihat byte acak); sinkron; konflik; token refresh; offline; restore di perangkat baru (F, **server tiruan**) |
| **PWA (T19)** | SW aktif, 27 berkas precache, manifest+ikon PNG, Chrome menilai *dapat dipasang* (installability errors kosong), offline penuh (tulis & muat ulang), pembaruan versi dengan banner (G) |
| Migrasi database | v1→v3 (blob dipindah, SHA-256 identik), v2→v3 (PIN lama tetap berlaku), pembaruan dari versi tahap 15 (M) |
| Keamanan XSS | teks berbahaya di semua kolom di 19 layar/sheet tidak dieksekusi (X) |

## 2. Fitur yang gagal / tidak sepenuhnya sesuai harapan
Tidak ada uji otomatis yang masih gagal. Namun ada keterbatasan nyata:
- **Teks di PDF berupa gambar** (halaman digambar di canvas lalu disusun jadi PDF): tidak bisa diseleksi/dicari; file lebih besar. Video tidak bisa dicetak (hanya dicantumkan).
- **Foto/video di dalam backup dan di database tidak terenkripsi** (hanya teks yang dikunci PIN). Backup *cloud* dienkripsi penuh, tetapi bawaannya hanya teks (batas 50 MB paket gratis).
- **Sinkronisasi cloud berbasis snapshot**: tidak ada penggabungan per-catatan; konflik diselesaikan dengan memilih satu versi.
- Tidak ada fitur menonaktifkan PIN; PIN lupa = data terenkripsi tidak bisa dipulihkan.
- “Ukuran buku” saya artikan sebagai **A5**.

## 3. Bug yang ditemukan
1. **KRITIS — kehilangan data saat restore gagal di tengah.** Jika satu penulisan gagal, transaksi IndexedDB tersimpan sebagian: diary 14→5, media 0 (ditemukan uji E). Pesan di layar bahkan menyatakan “data lama tetap utuh” (salah).
2. **Sama pada pembuatan/penggantian PIN** (`DB.batch`) — jalur yang sama (ditemukan lewat analisis dari bug 1, lalu diuji di C2).
3. **`offline.html` tidak pernah tampil** — semua navigasi dijawab halaman utama (ditemukan uji G).
4. **Latent (sejak Tahap 1):** service worker lama men-cache *semua* GET termasuk lintas-origin; akan menyimpan/menyajikan respons server cloud. Terdeteksi saat meninjau desain Tahap 18.
5. Kosmetik: tombol berbentuk tautan memakai font serif; jarak antar-label rapat (terlihat di tangkapan layar).

## 4. Bug yang sudah diperbaiki
Semua lima butir di atas. (1–2: `applyRestore` & `DB.batch` kini `abort()` manual bila ada galat sinkron; 3–4: `sw.js` baru hanya menangani origin sendiri dan melayani `offline.html`; 5: CSS.) Uji E dan C2 kini lulus.
Catatan kejujuran: beberapa kegagalan uji di tengah jalan ternyata **salah uji, bukan bug aplikasi** (asersi menunggu halaman yang salah, kartu yang salah diklik, salah ketik nama properti, dan satu asersi yang terlalu longgar yang saya perketat); semuanya dikoreksi di uji, bukan di aplikasi.

## 5. Risiko yang masih tersisa
- **Belum diuji di perangkat Android nyata**: sentuhan/gestur asli, pemilih file galeri, keyboard virtual, alur instal Chrome Android, rendering emoji/font, kinerja HP kelas bawah (PBKDF2 bisa 3–5× lebih lambat dari desktop), pengunduhan file besar.
- **Cloud diuji hanya terhadap server tiruan** yang saya tulis berdasar pemahaman dokumentasi Supabase. Endpoint, CORS, batas ukuran, kebijakan RLS pada SQL, dan alur konfirmasi email **belum terbukti di Supabase asli**. Lakukan uji coba dengan akun sendiri dulu.
- **Restore dari backup tanpa foto/video menghapus foto/video lokal** (diperingatkan di dialog + ada tombol backup pengaman, tetapi pengguna bisa mengabaikannya).
- Backup ZIP dibatasi < 4 GB / 65.534 berkas; library video sangat besar belum diuji (memori & kuota browser).
- Penjaga jam surat disimpan di localStorage: menghapus data situs mengatur ulang penjaga. Penguncian surat bersifat aplikasi, bukan kriptografis.
- Penghitung salah-PIN ada di localStorage (dapat dihapus oleh pemegang perangkat); PBKDF2 210.000 iterasi adalah penghambat utama tebakan offline. PIN 6 angka tetap bisa ditebak bila database dibongkar.
- Pengguna yang masih di versi tahap 1–5 (SW lama cache-first) perlu menutup aplikasi sepenuhnya agar pembaruan aktif.
- iOS/Safari tidak diuji.

## 6. Hasil pengujian (ringkas)
Bagian uji: A navigasi/tombol 31 • B alur data 29 • C PIN 15 • C2 kegagalan PIN 5 • D PDF 19 • E backup/restore 33 • F cloud 31 • G PWA 15 • H performa 7 • I tampilan 6 • M migrasi 16 • X XSS 23 • statis 9.
**Audit per butir permintaan:** tombol ✔ (dinamis+statis) • navigasi ✔ • database ✔ (migrasi, atomisitas) • keamanan ✔ terbatas (enkripsi teks, XSS, tanpa kunci di kode; lihat risiko) • upload foto ✔ • video ✔ (webm; format lain bergantung dukungan browser) • PDF ✔ • backup ✔ • restore ✔ • PWA ✔ • tampilan Android ◐ (emulasi saja) • performa ✔ (indikasi) • kehilangan data ✔ (setelah perbaikan bug 1–2) • tanpa internet ✔ • setelah ditutup & dibuka ✔.
**Contoh performa** (Chromium headless desktop; 1.500 cerita + 150 foto): beranda 93 ms, daftar diary 151 ms, album 271 ms, kalender 138 ms, mood 51 ms, heap 14 MB; membuat PIN 389 ms; backup 16,6 MB dibuat 422 ms + verifikasi 261 ms; tata letak PDF 1.500 cerita (1.547 halaman) 2,3 s; render PDF ≈ 28 ms/halaman. Angka di HP akan berbeda.

## 7. Petunjuk deployment GitHub Pages
Lihat `README.md` (langkah 1–6, cara merilis pembaruan, setup Supabase). Ringkas: unggah isi folder ke repo → Settings → Pages → `main` / root → buka URL di Chrome Android sekali dengan internet → “Instal aplikasi”. Naikkan `VERSION` (sw.js) dan `APP_VERSION` (js/pwa.js) bersamaan pada setiap rilis.
