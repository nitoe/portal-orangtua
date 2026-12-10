# Changelog — Portal Orang Tua

## 2026-12-10c — Kegiatan di Rumah: konversi HEIC/HEIF otomatis saat unggah

- **Gejala:** di Android (dan iPhone), foto kamera berformat HEIC/HEIF memunculkan «Format HEIC/HEIF tidak didukung peramban ini» karena Chrome/WebView tidak bisa `drawImage` HEIC.
- **Perbaikan:** sebelum kompres, berkas HEIC/HEIF dikonversi ke JPEG di browser lewat **heic2any** (dimuat sekali dari CDN jsDelivr). Bila MIME kosong tapi decode gagal, konversi HEIC dicoba sebagai fallback. Kompresi JPEG tetap lewat canvas (beberapa jalur decode + fallback `toDataURL` bila `toBlob` tidak ada).
- **Syarat:** koneksi internet saat **pertama kali** mengunggah foto HEIC (skrip konverter dimuat sekali, lalu ter-cache). JPG/PNG tidak membutuhkan konverter.
- **File:** `assets/kegiatan-rumah.js` (`?v=20261210c`), `kegiatan-rumah.html` (teks bantu + cache), halaman shell (cache-bust), `CHANGELOG.md`, `ANTIREGRESI.md`. Tidak ada perubahan rules.

---

## 2026-12-10b — Kegiatan di Rumah: perbarui jawaban tetap terbuka + unggah foto Android

- **Pembaruan jawaban tetap diizinkan:** setelah «Sudah terkirim», orang tua tetap bisa mengubah pilihan, catatan, menambah/menghapus foto, lalu menekan «Perbarui jawaban». Tidak ada penguncian isian selama gerbang wali kelas masih terbuka (sesuai rules `dikirimAt` + `updateDoc` field terbatas).
- **Unggah foto Android — «Gambar tidak dapat dibaca»:** penyebab umum MIME kosong/`application/octet-stream` dari galeri Android dan jalur `createImageBitmap` yang gagal di sebagian perangkat. `mampatkanFoto` kini (1) menerima MIME kosong bila ekstensi terlihat gambar, (2) mencoba beberapa jalur decode (`createImageBitmap` ± orientasi → `Image`+object URL seperti LMS `kompresFotoBukti` → `FileReader`), (3) pesan jelas untuk HEIC/HEIF.
- **Pilih beberapa foto sekaligus:** `<input type="file" multiple accept="image/*…">`; `tambahFoto` mengunggah berurutan sampai slot per kebiasaan penuh (maks 2), menyimpan sekali di akhir, mengosongkan input setelah selesai — pola sama dengan unggah multi di LMS (Proyek STEM).
- **File:** `assets/kegiatan-rumah.js` (`?v=20261210b`), `kegiatan-rumah.html`, `assets/shell-nav.js` (cache import), halaman shell (cache-bust), `CHANGELOG.md`, `ANTIREGRESI.md`. Tidak ada perubahan rules.

---

## 2026-12-10 — Kegiatan di Rumah: menu tetap di semua halaman + status kartu

- **Masalah 1 — menu hilang:** tautan sidebar «Kegiatan di Rumah» (`#navKegiatanRumah`) hanya ada di `beranda.html` dan `kegiatan-rumah.html`. Navigasi ke STS / Riwayat / TKA / dll. menghilangkan menu; muncul lagi hanya setelah kembali ke Beranda.
- **Perbaikan 1:** elemen `#navKegiatanRumah` (awal `hidden`) ditambahkan ke semua halaman shell. Logika tampil dipusatkan di `applyKegiatanRumahVisibility(kelas)` pada `assets/shell-nav.js`, dipanggil dari `initShell()` (pola sama seperti TKA).
- **Masalah 2 — kartu selalu «Perlu diisi»:** badge di kartu Beranda di-hardcode. Dokumen `kuesioner_rumah` hanya bisa di-`get` dengan token `ortuPortal` (rules), jadi Beranda (sesi NISN/guest) tidak bisa membaca `dikirimAt`.
- **Perbaikan 2:** petunjuk lokal `localStorage` (`po_kr_terkirim_{siswaId}_{taSlug}_{semester}`) ditulis saat `simpanIsian(..., kirim=true)` dan saat `muatIsian` menemukan `dikirimAt`. Beranda membaca petunjuk itu untuk mengganti badge menjadi «Sudah terkirim» + deskripsi «Jawaban sudah dikirim · masih bisa diperbarui». Petunjuk bersifat bantuan UX di perangkat yang sama; sumber kebenaran tetap Firestore.
- **Masalah 3 — terasa «isi ulang»:** setelah pernah mengirim, halaman membuka langkah pertama lagi.
- **Perbaikan 3:** bila `terkirim`, langkah awal = penutup (ringkasan + tombol «Perbarui jawaban»), badge status tetap menampilkan «Sudah terkirim».
- **File:** `assets/shell-nav.js` (`?v=20261210a`), `assets/kegiatan-rumah.js` (`?v=20261210a`), `assets/kegiatan-rumah-bank.js` (cache-bust saja), `beranda.html`, `kegiatan-rumah.html`, `capaian.html`, `lima-besar.html`, `rapor-sts.html`, `riwayat-tugas.html`, `riwayat-kuis.html`, `tryout-tka.html`, `CHANGELOG.md`, `ANTIREGRESI.md`. Tidak ada perubahan `firestore.rules`.

---

## 2026-12-08b — Perbaikan tampilan jendela login

