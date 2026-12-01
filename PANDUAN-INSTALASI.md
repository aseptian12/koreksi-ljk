# PANDUAN INSTALASI — Koreksi LJK AI

Paket Anda terdiri dari:

| Berkas | Fungsi |
|---|---|
| `Kode.gs`, `Penilaian.gs`, `appsscript.json` | Backend → disalin ke Apps Script (BUKAN ke GitHub) |
| `koreksi-ljk.zip` | Frontend → diekstrak lalu di-push ke GitHub Pages |

> Anda bisa mencoba **mode demo** dulu tanpa backend: ekstrak ZIP, jalankan di GitHub Pages dengan `js/config.js` apa adanya.

---

## BAGIAN A — Backend (Google Apps Script)

1. Buka https://script.google.com → **Proyek baru**. Beri nama "Koreksi LJK".
2. Ganti isi `Code.gs` dengan isi `Kode.gs`; ubah nama file menjadi **Kode**.
3. Tombol **+** → **Script** → nama **Penilaian** → tempel isi `Penilaian.gs`.
4. **Project Settings** → centang **Show "appsscript.json" manifest file** → buka `appsscript.json` di editor → ganti isinya dengan `appsscript.json` dari paket.
5. Pilih fungsi **setupAppEnvironment** → ▶ **Run** → setujui izin. Ini membuat folder Drive, Spreadsheet database, seluruh sheet beserta data contoh, dan menyimpan ID-nya di Script Properties. Cek *Execution log* untuk URL Spreadsheet.
6. **Akun admin pertama**: buka Spreadsheet → sheet **Pengguna** → pastikan baris admin berisi **email Google Anda** (peran `admin`, aktif `TRUE`). Hapus/ubah baris contoh.

### Script Properties (Project Settings → Script Properties)
| Properti | Isi |
|---|---|
| `GOOGLE_CLIENT_ID` | Client ID OAuth (lihat Bagian B) |
| `AI_API_KEY` | API key Anthropic (atau Gemini). Bisa juga diisi lewat menu Pengaturan aplikasi |
| `DOMAIN_DIIZINKAN` | (opsional) mis. `sekolah.sch.id` untuk membatasi domain email |

Jangan menaruh kunci apa pun di frontend/GitHub.

## BAGIAN B — OAuth Client ID (login Google)

1. https://console.cloud.google.com → pilih/buat project.
2. **APIs & Services → OAuth consent screen** → External → isi nama aplikasi & email → Publish (atau tambahkan akun Anda sebagai test user).
3. **Credentials → Create credentials → OAuth client ID → Web application**.
4. **Authorized JavaScript origins**: `https://USERNAME.github.io` (dan `http://localhost:8000` bila ingin uji lokal). Tanpa path.
5. Salin **Client ID** → isi ke Script Properties `GOOGLE_CLIENT_ID` **dan** ke `js/config.js`.

## BAGIAN C — Deploy Web App

1. **Deploy → New deployment → Web app**.
2. Execute as: **Me**. Who has access: **Anyone**.
3. **Deploy** → izinkan → salin **URL Web App** (berakhiran `/exec`).
4. Setiap mengubah kode backend: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (URL tetap sama).

## BAGIAN D — Isi `js/config.js`

```js
window.APP_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/XXXX/exec',
  GOOGLE_CLIENT_ID: '1234567890-xxxx.apps.googleusercontent.com'
};
```
Keduanya aman di repo publik. **Isi ini SEBELUM push pertama.**

## BAGIAN E — Deploy frontend ke GitHub Pages (lewat terminal)

> Jangan memakai "Upload files" di web GitHub — struktur folder `css/` dan `js/` akan rusak.

**E1. Siapkan folder.** Ekstrak `koreksi-ljk.zip`. Anda mendapat folder **`koreksi-ljk`**. *Folder inilah* yang akan di-`git init` (bukan folder di atasnya, bukan folder di dalamnya).

