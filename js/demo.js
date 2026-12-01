/* ===== demo.js — backend tiruan di browser (aktif bila GAS_URL kosong) =====
   Meniru perilaku Kode.gs / Penilaian.gs agar seluruh alur dapat dicoba
   tanpa Apps Script. AI-nya palsu: bacaan & nilai dibangkitkan acak-terarah. */
(function () {
  'use strict';
  const L = window.L, KEY = 'ljk_demo_v2';
  const gal = (code, msg) => { const e = new Error(msg); e.code = code; return e; };
  const iso = (d) => { d = d || new Date(); const p = n => ('0' + n).slice(-2); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
  const bulat = (n, d) => { const p = Math.pow(10, d == null ? 2 : d); return Math.round((Number(n) || 0) * p) / p; };
  const klon = o => JSON.parse(JSON.stringify(o));
  const gambarMem = {};   // fileId → dataUrl (hanya sesi ini)
  let db = null;

  /* ---------- Normalisasi & pencocokan (salinan Penilaian.gs) ---------- */
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  function lev(a, b) { if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length; let p = []; for (let j = 0; j <= b.length; j++) p[j] = j; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
  const mirip = (a, b) => { const m = Math.max(a.length, b.length); return m ? 1 - lev(a, b) / m : 1; };
  const neg = s => /(^| )(bukan|tidak|tanpa|non)( |$)/.test(s) ? 1 : 0;
  function memuat(j, k) { if (!k) return false; if (j.split(' ').length > k.split(' ').length + 3) return false; return (' ' + j + ' ').indexOf(' ' + k + ' ') >= 0; }
  function cocokIsian(jw, b) {
    const n = norm(jw); if (!n) return { kode: 'kosong' };
    const kand = [b.kunci].concat(b.variasi || []).map(norm).filter(Boolean);
    if (kand.indexOf(n) >= 0) return { kode: 'persis' };
    if (kand.some(k => neg(n) === neg(k) && memuat(n, k))) return { kode: 'persis' };
    let t = 0; kand.forEach(k => { t = Math.max(t, mirip(n, k)); });
    return t >= 0.85 && n.length > 3 ? { kode: 'typo', kemiripan: t } : { kode: 'ai', kemiripan: t };
  }
  const persenRule = (set, kode) => { const r = (set.parsial || []).find(x => x.kode === kode); return !r ? (kode === 'persis' ? 100 : 0) : r.aktif === false ? 0 : r.persen; };

  /* ---------- RNG deterministik ---------- */
  function rng(seed) { let h = 1779033703 ^ String(seed).length; for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return function () { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

  /* ---------- Data awal ---------- */
  function seed() {
    const t = (n) => 'c' + n;
    const s = {
      pengguna: [
        { id: 'p1', email: 'admin@sekolah.sch.id', nama: 'Drs. Supriyanto, M.Pd.', peran: 'admin', kelasDiampu: [], mapel: 'Matematika', nip: '196812121994031004', aktif: true, dibuat: iso(), terakhirMasuk: iso() },
        { id: 'p2', email: 'sri.wahyuni@sekolah.sch.id', nama: 'Hj. Sri Wahyuni, S.Pd.', peran: 'guru', kelasDiampu: ['k1', 'k2', 'k4', 'k5'], mapel: 'Biologi', nip: '198902142015032001', aktif: true, dibuat: iso(), terakhirMasuk: '' },
        { id: 'p3', email: 'ahmad.s@sekolah.sch.id', nama: 'Ahmad Syaifullah, S.Kom.', peran: 'guru', kelasDiampu: ['k3'], mapel: 'Fisika', nip: '199108192019021008', aktif: false, dibuat: iso(), terakhirMasuk: '' }
      ],
      kelas: [{ id: 'k1', nama: 'X IPA 1', tingkat: 'X', jurusan: 'IPA', waliKelas: 'Hj. Sri Wahyuni, S.Pd.' }, { id: 'k2', nama: 'X IPA 2', tingkat: 'X', jurusan: 'IPA', waliKelas: '' }, { id: 'k3', nama: 'XI MIPA 2', tingkat: 'XI', jurusan: 'MIPA', waliKelas: '' }, { id: 'k4', nama: '4 A', tingkat: '4', jurusan: '', waliKelas: 'Bu Rina' }, { id: 'k5', nama: 'VIII A', tingkat: 'VIII', jurusan: '', waliKelas: '' }],
      mapel: [{ id: 'm1', kode: 'MTK', nama: 'Matematika' }, { id: 'm2', kode: 'BIO', nama: 'Biologi' }, { id: 'm3', kode: 'BIN', nama: 'Bahasa Indonesia' }, { id: 'm4', kode: 'FIS', nama: 'Fisika' }, { id: 'm5', kode: 'KIM', nama: 'Kimia' }, { id: 'm6', kode: 'IPA', nama: 'IPA' }, { id: 'm7', kode: 'PKN', nama: 'PKN' }],
      siswa: [], bankSoal: [], ujian: [], soalUjian: [], ljk: [], jawaban: [], hasil: [], riwayat: [],
      set: null, aiKey: '', kuota: { hari: '', n: 0 }
    };
    const nm1 = ['Ahmad Fauzi Prasetyo', 'Anisa Rahmawati', 'Budi Santoso', 'Citra Dewi Lestari', 'Dimas Bagus Saputra', 'Eka Nurhaliza', 'Farhan Maulana Yusuf', 'Gita Permatasari', 'Hadi Prayitno', 'Intan Maharani', 'Joko Widodo Putra', 'Kartika Sari'];
    nm1.forEach((n, i) => s.siswa.push({ id: 's' + (i + 1), nis: '2024' + ('000' + (1001 + i)).slice(-4), nisn: '00812345' + (61 + i), nama: n, kelasId: 'k1', aktif: 'Aktif' }));
    ['Lintang Ayu Ningrum', 'Muhammad Rizky', 'Nadia Putri Utami', 'Oka Pratama'].forEach((n, i) => s.siswa.push({ id: 's' + (13 + i), nis: '2024' + (2001 + i), nisn: '00812346' + (10 + i), nama: n, kelasId: 'k2', aktif: 'Aktif' }));
    ['Putri Anjani', 'Qori Ramadhan', 'Rani Oktaviani'].forEach((n, i) => s.siswa.push({ id: 's' + (17 + i), nis: '2023' + (3001 + i), nisn: '00791234' + (10 + i), nama: n, kelasId: 'k3', aktif: i === 2 ? 'Nonaktif' : 'Aktif' }));

    ['Adinda Putri', 'Bagas Pratama', 'Cantika Sari', 'Dafa Ramadhan'].forEach((n, i) => s.siswa.push({ id: 's' + (20 + i), nis: '2025' + (4001 + i), nisn: '01012345' + (10 + i), nama: n, kelasId: 'k4', aktif: 'Aktif' }));
    ['Eko Prasetyo', 'Fitri Handayani', 'Galih Permana', 'Hana Safira'].forEach((n, i) => s.siswa.push({ id: 's' + (24 + i), nis: '2025' + (5001 + i), nisn: '01112345' + (10 + i), nama: n, kelasId: 'k5', aktif: 'Aktif' }));
    const pg = (id, kode, mapel, teks, ops, kunci, topik, kog) => ({ id, kode, mapelId: mapel, tingkat: 'X', jenis: 'PG', teks, kognitif: kog || 'C2', topik, bobot: 2, opsi: ops.map((o, i) => ({ key: 'ABCDE'[i], teks: o })), kunci, variasi: [], jawabanIdeal: '', rubrik: [], lampiranId: '', pemilik: 'admin@sekolah.sch.id', dibuat: iso() });
    const isi = (id, kode, mapel, teks, kunci, vari, topik) => ({ id, kode, mapelId: mapel, tingkat: 'X', jenis: 'ISIAN', teks, kognitif: 'C2', topik, bobot: 3, opsi: [], kunci, variasi: vari, jawabanIdeal: '', rubrik: [], lampiranId: '', pemilik: 'admin@sekolah.sch.id', dibuat: iso() });
    const ura = (id, kode, mapel, teks, ideal, rub, topik) => ({ id, kode, mapelId: mapel, tingkat: 'X', jenis: 'URAIAN', teks, kognitif: 'C4', topik, bobot: rub.reduce((t, a) => t + a.bobot, 0), opsi: [], kunci: '', variasi: [], jawabanIdeal: ideal, rubrik: rub, lampiranId: '', pemilik: 'admin@sekolah.sch.id', dibuat: iso() });
    s.bankSoal = [
      pg('q1', 'BQ-BIO-001', 'm2', 'Organel sel yang berperan dalam sintesis protein adalah ...', ['Mitokondria', 'Ribosom', 'Lisosom', 'Badan Golgi', 'Vakuola'], 'B', 'Sitologi & Organel'),
      pg('q2', 'BQ-BIO-002', 'm2', 'Organel penghasil energi (ATP) utama pada sel eukariotik adalah ...', ['Mitokondria', 'Ribosom', 'Nukleus', 'Retikulum Endoplasma', 'Plastida'], 'A', 'Metabolisme'),
      pg('q3', 'BQ-BIO-003', 'm2', 'Bagian sel yang mengatur seluruh aktivitas sel karena mengandung DNA adalah ...', ['Sitoplasma', 'Membran sel', 'Inti sel', 'Dinding sel', 'Lisosom'], 'C', 'Sitologi & Organel'),
      pg('q4', 'BQ-BIO-004', 'm2', 'Perbedaan utama sel hewan dan sel tumbuhan terletak pada keberadaan ...', ['Ribosom', 'Dinding sel dan kloroplas', 'Mitokondria', 'Membran plasma', 'Sitoplasma'], 'B', 'Struktur Sel Komparatif'),
      pg('q5', 'BQ-BIO-005', 'm2', 'Pengangkutan zat dari konsentrasi rendah ke tinggi dengan energi disebut ...', ['Difusi', 'Osmosis', 'Difusi terfasilitasi', 'Transpor aktif', 'Endositosis pasif'], 'D', 'Fisiologi Membran'),
      pg('q6', 'BQ-BIO-006', 'm2', 'Lisosom berfungsi untuk ...', ['Sintesis lipid', 'Mencerna zat sisa dan sel rusak', 'Menghasilkan ATP', 'Fotosintesis', 'Menyimpan DNA'], 'B', 'Sitologi & Organel'),
      isi('q7', 'BQ-BIO-007', 'm2', 'Sebutkan organel penghasil energi utama pada sel!', 'Mitokondria', ['Mitokondrion', 'Mitochondria'], 'Metabolisme'),
      isi('q8', 'BQ-BIO-008', 'm2', 'Sebutkan nama ibu kota baru Negara Indonesia!', 'Nusantara', ['IKN Nusantara', 'Kota Nusantara', 'Ibu Kota Nusantara'], 'Umum'),
      isi('q9', 'BQ-BIO-009', 'm2', 'Tuliskan fungsi utama membran plasma secara singkat!', 'Mengatur keluar masuk zat', ['Seleksi zat', 'Pengatur lalu lintas zat', 'Menyeleksi keluar masuknya zat'], 'Membran'),
      ura('q10', 'BQ-BIO-010', 'm2', 'Jelaskan mekanisme transpor aktif melalui membran sel secara ringkas!', 'Transpor aktif memindahkan zat melawan gradien konsentrasi dari konsentrasi rendah ke tinggi dengan bantuan protein pembawa dan energi ATP, contohnya pompa natrium-kalium.', [{ aspek: 'Arah melawan gradien konsentrasi', bobot: 3, deskripsi: 'konsentrasi rendah ke tinggi melawan gradien' }, { aspek: 'Peran protein pembawa', bobot: 3, deskripsi: 'protein pembawa pompa' }, { aspek: 'Kebutuhan energi ATP', bobot: 2, deskripsi: 'energi ATP' }, { aspek: 'Contoh pompa Na-K', bobot: 2, deskripsi: 'natrium kalium contoh' }], 'Fisiologi Membran'),
      pg('q11', 'BQ-MTK-001', 'm1', 'Nilai x yang memenuhi 2x + 6 = 14 adalah ...', ['2', '3', '4', '5', '6'], 'C', 'Persamaan Linier'),
      pg('q12', 'BQ-MTK-002', 'm1', 'Gradien garis y = 3x - 5 adalah ...', ['-5', '3', '5', '-3', '1/3'], 'B', 'Persamaan Linier'),
      pg('q13', 'BQ-MTK-003', 'm1', 'Himpunan penyelesaian x - 7 = 2 adalah ...', ['5', '9', '-9', '-5', '14'], 'B', 'Persamaan Linier'),
      isi('q14', 'BQ-MTK-004', 'm1', 'Tentukan nilai y dari 3y = 21!', '7', ['tujuh'], 'Persamaan Linier'),
      isi('q15', 'BQ-KIM-001', 'm5', 'Tuliskan lambang unsur natrium!', 'Na', ['NA'], 'Unsur'),
      pg('q16', 'BQ-KIM-002', 'm5', 'Unsur dengan nomor atom 8 adalah ...', ['Hidrogen', 'Oksigen', 'Karbon', 'Nitrogen', 'Helium'], 'B', 'Unsur')
    ];
    const uj = (id, kode, nama, jenis, kelas, mapel, tgl, bobot, dicetak) => ({ id, kode, nama, jenis, kelasId: kelas, mapelId: mapel, tanggal: tgl, durasi: 90, instruksi: 'Gunakan pensil 2B untuk menghitamkan bulatan. Jawab isian dan uraian dengan pena hitam secara ringkas.', bobotPG: bobot[0], bobotIsian: bobot[1], bobotUraian: bobot[2], dicetak, pemilik: 'admin@sekolah.sch.id', dibuat: iso() });
    s.ujian = [
      uj('u1', 'UJ-2026-X-MTK01', 'Penilaian Harian 1 - Aljabar Linier', 'PH', 'k1', 'm1', '2026-10-14', [80, 20, 0], true),
      uj('u2', 'UJ-2026-X-BIO01', 'Penilaian Tengah Semester (PTS) Biologi Sel', 'PTS', 'k1', 'm2', '2026-10-18', [40, 30, 30], true),
      uj('u3', 'UJ-2026-X-FIS01', 'Kuis Teori Kinetik Gas', 'Kuis', 'k2', 'm4', '2026-11-25', [100, 0, 0], true),
      uj('u4', 'UJ-2026-XI-KIM01', 'Penilaian Harian 2 - Stoikiometri', 'PH', 'k3', 'm5', '2026-11-28', [60, 40, 0], false),
      uj('u5', 'UJ-2026-X-KIM02', 'Remedial PH-1 Ikatan Kimia', 'Remedial', 'k2', 'm5', '2026-11-30', [60, 40, 0], false)
    ];
    const paket = (u, ids) => ids.forEach((q, i) => s.soalUjian.push({ id: 'su_' + u + '_' + i, ujianId: u, nomor: i + 1, soalId: q, bobot: s.bankSoal.find(b => b.id === q).bobot }));
    paket('u1', ['q11', 'q12', 'q13', 'q14']);
    paket('u2', ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10']);
    paket('u3', ['q1', 'q3', 'q5']);
    paket('u4', ['q15', 'q16']);
    [['u6', 'UJ-2026-4-IPA01', 'PH 1 IPA - Makhluk Hidup', 'PH', 'k4', 'm6', '2026-11-27', [100, 0, 0], 'ABCDABCDAB'.split('').map(c => ({ jenis: 'PG', kunci: c }))],
     ['u7', 'UJ-2026-VIII-PKN01', 'PTS PKN - Pancasila', 'PTS', 'k5', 'm7', '2026-11-29', [70, 30, 0], 'BADCABDCBA'.split('').map(c => ({ jenis: 'PG', kunci: c })).concat([{ jenis: 'ISIAN', kunci: 'gotong royong', variasi: ['gotong-royong'], bobot: 5 }, { jenis: 'ISIAN', kunci: 'musyawarah', variasi: [], bobot: 5 }])]
    ].forEach(a => { const r = uj(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], true), kl = s.kelas.find(k => k.id === a[4]); s.ujian.push(r); const h = siapkanKunci([], r, kl, 'admin@sekolah.sch.id', a[8], null); s.bankSoal.push.apply(s.bankSoal, h.bank); h.soal.forEach(x => s.soalUjian.push({ id: 'su_' + a[0] + '_' + x.nomor, ujianId: a[0], nomor: x.nomor, soalId: x.soalId, bobot: x.bobot })); });
    s.set = klon(L.demoDefaults);
    s.set.tahunAjaran = '2026/2027';
    return s;
  }

  const TA = { I:1, II:2, III:3, IV:4, V:5, VI:6, VII:7, VIII:8, IX:9, X:10, XI:11, XII:12 };
  function tingkatAngka(t) { t = String(t || '').trim().toUpperCase(); if (/^\d+$/.test(t)) return Math.min(12, Math.max(1, +t)); return TA[t] || 10; }
  function opsiDefault(t) { const n = tingkatAngka(t); return n <= 3 ? 3 : n <= 9 ? 4 : 5; }
  // Bangun baris BankSoal + SoalUjian dari kunci jawaban (mode kunci langsung)
  function siapkanKunci(bankAda, rec, kelas, email, kunci, opsiJumlah) {
    const oj = Math.min(5, Math.max(3, +opsiJumlah || opsiDefault(kelas.tingkat)));
    const huruf = 'ABCDE'.slice(0, oj), pre = 'K-' + rec.kode + '-', bank = [], soal = [];
    kunci.forEach((k, i) => {
      const no = i + 1, kode = pre + ('0' + no).slice(-2), jenis = k.jenis;
      if (['PG', 'ISIAN', 'URAIAN'].indexOf(jenis) < 0) throw gal('VALIDASI', 'Jenis soal nomor ' + no + ' tidak dikenal.');
      const bobot = +k.bobot > 0 ? +k.bobot : (jenis === 'PG' ? 1 : jenis === 'ISIAN' ? 2 : 10);
      const o = { id: '', kode, mapelId: rec.mapelId, tingkat: kelas.tingkat, jenis, teks: 'Soal nomor ' + no, kognitif: 'C2', topik: 'Kunci langsung', bobot, opsi: [], kunci: '', variasi: [], jawabanIdeal: '', rubrik: [], lampiranId: '', pemilik: email, dibuat: iso() };
      if (jenis === 'PG') { const kk = String(k.kunci || '').toUpperCase(); if (huruf.indexOf(kk) < 0 || kk.length !== 1) throw gal('VALIDASI', 'Kunci nomor ' + no + ' harus salah satu dari ' + huruf.split('').join(', ') + '.'); o.opsi = huruf.split('').map(h => ({ key: h, teks: '' })); o.kunci = kk; }
      else if (jenis === 'ISIAN') { if (!String(k.kunci || '').trim()) throw gal('VALIDASI', 'Kunci isian nomor ' + no + ' wajib diisi.'); o.kunci = String(k.kunci).trim(); o.variasi = (k.variasi || []).map(v => String(v).trim()).filter(Boolean); }
      else { if (!String(k.jawabanIdeal || '').trim()) throw gal('VALIDASI', 'Jawaban acuan uraian nomor ' + no + ' wajib diisi.'); o.jawabanIdeal = String(k.jawabanIdeal).trim(); o.rubrik = (k.rubrik && k.rubrik.length) ? k.rubrik : [{ aspek: 'Kebenaran dan kelengkapan jawaban', bobot }]; o.bobot = o.rubrik.reduce((t, a) => t + (+a.bobot || 0), 0) || bobot; }
      const lama = bankAda.find(b => b.kode === kode && b.jenis === jenis);
      o.id = lama ? lama.id : 'q_' + Math.random().toString(36).slice(2, 9); if (lama) o.dibuat = lama.dibuat;
      bank.push(o); soal.push({ nomor: no, soalId: o.id, bobot: o.bobot });
    });
    const keep = {}; bank.forEach(b => { keep[b.id] = 1; });
    const hapus = bankAda.filter(b => b.kode.indexOf(pre) === 0 && !keep[b.id]).map(b => b.id);
    return { bank, soal, hapus };
  }
  L.demoDefaults = {
    namaSekolah: 'SMA Negeri 1 Merdeka', tahunAjaran: '', semester: 'Ganjil', kkm: 70, ambangVerifikasi: 70, autoTerimaAktif: true, autoTerima: 90, tandaiGanda: true, ocrAktif: true, aiOpsional: true,
    bobotPG: 40, bobotIsian: 30, bobotUraian: 30, kuotaHarian: 120, aiProvider: 'anthropic', aiModel: '', notifikasiEmail: false, formatNamaPdf: 'REKAP_{UJIAN}_{KELAS}_{TANGGAL}',
    parsial: [
      { kode: 'persis', kategori: 'Persis Sama / Variasi Resmi', kriteria: 'Teks identik setelah normalisasi atau cocok dengan variasi jawaban', persen: 100, aktif: true },
      { kode: 'typo', kategori: 'Typo Ringan (Koreksi Huruf)', kriteria: 'Kemiripan teks ≥ 85% (jarak Levenshtein kecil)', persen: 80, aktif: true },
      { kode: 'semantik', kategori: 'Kemiripan Semantik (AI opsional)', kriteria: 'AI menilai maknanya sama dengan kunci', persen: 75, aktif: true },
      { kode: 'sebagian', kategori: 'Sebagian Benar', kriteria: 'AI menilai jawaban benar tetapi belum lengkap', persen: 50, aktif: true },
      { kode: 'salah', kategori: 'Salah / Tidak Terkait', kriteria: 'Tidak memenuhi kondisi di atas', persen: 0, aktif: true }]
  };

  /* ---------- AI palsu: pembacaan LJK ---------- */
  function bacaPalsu(ljk, soal) {
    const R = rng(ljk.id + ljk.siswaId), out = { quality: { score: Math.round(70 + R() * 28), issues: [] }, pg: {}, isian: {}, uraian: {} };
    if (R() < 0.12) { out.quality.score = Math.round(48 + R() * 14); out.quality.issues = ['foto miring']; }
    soal.forEach(({ su, bank: b }) => {
      const n = su.nomor;
      if (b.jenis === 'PG') {
        const x = R(); let a = b.kunci, conf = 80 + R() * 19;
        const HH = 'ABCDE'.slice(0, Math.max(3, b.opsi.length)).replace(b.kunci, ''); if (x > 0.72) a = HH[Math.floor(R() * HH.length)];
        if (x > 0.96) { a = ''; conf = 55 + R() * 10; } else if (x > 0.93) { a = b.kunci + ',' + HH[0]; conf = 50 + R() * 15; }
        out.pg[n] = { no: n, answer: a, confidence: Math.round(conf) };
      } else if (b.jenis === 'ISIAN') {
        const x = R(); let tx = b.kunci, conf = 78 + R() * 20;
        if (x > 0.45 && x <= 0.6 && (b.variasi || []).length) tx = b.variasi[Math.floor(R() * b.variasi.length)];
        else if (x > 0.6 && x <= 0.75) tx = b.kunci.slice(0, -1) + ' ';
        else if (x > 0.75 && x <= 0.88) { tx = 'ibu kota ' + b.kunci.toLowerCase(); conf = 58 + R() * 12; }
        else if (x > 0.88) { tx = ['Jakarta', 'tidak tahu', 'Kalimantan'][Math.floor(R() * 3)]; conf = 60 + R() * 20; }
        out.isian[n] = { no: n, text: tx, confidence: Math.round(conf), bbox: [80 + Math.round(R() * 20), 520 + n * 18, 900, 560 + n * 18] };
      } else {
        const kal = b.jawabanIdeal.split(/(?<=\.)\s|,\s/).filter(Boolean), pot = Math.max(1, Math.round(kal.length * (0.35 + R() * 0.65)));
        out.uraian[n] = { no: n, text: kal.slice(0, pot).join(', ').replace(/\.$/, '') + '.', confidence: Math.round(52 + R() * 40), bbox: [60, 700, 940, 940] };
      }
    });
    return out;
  }
  /* AI palsu: penilaian makna */
  function nilaiPalsu(it) {
    const R = rng(it.row.id), b = it.bank, tx = norm(it.row.jawabanTerbaca);
    if (b.jenis === 'ISIAN') {
      const kt = norm(b.kunci).split(' '), hit = kt.filter(w => tx.indexOf(w) >= 0).length / kt.length;
      const kat = (tx.indexOf('ibu kota') >= 0 && hit >= 1) ? 'sama_makna' : hit >= 0.99 ? 'sama_makna' : hit >= 0.5 ? 'sebagian' : 'salah';
      return { kategori: kat, alasan: kat === 'sama_makna' ? 'Maknanya sama dengan kunci jawaban.' : kat === 'sebagian' ? 'Jawaban benar sebagian, belum lengkap.' : 'Jawaban tidak sesuai dengan kunci walau mungkin ada kata mirip.', confidence: Math.round(60 + R() * 38) };
    }
    const aspek = b.rubrik.map(a => { const w = norm(a.deskripsi).split(' ').filter(x => x.length > 3), hit = w.length ? w.filter(x => tx.indexOf(x) >= 0).length / w.length : 0; return { aspek: a.aspek, skor: hit >= 0.6 ? a.bobot : hit >= 0.3 ? a.bobot / 2 : 0 }; });
    const full = aspek.filter((a, i) => a.skor === b.rubrik[i].bobot).length;
    return { aspek, alasan: full + ' dari ' + aspek.length + ' aspek rubrik terpenuhi lengkap.', confidence: Math.round(55 + R() * 40) };
  }

  /* ---------- Penilaian (salinan alur Penilaian.gs) ---------- */
  const soalLengkap = uid => db.soalUjian.filter(s => s.ujianId === uid).sort((a, b) => a.nomor - b.nomor).map(su => ({ su, bank: db.bankSoal.find(b => b.id === su.soalId) })).filter(x => x.bank);
  /* Rubrik lokal (ringkas; versi lengkap ada di Penilaian.gs) */
  const HENTI = 'yang dan atau dengan untuk pada dari dalam adalah itu ini karena sehingga oleh agar dapat akan juga serta sebagai terhadap suatu bagi saat ketika tersebut jelaskan sebutkan uraikan secara maka jika bila'.split(' ');
  const isiKata = t => [...new Set(norm(t).split(' ').filter(w => w.length >= 4 && HENTI.indexOf(w) < 0))];
  const akar = w => w.length <= 5 ? w : w.replace(/(kan|nya|lah|kah|an|i)$/, '').replace(/^(meny|meng|mem|men|me|peny|peng|pem|pen|pe|ber|ter|di|ke|se)/, '');
  const adaKata = (kw, kj) => kj.some(w => w === kw || (kw.length >= 5 && w.length >= 4 && akar(w) === akar(kw)) || (kw.length >= 5 && 1 - lev(w, kw) / Math.max(w.length, kw.length) >= 0.8));
  function uraianLokal(teks, b, maks, ocrC) {
    const kj = norm(teks).split(' ').filter(Boolean), ideal = isiKata(b.jawabanIdeal || ''), ket = ideal.filter(k => adaKata(k, kj)), cov = ideal.length ? ket.length / ideal.length : 0;
    const tot = b.rubrik.reduce((t, a) => t + a.bobot, 0) || 1, step = h => h >= 0.7 ? 1 : h >= 0.5 ? 0.75 : h >= 0.35 ? 0.5 : h >= 0.2 ? 0.25 : 0;
    const aspek = b.rubrik.map(a => { const kw = isiKata((a.aspek || '') + ' ' + (a.deskripsi || '')).filter(w => ['konsep', 'ketepatan', 'kelengkapan', 'penalaran', 'contoh', 'kejelasan', 'penjelasan', 'pemahaman', 'jawaban', 'kesesuaian', 'kebenaran', 'kualitas', 'relevansi', 'pengertian', 'definisi', 'aspek'].indexOf(w) < 0), h = kw.length >= 2 ? kw.filter(k => adaKata(k, kj)).length / kw.length : (kw.length ? ((kw.filter(k => adaKata(k, kj)).length / kw.length) + cov) / 2 : cov); return { aspek: a.aspek, bobot: a.bobot, skor: Math.round(a.bobot * step(h) * 100) / 100 }; });
    const k = cov >= 0.75 ? Math.max(ocrC, 82) : cov < 0.1 ? Math.min(ocrC, 50) : Math.min(ocrC, 60);
    return { aspek, skor: aspek.reduce((t, a) => t + a.skor, 0) * maks / tot, k: Math.round(k), alasan: 'Rubrik lokal: ' + ket.length + ' dari ' + ideal.length + ' kata kunci jawaban acuan ditemukan' + (k < 70 ? ' — belum pasti, perlu diperiksa guru' : '') };
  }
  function nilaiSemua(ljk, uj, soal, bc, set) {
    const rows = [];
    soal.forEach(({ su, bank: b }) => {
      const row = { id: 'jw_' + Math.random().toString(36).slice(2, 10), ljkId: ljk.id, ujianId: uj.id, siswaId: ljk.siswaId, soalId: b.id, nomor: su.nomor, jenis: b.jenis, jawabanTerbaca: '', skor: 0, skorMaks: su.bobot, aspek: [], alasan: '', keyakinan: 0, status: 'Otomatis', bbox: null, catatanGuru: '' };
      let paksa = false;
      if (b.jenis === 'PG') {
        const r = bc.pg[su.nomor]; if (!r) { row.alasan = 'Bulatan tidak terbaca oleh OMR — periksa manual'; row._p = true; rows.push(row); return; } const a = String(r.answer || '').toUpperCase();
        row.jawabanTerbaca = a; row.keyakinan = r.confidence;
        if (!a) row.alasan = 'Tidak dijawab';
        else if (a.indexOf(',') >= 0) { row.alasan = 'Terdeteksi lebih dari satu bulatan'; if (set.tandaiGanda) paksa = true; }
        else if (a === b.kunci) { row.skor = su.bobot; row.alasan = 'Sesuai kunci (' + b.kunci + ')'; } else row.alasan = 'Jawaban ' + a + ', kunci ' + b.kunci;
      } else {
        const o = bc.ocr[su.nomor];
        if (!o) { row.alasan = 'Kotak tulisan tidak terbaca — periksa manual'; paksa = true; }
        else {
          row.bbox = o.bbox; row.jawabanTerbaca = o.t.trim();
          if (!o.t.trim() && o.ok && (o.ink < 0.004 || o.mm2 < 3)) { row.alasan = 'Tidak dijawab (kotak kosong)'; row.keyakinan = 94; }
          else if (!o.ok || !o.t.trim()) { row.alasan = 'Ada tulisan tetapi tidak dapat dibaca mesin — periksa gambar'; row.keyakinan = 0; paksa = true; }
          else if (b.jenis === 'ISIAN') {
            const rank = { persis: 3, typo: 2, ai: 1 }; let c = cocokIsian(o.t, b);
            (o.alt || []).forEach(a2 => { const c2 = cocokIsian(a2, b); if ((rank[c2.kode] || 0) > (rank[c.kode] || 0)) { c = c2; row.jawabanTerbaca = a2; } });
            if (c.kode === 'persis') { row.skor = su.bobot * persenRule(set, 'persis') / 100; row.alasan = 'Sama dengan kunci / variasi yang diterima'; row.keyakinan = Math.max(o.c, 92); }
            else if (c.kode === 'typo') { row.skor = su.bobot * persenRule(set, 'typo') / 100; row.alasan = 'Mirip kunci (' + Math.round(c.kemiripan * 100) + '%), kemungkinan salah tulis ringan'; row.keyakinan = Math.max(Math.min(95, Math.round(c.kemiripan * 100) - 3), Math.min(o.c, 85)); }
            else { row.alasan = 'Tidak cocok dengan kunci/variasi (kemiripan ' + Math.round((c.kemiripan || 0) * 100) + '%)'; row.keyakinan = Math.min(o.c, c.kemiripan >= 0.6 ? 55 : 100); }
            row.aspek = [{ aspek: 'Kecocokan jawaban', bobot: su.bobot, skor: row.skor }];
          } else {
            const u = uraianLokal(o.t, b, su.bobot, o.c); row.skor = u.skor; row.aspek = u.aspek; row.alasan = u.alasan; row.keyakinan = u.k;
          }
        }
      }
      row._p = paksa; rows.push(row);
    });
    rows.forEach(r => { r.skor = bulat(Math.min(r.skor, r.skorMaks), 2); r.status = (r._p || r.keyakinan < set.ambangVerifikasi) ? 'Perlu Verifikasi' : 'Otomatis'; delete r._p; });
    return rows;
  }
  function hitungNilai(uj, soalUjian, jawaban) {
    const per = { PG: { e: 0, m: 0 }, ISIAN: { e: 0, m: 0 }, URAIAN: { e: 0, m: 0 } }, by = {};
    jawaban.forEach(j => { by[j.soalId] = j; });
    soalUjian.forEach(su => { const b = db.bankSoal.find(x => x.id === su.soalId); if (!b) return; per[b.jenis].m += su.bobot; if (by[su.soalId]) per[b.jenis].e += Math.min(by[su.soalId].skor, su.bobot); });
    const w = { PG: uj.bobotPG, ISIAN: uj.bobotIsian, URAIAN: uj.bobotUraian }; let sw = 0; Object.keys(per).forEach(t => { if (per[t].m > 0) sw += w[t]; });
    const o = { PG: 0, ISIAN: 0, URAIAN: 0, akhir: 0 };
    if (sw > 0) Object.keys(per).forEach(t => { if (per[t].m > 0) o[t] = bulat(per[t].e / per[t].m * w[t] * (100 / sw), 2); });
    o.akhir = bulat(o.PG + o.ISIAN + o.URAIAN, 1); return o;
  }
  function simpanRingkasan(ljk, uj, soalUjian, rows, set, q) {
    const perlu = rows.filter(r => r.status === 'Perlu Verifikasi').length, n = hitungNilai(uj, soalUjian, rows);
    const i = db.ljk.findIndex(l => l.id === ljk.id), rec = Object.assign({}, db.ljk[i], { status: perlu ? 'Perlu Verifikasi' : 'Selesai', skorTotal: n.akhir, jumlahPerlu: perlu, waktuSelesai: iso() });
    if (q) { rec.kualitas = q.score; rec.kualitasLabel = q.score >= 85 ? 'Baik' : q.score >= 60 ? 'Cukup' : 'Buram'; rec.catatan = (q.issues || []).join(', '); }
    db.ljk[i] = rec;
    const st = perlu ? 'Perlu Verifikasi' : n.akhir < set.kkm ? 'Dibawah KKM' : rows.some(r => r.status === 'Diubah Guru') ? 'Diverifikasi Guru' : rows.some(r => r.status === 'Terverifikasi') ? 'Terverifikasi' : 'Otomatis Valid';
    const h = { id: uj.id + '_' + ljk.siswaId, ujianId: uj.id, siswaId: ljk.siswaId, nilaiPG: n.PG, nilaiIsian: n.ISIAN, nilaiUraian: n.URAIAN, nilaiAkhir: n.akhir, status: st, diperbarui: iso() };
    const hi = db.hasil.findIndex(x => x.id === h.id); if (hi >= 0) db.hasil[hi] = h; else db.hasil.push(h);
    return { ljk: pub(rec), hasil: h, jumlahPerlu: perlu };
  }
  // Koreksi ulang otomatis setelah kunci/skor diperbaiki (hanya PG yang dihitung ulang tanpa AI)
  function nilaiUlangDemo(uj) {
    const soal = soalLengkap(uj.id), su = soal.map(x => x.su); let n = 0;
    db.ljk.filter(l => l.ujianId === uj.id).forEach(l => {
      const rows = db.jawaban.filter(j => j.ljkId === l.id); if (!rows.length) return;
      rows.forEach(r => {
        const x = soal.find(y => y.bank.id === r.soalId) || soal.find(y => y.su.nomor === r.nomor); if (!x) return;
        const lamaMaks = r.skorMaks || 1, baru = x.su.bobot; r.soalId = x.bank.id;
        const kunci = r.status === 'Diubah Guru' || r.status === 'Terverifikasi';
        if (x.bank.jenis === 'PG' && !kunci) { const a = String(r.jawabanTerbaca || '').toUpperCase(); r.skor = a && a.indexOf(',') < 0 && a === x.bank.kunci ? baru : 0; r.alasan = !a ? 'Tidak dijawab' : a.indexOf(',') >= 0 ? r.alasan : a === x.bank.kunci ? 'Sesuai kunci (' + x.bank.kunci + ')' : 'Jawaban ' + a + ', kunci ' + x.bank.kunci; }
        else if (baru !== lamaMaks) r.skor = bulat(r.skor / lamaMaks * baru, 2);
        r.skorMaks = baru;
      });
      simpanRingkasan(l, uj, su, rows, db.set, null); n++;
    });
    return n;
  }
  const pub = l => { const o = Object.assign({}, l); o.adaFile = !!(l.fileId && gambarMem[l.fileId]); delete o.fileId; return o; };
  function prosesLJK(ljkId, tanpaKuota, omr, ocr) {
    const ljk = db.ljk.find(l => l.id === ljkId); if (!ljk) throw gal('NOT_FOUND', 'LJK tidak ditemukan.');
    const uj = db.ujian.find(u => u.id === ljk.ujianId), set = db.set, soal = soalLengkap(uj.id);
    if (!soal.length) throw gal('DATA', 'Ujian belum memiliki soal.');
    if (!tanpaKuota) { const h = new Date().toISOString().slice(0, 10); if (db.kuota.hari !== h) db.kuota = { hari: h, n: 0 }; if (db.kuota.n >= set.kuotaHarian) throw gal('KUOTA', 'Kuota koreksi harian (' + set.kuotaHarian + ' LJK) sudah habis. Lanjutkan besok atau naikkan batas di Pengaturan Sistem.'); db.kuota.n++; }
    const bc = bacaPalsu(ljk, soal); bc.pg = {}; if (omr && omr.ok && omr.pg) Object.keys(omr.pg).forEach(n => { bc.pg[n] = { no: +n, answer: omr.pg[n].a, confidence: omr.pg[n].c }; });
    // Hybrid: PG murni OMR (tanpa AI). Isian/uraian = teks OCR dari peramban; pada demo tanpa OCR nyata, teksnya disimulasikan.
    bc.ocr = {}; Object.keys(bc.isian).concat(Object.keys(bc.uraian)).forEach(n => { const r = bc.isian[n] || bc.uraian[n]; bc.ocr[n] = ocr && ocr[n] ? { t: String(ocr[n].t || '').slice(0, 3000), alt: (ocr[n].alt || []).slice(0, 2), c: Math.max(0, Math.min(100, +ocr[n].c || 0)), ink: +ocr[n].ink || 0, mm2: +ocr[n].mm2 || 0, ok: ocr[n].ok === true, bbox: ocr[n].bbox || null } : { t: r.text, c: r.confidence, ink: 0.05, mm2: 20, ok: true, bbox: r.bbox }; });
    const rows = nilaiSemua(ljk, uj, soal, bc, set);
    db.jawaban = db.jawaban.filter(j => j.ljkId !== ljk.id); db.jawaban.push.apply(db.jawaban, rows);
    return simpanRingkasan(ljk, uj, soal.map(s => s.su), rows, set, bc.quality);
  }

  /* ---------- Akses ---------- */
  const boleh = (u, uj) => u.peran === 'admin' || uj.pemilik === u.email || (u.kelasDiampu || []).indexOf(uj.kelasId) >= 0;
  const ambilUjian = (id, u) => { const uj = db.ujian.find(x => x.id === id); if (!uj) throw gal('NOT_FOUND', 'Ujian tidak ditemukan.'); if (!boleh(u, uj)) throw gal('FORBIDDEN', 'Anda tidak memiliki akses ke ujian ini.'); return uj; };
  const aksesNilai = (d, u) => { const kelasId = String(d.kelasId || ''), mapelId = String(d.mapelId || ''); if (!kelasId || !mapelId) throw gal('VALIDASI', 'Pilih kelas dan mata pelajaran.'); if (!db.kelas.some(k => k.id === kelasId)) throw gal('NOT_FOUND', 'Kelas tidak ditemukan.'); if (!db.mapel.some(m => m.id === mapelId)) throw gal('NOT_FOUND', 'Mata pelajaran tidak ditemukan.'); if (u.peran !== 'admin' && (u.kelasDiampu || []).indexOf(kelasId) < 0) throw gal('FORBIDDEN', 'Anda tidak memiliki akses ke kelas ini.'); return { kelasId, mapelId }; };
  const simpanDb = () => { try { const c = klon(db); localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { } };
  function muat() {
    if (db) return;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db) {
      db = seed();
      db.ljk = []; db.jawaban = []; db.hasil = [];
      db.siswa.filter(s => s.kelasId === 'k1').forEach((s, i) => {
        ['u1', 'u2'].forEach(uid => {
          if (uid === 'u2' && i >= 10) return;
          const l = { id: 'l_' + uid + '_' + s.id, ujianId: uid, siswaId: s.id, nis: s.nis, fileId: '', status: 'Menunggu', kualitas: 0, kualitasLabel: '', catatan: '', skorTotal: 0, jumlahPerlu: 0, waktuUnggah: iso(new Date(Date.now() - 86400e3 * 30 + i * 9000)), waktuSelesai: '', pengunggah: 'admin@sekolah.sch.id' };
          db.ljk.push(l); prosesLJK(l.id, true);
        });
      });
      // beri satu contoh “Dibawah KKM” yang tegas & riwayat audit
      simpanDb();
    }
  }

  function stat(ujianList, ljk, hasil, kkm) {
    const st = {}; ujianList.forEach(u => { st[u.id] = { ljk: 0, selesai: 0, proses: 0, verif: 0, gagal: 0, n: 0, rata: 0, min: 0, max: 0, lulus: 0, hist: [0, 0, 0, 0, 0] }; });
    ljk.forEach(l => { const s = st[l.ujianId]; if (!s) return; s.ljk++; if (l.status === 'Menunggu' || l.status === 'Diproses') s.proses++; else if (l.status === 'Gagal') s.gagal++; else { s.selesai++; s.verif += l.jumlahPerlu || 0; } });
    const j = {}; hasil.forEach(h => { const s = st[h.ujianId]; if (!s) return; const n = h.nilaiAkhir; j[h.ujianId] = (j[h.ujianId] || 0) + n; s.n++; s.min = s.n === 1 ? n : Math.min(s.min, n); s.max = s.n === 1 ? n : Math.max(s.max, n); if (n >= kkm) s.lulus++; s.hist[n <= 50 ? 0 : n <= 65 ? 1 : n <= 75 ? 2 : n <= 85 ? 3 : 4]++; });
    Object.keys(st).forEach(id => { if (st[id].n) st[id].rata = bulat(j[id] / st[id].n, 1); }); return st;
  }
  const kuotaInfo = () => { const h = new Date().toISOString().slice(0, 10); return { terpakai: db.kuota.hari === h ? db.kuota.n : 0, batas: db.set.kuotaHarian }; };

  /* ---------- Router aksi ---------- */
  const H = {
    'auth.masuk'(d) { muat(); const admin = d.peran !== 'guru'; const u = db.pengguna.find(p => p.peran === (admin ? 'admin' : 'guru') && p.aktif); return { token: 'demo-' + Math.random().toString(36).slice(2), user: { id: u.id, email: u.email, nama: u.nama, peran: u.peran, kelasDiampu: u.kelasDiampu, mapel: u.mapel } }; },
    'auth.keluar'() { return true; },
    bootstrap(d, u) {
      const admin = u.peran === 'admin', set = db.set;
      let ujian = db.ujian.filter(x => admin || boleh(u, x)); const idu = {}; ujian.forEach(x => { idu[x.id] = 1; });
      const su = db.soalUjian.filter(x => idu[x.ujianId]); let bank = db.bankSoal; if (!admin) { const dp = {}; su.forEach(s => { dp[s.soalId] = 1; }); bank = bank.filter(b => b.pemilik === u.email || dp[b.id]); }
      const ljk = db.ljk.filter(l => idu[l.ujianId]), hasil = db.hasil.filter(h => idu[h.ujianId]);
      return klon({ user: u, set, kelas: db.kelas, mapel: db.mapel, siswa: db.siswa, bankSoal: bank, ujian, soalUjian: su, ljk: ljk.map(pub), stat: stat(ujian, ljk, hasil, set.kkm), pengguna: admin ? db.pengguna : [], kuota: kuotaInfo(), ai: { provider: set.aiProvider, model: set.aiModel || (set.aiProvider === 'gemini' ? 'gemini-2.5-flash' : 'claude-sonnet-5-5'), keyTail: db.aiKey.slice(-4), terhubung: !!db.aiKey }, drive: admin ? { rootFolder: '1aB2cD3eFgHiJkLmNoPqRsTuVwXyZ', uploads: '(mode demo — tidak memakai Drive)' } : null, waktuServer: iso() });
    },
    'crud.simpan'(d, u) {
      const peta = { Kelas: 'kelas', Mapel: 'mapel', Siswa: 'siswa', Pengguna: 'pengguna', BankSoal: 'bankSoal' }, key = peta[d.sheet]; if (!key) throw gal('VALIDASI', 'Sheet tidak dapat diubah.');
      const adm = { Kelas: 1, Mapel: 1, Siswa: 1, Pengguna: 1 }; if (adm[d.sheet] && u.peran !== 'admin') throw gal('FORBIDDEN', 'Anda tidak memiliki izin mengubah data ini.');
      const wajib = { Kelas: ['nama'], Mapel: ['nama'], Siswa: ['nis', 'nama', 'kelasId'], Pengguna: ['email', 'nama', 'peran'], BankSoal: ['jenis', 'teks', 'mapelId'] }[d.sheet], unik = { Siswa: 'nis', Pengguna: 'email' }[d.sheet];
      const out = [], tolak = [];
      (d.records || []).forEach((raw, idx) => {
        try {
          let r = klon(raw); wajib.forEach(k => { if (r[k] == null || String(r[k]).trim() === '') throw gal('VALIDASI', 'Kolom "' + k + '" wajib diisi.'); });
          let lama = r.id ? db[key].find(x => x.id === r.id) : null;
          if (unik) { const dup = db[key].find(x => String(x[unik]).toLowerCase() === String(r[unik]).toLowerCase() && (!lama || x.id !== lama.id)); if (dup) { if (d.upsertUnik && !lama) { lama = dup; r.id = dup.id; } else throw gal('VALIDASI', unik.toUpperCase() + ' "' + r[unik] + '" sudah terdaftar.'); } }
          if (d.sheet === 'BankSoal' && lama && u.peran !== 'admin' && lama.pemilik !== u.email) throw gal('FORBIDDEN', 'Soal milik guru lain tidak dapat diubah.');
          if (d.sheet === 'Pengguna') { r.email = r.email.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) throw gal('VALIDASI', 'Format email tidak valid: ' + r.email); r.aktif = r.aktif !== false; r.kelasDiampu = r.kelasDiampu || []; r.dibuat = lama ? lama.dibuat : iso(); r.terakhirMasuk = lama ? lama.terakhirMasuk : ''; if (lama && lama.peran === 'admin' && (r.peran !== 'admin' || !r.aktif) && !db.pengguna.some(x => x.id !== lama.id && x.peran === 'admin' && x.aktif)) throw gal('VALIDASI', 'Harus ada minimal satu Administrator aktif.'); }
          if (d.sheet === 'Siswa') r.aktif = r.aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
          if (d.sheet === 'Mapel' && !r.kode) r.kode = r.nama.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
          if (d.sheet === 'BankSoal') {
            r.teks = L.sanitizeRich(r.teks); if (!L.polos(r.teks)) throw gal('VALIDASI', 'Teks soal wajib diisi.');
            if (r.jenis === 'PG') { r.opsi = (r.opsi || []).filter(o => String(o.teks).trim()); if (r.opsi.length < 2) throw gal('VALIDASI', 'Soal pilihan ganda minimal memiliki 2 opsi.'); if (!r.opsi.some(o => o.key === r.kunci)) throw gal('VALIDASI', 'Kunci jawaban harus salah satu opsi.'); }
            else if (r.jenis === 'ISIAN') { if (!String(r.kunci || '').trim()) throw gal('VALIDASI', 'Kunci jawaban utama wajib diisi.'); r.variasi = (r.variasi || []).filter(Boolean); }
            else { r.rubrik = (r.rubrik || []).filter(a => a.aspek && a.bobot > 0); if (!r.rubrik.length) throw gal('VALIDASI', 'Soal uraian minimal memiliki 1 aspek rubrik.'); r.bobot = r.rubrik.reduce((t, a) => t + Number(a.bobot), 0); }
            r.bobot = Number(r.bobot); if (!(r.bobot > 0)) throw gal('VALIDASI', 'Bobot soal harus lebih dari 0.');
            r.pemilik = lama ? lama.pemilik : u.email; r.dibuat = lama ? lama.dibuat : iso();
            if (!r.kode) { const mp = db.mapel.find(m => m.id === r.mapelId); r.kode = 'BQ-' + (mp ? mp.kode : 'UMM') + '-' + ('000' + (db.bankSoal.length + 1)).slice(-3); }
          }
          if (!r.id) r.id = d.sheet.charAt(0).toLowerCase() + '-' + Math.random().toString(36).slice(2, 9);
          const i = db[key].findIndex(x => x.id === r.id); if (i >= 0) db[key][i] = r; else db[key].push(r); out.push(r);
        } catch (e) { if (d.records.length === 1) throw e; tolak.push({ index: idx, alasan: e.message }); }
      });
      return { records: out, ditolak: tolak };
    },
    'crud.hapus'(d, u) {
      const peta = { Kelas: 'kelas', Mapel: 'mapel', Siswa: 'siswa', Pengguna: 'pengguna', BankSoal: 'bankSoal' }, key = peta[d.sheet], ids = {}; (d.ids || []).forEach(i => { ids[i] = 1; });
      if (d.sheet !== 'BankSoal' && u.peran !== 'admin') throw gal('FORBIDDEN', 'Anda tidak memiliki izin menghapus data ini.');
      if (d.sheet === 'Siswa' && db.ljk.some(l => ids[l.siswaId])) throw gal('VALIDASI', 'Siswa yang sudah memiliki data ujian tidak dapat dihapus. Nonaktifkan saja statusnya.');
      if (d.sheet === 'Kelas') { if (db.siswa.some(s => ids[s.kelasId])) throw gal('VALIDASI', 'Kelas masih memiliki siswa. Pindahkan atau hapus siswanya dulu.'); if (db.ujian.some(x => ids[x.kelasId])) throw gal('VALIDASI', 'Kelas masih dipakai oleh ujian.'); }
      if (d.sheet === 'Mapel' && (db.bankSoal.some(b => ids[b.mapelId]) || db.ujian.some(x => ids[x.mapelId]))) throw gal('VALIDASI', 'Mata pelajaran masih dipakai oleh soal atau ujian.');
      if (d.sheet === 'Pengguna' && ids[u.id]) throw gal('VALIDASI', 'Anda tidak dapat menghapus akun sendiri.');
      if (d.sheet === 'BankSoal') { if (db.soalUjian.some(s => ids[s.soalId])) throw gal('VALIDASI', 'Soal masih dipakai pada ujian. Keluarkan dari ujian terlebih dahulu.'); if (u.peran !== 'admin' && db.bankSoal.some(b => ids[b.id] && b.pemilik !== u.email)) throw gal('FORBIDDEN', 'Soal milik guru lain tidak dapat dihapus.'); }
      const n = db[key].length; db[key] = db[key].filter(x => !ids[x.id]); return { dihapus: n - db[key].length };
    },
    'ujian.simpan'(d, u) {
      const x = d.ujian || {}, ds = d.soal || [];
      if (!String(x.nama || '').trim()) throw gal('VALIDASI', 'Nama ujian wajib diisi.'); if (!x.kelasId || !x.mapelId) throw gal('VALIDASI', 'Kelas dan mata pelajaran wajib dipilih.');
      if (Math.round((+x.bobotPG || 0) + (+x.bobotIsian || 0) + (+x.bobotUraian || 0)) !== 100) throw gal('VALIDASI', 'Total pembobotan harus tepat 100%.');
      const lama = x.id ? db.ujian.find(e => e.id === x.id) : null; if (lama && !boleh(u, lama)) throw gal('FORBIDDEN', 'Anda tidak memiliki akses ke ujian ini.');
      const ada = lama ? db.ljk.some(l => l.ujianId === lama.id) : false;
      const kl = db.kelas.find(k => k.id === x.kelasId), mp = db.mapel.find(m => m.id === x.mapelId);
      const modeKunci = Array.isArray(d.kunci);
      if (modeKunci) { if (!d.kunci.length) throw gal('VALIDASI', 'Isi minimal satu kunci jawaban.'); if (d.kunci.length > 200) throw gal('VALIDASI', 'Maksimal 200 soal per ujian.'); }
      if (ada && !modeKunci) { const ls = db.soalUjian.filter(s => s.ujianId === lama.id); if (!(ls.length === ds.length && ls.every((s, i) => s.soalId === ds[i].soalId))) throw gal('VALIDASI', 'Daftar soal tidak dapat diubah karena LJK sudah dipindai. Hapus data LJK ujian ini terlebih dahulu.'); }
      if (ada && modeKunci) { const ls = db.soalUjian.filter(s => s.ujianId === lama.id).sort((a, b) => a.nomor - b.nomor); const jn = ls.map(s => (db.bankSoal.find(b => b.id === s.soalId) || {}).jenis); if (!(ls.length === d.kunci.length && jn.every((j, i) => j === d.kunci[i].jenis))) throw gal('VALIDASI', 'Jumlah/jenis soal tidak dapat diubah karena LJK sudah dipindai. Kunci dan skor masih boleh dikoreksi.'); }
      const rec = { id: lama ? lama.id : 'UJ-' + Math.random().toString(36).slice(2, 9), kode: lama ? lama.kode : '', nama: x.nama.trim(), jenis: x.jenis || 'PH', kelasId: x.kelasId, mapelId: x.mapelId, tanggal: x.tanggal || '', durasi: +x.durasi || 90, instruksi: String(x.instruksi || '').trim(), bobotPG: +x.bobotPG, bobotIsian: +x.bobotIsian, bobotUraian: +x.bobotUraian, dicetak: lama ? lama.dicetak : false, pemilik: lama ? lama.pemilik : u.email, dibuat: lama ? lama.dibuat : iso() };
      if (!rec.kode) { const aw = 'UJ-' + (rec.tanggal || iso()).slice(0, 4) + '-' + (kl.tingkat || 'X') + '-' + mp.kode; rec.kode = aw + ('0' + (db.ujian.filter(e => e.kode.indexOf(aw) === 0).length + 1)).slice(-2); }
      let baris, bankBaru = [], hapusBank = [], nilaiUlang = 0;
      if (modeKunci) {
        const h = siapkanKunci(db.bankSoal, rec, kl, u.email, d.kunci, d.opsiJumlah); bankBaru = h.bank; hapusBank = h.hapus;
        baris = h.soal.map(x => ({ id: 'su_' + Math.random().toString(36).slice(2, 9), ujianId: rec.id, nomor: x.nomor, soalId: x.soalId, bobot: x.bobot }));
        bankBaru.forEach(b => { const j = db.bankSoal.findIndex(q => q.id === b.id); if (j >= 0) db.bankSoal[j] = b; else db.bankSoal.push(b); });
      } else {
        baris = ds.map((s, i) => { const b = db.bankSoal.find(q => q.id === s.soalId); if (!b) throw gal('VALIDASI', 'Soal nomor ' + (i + 1) + ' tidak ditemukan di bank soal.'); return { id: 'su_' + Math.random().toString(36).slice(2, 9), ujianId: rec.id, nomor: i + 1, soalId: s.soalId, bobot: +s.bobot > 0 ? +s.bobot : b.bobot }; });
      }
      const i = db.ujian.findIndex(e => e.id === rec.id); if (i >= 0) db.ujian[i] = rec; else db.ujian.push(rec);
      if (!ada) { db.soalUjian = db.soalUjian.filter(s => s.ujianId !== rec.id).concat(baris); }
      else if (modeKunci) { db.soalUjian.filter(s => s.ujianId === rec.id).forEach(s => { const b = baris.find(r => r.nomor === s.nomor); if (b) { s.bobot = b.bobot; s.soalId = b.soalId; } }); nilaiUlang = nilaiUlangDemo(rec); }
      if (hapusBank.length) db.bankSoal = db.bankSoal.filter(b => hapusBank.indexOf(b.id) < 0);
      return klon({ ujian: rec, soalUjian: ada ? db.soalUjian.filter(s => s.ujianId === rec.id) : baris, bankSoal: bankBaru, nilaiUlang });
    },
    'ujian.dicetak'(d, u) { const uj = ambilUjian(d.id, u); if (!db.soalUjian.some(s => s.ujianId === uj.id)) throw gal('VALIDASI', 'Ujian belum memiliki soal.'); uj.dicetak = true; return { id: uj.id, dicetak: true }; },
    'ujian.hapus'(d, u) {
      const uj = ambilUjian(d.id, u); if (u.peran !== 'admin' && uj.pemilik !== u.email) throw gal('FORBIDDEN', 'Hanya pemilik ujian atau Administrator yang dapat menghapus.');
      ['jawaban', 'hasil', 'riwayat', 'ljk', 'soalUjian'].forEach(k => { db[k] = db[k].filter(r => r.ujianId !== uj.id); }); db.ujian = db.ujian.filter(e => e.id !== uj.id); return { dihapus: uj.id };
    },
    'jawaban.ujian'(d, u) { const uj = ambilUjian(d.ujianId, u); return klon({ jawaban: db.jawaban.filter(j => j.ujianId === uj.id), hasil: db.hasil.filter(h => h.ujianId === uj.id), riwayat: db.riwayat.filter(r => r.ujianId === uj.id), ljk: db.ljk.filter(l => l.ujianId === uj.id).map(pub) }); },
    'ljk.unggah'(d, u) {
      const uj = ambilUjian(d.ujianId, u), s = db.siswa.find(x => x.id === d.siswaId); if (!s) throw gal('VALIDASI', 'Siswa tidak ditemukan.'); if (!uj.dicetak) throw gal('VALIDASI', 'LJK ujian ini belum dicetak. Tandai dicetak lebih dulu di menu Cetak LJK.'); if (!d.base64) throw gal('VALIDASI', 'Foto LJK tidak ditemukan.');
      const fid = 'img_' + Math.random().toString(36).slice(2, 9); gambarMem[fid] = 'data:' + (d.mime || 'image/jpeg') + ';base64,' + d.base64;
      const ada = db.ljk.find(l => l.ujianId === uj.id && l.siswaId === s.id);
      if (ada) { db.jawaban = db.jawaban.filter(j => j.ljkId !== ada.id); db.hasil = db.hasil.filter(h => !(h.ujianId === uj.id && h.siswaId === s.id)); }
      const rec = { id: ada ? ada.id : 'l_' + Math.random().toString(36).slice(2, 9), ujianId: uj.id, siswaId: s.id, nis: s.nis, fileId: fid, status: 'Menunggu', kualitas: Math.round(d.kualitas || 0), kualitasLabel: d.kualitasLabel || '', catatan: '', skorTotal: 0, jumlahPerlu: 0, waktuUnggah: iso(), waktuSelesai: '', pengunggah: u.email };
      const i = db.ljk.findIndex(l => l.id === rec.id); if (i >= 0) db.ljk[i] = rec; else db.ljk.push(rec); return pub(rec);
    },
    'ljk.proses'(d, u) {
      const l = db.ljk.find(x => x.id === d.ljkId); if (!l) throw gal('NOT_FOUND', 'LJK tidak ditemukan.'); ambilUjian(l.ujianId, u);
      const sebelum = l.status; try { if (sebelum === 'Selesai' || sebelum === 'Perlu Verifikasi') db.jawaban = db.jawaban.filter(j => j.ljkId !== l.id); const r = prosesLJK(l.id, false, d.omr, d.ocr); return klon(r); } catch (e) { const i = db.ljk.findIndex(x => x.id === l.id); db.ljk[i].status = 'Gagal'; db.ljk[i].catatan = e.message; throw e; }
    },
    'ljk.hapus'(d, u) { const l = db.ljk.find(x => x.id === d.ljkId); if (!l) throw gal('NOT_FOUND', 'LJK tidak ditemukan.'); ambilUjian(l.ujianId, u); db.jawaban = db.jawaban.filter(j => j.ljkId !== l.id); db.hasil = db.hasil.filter(h => !(h.ujianId === l.ujianId && h.siswaId === l.siswaId)); db.ljk = db.ljk.filter(x => x.id !== l.id); return { dihapus: l.id }; },
    'verifikasi.putus'(d, u) {
      const jw = db.jawaban.find(j => j.id === d.jawabanId); if (!jw) throw gal('NOT_FOUND', 'Jawaban tidak ditemukan.'); const uj = ambilUjian(jw.ujianId, u);
      const kep = ['terima', 'ubah', 'tolak'].indexOf(d.keputusan) >= 0 ? d.keputusan : 'ubah'; let skor = kep === 'terima' ? jw.skor : kep === 'tolak' ? 0 : Math.min(jw.skorMaks, Math.max(0, +d.skor || 0)); skor = bulat(skor, 2);
      const baru = Object.assign({}, jw, { skor, status: kep === 'terima' ? 'Terverifikasi' : 'Diubah Guru', catatanGuru: String(d.catatan || '').slice(0, 300) });
      if (Array.isArray(d.aspek) && kep === 'ubah') baru.aspek = d.aspek; if (kep === 'tolak') baru.aspek = (jw.aspek || []).map(a => Object.assign({}, a, { skor: 0 })); if (typeof d.jawabanTerbaca === 'string' && kep !== 'terima') baru.jawabanTerbaca = d.jawabanTerbaca;
      db.jawaban[db.jawaban.findIndex(j => j.id === jw.id)] = baru; db.riwayat.push({ id: 'rw_' + Math.random().toString(36).slice(2, 8), waktu: iso(), ujianId: jw.ujianId, siswaId: jw.siswaId, jawabanId: jw.id, nomor: jw.nomor, oleh: u.nama, skorLama: jw.skor, skorBaru: skor, keputusan: kep, alasan: baru.catatanGuru });
      const rows = db.jawaban.filter(j => j.ljkId === jw.ljkId), ljk = db.ljk.find(l => l.id === jw.ljkId), r = simpanRingkasan(ljk, uj, db.soalUjian.filter(s => s.ujianId === uj.id), rows, db.set, null);
      return klon({ jawaban: baru, ljk: r.ljk, hasil: r.hasil });
    },
    'gambar.unggah'(d) { const id = 'lamp_' + Math.random().toString(36).slice(2, 9); gambarMem[id] = 'data:' + (d.mime || 'image/jpeg') + ';base64,' + d.base64; return { fileId: id }; },
    'gambar.ambil'(d, u) {
      let id = d.fileId; if (d.ljkId) { const l = db.ljk.find(x => x.id === d.ljkId); if (!l) throw gal('NOT_FOUND', 'LJK tidak ditemukan.'); ambilUjian(l.ujianId, u); id = l.fileId; }
      if (!id || !gambarMem[id]) throw gal('NOT_FOUND', 'Berkas gambar tidak ada (pada mode demo, gambar hanya tersimpan selama tab ini terbuka).'); return { dataUrl: gambarMem[id] };
    },
    /* ---- Pengolahan nilai (meniru Pengolahan.gs) ---- */
    'nilai.muat'(d, u) {
      const k = aksesNilai(d, u); db.komponen = db.komponen || []; db.nilaiManual = db.nilaiManual || [];
      const komponen = db.komponen.filter(x => x.kelasId === k.kelasId && x.mapelId === k.mapelId).sort((a, b) => a.urut - b.urut), idK = {}, idU = {};
      komponen.forEach(x => { idK[x.id] = 1; if (x.sumber === 'LJK' && x.ujianId) idU[x.ujianId] = 1; });
      return klon({ komponen, manual: db.nilaiManual.filter(m => idK[m.komponenId]), hasil: db.hasil.filter(h => idU[h.ujianId]).map(h => ({ ujianId: h.ujianId, siswaId: h.siswaId, nilaiAkhir: h.nilaiAkhir, status: h.status })), ljk: db.ljk.filter(l => idU[l.ujianId]).map(l => ({ ujianId: l.ujianId, siswaId: l.siswaId, status: l.status })), ujianTersedia: db.ujian.filter(x => x.kelasId === k.kelasId && x.mapelId === k.mapelId).map(x => ({ id: x.id, nama: x.nama, kode: x.kode, tanggal: x.tanggal, jenis: x.jenis })) });
    },
    'nilai.komponen.simpan'(d, u) {
      const k = aksesNilai(d, u); db.komponen = db.komponen || []; const sumber = String(d.sumber || 'MANUAL');
      if (['LJK', 'MANUAL', 'AKHIR'].indexOf(sumber) < 0) throw gal('VALIDASI', 'Sumber nilai tidak dikenal.');
      const nama = String(d.nama || '').trim().slice(0, 60); if (sumber !== 'AKHIR' && !nama) throw gal('VALIDASI', 'Nama komponen wajib diisi.');
      let ujianId = ''; if (sumber === 'LJK') { const uj = db.ujian.find(x => x.id === d.ujianId); if (!uj) throw gal('VALIDASI', 'Pilih ujian LJK yang akan ditautkan.'); if (uj.kelasId !== k.kelasId) throw gal('VALIDASI', 'Ujian tersebut bukan untuk kelas ini.'); if (uj.mapelId !== k.mapelId) throw gal('VALIDASI', 'Ujian tersebut bukan untuk mata pelajaran ini.'); ujianId = uj.id; }
      const semua = db.komponen.filter(x => x.kelasId === k.kelasId && x.mapelId === k.mapelId); let rec;
      if (sumber === 'AKHIR') { rec = semua.find(x => x.sumber === 'AKHIR'); if (!rec) { rec = { id: 'akhir-' + k.kelasId + '-' + k.mapelId, urut: 999, dibuat: iso() }; db.komponen.push(rec); } rec.nama = 'Nilai Akhir'; rec.bobot = 0; }
      else {
        if (sumber === 'LJK' && semua.some(x => x.sumber === 'LJK' && x.ujianId === ujianId && x.id !== d.id)) throw gal('VALIDASI', 'Ujian ini sudah menjadi komponen nilai.');
        rec = d.id ? semua.find(x => x.id === d.id) : null; if (d.id && !rec) throw gal('NOT_FOUND', 'Komponen tidak ditemukan.');
        if (!rec) { let mx = 0; semua.forEach(x => { if (x.sumber !== 'AKHIR' && x.urut > mx) mx = x.urut; }); rec = { id: 'kn_' + Math.random().toString(36).slice(2, 9), urut: mx + 1, dibuat: iso() }; db.komponen.push(rec); }
        if (rec.sumber && rec.sumber !== sumber) throw gal('VALIDASI', 'Sumber komponen tidak dapat diubah. Hapus lalu buat baru.');
        rec.nama = nama; rec.bobot = Math.min(1000, Math.max(0, +d.bobot || 0));
      }
      const MET = ['none', 'linear', 'akar', 'kkm', 'tambah'], cl = v => Math.min(100, Math.max(0, +v || 0));
      Object.assign(rec, { kelasId: k.kelasId, mapelId: k.mapelId, sumber, ujianId, katrolMetode: MET.indexOf(d.katrolMetode) >= 0 ? d.katrolMetode : 'none', katrolA: cl(d.katrolA), katrolB: cl(d.katrolB), pemilik: rec.pemilik || u.email });
      return klon(rec);
    },
    'nilai.komponen.hapus'(d, u) {
      db.komponen = db.komponen || []; db.nilaiManual = db.nilaiManual || []; const rec = db.komponen.find(x => x.id === d.id); if (!rec) throw gal('NOT_FOUND', 'Komponen tidak ditemukan.');
      if (u.peran !== 'admin' && (u.kelasDiampu || []).indexOf(rec.kelasId) < 0 && rec.pemilik !== u.email) throw gal('FORBIDDEN', 'Anda tidak memiliki akses ke komponen ini.');
      const n = db.nilaiManual.filter(m => m.komponenId === rec.id).length; db.nilaiManual = db.nilaiManual.filter(m => m.komponenId !== rec.id); db.komponen = db.komponen.filter(x => x.id !== rec.id); return { dihapus: rec.id, nilaiDihapus: n };
    },
    'nilai.simpan'(d, u) {
      db.komponen = db.komponen || []; db.nilaiManual = db.nilaiManual || []; const kom = db.komponen.find(x => x.id === d.komponenId); if (!kom || kom.sumber === 'AKHIR') throw gal('NOT_FOUND', 'Komponen tidak ditemukan.');
      if (u.peran !== 'admin' && (u.kelasDiampu || []).indexOf(kom.kelasId) < 0 && kom.pemilik !== u.email) throw gal('FORBIDDEN', 'Anda tidak memiliki akses ke komponen ini.');
      const rows = (d.rows || []).slice(0, 600); if (!rows.length) throw gal('VALIDASI', 'Tidak ada nilai untuk disimpan.'); let simp = 0, hps = 0;
      rows.forEach(r => {
        const s = db.siswa.find(x => x.id === r.siswaId); if (!s || s.kelasId !== kom.kelasId) return; const id = kom.id + '|' + r.siswaId, i = db.nilaiManual.findIndex(m => m.id === id);
        if (r.nilai === '' || r.nilai == null) { if (i >= 0) { db.nilaiManual.splice(i, 1); hps++; } return; }
        const n = Number(String(r.nilai).replace(',', '.')); if (isNaN(n) || n < 0 || n > 100) throw gal('VALIDASI', 'Nilai harus berupa angka 0–100.');
        const rec = { id, komponenId: kom.id, siswaId: r.siswaId, nilai: bulat(n, 2), catatan: String(r.catatan || '').slice(0, 120), diubah: iso(), oleh: u.nama || u.email }; if (i >= 0) db.nilaiManual[i] = rec; else db.nilaiManual.push(rec); simp++;
      });
      return { disimpan: simp, dihapus: hps };
    },
    'pengaturan.simpan'(d) {
      const v = Object.assign({}, d.values || {}); if ('bobotPG' in v || 'bobotIsian' in v || 'bobotUraian' in v) { if (Math.round(+v.bobotPG + +v.bobotIsian + +v.bobotUraian) !== 100) throw gal('VALIDASI', 'Total bobot default harus 100%.'); }
      db.set = Object.assign({}, db.set, v); return klon(db.set);
    },
    'pengaturan.rahasia'(d) { if (d.aiApiKey) db.aiKey = String(d.aiApiKey).trim(); return { keyTail: db.aiKey.slice(-4), terhubung: !!db.aiKey }; },
    'ai.uji'() { if (!db.aiKey) throw gal('AI', 'API key AI belum diisi. Isi di menu Pengaturan Sistem.'); return { ok: true, ms: 420, provider: db.set.aiProvider, model: db.set.aiModel || 'claude-sonnet-5-5' }; }
  };
  L.demo = {
    call(action, d, u) {
      muat(); const h = H[action]; if (!h) throw gal('NOT_FOUND', 'Aksi tidak dikenal: ' + action);
      if (action !== 'auth.masuk' && action !== 'auth.keluar') { if (!u) throw gal('AUTH', 'Sesi berakhir. Silakan masuk kembali.'); const p = db.pengguna.find(x => x.id === u.id); if (!p || !p.aktif) throw gal('AUTH', 'Sesi berakhir.'); u = { id: p.id, email: p.email, nama: p.nama, peran: p.peran, kelasDiampu: p.kelasDiampu || [], mapel: p.mapel }; }
      const hasil = h(klon(d || {}), u); if (action !== 'bootstrap' && action !== 'jawaban.ujian' && action !== 'gambar.ambil' && action !== 'nilai.muat') simpanDb(); return hasil;
    },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { } db = null; }
  };
})();