- **Masalah:** di `index.html` kontrol form (pilihan kelas/nama, kolom NISN, tombol mata, tombol «Masuk», teks petunjuk, pesan galat) tampil polos bawaan browser: label sebaris, tanpa bingkai, tombol abu-abu. Penyebabnya `assets/style.css` tidak memuat aturan dasar `.field` / `.btn`, sedangkan `index.html` hanya menimpa ukurannya (rem) di dalam `.panel-card`.
- **Perbaikan:** aturan dasar (label, input/select dengan bingkai + fokus, panah pilihan, status nonaktif, tombol mata, petunjuk, kotak galat, tombol utama dengan hover/disabled/fokus) ditambahkan di blok `<style>` `index.html`, tetap di-scope `.panel-card`.
- **Perbaikan kedua:** pada layar ≤ 900px panel hero kiri tidak tersembunyi karena aturan `.hero { display:none }` kalah urutan dari definisi `.hero` di bawahnya; kini `.shell .hero`, sehingga di ponsel hanya kartu login (dengan logo `mobile-brand`) yang tampil.
- **File diubah:** `index.html`, `CHANGELOG.md`, `ANTIREGRESI.md`. `style.css`, `firebase.js` tidak berubah, jadi tidak ada `?v=` yang perlu dinaikkan. Tidak ada perubahan rules.

---

## 2026-12-08 — Kegiatan di Rumah: tampilan langkah demi langkah, pilihan «Selalu»

- **Tampilan baru** `kegiatan-rumah.html`: satu kelompok kebiasaan per langkah (7 langkah + penutup) dengan bilah kemajuan yang bisa diketuk, kartu berikon, pilihan jawaban berupa ubin (penanda empat titik + keterangan hari), pilihan «Saya tidak tahu» yang jelas, bilah «Kembali / Lanjut» yang menempel di bawah (mobile: di atas navigasi bawah), dan layar penutup berisi ringkasan per kelompok, catatan, dan tombol kirim. Draf tersimpan otomatis saat pindah langkah.
- **Catatan tentang foto** (kartu hijau di atas halaman + satu baris di tiap kotak foto): foto opsional, pilih foto yang sopan, menutup aurat, tanpa wajah orang lain atau data pribadi; disimpan di penyimpanan aman sekolah, hanya terlihat oleh orang tua, wali kelas, dan admin; lokasi dibuang otomatis; dihapus sekolah setelah rapor semester selesai. Bahasa hangat dan islami.
- **Layar lebar (≥ 1000px)**: pengantar selebar halaman, daftar langkah vertikal (nomor, judul, jumlah terjawab) menempel di kiri, kartu isian mengisi sisa lebar; tidak ada lagi ruang kosong di kiri-kanan. Layar sempit tetap memakai bilah kemajuan di atas.
- **Skala jawaban**: «Hampir tidak pernah / Kadang-kadang / Sering / **Selalu**» dengan keterangan (kurang dari 1 hari seminggu / 1–2 hari / 3–6 hari / setiap hari). Mengganti «Hampir setiap hari». Nilai tersimpan tetap indeks 0–3. Bank pertanyaan naik ke **versi 2** (`assets/kegiatan-rumah-bank.js`, tambah `OPSI_KETERANGAN`), selaras SDM01Penilaian 2026-12-08f.
- **File diubah:** `kegiatan-rumah.html`, `assets/kegiatan-rumah-bank.js`, `assets/kegiatan-rumah.js` (versi bank saja), `beranda.html` (`?v=` import modul → `20261208a`), `CHANGELOG.md`, `ANTIREGRESI.md`.
- `firebase.js`, `shell-nav.js`, `index.html` tidak berubah. Tidak ada perubahan rules.

---

## 2026-12-07 — Kegiatan di Rumah (kuesioner orang tua, Tahap B)

- **Halaman baru** `kegiatan-rumah.html`: 28 pertanyaan frekuensi (7 kelompok × 4, pilihan «Tidak tahu»), foto opsional (maks. 2 per kelompok, dimampatkan jadi JPEG di perangkat, EXIF dibuang), catatan ≤ 500 karakter. Jawaban boleh diperbarui selama wali kelas membuka isian.
- **Hanya tampil bila dibuka wali kelas:** kartu «Kegiatan di Rumah» dan menu sidebar di `beranda.html` tersembunyi sampai ada dokumen `kuesioner_rumah_gerbang` kelas anak dengan `buka == true`. Bila halaman dibuka langsung saat masih ditutup → pesan «Belum tersedia».
- **Masuk untuk menulis:** `assets/kegiatan-rumah.js` memanggil Cloud Function `loginOrtuPortal` (region asia-southeast2) lalu `signInWithCustomToken`. NISN diambil dari `sessionStorage['po_ortu_nisn']` yang diisi `index.html` saat login (dihapus setelah dipakai); bila tidak ada, halaman meminta NISN sekali lagi. Sesi baca-saja portal (NISN di localStorage) TIDAK berubah.
- **File baru:** `kegiatan-rumah.html`, `assets/kegiatan-rumah.js`, `assets/kegiatan-rumah-bank.js` (salinan bank pertanyaan v1 dari SDM01Penilaian).
- **File diubah:** `beranda.html` (kartu + sidebar tersembunyi + cek gerbang), `index.html` (simpan NISN sementara).
- **Tidak diubah:** `assets/firebase.js`, `assets/shell-nav.js` → tidak ada kenaikan `?v=` pada import yang sudah ada (§32 aman).
- **Prasyarat deploy:** paket Tahap A SDM01Penilaian (functions `loginOrtuPortal`, firestore.rules, storage.rules) harus sudah live. Tanpa itu kartu tidak muncul (gerbang tidak pernah terbuka).
- Antiregresi: §35.