**E2. Install Git** (https://git-scm.com/download/win; Mac: `git --version`). Lalu sekali saja:
```
git config --global user.name "Nama Anda"
git config --global user.email "email-github@anda.com"
```

**E3. Buat repository** di github.com → **+ → New repository** → nama `koreksi-ljk` → **Public** → *jangan* centang README/.gitignore/license → Create.

**E4. Masuk ke folder dan VERIFIKASI.** Di Windows buka folder `koreksi-ljk` di File Explorer → klik address bar → ketik `powershell` → Enter. Lalu:
```
dir
```
Yang HARUS terlihat: **`index.html`**, folder `css`, folder `js`. Jika yang terlihat hanya folder `koreksi-ljk` lagi, berarti Anda satu level terlalu tinggi — `cd koreksi-ljk` dulu. Jangan lanjut sebelum `index.html` terlihat.

**E5. Push pertama** (satu per satu):
```
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/koreksi-ljk.git
git push -u origin main
```
Saat diminta *Password*, tempel **Personal Access Token** (bukan password akun). Layar tampak kosong saat paste — itu normal; tekan Enter.

**E6. Personal Access Token:** https://github.com/settings/tokens → *Generate new token (classic)* → centang **repo** → Generate → salin `ghp_…` (hanya tampil sekali).

**E7. Aktifkan Pages:** repo → **Settings → Pages** → Source: *Deploy from a branch* → Branch: **main** · **/ (root)** → Save. Centang **Enforce HTTPS**. Tunggu 1–2 menit; situs di `https://USERNAME.github.io/koreksi-ljk/`.

**E8. Tambahkan origin** `https://USERNAME.github.io` ke OAuth Client ID (Bagian B langkah 4) bila belum.

**Update setelah ini:**
```
git add .
git commit -m "Perubahan"
git push
```
Jika tampilan lama masih muncul: Ctrl+Shift+R.

## BAGIAN F — Versi 2.0: yang baru & cara memperbarui

**Yang baru**
1. **Semua jenjang SD–SMA.** Jenjang otomatis dari kolom *Tingkat* pada kelas (1–6 = SD, 7–9 = SMP, X–XII = SMA). Pilihan jawaban PG disarankan: kelas 1–3 → A–C, kelas 4–9 → A–D, kelas 10–12 → A–E (bisa diganti guru). Prompt pembaca AI menyesuaikan tulisan tangan anak SD/SMP.
2. **Tanpa membuat soal.** Di *Ujian & Kunci Jawaban* guru cukup mengisi jumlah soal dan kunci: ketuk huruf, atau tempel cepat `ABCDABCD…` / `1.A 2.B`. Isian singkat: kunci + variasi. Uraian: jawaban acuan + skor (rubrik opsional `aspek|skor`). Sistem membuat butir soal "Soal nomor N" sendiri (topik *Kunci langsung*), sehingga cetak LJK, verifikasi, hasil, dan analisis tetap berjalan.
3. **Salah kunci? Koreksi saja.** Setelah LJK dipindai, kunci dan skor tetap boleh diubah; nilai pilihan ganda dihitung ulang otomatis (jawaban yang sudah diverifikasi guru tidak ditimpa). Jumlah/jenis soal terkunci setelah ada LJK.
4. **Lebih cepat.** Backend: cache berversi (satu penulisan = satu penanda versi, bukan hapus cache satu-satu), bootstrap per pengguna di-cache, klien yang datanya masih sama hanya menerima kuota+jam server, endpoint `batch` (beberapa panggilan, satu eksekusi), telemetri `ms`/`v`. Frontend: permintaan kembar digabung, pembacaan serentak dikirim sekali jalan, tampilan kerangka (skeleton) alih-alih spinner, skrip `defer`.

**Cara memperbarui dari versi 1** (data tidak berubah, skema Sheets sama)
1. Di Apps Script ganti isi `Kode` dan `Penilaian` dengan berkas baru (`appsscript.json` tidak berubah).
2. **Deploy → Manage deployments → ikon pensil → Version: New version → Deploy.** URL `/exec` tetap sama; sesi login lama tetap berlaku.
3. Frontend: ekstrak ZIP baru, salin isinya menimpa folder repo lama, **pertahankan `js/config.js` lama Anda**, lalu dari folder itu: `git add .` → `git commit -m "Versi 2.0"` → `git push`. Tekan Ctrl+Shift+R di peramban.
4. Contoh kelas SD/SMP hanya ada di mode demo; di backend sungguhan tambahkan kelas sendiri lewat Master Data (pilih Tingkat 1–12).

**Pembaruan cetak LJK (v2.1):** setiap siswa dijamin satu lembar. Bila soal banyak, tata letak dirapatkan otomatis lalu skala diperkecil; pratinjau menampilkan "1 lembar F4 (skala …%)" atau peringatan bila terlalu padat (sekitar >100 PG + banyak uraian). Hanya frontend yang berubah — cukup `git push` ulang, backend tidak perlu di-deploy ulang.

**Pembaruan ukuran kertas (v2.2):** LJK kini berformat **F4 / Folio (215 × 330 mm)**, satu lembar per siswa. Di jendela cetak peramban pilih ukuran kertas **F4/Folio** (jika tidak ada, buat ukuran kustom 215 × 330 mm), margin **None/Tanpa**, skala **100%**, dan matikan *Headers and footers*. Hanya frontend yang berubah — cukup `git push` ulang.

**Pembaruan v2.3 (perbaikan error API key AI):** backend kini membersihkan key otomatis (spasi, kutip, awalan `Bearer`), mengenali penyedia dari awalan key dan menyesuaikan penyedia/model sendiri (key Gemini tidak lagi dikirim ke Anthropic), menolak key yang jelas bukan milik Anthropic/Gemini saat disimpan, dan menampilkan pesan penyebab + solusi yang jelas. `diagnosa()` ikut memeriksa bentuk key. **Backend wajib di-deploy ulang** (Manage deployments → New version) dan frontend di-push ulang.

**Pembaruan v2.4 (akurasi pembacaan pilihan ganda):** sebelumnya pilihan ganda dibaca AI dari satu foto utuh yang diperkecil, sehingga AI bisa salah menghubungkan bulatan dengan hurufnya (mis. B terbaca C). Kini pembacaan PG dilakukan **OMR di peramban**: foto diluruskan memakai 4 kotak hitam di sudut LJK, posisi tiap bulatan dihitung dari tata letak LJK yang sama, lalu tingkat kehitaman tiap bulatan diukur (tidak bergantung pada pencahayaan karena dibandingkan dengan putih kertas). AI hanya dipakai untuk isian & uraian (tulisan tangan) — sehingga lebih akurat, lebih cepat, dan hemat kuota AI (ujian PG murni tidak memanggil AI sama sekali). Bila foto tidak memenuhi syarat (4 kotak sudut tidak terlihat, terlalu gelap/kabur/resolusi rendah) sistem otomatis memakai AI sebagai cadangan, dengan perintah baca yang diperbaiki.

Tips foto agar OMR akurat: (1) pastikan **keempat kotak hitam di sudut kertas terlihat utuh** di foto; (2) foto dari atas, tegak lurus, pencahayaan merata tanpa bayangan tangan; (3) cetak dengan skala 100% (kotak sudut ikut menjadi acuan, sehingga skala cetak apa pun tetap terbaca); (4) siswa menghitamkan bulatan penuh dengan pensil 2B; (5) goresan samar/bekas hapus ditandai otomatis ke antrean **Verifikasi** agar guru memutuskan. Hanya jawaban yang tidak yakin yang masuk verifikasi. **LJK yang sudah dicetak sebelum v2.4 tetap bisa dibaca** (struktur bulatan tidak berubah). Backend wajib di-deploy ulang (New version) dan frontend di-push ulang.

**Pembaruan v2.5 (OMR membaca posisi bulatan dari foto, bukan dari asumsi tata letak):** pada v2.4 posisi bulatan dihitung dari tata letak LJK di komputer pembaca. Pada LJK yang dicetak dari versi/pengaturan berbeda, baris bulatan bergeser ± satu baris sehingga jawaban terbaca meleset. Kini foto diluruskan lewat 4 kotak sudut, **bulatan dicari langsung pada gambar**, disusun menjadi baris dan kolom sesuai struktur ujian, baru diukur kehitamannya. Hanya frontend yang berubah (cukup push ulang), backend tidak berubah dari v2.4.

**Pembaruan v2.6 (versi gratis Gemini):** gunakan key dari aistudio.google.com (gratis, awalan `AIza`) dengan penyedia **Google Gemini**. Bila kuota gratis satu model habis, backend otomatis berpindah ke model gratis berikutnya (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash` → `gemini-2.0-flash-lite`; kuota gratis dihitung per model) dan mengingat model yang habis agar tidak dicoba berulang. Mode "berpikir" Gemini 2.5 dimatikan sehingga pembacaan jauh lebih cepat (sebelumnya rata-rata 71 detik/lembar) dan hemat kuota. Jika semua model habis, antrean berhenti dengan pesan jelas dan foto tidak hilang — tekan **Ulangi** setelah kuota pulih (per-menit: 1 menit; harian: reset sekitar 14.00 WIB). Ujian pilihan ganda murni tidak memakai AI sama sekali. Backend wajib di-deploy ulang (New version).

**Pembaruan v2.7 (sistem Hybrid OMR + OCR + AI opsional):**

| Bagian soal | Cara membaca | Cara menilai | Bila ragu |
|---|---|---|---|
| Pilihan ganda | OMR di peramban (mengukur kehitaman bulatan dari foto, **tanpa AI**) | Langsung dicocokkan dengan kunci | Bulatan ganda / samar / tak terbaca → verifikasi guru |
| Isian singkat | Kotak jawaban dipotong dari foto lalu dibaca OCR (Tesseract.js, di peramban) | Kunci + variasi jawaban + toleransi salah ketik + pola salah baca (O/0, I/1, S/5…) | Tidak cocok / OCR ragu → verifikasi guru (tidak otomatis disalahkan) |
| Uraian | OCR per kotak | Rubrik lokal: kata kunci rubrik & jawaban acuan (dengan pengakaran kata Indonesia) | Hasil belum pasti → verifikasi guru |

- **AI sekarang opsional.** Hanya dipakai bila API key ada dan kuota tersedia, dan hanya untuk isian/uraian yang masih meragukan (atau membaca kotak yang gagal di-OCR). Jika AI gagal atau kuota habis, sistem diam-diam tetap berjalan dan mengirim jawaban itu ke guru. Kuota harian kini hanya terpakai saat AI benar-benar dipanggil.
- **Pengaturan Sistem** punya dua saklar baru: *OCR tulisan tangan* dan *AI gratis opsional*. Ambang keyakinan tetap menentukan kapan jawaban masuk verifikasi.
- Kotak isian/uraian dideteksi dari **gambar** (bingkai kotak), jadi tetap tepat meski tata letak cetakan lama sedikit berbeda.
- OCR membutuhkan internet saat memindai (pustaka dimuat dari cdnjs satu kali, lalu di-cache peramban). Tanpa internet, jawaban bertulisan masuk verifikasi guru; PG tetap otomatis.
- **Jujur soal akurasi:** OCR tulisan tangan gratis di peramban tidak sempurna, terutama huruf sambung atau terlalu rapat. Untuk isian, tulis HURUF KAPITAL besar dan rapi; yang tak terbaca masuk antrean guru, bukan dinilai salah. Uraian dinilai dari kata kunci, jadi aspek rubrik sebaiknya berisi kata kunci, misalnya `Hasil: glukosa, oksigen`; teks setelah tanda `:` atau dalam kurung dibaca sebagai kata kunci.
- **Memperbarui:** salin ulang `Kode.gs` dan `Penilaian.gs`, lalu *Deploy → Manage deployments → Edit → New version*. Push isi folder `koreksi-ljk` ke GitHub Pages (ada berkas baru `js/ocr.js`), lalu Ctrl+Shift+R.

**Pembaruan v2.8 (akurasi isian & uraian):** OCR gratis sering salah membaca tulisan tangan (mis. MUFAKAT terbaca "MUSA ZANT"). Perbaikannya:
- OCR isian kini memakai huruf kapital terbatas (A–Z, 0–9), tinggi huruf dinormalkan, dan dua kali bacaan; server memilih bacaan yang cocok dengan kunci. Pencocokan juga tahan terhadap spasi yang salah.
- **AI gratis kini membaca gambar potongan kotak** (bukan menilai teks OCR yang rusak) hanya untuk jawaban yang meragukan, lalu hasilnya dicocokkan lokal dengan kunci. Potongan hanya dikirim bila API key sudah tersambung dan saklar *AI gratis opsional* aktif (±2–14 KB per kotak).
- Teks OCR yang berantakan **tidak lagi bisa dinilai salah otomatis** oleh AI: hasilnya masuk verifikasi guru dengan catatan "periksa gambar".
- Untuk akurasi terbaik: sambungkan API key Gemini gratis (Pengaturan Sistem), dan minta siswa menulis isian dengan huruf KAPITAL besar di dalam kotak.
- Memperbarui: salin ulang `Kode.gs` & `Penilaian.gs` → New version; push folder `koreksi-ljk` ke GitHub Pages; Ctrl+Shift+R.

**Pembaruan v3.1 (menu Pengolahan Nilai + katrol aman):** menu baru **Pengolahan Nilai** (sidebar, di bawah Analisis & Laporan).
- **Komponen nilai** per kelas + mata pelajaran (mis. Ulangan Harian, UTS, UAS, Tugas) dengan bobot masing-masing. Setiap komponen bersumber dari:
  - **Ujian LJK** → nilai masuk otomatis begitu LJK dipindai/diverifikasi (kolom diberi label *LJK*);
  - **Manual** → diisi lewat *Input nilai* atau **Impor** (CSV, Excel .xlsx, atau tempel dari Excel/Sheets; cocok lewat NIS lalu nama; templat siswa kelas dapat diunduh).
  Pada komponen LJK, siswa yang belum/tidak dipindai tetap dapat diisi manual; nilai LJK selalu diutamakan bila ada.
- **Nilai akhir** = Σ(bobot × nilai komponen terkatrol) ÷ Σ bobot komponen yang **sudah terisi** — komponen kosong tidak dihitung 0 sehingga tidak merugikan siswa (ditandai "Belum lengkap").
- **Katrol (tidak pernah menurunkan nilai)** per komponen dan untuk nilai akhir, dengan pratinjau sebelum–sesudah: *Linear (rentang)*, *Akar kuadrat 10√n*, *Tarik ke KKM bertahap*, *Tambah poin tetap*. Semua metode diberi pengaman `maks(nilai asli, hasil rumus)` dan batas 100, sehingga nilai siswa tidak turun dan urutan peringkat tidak terbalik.
- **Unduh Excel** (sheet Rekap Nilai berisi nilai asli & terkatrol, serta sheet Komponen) dan **Cetak PDF** A4 bergaya laporan analisis.
- **Backend:** salin **Kode.gs** (diperbarui) dan berkas baru **Pengolahan.gs** ke proyek Apps Script (File → Tambah → Script, beri nama `Pengolahan`), simpan, lalu **Deploy → Kelola deployment → Edit → Versi baru**. Sheet baru `KomponenNilai` dan `NilaiManual` dibuat otomatis saat pertama dipakai (tidak perlu setup ulang; sheet lama tidak berubah).

**Pembaruan v3.0 (format unduh/cetak Analisis & Rekap seperti contoh Anda):** menu **Analisis & Laporan** dan **Hasil** kini menghasilkan laporan A4 bergaya contoh PDF yang Anda lampirkan.
- **Cetak laporan PDF** (Analisis): kop sekolah + identitas ujian (mapel, kelas, semester, tahun ajaran, tanggal, materi, KKM, jumlah soal, bobot, jumlah siswa), lalu bagian **A** Ringkasan Statistik (rata-rata, ketuntasan klasikal, Cronbach Alpha 3 desimal + kategori), **B** Daftar Nilai Akhir (PG/Isian/Uraian dalam %), **C** Tingkat Kesukaran (5 kategori), **D** Daya Pembeda (Rata Atas/Bawah, kelompok 27%), **E** Validitas (Point Biserial untuk PG, Pearson untuk lainnya, r Tabel menurut jumlah siswa), **F** Efektivitas Distraktor, **G** Program Remedial (header merah), **H** Program Pengayaan (header hijau), dan halaman terakhir **ANALISIS HASIL PENILAIAN** (matriks skor tiap siswa per soal, baris skor maks, Jml Skor, NILAI, Ketuntasan Ya/Tidak).
- Halaman dipecah otomatis; tabel panjang berlanjut dengan baris judul berulang, dan setiap halaman berkaki "Nama Sekolah — Laporan Analisis Butir Soal | Halaman X dari N". Pada dialog cetak pilih **Simpan sebagai PDF**, ukuran kertas **A4** (otomatis).
- **Unduh Excel**: satu berkas berisi sheet Ringkasan, B Nilai Akhir, C Kesukaran, D Daya Pembeda, E Validitas, F Distraktor, G Remedial, H Pengayaan, dan Matriks Skor.
- Menu **Hasil**: *Cetak Rekap PDF* dan *Unduh Excel* memakai gaya yang sama (kop, ringkasan, daftar nilai akhir berurut peringkat).
- Nomor soal pada laporan dihitung ulang per jenis (PG 1..n, ISIAN 1..n, URAIAN 1..n). Nama sekolah, semester, tahun ajaran, dan KKM diambil dari **Pengaturan**; materi ujian dari nama ujian. Backend tidak berubah — cukup perbarui frontend.

**Pembaruan v2.9 (kotak isian/uraian pas dengan kolomnya):** pada foto Anda, potongan kotak bergeser sehingga jawaban nomor 13 terbaca sebagai nomor 11 dan seterusnya. Penyebabnya: garis bawah kotak yang tertimpa tulisan membuat deteksi bingkai gagal, lalu sistem memakai posisi templat yang tidak sama dengan cetakan. Perbaikannya:
- Bingkai kotak kini dicari dari gambar dengan aturan bingkai sejati (pasangan garis atas-bawah tanpa garis lain di dalamnya). Garis yang tertutup tulisan dilengkapi otomatis, dan garis judul/kop diabaikan.
- Goresan pemindai (garis tegak hitam) dan garis bingkai dihapus dari potongan, tetapi huruf yang menyilang garis tetap dipertahankan. Tulisan yang menumpang di garis bawah kotak tidak lagi terpotong.
- Hasil uji pada foto M. Fikri: 5 isian dan 5 uraian terpotong tepat di kolomnya. Tesseract membaca MUFAKAT, BERSAMA, VOTING dengan benar, dan uraian terbaca cukup baik untuk pencocokan kata kunci.
- Memperbarui: push folder `koreksi-ljk` ke GitHub Pages (hanya `js/omr.js` yang berubah), lalu Ctrl+Shift+R. Backend tidak berubah.

## Troubleshooting
| Gejala | Solusi |
|---|---|
| 404 di situs | `git init` dijalankan di folder yang salah. Masuk ke folder berisi `index.html`, ulangi `git init/add/commit`, lalu `git push -u origin main --force` |
| Tanpa gaya/CSS | `css/` dan `js/` tidak ikut → push ulang dari terminal |
| "Akses ditolak" saat login | Email belum ada di sheet **Pengguna** atau `aktif` = FALSE |
| Login Google gagal / `origin_mismatch` | Origin `https://USERNAME.github.io` belum ditambahkan di OAuth Client |
| "Balasan server tidak valid" | URL `/exec` salah atau akses deployment bukan *Anyone* |
| Status AI **Gagal** — "invalid x-api-key (401)" | Key ditolak Anthropic: salah/terpotong/dicabut, atau key milik penyedia lain. Buat key baru di console.anthropic.com (awalan `sk-ant-`) atau aistudio.google.com (awalan `AIza`), tempel di **Pengaturan Sistem → Uji koneksi** sampai muncul ✓ Terhubung, lalu klik **Proses ulang** pada LJK yang gagal |
| "Saldo/kuota habis" | Isi saldo penagihan akun penyedia AI, lalu Proses ulang |

## Catatan penggunaan
- Foto LJK dikompres otomatis di peramban (maks. 1800 px). Unggah **gambar** (JPG/PNG/WebP); PDF belum didukung.
- QR pada lembar cetak berisi `LJK|ujianId|siswaId|NIS`; bila QR tak terbaca, pilih siswa manual.
- Jawaban dengan keyakinan < ambang (default 70%) masuk antrean **Verifikasi**; semua perubahan nilai tercatat di *RiwayatNilai*.
