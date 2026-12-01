/* ===== laporan.js — Laporan Analisis Butir Soal (format cetak/unduh A4) =====
   Menyusun statistik (A–H + matriks skor), memecah halaman secara terukur
   (tabel panjang berlanjut dengan header berulang), dan membuat buku Excel
   dengan bagian yang sama. Dipakai oleh menu Analisis & Hasil. */
(function () {
  'use strict';
  const L = window.L, esc = L.esc, R = (L.laporan = {});
  const rata = a => a.length ? a.reduce((t, x) => t + x, 0) / a.length : 0;
  const varP = a => { const m = rata(a); return a.length ? a.reduce((t, x) => t + (x - m) * (x - m), 0) / a.length : 0; };
  /** Angka dibulatkan `d` desimal tanpa nol di belakang (53.3, 54.17, 0). */
  const fx = (x, d) => (x == null || !isFinite(x)) ? '-' : String(Math.round(x * Math.pow(10, d)) / Math.pow(10, d));
  const JENIS = ['PG', 'ISIAN', 'URAIAN'], NAMAJ = { PG: 'PG', ISIAN: 'ISIAN', URAIAN: 'URAIAN' }, LABELJ = { PG: 'PG', ISIAN: 'Isian', URAIAN: 'Uraian' };

  /* ---------- Kategori ---------- */
  const katP = p => p < .2 ? 'Sangat Sukar' : p < .4 ? 'Sukar' : p < .6 ? 'Sedang' : p < .8 ? 'Mudah' : 'Sangat Mudah';
  const katD = d => d == null ? '-' : d >= .4 ? 'Sangat Baik' : d >= .3 ? 'Baik' : d >= .2 ? 'Cukup' : 'Jelek / Dibuang';
  const katAlfa = a => a == null ? '-' : a >= .8 ? 'Sangat Tinggi' : a >= .6 ? 'Tinggi' : a >= .4 ? 'Sedang' : a >= .2 ? 'Rendah' : 'Sangat Rendah';
  /** r tabel (taraf 5%, dua sisi) menurut db = N − 2, dari nilai kritis t (hampiran Cornish-Fisher; tabel kecil untuk db < 5). */
  const SMALL = { 1: .997, 2: .950, 3: .878, 4: .811 };
  const tabelR = n => {
    const db = Math.max(1, n - 2); if (db < 5) return SMALL[db];
    const z = 1.959964, z3 = z * z * z, z5 = z3 * z * z, z7 = z5 * z * z;
    const t = z + (z3 + z) / (4 * db) + (5 * z5 + 16 * z3 + 3 * z) / (96 * db * db) + (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * db * db * db);
    return t / Math.sqrt(db + t * t);
  };

  /* ---------- Model data ---------- */
  R.hitung = function (uj, set, D) {
    const hasil = D.hasil || [], n = hasil.length, kkm = +set.kkm || 0;
    const sus = L.d.soalUjian(uj.id).map(su => ({ su, b: L.d.bank(su.soalId) })).filter(x => x.b);
    const urut = (a, b) => JENIS.indexOf(a.b.jenis) - JENIS.indexOf(b.b.jenis) || a.su.nomor - b.su.nomor;
    sus.sort(urut);
    const sk = {}, jbm = {}; D.jawaban.forEach(j => { (sk[j.soalId] = sk[j.soalId] || {})[j.siswaId] = +j.skor || 0; if (j.skorMaks) jbm[j.soalId] = +j.skorMaks; });
    const cnt = { PG: 0, ISIAN: 0, URAIAN: 0 };
    const butir = sus.map((x, i) => { cnt[x.b.jenis]++; const maks = +x.su.bobot || jbm[x.b.id] || 1; return { urut: i + 1, noJ: cnt[x.b.jenis], b: x.b, jenis: x.b.jenis, maks, m: sk[x.b.id] || {} }; });
    const siswa = hasil.map(h => {
      const s = L.d.siswa(h.siswaId) || {}, skor = butir.map(x => x.m[h.siswaId] || 0), total = skor.reduce((t, v) => t + v, 0), pct = {};
      JENIS.forEach(t => { let a = 0, m = 0; butir.forEach((x, i) => { if (x.jenis === t) { a += skor[i]; m += x.maks; } }); pct[t] = m > 0 ? a / m * 100 : null; });
      return { id: h.siswaId, nis: s.nis || '', nama: s.nama || '', h, nilai: +h.nilaiAkhir || 0, skor, total, pct };
    });
    const nilai = siswa.map(s => s.nilai), mean = rata(nilai), tuntas = nilai.filter(v => v >= kkm).length;
    const totals = siswa.map(s => s.total), mt = rata(totals), st = Math.sqrt(varP(totals));
    const k = butir.length, sumVar = butir.reduce((t, x) => t + varP(siswa.map(s => s.skor[x.urut - 1])), 0), vt = varP(totals);
    const alfa = (k >= 2 && n >= 3 && vt > 0) ? k / (k - 1) * (1 - sumVar / vt) : null;
    const g = Math.max(1, Math.round(n * 0.27)), srt = siswa.slice().sort((a, b) => b.nilai - a.nilai || String(a.nama).localeCompare(b.nama)), atas = srt.slice(0, g), bawah = srt.slice(-g);
    const rt = tabelR(n);
    butir.forEach((x, i) => {
      const v = siswa.map(s => s.skor[i]);
      x.p = x.maks ? rata(v) / x.maks : 0;
      x.ra = rata(atas.map(s => s.skor[i])); x.rb = rata(bawah.map(s => s.skor[i]));
      x.d = n >= 4 && x.maks ? (x.ra - x.rb) / x.maks : null;
      let r = 0;
      if (st > 0 && n > 1) {
        if (x.jenis === 'PG') {
          const benar = siswa.filter((s, j) => v[j] >= x.maks), p = benar.length / n, q = 1 - p;
          if (p > 0 && q > 0) r = (rata(benar.map(s => s.total)) - mt) / st * Math.sqrt(p / q);
        } else {
          const mx = rata(v), sx = Math.sqrt(varP(v));
          if (sx > 0) r = rata(v.map((a, j) => (a - mx) * (totals[j] - mt))) / (sx * st);
        }
      }
      x.r = r; x.rTab = rt; x.valid = r >= rt;
      if (x.jenis === 'PG') {
        const ops = (x.b.opsi || []).map(o => o.key); const daftar = ops.length ? ops : 'ABCD'.split('');
        const c = { A: 0, B: 0, C: 0, D: 0, E: 0 };
        D.jawaban.filter(j => j.soalId === x.b.id).forEach(j => { const kk = String(j.jawabanTerbaca || '').toUpperCase(); if (c[kk] != null) c[kk]++; });
        x.opt = c; x.daftar = daftar;
        x.status = daftar.filter(o => o !== x.b.kunci).map(o => o + ': ' + (c[o] === 0 ? 'Tdk Dipilih' : c[o] >= 0.05 * n ? 'Baik' : 'Kurang')).join(' | ');
      }
    });
    const jml = { PG: cnt.PG, ISIAN: cnt.ISIAN, URAIAN: cnt.URAIAN };
    const ada = JENIS.filter(t => jml[t] > 0);
    const bobot = { PG: uj.bobotPG, ISIAN: uj.bobotIsian, URAIAN: uj.bobotUraian };
    return {
      uj, set, kkm, n, butir, siswa, mean, tuntas, klasikal: n ? tuntas / n * 100 : 0, alfa, katAlfa: katAlfa(alfa),
      sekolah: set.namaSekolah || '', kelas: L.d.namaKelas(uj.kelasId), mapel: L.d.namaMapel(uj.mapelId), semester: set.semester || '', ta: set.tahunAjaran || '',
      tanggal: uj.tanggal ? L.tgl(uj.tanggal) : '-', materi: uj.nama || '',
      jumlahSoal: ada.map(t => LABELJ[t] + ': ' + jml[t]).join(', '), bobotTxt: ada.map(t => LABELJ[t] + ': ' + (+bobot[t] || 0) + '%').join(', '),
      remedial: siswa.filter(s => s.nilai < kkm).sort((a, b) => String(a.nama).localeCompare(b.nama)), pengayaan: siswa.filter(s => s.nilai >= kkm).sort((a, b) => String(a.nama).localeCompare(b.nama)),
      alfaTeks: alfa == null ? '-' : alfa.toFixed(3), katP, katD
    };
  };
  const urutNama = m => m.siswa.slice().sort((a, b) => String(a.nama).localeCompare(b.nama));

  /* ---------- HTML ---------- */
  const td = (v, c) => '<td' + (c ? ' class="' + c + '"' : '') + '>' + v + '</td>';
  const th = (v, extra) => '<th' + (extra ? ' ' + extra : '') + '>' + v + '</th>';
  const meta = (m, judul) => {
    const baris = [['Mata Pelajaran', m.mapel], ['Kelas', m.kelas], ['Semester', m.semester], ['Tahun Ajaran', m.ta], ['Tanggal Ujian', m.tanggal], ['Materi Ujian', m.materi], ['KKM', m.kkm], ['Jumlah Soal', m.jumlahSoal], ['Bobot', m.bobotTxt], ['Jumlah Siswa', m.n]];
    return '<div class="lt-kop"><div class="s">' + esc(String(m.sekolah).toUpperCase()) + '</div><div class="t">' + judul + '</div></div><table class="lt-meta">' + baris.map(b => '<tr><td class="k">' + b[0] + '</td><td>: ' + esc(b[1]) + '</td></tr>').join('') + '</table>';
  };
  const judulBagian = t => '<div class="lt-h">' + t + '</div>';
  const kolom = w => '<colgroup>' + w.map(x => '<col style="width:' + x + '%">').join('') + '</colgroup>';
  const tabel = (judul, cls, w, head, rows, ket) => ({ judul: judulBagian(judul) + (ket ? '<div class="lt-ket">' + ket + '</div>' : ''), cls: cls || '', w, head, rows });

  R.blokAnalisis = function (m) {
    const B = [];
    B.push({ h: meta(m, 'LAPORAN ANALISIS BUTIR SOAL') });
    B.push({ h: judulBagian('A. RINGKASAN STATISTIK') + '<ul class="lt-ul"><li>Rata-rata Nilai : ' + fx(m.mean, 2) + '</li><li>Ketuntasan Klasikal : ' + fx(m.klasikal, 0) + '%</li><li>Reliabilitas (Cronbach Alpha) : ' + m.alfaTeks + '</li><li>Kategori Reliabilitas : ' + m.katAlfa + '</li></ul>' });
    B.push(tabel('B. DAFTAR NILAI AKHIR SISWA', '', [5, 13, 32, 8, 8, 8, 9, 17],
      '<tr>' + ['No', 'NIPD', 'Nama Siswa', 'PG', 'Isian', 'Uraian', 'Nilai', 'Kategori'].map(h => th(h)).join('') + '</tr>',
      urutNama(m).map((s, i) => '<tr>' + td(i + 1, 'c') + td(esc(s.nis), 'c') + td(esc(s.nama)) + td(fx(s.pct.PG, 1), 'c') + td(fx(s.pct.ISIAN, 1), 'c') + td(fx(s.pct.URAIAN, 1), 'c') + td(fx(s.nilai, 2), 'c b') + td(s.nilai < m.kkm ? 'REMEDIAL' : 'PENGAYAAN', 'c b ' + (s.nilai < m.kkm ? 'mrh' : 'hjo')) + '</tr>')));
    B.push(tabel('C. TINGKAT KESUKARAN (P)', '', [14, 22, 24, 40], '<tr>' + ['No Soal', 'Tipe', 'Indeks P', 'Kategori'].map(h => th(h)).join('') + '</tr>',
      m.butir.map(x => '<tr>' + td(x.noJ, 'c') + td(NAMAJ[x.jenis], 'c') + td(fx(x.p, 3), 'c') + td(katP(x.p), 'c') + '</tr>')));
    B.push(tabel('D. DAYA PEMBEDA (D)', '', [11, 15, 17, 17, 16, 24], '<tr>' + ['No Soal', 'Tipe', 'Rata Atas', 'Rata Bawah', 'Indeks D', 'Kategori'].map(h => th(h)).join('') + '</tr>',
      m.butir.map(x => '<tr>' + td(x.noJ, 'c') + td(NAMAJ[x.jenis], 'c') + td(x.jenis === 'PG' ? '-' : fx(x.ra, 1), 'c') + td(x.jenis === 'PG' ? '-' : fx(x.rb, 1), 'c') + td(x.d == null ? '-' : fx(x.d, 3), 'c') + td(katD(x.d), 'c') + '</tr>')));
    B.push(tabel('E. VALIDITAS BUTIR', '', [12, 14, 22, 18, 14, 20], '<tr>' + ['No Soal', 'Tipe', 'Formula', 'r Hitung', 'r Tabel', 'Keputusan'].map(h => th(h)).join('') + '</tr>',
      m.butir.map(x => '<tr>' + td(x.noJ, 'c') + td(NAMAJ[x.jenis], 'c') + td(x.jenis === 'PG' ? 'Point Biserial' : 'Pearson', 'c') + td(fx(x.r, 3), 'c') + td(fx(x.rTab, 2), 'c') + td(x.valid ? 'VALID' : 'TIDAK VALID', 'c b ' + (x.valid ? 'hjo' : 'mrh')) + '</tr>')));
    const pg = m.butir.filter(x => x.jenis === 'PG');
    if (pg.length) B.push(tabel('F. EFEKTIVITAS DISTRAKTOR (PG)', '', [6, 7, 6, 6, 6, 6, 6, 57], '<tr>' + ['No', 'Kunci', 'A', 'B', 'C', 'D', 'E', 'Status'].map(h => th(h)).join('') + '</tr>',
      pg.map(x => '<tr>' + td(x.noJ, 'c') + td(esc(x.b.kunci || '-'), 'c b') + ['A', 'B', 'C', 'D', 'E'].map(o => td(x.opt[o], 'c')).join('') + td(esc(x.status), 'sm') + '</tr>'), 'Status pengecoh: <b>Baik</b> bila dipilih ≥ 5% peserta, <b>Kurang</b> bila dipilih &lt; 5%, <b>Tdk Dipilih</b> bila tidak ada yang memilih.'));
    B.push(tabel('G. PROGRAM REMEDIAL (Nilai &lt; KKM ' + m.kkm + ')', 'mrhh', [7, 16, 47, 14, 16], '<tr>' + ['No', 'NIPD', 'Nama Siswa', 'Nilai Akhir', 'Keterangan'].map(h => th(h)).join('') + '</tr>',
      m.remedial.length ? m.remedial.map((s, i) => '<tr>' + td(i + 1, 'c') + td(esc(s.nis), 'c') + td(esc(s.nama)) + td(fx(s.nilai, 2), 'c') + td('Perlu Remedial', 'c') + '</tr>') : ['<tr><td colspan="5" class="c">Tidak ada siswa yang perlu remedial.</td></tr>']));
    B.push(tabel('H. PROGRAM PENGAYAAN (Nilai &gt;= KKM ' + m.kkm + ')', 'hjoh', [7, 16, 47, 14, 16], '<tr>' + ['No', 'NIPD', 'Nama Siswa', 'Nilai Akhir', 'Keterangan'].map(h => th(h)).join('') + '</tr>',
      m.pengayaan.length ? m.pengayaan.map((s, i) => '<tr>' + td(i + 1, 'c') + td(esc(s.nis), 'c') + td(esc(s.nama)) + td(fx(s.nilai, 2), 'c') + td('Tuntas / Pengayaan', 'c') + '</tr>') : ['<tr><td colspan="5" class="c">Belum ada siswa yang mencapai KKM.</td></tr>']));
    // Halaman matriks skor
    const info = '<div class="lt-kop2">ANALISIS HASIL PENILAIAN</div><table class="lt-info"><tr><td class="k">Satuan Pendidikan</td><td>: ' + esc(m.sekolah) + '</td><td class="k">KKM</td><td>: ' + m.kkm + '</td></tr><tr><td class="k">Mata Pelajaran</td><td>: ' + esc(m.mapel) + '</td><td class="k">Ketuntasan klasikal</td><td>: ' + fx(m.klasikal, 0) + '%</td></tr><tr><td class="k">Materi Pokok</td><td>: ' + esc(m.materi) + '</td><td class="k">Banyak Siswa</td><td>: ' + m.n + '</td></tr><tr><td class="k">Kelas/Semester-Tahun Pelajaran</td><td>: ' + esc(m.kelas) + '/' + esc(m.semester) + ' - ' + esc(m.ta) + '</td><td class="k">Siswa yang ikut PH</td><td>: ' + m.n + '</td></tr><tr><td class="k">Tanggal Ujian</td><td>: ' + esc(m.tanggal) + '</td><td class="k">Pembulatan</td><td>: 2 desimal</td></tr></table>';
    const MAXK = 34, bagian = []; for (let i = 0; i < m.butir.length; i += MAXK) bagian.push(m.butir.slice(i, i + MAXK));
    bagian.forEach((bt, bi) => {
      const akhir = bi === bagian.length - 1, mm = bt.length, sisa = akhir ? 100 - 3.5 - 19.5 - 5 - 6 - 7.5 : 100 - 3.5 - 19.5, wi = sisa / mm;
      const w = [3.5, 19.5].concat(bt.map(() => wi)).concat(akhir ? [5, 6, 3.5, 4] : []);
      const head = '<tr>' + th('No', 'rowspan="2"') + th('Nama Siswa', 'rowspan="2"') + th('No. Soal / Skor Yang Diperoleh' + (bagian.length > 1 ? ' (soal ' + bt[0].urut + '–' + bt[mm - 1].urut + ')' : ''), 'colspan="' + mm + '"') + (akhir ? th('Jml Skor', 'rowspan="2"') + th('NILAI', 'rowspan="2"') + th('Ketuntasan', 'colspan="2"') : '') + '</tr><tr>' + bt.map(x => th(x.urut)).join('') + (akhir ? th('Ya') + th('Tidak') : '') + '</tr><tr class="mks">' + td('', 'c') + td('Skor maks tiap soal', 'b') + bt.map(x => td(fx(x.maks, 1), 'c')).join('') + (akhir ? td('', 'c') + td('', 'c') + td('', 'c') + td('', 'c') : '') + '</tr>';
      const rows = urutNama(m).map((s, i) => '<tr>' + td(i + 1, 'c') + td(esc(s.nama), 'nm') + bt.map(x => td(fx(s.skor[x.urut - 1], 1), 'c')).join('') + (akhir ? td(fx(s.total, 1), 'c') + td(fx(s.nilai, 2), 'c b') + td(s.nilai >= m.kkm ? 'v' : '', 'c') + td(s.nilai < m.kkm ? 'v' : '', 'c') : '') + '</tr>');
      B.push({ judul: bi === 0 ? info : '', cls: 'mtx', w, head, rows, halBaru: bi === 0 });
    });
    return B;
  };

  /** Bagian laporan rekapitulasi nilai (menu Hasil): kop + daftar nilai akhir berurut peringkat. */
  R.blokRekap = function (m) {
    const B = [], rk = m.siswa.slice().sort((a, b) => b.nilai - a.nilai || String(a.nama).localeCompare(b.nama));
    B.push({ h: meta(m, 'LAPORAN REKAPITULASI NILAI') });
    B.push({ h: judulBagian('A. RINGKASAN') + '<ul class="lt-ul"><li>Rata-rata Nilai : ' + fx(m.mean, 2) + '</li><li>Nilai Tertinggi : ' + fx(Math.max.apply(null, m.siswa.map(s => s.nilai)), 2) + '</li><li>Nilai Terendah : ' + fx(Math.min.apply(null, m.siswa.map(s => s.nilai)), 2) + '</li><li>Ketuntasan Klasikal : ' + fx(m.klasikal, 0) + '% (' + m.tuntas + ' dari ' + m.n + ' siswa)</li></ul>' });
    B.push(tabel('B. DAFTAR NILAI AKHIR SISWA', '', [5, 6, 12, 28, 8, 8, 8, 9, 16],
      '<tr>' + ['No', 'Rank', 'NIPD', 'Nama Siswa', 'PG', 'Isian', 'Uraian', 'Nilai', 'Kategori'].map(h => th(h)).join('') + '</tr>',
      rk.map((s, i) => '<tr>' + td(i + 1, 'c') + td(i + 1, 'c') + td(esc(s.nis), 'c') + td(esc(s.nama)) + td(fx(s.pct.PG, 1), 'c') + td(fx(s.pct.ISIAN, 1), 'c') + td(fx(s.pct.URAIAN, 1), 'c') + td(fx(s.nilai, 2), 'c b') + td(s.nilai < m.kkm ? 'REMEDIAL' : 'PENGAYAAN', 'c b ' + (s.nilai < m.kkm ? 'mrh' : 'hjo')) + '</tr>')));
    return B;
  };

  /** Kop + tabel identitas generik (dipakai laporan lain, mis. Pengolahan Nilai). */
  R.kop = (sekolah, judul, baris) => '<div class="lt-kop"><div class="s">' + esc(String(sekolah || '').toUpperCase()) + '</div><div class="t">' + judul + '</div></div><table class="lt-meta">' + baris.map(b => '<tr><td class="k">' + esc(b[0]) + '</td><td>: ' + esc(b[1]) + '</td></tr>').join('') + '</table>';
  R.k = { th, td, h: judulBagian };

  /* ---------- Pemecah halaman terukur ---------- */
  const tblHtml = (b, rows) => '<table class="lt ' + b.cls + '">' + kolom(b.w) + '<thead>' + b.head + '</thead><tbody>' + rows.join('') + '</tbody></table>';
  /** Mengubah blok menjadi halaman A4. foot = teks kaki kiri sebelum "Halaman i dari N". */
  R.halaman = function (blok, foot) {
    const probe = document.createElement('div'); probe.className = 'lap-hal lap-probe'; document.body.appendChild(probe);
    const ref = document.createElement('div'); ref.style.cssText = 'height:263mm;width:1px;position:absolute'; probe.appendChild(ref); const tinggi = ref.offsetHeight - 3; probe.removeChild(ref);
    const GAP = 10; // jarak antarblok (≈ 3 mm)
    const ukur = html => { const d = document.createElement('div'); d.style.display = 'flow-root'; d.innerHTML = html; probe.appendChild(d); const h = d.getBoundingClientRect().height; probe.removeChild(d); return h; };
    const pages = [[]]; let used = 0;
    const baru = () => { pages.push([]); used = 0; };
    blok.forEach(b => {
      if (b.halBaru && used > 0) baru();
      if (b.h) { const h = ukur(b.h) + GAP; if (used + h > tinggi && used > 0) baru(); pages[pages.length - 1].push('<div class="lt-blk">' + b.h + '</div>'); used += h; return; }
      const holder = document.createElement('div'); holder.style.display = 'flow-root'; holder.innerHTML = (b.judul || '') + tblHtml(b, b.rows); probe.appendChild(holder);
      const rtab = holder.querySelector('table.lt'), hh = rtab.tHead.getBoundingClientRect().height, rh = Array.prototype.map.call(rtab.tBodies[0].rows, r => r.getBoundingClientRect().height);
      const jd = b.judul ? rtab.getBoundingClientRect().top - holder.getBoundingClientRect().top : 0; probe.removeChild(holder);
      let i = 0, awal = true;
      while (i < b.rows.length) {
        const kepala = (awal ? jd : 0) + hh, minR = Math.min(2, b.rows.length - i); let butuh = kepala; for (let k = 0; k < minR; k++) butuh += rh[i + k];
        if (used + butuh > tinggi && used > 0) { baru(); continue; }
        let c = 0, h = kepala; while (i + c < b.rows.length && used + h + rh[i + c] <= tinggi) { h += rh[i + c]; c++; }
        if (c === 0) { c = 1; h += rh[i]; }
        pages[pages.length - 1].push('<div class="lt-blk">' + (awal ? b.judul || '' : '') + tblHtml(b, b.rows.slice(i, i + c)) + '</div>'); used += h + GAP; i += c; awal = false;
        if (i < b.rows.length) baru();
      }
    });
    document.body.removeChild(probe);
    const N = pages.length;
    return pages.map((p, i) => '<section class="lap-hal"><div class="lap-body">' + p.join('') + '</div><div class="lap-foot">' + esc(foot) + ' | Halaman ' + (i + 1) + ' dari ' + N + '</div></section>').join('');
  };

  /** Cetak (Simpan sebagai PDF) — A4, tiap halaman sudah dipecah. */
  R.cetak = function (blok, foot) {
    const html = R.halaman(blok, foot), a = L.$('#print-area');
    a.className = 'lap'; a.innerHTML = html; a.style.cssText = '';
    setTimeout(() => { window.print(); }, 200);
  };
  R.cetakAnalisis = m => R.cetak(R.blokAnalisis(m), (m.sekolah || 'Sekolah') + ' — Laporan Analisis Butir Soal');
  R.cetakRekap = m => R.cetak(R.blokRekap(m), (m.sekolah || 'Sekolah') + ' — Laporan Rekapitulasi Nilai');

  /* ---------- Excel (multi-sheet) ---------- */
  R.sheets = function (m) {
    const nm = urutNama(m);
    const kop = [[m.sekolah], ['LAPORAN ANALISIS BUTIR SOAL'], [], ['Mata Pelajaran', m.mapel], ['Kelas', m.kelas], ['Semester', m.semester], ['Tahun Ajaran', m.ta], ['Tanggal Ujian', m.tanggal], ['Materi Ujian', m.materi], ['KKM', m.kkm], ['Jumlah Soal', m.jumlahSoal], ['Bobot', m.bobotTxt], ['Jumlah Siswa', m.n], [],
      ['A. RINGKASAN STATISTIK'], ['Rata-rata Nilai', +fx(m.mean, 2)], ['Ketuntasan Klasikal (%)', +fx(m.klasikal, 0)], ['Reliabilitas (Cronbach Alpha)', m.alfa == null ? '' : +m.alfa.toFixed(3)], ['Kategori Reliabilitas', m.katAlfa]];
    const S = [{ nama: 'Ringkasan', rows: kop }];
    S.push({ nama: 'B Nilai Akhir', rows: [['No', 'NIPD', 'Nama Siswa', 'PG', 'Isian', 'Uraian', 'Nilai', 'Kategori']].concat(nm.map((s, i) => [i + 1, s.nis, s.nama, s.pct.PG == null ? '' : +fx(s.pct.PG, 1), s.pct.ISIAN == null ? '' : +fx(s.pct.ISIAN, 1), s.pct.URAIAN == null ? '' : +fx(s.pct.URAIAN, 1), +fx(s.nilai, 2), s.nilai < m.kkm ? 'REMEDIAL' : 'PENGAYAAN'])) });
    S.push({ nama: 'C Kesukaran', rows: [['No Soal', 'Tipe', 'Indeks P', 'Kategori']].concat(m.butir.map(x => [x.noJ, NAMAJ[x.jenis], +fx(x.p, 3), katP(x.p)])) });
    S.push({ nama: 'D Daya Pembeda', rows: [['No Soal', 'Tipe', 'Rata Atas', 'Rata Bawah', 'Indeks D', 'Kategori']].concat(m.butir.map(x => [x.noJ, NAMAJ[x.jenis], x.jenis === 'PG' ? '-' : +fx(x.ra, 1), x.jenis === 'PG' ? '-' : +fx(x.rb, 1), x.d == null ? '' : +fx(x.d, 3), katD(x.d)])) });
    S.push({ nama: 'E Validitas', rows: [['No Soal', 'Tipe', 'Formula', 'r Hitung', 'r Tabel', 'Keputusan']].concat(m.butir.map(x => [x.noJ, NAMAJ[x.jenis], x.jenis === 'PG' ? 'Point Biserial' : 'Pearson', +fx(x.r, 3), +fx(x.rTab, 2), x.valid ? 'VALID' : 'TIDAK VALID'])) });
    S.push({ nama: 'F Distraktor', rows: [['No', 'Kunci', 'A', 'B', 'C', 'D', 'E', 'Status']].concat(m.butir.filter(x => x.jenis === 'PG').map(x => [x.noJ, x.b.kunci, x.opt.A, x.opt.B, x.opt.C, x.opt.D, x.opt.E, x.status])) });
    S.push({ nama: 'G Remedial', rows: [['No', 'NIPD', 'Nama Siswa', 'Nilai Akhir', 'Keterangan']].concat(m.remedial.map((s, i) => [i + 1, s.nis, s.nama, +fx(s.nilai, 2), 'Perlu Remedial'])) });
    S.push({ nama: 'H Pengayaan', rows: [['No', 'NIPD', 'Nama Siswa', 'Nilai Akhir', 'Keterangan']].concat(m.pengayaan.map((s, i) => [i + 1, s.nis, s.nama, +fx(s.nilai, 2), 'Tuntas / Pengayaan'])) });
    S.push({ nama: 'Matriks Skor', rows: [['No', 'Nama Siswa'].concat(m.butir.map(x => x.urut), ['Jml Skor', 'NILAI', 'Tuntas (Ya)', 'Tidak']), ['', 'Skor maks tiap soal'].concat(m.butir.map(x => x.maks), ['', '', '', ''])].concat(nm.map((s, i) => [i + 1, s.nama].concat(s.skor.map(v => +fx(v, 2)), [+fx(s.total, 2), +fx(s.nilai, 2), s.nilai >= m.kkm ? 'v' : '', s.nilai < m.kkm ? 'v' : '']))) });
    return S;
  };
  R.sheetsRekap = function (m) {
    const rk = m.siswa.slice().sort((a, b) => b.nilai - a.nilai || String(a.nama).localeCompare(b.nama));
    return [{ nama: 'Rekap Nilai', rows: [[m.sekolah], ['LAPORAN REKAPITULASI NILAI'], ['Mata Pelajaran', m.mapel], ['Kelas', m.kelas], ['Semester / T.A.', m.semester + ' / ' + m.ta], ['Tanggal Ujian', m.tanggal], ['Materi Ujian', m.materi], ['KKM', m.kkm], ['Bobot', m.bobotTxt], ['Jumlah Siswa', m.n], ['Rata-rata Nilai', +fx(m.mean, 2)], ['Ketuntasan Klasikal (%)', +fx(m.klasikal, 0)], [],
      ['Rank', 'NIPD', 'NISN', 'Nama Siswa', 'Kelas', 'PG', 'Isian', 'Uraian', 'Nilai', 'Kategori', 'Status']].concat(rk.map((s, i) => { const sw = L.d.siswa(s.id) || {}; return [i + 1, s.nis, sw.nisn || '', s.nama, m.kelas, s.pct.PG == null ? '' : +fx(s.pct.PG, 1), s.pct.ISIAN == null ? '' : +fx(s.pct.ISIAN, 1), s.pct.URAIAN == null ? '' : +fx(s.pct.URAIAN, 1), +fx(s.nilai, 2), s.nilai < m.kkm ? 'REMEDIAL' : 'PENGAYAAN', s.h.status || '']; })) }];
  };
})();