---

## 2026-11-29b — Riwayat Kuis: perbaiki header (shell top-header)

- **Masalah:** header `riwayat-kuis.html` memakai pola lama (`topbar` + `topAvatar` + teks «Keluar»). Inisial dari nama sesi ortu («Orang tua · …») tampil sebagai «OC» menempel di kiri judul; tanggal dan tombol keluar berantakan.
- **Perbaikan:** samakan shell dengan halaman portal lain:
  - `header.top-header` — kiri: judul «Riwayat Kuis» + `#tanggalHari`; kanan: `#childAv` + `#profilNama` + `#profilMeta` + `btnLogoutTop` (ikon).
  - Konten dibungkus `main.main-inner` > `.page-pad`.
  - JS mengisi profil **ananda** (bukan string sesi ortu) lewat `loadSiswaByIds` + `inisial(namaAnak)`.
- File: `riwayat-kuis.html` saja.
- Antiregresi: §34 butir 8–9; §31 daftar shell + `riwayat-kuis`.


## 2026-11-29 — Riwayat Kuis (dari guru + latihan mandiri)

- **Halaman baru** `riwayat-kuis.html`: tab **Dari guru** (`lms_jawaban`) dan **Latihan mandiri** (`lms_latihan_mandiri`).
- Ringkasan: jumlah dari guru, mandiri, rata-rata skor (%). Kartu menampilkan mapel, judul, skor skala 100, jenis penilaian / jumlah soal, waktu.
- **Beranda:** kartu «Riwayat Kuis» aktif; sidebar label «Riwayat Tugas» + «Riwayat Kuis».
- **Data:** `assets/firebase.js` — `loadRiwayatKuisGuruAnak`, `loadRiwayatKuisMandiriAnak` (+ demo). Cache modul `?v=20261129a`.
- **Rules (deploy dulu):** `lms_latihan_mandiri` dan cabang portal pada `lms_jawaban` baca terbuka (sesi ortu NISN tanpa Firebase Auth, pola `lms_tugas_hasil_ortu`). File rules lengkap di paket LMS/SDM01Penilaian.
- File: `riwayat-kuis.html`, `beranda.html`, `riwayat-tugas.html` (nav), `assets/firebase.js`.
- Antiregresi: §34.



## 2026-11-27g — Riwayat Tugas: «Lewat tenggat» tetap muncul di tugas lama yang sudah dinilai (perketat)

- **Masalah lanjutan:** setelah 27f, tugas lama yang baru dibagikan (mis. tenggat 1 Sep, bagikan 27 Nov, status «Sudah dinilai») masih bisa menampilkan chip merah «Lewat 87 hari». Sebab: `statusKumpul` bisa tertulis `belum_kumpul` (tugas kelompok / nilai manual / map pengumpulan tidak punya id siswa) sementara `status === 'dinilai'`.
- **Perbaikan:** alarm «Lewat …» hanya bila klasifikasi baris benar-benar `belum_kumpul` **dan** tidak ada nilai **dan** status bukan `dinilai`/`perbaikan`. Selain itu → teks netral `Tenggat · {tanggal}`.
- File: `riwayat-tugas.html`.
- Antiregresi: §30 butir 5–6 diperbarui.


## 2026-11-27f — Riwayat Tugas: jangan tampilkan «Lewat tenggat» bila sudah dinilai/terkumpul

- **Masalah:** chip tenggat merah «Lewat N hari» muncul juga pada tugas yang **sudah dinilai** atau sudah dikumpulkan. Orang tua mengira ananda telat mengumpulkan, padahal yang belakangan adalah waktu guru membagikan nilai (setelah tenggat tugas).
- **Perbaikan:** bahasa relatif «Lewat / Hari ini / Besok / N hari lagi» hanya dipakai bila ananda masih perlu mengumpulkan. Selain itu → teks netral `Tenggat · {tanggal}`.
- File: `riwayat-tugas.html`.
- Antiregresi: §30 butir 5–6.


## 2026-11-27e — Logo terlihat, hilangkan rembesan, spacing header

- **Logo sidebar:** logo ungu hampir tak terlihat di latar gelap; kini berlatar putih + padding agar jelas. Hapus `onerror=visibility:hidden` yang bisa menyembunyikan logo permanen.
- **Rembesan ungu di atas header:** `body` desktop tidak lagi full `muh-900`; memakai gradient kiri (sidebar) / kanan (canvas). `.main-col` solid `surface-2`; header solid + penutup celah subpixel.
- **Spacing:** padding header dan `.page-pad` diperlonggar; Riwayat: gap kartu/statistik ditambah.
- Cache CSS `?v=20261127e`.
- File: `assets/style.css` + HTML shell (logo + cache-bust) + `riwayat-tugas.html`.
- Antiregresi: §33.


## 2026-11-27d — Hotfix: satu versi modul firebase (halaman blank)

- **Gejala:** setelah update Riwayat/tenggat, beberapa halaman tidak termuat (layar kosong) di sesi asli (bukan demo).
- **Akar:** `shell-nav.js` mengimpor `firebase.js?v=20261126a` sementara halaman lain memakai `?v=20261127a` / tanpa query / versi lama. Browser memperlakukan URL berbeda sebagai modul terpisah → `initializeApp` dipanggil dua kali → error Firebase, modul gagal.
- **Perbaikan:** seluruh import `firebase.js` dan `shell-nav.js` diseragamkan ke `?v=20261127d`.
- File: `assets/shell-nav.js` + semua HTML shell (`beranda`, `rapor-sts`, `capaian`, `lima-besar`, `tryout-tka`, `riwayat-tugas`, `index`, `admin`).
- Antiregresi: §32.


