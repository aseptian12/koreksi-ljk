# Koreksi LJK AI — Frontend

Sistem Koreksi LJK Otomatis berbasis web, hybrid OMR + OCR + AI opsional (PG, isian singkat, uraian). Frontend statis (HTML/CSS/JS vanilla) untuk GitHub Pages; backend berupa Google Apps Script (JSON API).

- Kosongkan `GAS_URL` di `js/config.js` → **mode demo** (data contoh di peramban, OCR/AI simulasi).
- Isi `GAS_URL` dan `GOOGLE_CLIENT_ID` → terhubung ke backend sungguhan.
- Lihat `PANDUAN-INSTALASI.md`.

## Pengolahan Nilai (v3.1)
Menu **Pengolahan Nilai**: komponen nilai terintegrasi LJK, input/impor manual, katrol aman (tidak menurunkan nilai), rekap, Excel, dan cetak PDF. Backend: tambahkan `Pengolahan.gs`. Lihat `PANDUAN-INSTALASI.md`.