## 2026-11-27c — Header: tombol Keluar selalu aktif + hilangkan rembesan

- **Gejala:** pojok kanan atas hanya menampilkan avatar inisial (mis. «FC») yang tidak bisa diklik; di desktop tombol Keluar disembunyikan (`mobile-only`). Garis/rembesan ungu gelap di atas header karena `background` transparan + `body` desktop `muh-900`.
- **Perbaikan:**
  - `btnLogoutTop` tampil di **semua** lebar layar (hapus `mobile-only`) di Beranda, STS, Capaian, 5 Besar, TKA, Riwayat.
  - Header solid `var(--surface-2)` + `isolation: isolate` (tanpa backdrop transparan).
  - `.icon-btn` lebih jelas (hover merek); utilitas `.top-child` / `.top-title` distandarkan di CSS.
- Cache CSS `?v=20261127c`.
- File: `assets/style.css` + keenam HTML shell + `index.html`/`admin.html` (cache-bust).
- Antiregresi: §31.


## 2026-11-27 — Riwayat Tugas: tenggat, status pengumpulan, prioritas perhatian

- **Masalah:** halaman hanya menampilkan nilai/status setelah guru membagikan; tidak ada tenggat waktu dan tidak membedakan «belum dikumpulkan» vs «menunggu penilaian».
- **Data:** `loadRiwayatTugasAnak` membaca field opsional `tenggat` dan `statusKumpul` dari `lms_tugas_hasil_ortu` (ditulis LMS saat «Bagikan ke orang tua»). Dokumen lama tanpa field ini tetap valid.
- **Tampilan:** chip tenggat relatif (Hari ini / Besok / N hari lagi / Lewat N hari) berwarna sesuai urgensi; badge status lebih jelas (Belum dikumpulkan, Menunggu penilaian, Perlu perbaikan, Sudah dinilai); baris yang perlu perhatian diberi aksen; tab filter + ringkasan statistik.
- **Urutan:** prioritas perbaikan → belum kumpul lewat tenggat → belum kumpul → menunggu nilai → sudah dinilai.
- File: `assets/firebase.js` (`?v=20261127a`), `riwayat-tugas.html`.
- **Deploy:** deploy `firestore.rules` terbaru dulu (field `tenggat` + `statusKumpul` di `lms_tugas_hasil_ortu`), deploy LMS (payload bagikan), lalu hosting portal.
- Antiregresi: §30.

## 2026-11-26l — Sidebar fixed full-height (hilangkan strip putih)

- **Gejala:** masih ada area putih di bawah blok «Masuk sebagai / Keluar» pada kolom sidebar.
- **Perbaikan:** sidebar desktop `position: fixed; top/bottom: 0; height: 100dvh` — kolom gelap selalu menutupi tinggi viewport. `.main-col` mendapat `margin-left: var(--sidebar-w)`. Body desktop memakai warna merek di belakang agar tidak ada flash putih.
- Cache `?v=20261126l`.
- File: `assets/style.css` + cache-bust HTML.
- Antiregresi: §29 dilengkapi.


## 2026-11-26k — Sidebar full-height + salam Islami

- **Sidebar:** min-height 100vh, footer (Masuk sebagai + Keluar) dipin ke bawah lewat `.sidebar-footer { margin-top: auto }` — tidak ada strip putih di bawah sidebar.
- **Salam Beranda:** baris atas `Assalamu'alaikum`; judul `Selamat pagi/siang/sore/malam, {panggilan}`.
- **Nama panggilan:** tidak lagi mengambil kata pertama mentah dari `"Orang tua · …"` (jadi "Orang"). Membersihkan awalan peran; fallback nama anak / «Bapak/Ibu».
- Cache CSS `?v=20261126k`.
- File: `style.css`, semua HTML shell (footer), `beranda.html`.
- Antiregresi: §29.


## 2026-11-26j — Full-bleed layout (anti mengerucut saat zoom-out)

- **Gejala:** semakin kecil zoom / layar lebar, UI semakin ke tengah dengan void kiri-kanan (shell `max-width` + `margin: auto` + frame padding).
- **Perbaikan:** `.app-frame` / `.app-shell` full-bleed (`max-width: none`, tanpa card mengambang). `.main-inner` mengisi lebar kolom. Sidebar sticky full viewport height.
- Cache CSS `?v=20261126j`.
- File: `assets/style.css` + cache-bust semua HTML portal.
- Antiregresi: §28.


## 2026-11-26i — Densitas layout + responsif PC/mobile

- **Ruang kosong dikurangi.** Padding body/header diperketat; konten memakai lebar kolom penuh di desktop (bukan max 720px di tengah yang menyisakan void).
- **Grid statistik** 2 kolom padat (`stat-strip`); callout & chip anak lebih compact.
- **Riwayat Tugas** disusun ulang: toolbar (stat + filter), daftar tugas full-width, tipografi list lebih rapat; mobile stack nilai/status dengan rapi.
- **Beranda:** hero & kartu fitur lebih padat; di PC grid fitur 3 kolom.
- Shell max-width 1320px. Cache CSS `?v=20261126i`.
- File: `assets/style.css`, `beranda.html`, `riwayat-tugas.html`, + cache-bust di halaman STS/TKA.
- Antiregresi: §27.


## 2026-11-26h — Overhaul visual (fondasi + Beranda)

- **Bukan polish tipis.** `assets/style.css` diganti: sidebar gelap merek, shell berbingkai di desktop, tipografi lebih berat, bayangan/radius baru, tab STS solid, empty-state dengan CTA primer.
- **Beranda dibangun ulang:** hero salam + kartu anak di panel merek; status rapor sebagai kartu aksi; grid kartu fitur (bukan daftar baris datar).
- Logika data, `shell-nav.js`, filter TKA, dan alur login **tidak diubah**.
- Halaman STS/Riwayat/TKA otomatis memakai chrome shell baru lewat CSS; konten dalamnya menyusul fase overhaul berikutnya.
- File: `assets/style.css`, `beranda.html`, CHANGELOG, ANTIREGRESI.
- Antiregresi: §26.


## 2026-11-26g1 — Hotfix: inisial double-declare di STS/Riwayat

- **Gejala:** `rapor-sts.html` (dan halaman serupa) error `Identifier 'inisial' has already been declared` karena `inisial` diimpor dari `shell-nav.js` sekaligus didefinisikan lokal.
- **Perbaikan:** hapus `function inisial` lokal di `rapor-sts`, `capaian`, `lima-besar`, `riwayat-tugas`; pakai ekspor shell saja. Hapus juga `doLogout` lokal yang redundan (sudah di-wire `initShell`).
- File: empat HTML di atas.


## 2026-11-26g — Polish STS + Riwayat (selaras Beranda)

- **Empty state seragam.** Rapor STS, Capaian, dan Riwayat Tugas memakai pola `.empty-state` (ikon, judul, teks, aksi kembali) di `assets/style.css`, bukan kotak generik.
- **Boot shell:** `rapor-sts`, `capaian`, `lima-besar`, `riwayat-tugas` memakai `initShell` dari `shell-nav.js` (logout, tanggal, TKA anti-FOUC).
- **Riwayat:** intro halaman dirapikan; empty «Belum ada tugas» lebih jelas.
- **STS menunggu jadwal:** countdown tetap ada, dibungkus empty-state.
- File: `rapor-sts.html`, `capaian.html`, `lima-besar.html`, `riwayat-tugas.html`, `assets/style.css`, CHANGELOG, ANTIREGRESI.
- Tidak mengubah logika data/query rapor atau tugas.
- Antiregresi: §25.


## 2026-11-26f — Polish Beranda (wajah portal)

- **Beranda tidak lagi tampil generik.** Salam waktu (pagi/siang/sore/malam) + nama panggilan orang tua; kartu anak dengan aksen merek; kartu status Rapor STS (tersedia / menunggu) dengan aksi «Buka rapor».
- Hub dipisah dua panel: «Laporan & capaian» dan «Aktivitas belajar» agar hierarki jelas.
- Boot memakai `initShell` + `inisial` dari `assets/shell-nav.js` (tanpa duplikasi logout/tanggal/TKA FOUC).
- File: `beranda.html`. Shell di halaman lain tidak diubah pada langkah ini.
- Antiregresi: §23.


## 2026-11-26e — Standarisasi template shell HTML

- **Satu pola shell** di semua halaman ortu: `aside.sidebar` (brand → Menu → hero-banner → Keluar), `header.top-header` (judul + tanggal + avatar + logout), `nav.bottom-nav` (Beranda · STS · Riwayat · TKA · Keluar).
- Urutan menu sidebar tetap: Beranda → STS → SAS (disabled) → Riwayat Belajar → Try Out TKA (`hidden` by default).
- Judul header diseragamkan: halaman STS memakai judul **STS** + tab bar; Riwayat memakai **Riwayat Belajar**; TKA memakai **Try Out TKA**.
- CSS utilitas shell (`.side-link-disabled`, `.sts-tabs`) dipindah ke `assets/style.css` agar tidak diduplikasi di `<style>` per halaman.
- Modul baru `assets/shell-nav.js`: `applyTkaVisibility` / `showTkaMenu` (anti-FOUC) sebagai sumber bersama; halaman mengimpor fungsi ini, tidak menyalin logika hide/show.
- File: keenam HTML di atas + `assets/style.css` + `assets/shell-nav.js` + CHANGELOG + ANTIREGRESI.
- Antiregresi: §23.


## 2026-11-26d — TKA tanpa FOUC + menu Riwayat Belajar

- **FOUC menu TKA diperbaiki.** Menu Try Out TKA (sidebar, bottom-nav, hub Beranda) sekarang **tersembunyi secara default** di HTML (`class="hidden"`). JS hanya *menampilkan* menu jika kelas anak 6A/6B (`showTkaMenu` / `applyTkaVisibility`), bukan menyembunyikan setelah tampil. Pengecekan pertama memakai `session.siswaKelas` secara sinkron agar tidak ada kedipan.
- **Menu Riwayat Belajar** ditambahkan di sidebar (di bawah SAS) dan bottom-nav. Saat ini mengarah ke `riwayat-tugas.html` (nilai & status tugas). Nantinya menjadi payung tahsin/tahfizh, tugas, dan kuis.
- Struktur menu: Beranda · STS · SAS (disabled) · Riwayat Belajar · Try Out TKA (hanya kelas 6).
- File: `beranda.html`, `rapor-sts.html`, `capaian.html`, `lima-besar.html`, `riwayat-tugas.html`, `tryout-tka.html`.
- Antiregresi: §20 diperbarui, §22.


## 2026-11-26c — Menu STS digabung + placeholder SAS

- **Sidebar & bottom-nav disederhanakan.** Tiga item terpisah («Rapor STS», «Ringkasan Capaian», «5 Besar Capaian») diganti menjadi **satu menu STS**.
- Di dalam halaman STS (`rapor-sts.html`, `capaian.html`, `lima-besar.html`) ditambahkan **tab bar** (Rapor | Capaian | 5 Besar) agar orang tua bisa berpindah tanpa kembali ke sidebar.
- Menu **SAS** ditambahkan sebagai placeholder disabled («Segera hadir»).
- Bottom-nav mobile: `Beranda · STS · TKA (jika kelas 6) · Keluar` — lebih lega.
- Try Out TKA tetap conditional kelas 6 (§20).
- **Belum** menambah menu Riwayat Belajar (akan menyusul setelah kerangka STS stabil).
- File: `beranda.html`, `rapor-sts.html`, `capaian.html`, `lima-besar.html`, `riwayat-tugas.html`, `tryout-tka.html`.
- Tidak mengubah data, query, atau `assets/firebase.js`.
- Antiregresi: §21.


## 2026-11-26b — Menu Try Out TKA hanya untuk orang tua kelas 6 + polish Beranda

- **Gejala:** menu «Try Out TKA» (sidebar, bottom-nav, baris hub di Beranda) selalu tampil untuk semua orang tua. Orang tua kelas non-6 yang membuka halaman mendapat peringatan kuning yang jelek («Khusus orang tua kelas 6… Anak Anda di kelas 5A»).
- **Perbaikan:**
  - Setelah kelas anak diketahui, menu TKA disembunyikan (`hidden`) di sidebar (`#navTryOutTka`), bottom-nav (`#navTryOutTkaBottom`), dan baris hub Beranda (`#hubTryOutTka`) bila kelas bukan 6A/6B.
  - Empty-state di `tryout-tka.html` diganti menjadi kartu netral dengan tombol kembali ke Beranda (bukan banner kuning).
  - Beranda diperhalus: kartu anak lebih jelas, stat-strip rapi, ikon hub konsisten SVG (bukan emoji), hierarki visual lebih baik.
- **File:** `beranda.html`, `rapor-sts.html`, `capaian.html`, `lima-besar.html`, `riwayat-tugas.html`, `tryout-tka.html`.
- Tidak mengubah data, query, atau `assets/firebase.js`. Logika kelas 6 tetap di `loadTryOutTkaAnak`.
- Antiregresi: §20.


## 2026-11-26 — Riwayat Tugas: nilai dan status tugas yang dibagikan guru

- **Baru:** halaman `riwayat-tugas.html`, dibuka dari baris «Riwayat Tugas» di Beranda (bagian «Yang dibagikan sekolah»). Menampilkan per tugas: judul, mata pelajaran, tanggal dibagikan, nilai, predikat, dan status («Sudah dinilai», «Perlu perbaikan», «Belum ada nilai»). Ada filter mata pelajaran bila lebih dari satu.
- **Isi sengaja hanya nilai dan status.** Tidak ada catatan guru, poin perbaikan, bukti, ranking, atau rata-rata.
- `assets/firebase.js`: fungsi baru `loadRiwayatTugasAnak(siswaId)` (hanya menambah ekspor; ekspor lain tidak berubah). Membaca `lms_tugas_hasil_ortu` dengan `siswaId == anak` dan `published == true`.
- `beranda.html`: satu baris hub baru + `?v=` firebase.js dinaikkan ke `20261126a`. Sidebar dan bottom-nav TIDAK berubah (tetap 5 menu + Keluar), halaman baru memakai menu yang sama dengan «Beranda» aktif.
- Sumber data ditulis oleh aplikasi LMS (tombol «Bagikan ke orang tua» di Daftar nilai tugas). Sebelum guru membagikan, halaman menampilkan «Belum ada tugas yang dibagikan guru.»
- **Deploy:** deploy `firestore.rules` terbaru dulu (koleksi baru `lms_tugas_hasil_ortu`), lalu hosting portal.
- Antiregresi: §19.

## 2026-11-22 — 5 Besar Capaian: aturan peringkat disamakan dengan Leger STS

- **Sebab:** peringkat dihitung dari rata-rata nilai akhir yang dibulatkan 1 desimal dan menerima siswa dengan jumlah mapel berbeda, berbeda dari Leger STS (jumlah nilai, hanya mapel lengkap).
- `assets/firebase.js` (`loadLimaBesarCapaian`): ranking dari jumlah nilai akhir, hanya siswa bermapel lengkap, seri berbagi peringkat; menambah `infoKelas`.
- `lima-besar.html`: penjelasan aturan peringkat dan keterangan jumlah siswa yang belum lengkap.
- Antiregresi: §18.

## 2026-11-21b — Try Out TKA: tabel 10 besar tetap tampil saat peringkat ananda belum sinkron

- **Gejala:** setelah pemeriksaan sinkron ditambahkan, kartu «Peringkat sedang diperbarui» tampil dan tabel 10 besar ikut hilang.
- **Perbaikan:** `loadTryOutTkaAnak` hanya menyembunyikan peringkat ananda; `top10ByTahap` tidak lagi dikosongkan karena dokumen 10 besar selalu yang terbaru.
- File: `assets/firebase.js`. Antiregresi: §17 butir 4.

## 2026-11-21 — Try Out TKA: peringkat tidak boleh kontradiktif + label «sementara»

- **Gejala:** kartu «Peringkat 6 dari 26 · rata-rata 65,40» tetapi tabel 10 besar menampilkan #6 = 72,00 dan hanya 6B; label «gabungan 6A & 6B» menyesatkan.
- **Akar:** peringkat ananda (`lms_tka_hasil_ortu`) dan 10 besar (`lms_tka_peringkat`) adalah dua snapshot terpisah yang bisa ditulis pada waktu berbeda.
- `assets/firebase.js` (`loadTryOutTkaAnak`): membandingkan `rankingId` kedua dokumen (data lama tanpa id: jumlah peserta, baris ananda di 10 besar, dan batas peringkat ke-10). Bila tidak sinkron, peringkat dan 10 besar tahap itu disembunyikan.
- `tryout-tka.html`: pesan «Peringkat sedang diperbarui oleh sekolah» bila tidak sinkron; label «sementara» + «baru n dari N siswa yang nilainya lengkap» bila peringkat belum mencakup semua siswa.
- Antiregresi: §17.

## 2026-11-12f — Menu dan tombol Keluar konsisten di semua halaman

- **Gejala:** berpindah dari Try Out TKA ke 5 Besar Capaian (atau Rapor / Capaian) membuat menu **Try Out TKA hilang** dari sidebar, dan tombol **Keluar** berubah menjadi tombol bawaan browser.
- **Akar:** menu ditulis ulang per halaman dan sudah menyimpang. `rapor-sts`, `capaian`, `lima-besar` tidak punya link Try Out TKA; `lima-besar` memakai kelas `btn-logout` yang tidak ada di CSS (bukan `side-logout`) dan bottom-nav-nya tidak punya tombol Keluar; bottom-nav HP tidak memuat TKA di mana pun kecuali `tryout-tka`, dan `tryout-tka` justru tidak memuat Capaian.
- **Perbaikan:** kelima halaman (`beranda`, `rapor-sts`, `capaian`, `lima-besar`, `tryout-tka`) kini memakai menu yang sama persis. Sidebar: Beranda, Rapor STS, Ringkasan Capaian, Try Out TKA, 5 Besar Capaian. Bottom-nav HP: Beranda, Rapor, Capaian, TKA, 5 Besar, Keluar. Tombol Keluar sidebar selalu `.side-logout`; `lima-besar` mendapat handler Keluar bottom-nav.
- `assets/style.css`: bottom-nav 6 item muat di layar sempit (`min-width:0`, font 10px di bawah 360px) dan tinggi baris label disamakan.
- File: `beranda.html`, `rapor-sts.html`, `capaian.html`, `lima-besar.html`, `tryout-tka.html`, `assets/style.css`.

## 2026-11-12e — Dashboard Try Out TKA: ringkasan, jalur tahap, rincian satu tahap

- **Hero ringkasan ananda:** nama, kelas, dan tiga angka (tahap dibuka, rata-rata terbaru, peringkat terbaru). Menggantikan blok identitas kecil yang menggandakan avatar header.
- **Jalur Try Out:** lima tahap sebagai tile ringkas (rata-rata, peringkat, selisih, bar mini). Tahap yang belum dibuka menjadi tile terkunci kecil, tidak lagi lima baris lebar yang identik.
- **Rincian satu tahap sekaligus:** pilih tile untuk membuka panel; default tahap terbaru yang dibuka. Berisi kartu peringkat, rata-rata, tiga kartu mapel berwarna (Bahasa Indonesia biru, Matematika teal, IPA rose, selaras LMS) dengan meter 0–100, catatan wali kelas, dan 10 besar (lencana 1–3, catatan posisi ananda bila di luar 10 besar).
- **Selisih (▲/▼) per mapel** dibanding tahap sebelumnya yang memuat mapel yang sama, lengkap dengan legenda yang terlihat di HP.
- **Sebaran capaian:** dilipat per mapel («Lihat sebaran capaian»), nama materi panjang dibungkus, bukan dipotong.
- Empty state baru bila belum ada tahap yang dibuka. Mobile: label hero diringkas, tile 5 kolom tetap muat di 375px.
- **Rata-rata selalu dua desimal** (mis. 80,00 / 81,67) di hero, tile, kartu rata-rata, dan tabel 10 besar; selisih rata-rata juga dua desimal. Nilai per mapel tetap bilangan apa adanya.
- **Tidak mengubah** data, query, atau `assets/firebase.js`. Hanya `tryout-tka.html`.

## 2026-11-12d — Katalog Try Out + sebaran capaian + label lengkap

- **Katalog per tahap**: Try Out I, II, … sebagai kartu terpisah (buka/tutup), tidak menumpuk.
- **Ranking** sebagai kartu tersendiri di dalam tahap (10 besar collapsible).
- Label mapel **Bahasa Indonesia** (bukan BI), Matematika, IPA.
- Tampilkan **sebaran capaian** per mapel bila snapshot memuatnya:
  - per tingkat kompleksitas (L1/L2/L3)
  - per materi / capaian
  - domain IPA (Pengetahuan / Keterampilan Proses Sains)
- Shell modern (top-header, sidebar, bottom-nav) dipertahankan.
- File: `tryout-tka.html`, `assets/firebase.js` (`sebaran` dari `lms_tka_hasil_ortu`).

## 2026-11-12b — Polish UI Hasil Try Out TKA

- Tampilan `tryout-tka.html` diperhalus agar tidak terasa skeleton/generik:
  - Intro header bermerek sekolah (gradient muh-600).
  - Kartu tahap dengan head + badge status jelas (Dipublikasikan / Belum).
  - Kartu nilai BI / Matematika / IPA lebih legible; ranking anak ditonjolkan.
  - Tabel 10 besar lebih rapi, highlight baris anak, scroll horizontal di HP.
  - Empty state & catatan wali lebih ramah orang tua.
- **Tidak mengubah** logika data, query snapshot, atau alur publish di LMS.
- File: `tryout-tka.html`.

## 2026-11-12 — Hasil Try Out TKA (kelas 6)

- Menu **Try Out TKA** + halaman `tryout-tka.html`: nilai BI/MTK/IPA, rata-rata, peringkat gabungan 6A+6B, 10 besar.
- Hanya tahap yang sudah dipublikasikan wali di LMS.
- Khusus sesi anak kelas 6A/6B; kelas lain mendapat penjelasan.
- File: `tryout-tka.html`, `beranda.html`, `assets/firebase.js` (`loadTryOutTkaAnak`).

## 2026-10-30f

### Hapus badge “Ananda” yang menutupi nilai
- Label **Ananda** di pojok kartu 5 Besar dihilangkan karena menutupi angka rata-rata.
- Kartu anak sendiri tetap dibedakan dengan border/latar ungu lembut (`is-mine`), tanpa teks tambahan.

## 2026-10-30e

### Kembalikan pilihan kelas seperti semula
- Filter kelas di `lima-besar.html` kembali ke tombol wrap dengan label **Kelas …** (bukan strip geser horizontal).
- Kelas hanya muncul jika rapor STS kelas tersebut sudah dipublikasikan wali kelas; jika 6B belum publish, memang tidak ada di daftar.

## 2026-10-30d

### Hapus legenda “Arti ikon peringkat”
- Bagian penjelasan ikon peringkat 1–5 di bawah daftar 5 Besar dihilangkan; ikon tetap tampil di kartu ranking saja.
- Hanya UI `lima-besar.html`.

## 2026-10-30c

### Filter kelas 5 Besar terlihat di HP (termasuk 6B)
- Strip filter kelas di `lima-besar.html` di layar HP: digeser **horizontal** (bukan hanya wrap yang terpotong), sehingga kelas di ujung seperti **6B** tetap bisa dijangkau.
- Tombol filter menampilkan kode kelas singkat (`6B`) agar muat lebih banyak; `aria-label` tetap “Kelas 6B”.
- Kelas aktif otomatis di-scroll ke tengah strip.
- Padding bawah ditambah agar daftar ranking tidak tertutup bottom-nav.
- Hanya UI mobile; logika ranking tidak berubah.

## 2026-10-30b

### Revisi ikon 5 Besar: piala (1–3) & medali (4–5)
- Peringkat **1–3** memakai ikon **piala**, dibedakan ukuran, warna, bentuk, dan ornamen:
  - **1** — piala emas besar, gagang melengkung, bintang di puncak, animasi glow
  - **2** — piala perak lebih ramping, gagang bersudut, ring pada batang
  - **3** — piala perunggu lebih kecil/pendek, garis ornamen horizontal
- Peringkat **4–5** memakai **medali** (biru dan hijau) dengan pita.
- Hanya perubahan visual di `lima-besar.html`. Tidak mengubah data, ranking, atau halaman lain.

## 2026-10-30a

### Fitur 5 Besar Capaian (seluruh kelas)
- Halaman baru `lima-besar.html`: orang tua dapat melihat daftar **5 besar capaian** dari **setiap kelas** (bukan hanya kelas ananda), berdasarkan rata-rata nilai akhir mapel pada rapor STS resmi yang sudah dipublikasikan.
- Ikon peringkat berbeda:
  - **1** — mahkota emas berkelip (animasi glow) + nomor emas
  - **2** — medali perak
  - **3** — medali perunggu
  - **4** — bintang biru
  - **5** — pita hijau
- Filter per kelas; kelas ananda ditandai; jika ananda masuk 5 besar, kartu ditandai “Ananda”.
- Fungsi baru `loadLimaBesarCapaian()` di `assets/firebase.js` (agregasi `rapor_sts_ortu` + gerbang `sts_publikasi`).
- Navigasi (sidebar + bottom nav) diperbarui di beranda, rapor STS, ringkasan capaian; kartu hub di beranda.
- **Tidak mengubah** halaman Ringkasan Capaian pribadi, rumus nilai, atau aplikasi penilaian. Tidak ada write ke Firestore dari portal.
- Hanya data yang sudah `published` yang tampil.

## 2026-10-29n

### Timer hitung mundur rilis rapor STS + narasi lebih sopan
- Di `rapor-sts.html`, jika wali kelas sudah menetapkan jadwal rilis (`jadwalAt`):
  - Ditampilkan timer hitung mundur (jam:menit:detik) yang diperbarui setiap detik.
  - Setelah waktu tiba, muncul pesan untuk memuat ulang halaman.
- Jika belum dijadwalkan: narasi tetap ramah — belum dipublikasikan, silakan cek kembali atau tanyakan ke wali kelas.
- Di `capaian.html`:
  - “Belum ada data rapor STS untuk anak ini.” → “Belum ada data rapor STS untuk ananda.”
  - “Hanya nilai anak ini.” → “Hanya nilai ananda.”
  - “Data anak tidak ditemukan” → “Data ananda tidak ditemukan”
- Tidak mengubah data, rumus, atau aplikasi penilaian. Timer hanya tampilan di portal.

## 2026-10-29m

### Narasi menunggu rapor STS lebih informatif
- Pesan di `rapor-sts.html` saat rapor belum tersedia diubah menjadi lebih ramah orang tua.
- Jika wali kelas sudah menjadwalkan rilis (field `jadwalAt` di `sts_publikasi`):
  - Menampilkan tanggal dan jam kapan rapor akan dibuka.
- Jika belum dijadwalkan / belum dipublikasikan:
  - Pesan singkat: belum dipublikasikan oleh wali kelas, silakan cek kembali nanti atau tanyakan ke wali kelas.
- `loadRaporStsResmi` di `assets/firebase.js` sekarang juga mengembalikan `jadwalLabel` dan `periodeLabel` bila ada jadwal.
- Tidak mengubah tampilan rapor yang sudah published. Tidak ada perubahan di aplikasi penilaian.
