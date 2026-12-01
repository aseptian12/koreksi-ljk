/* ===== pengolahan.js — Pengolahan Nilai per kelas & mapel =====
   Komponen nilai bersumber dari scan LJK (otomatis) atau input/impor manual,
   dengan katrol yang TIDAK PERNAH menurunkan nilai siswa.
   Bagian murni (L.nilai) tidak menyentuh DOM sehingga mudah diuji. */
(function () {
  'use strict';
  const L = window.L, N = (L.nilai = {});
  const r2 = x => Math.round(x * 100) / 100;
  const fx = x => (x == null || !isFinite(x)) ? '–' : String(r2(x));

  /* ---------------- Rumus katrol ---------------- */
  N.METODE = {
    none: { t: 'Tanpa katrol', a: null, b: null, d: 'Nilai asli dipakai apa adanya.' },
    linear: { t: 'Linear (rentang)', a: 'Nilai terendah baru', b: 'Nilai tertinggi baru (0 = tetap)', d: 'Seluruh nilai digeser linear: nilai terendah kelas dinaikkan ke target, nilai tertinggi tidak diturunkan. Urutan peringkat tetap sama.' },
    akar: { t: 'Akar kuadrat (10√n)', a: null, b: null, d: 'Nilai baru = √(nilai × 100). Mengangkat nilai rendah lebih besar daripada nilai tinggi; nilai 0 dan 100 tidak berubah.' },
    kkm: { t: 'Tarik ke KKM bertahap', a: 'Persen jarak ke target (%)', b: 'Target nilai (0 = KKM)', d: 'Hanya siswa di bawah target yang dinaikkan sebesar persentase jarak ke target; yang sudah mencapai target tidak diubah.' },
    tambah: { t: 'Tambah poin tetap', a: 'Poin tambahan', b: null, d: 'Setiap siswa mendapat tambahan poin yang sama (maksimal 100).' }
  };
  /** Nilai terkatrol untuk satu kolom nilai (null = belum ada). Dijamin: hasil ≥ nilai asli, ≤ 100, urutan tidak terbalik. */
  N.katrol = function (metode, a, b, vals, kkm) {
    const ada = vals.filter(v => v != null && isFinite(v));
    if (!ada.length || !N.METODE[metode] || metode === 'none') return vals.map(v => v == null ? null : r2(v));
    a = +a || 0; b = +b || 0;
    const mn = Math.min.apply(null, ada), mx = Math.max.apply(null, ada);
    let f;
    if (metode === 'linear') {
      const B = Math.min(100, Math.max(b > 0 ? b : mx, mx)), A = Math.min(B, Math.max(a, mn));
      f = v => mx === mn ? Math.max(v, A) : A + (v - mn) * (B - A) / (mx - mn);
    } else if (metode === 'akar') {
      f = v => Math.sqrt(Math.max(0, v) * 100);
    } else if (metode === 'kkm') {
      const T = Math.min(100, b > 0 ? b : (+kkm || 0)), fr = Math.min(0.95, Math.max(0, (a > 0 ? a : 50) / 100));
      f = v => v < T ? v + (T - v) * fr : v;
    } else {
      const p = Math.max(0, a);
      f = v => v + p;
    }
    return vals.map(v => v == null ? null : r2(Math.min(100, Math.max(v, f(v)))));
  };
  /** Ringkasan sebelum/sesudah katrol untuk pratinjau. */
  N.ringkas = function (raw, kat, kkm) {
    const p = [];
    raw.forEach((v, i) => { if (v != null && kat[i] != null) p.push([v, kat[i]]); });
    if (!p.length) return null;
    const rata = a => a.reduce((t, x) => t + x, 0) / a.length;
    const naik = p.filter(x => x[1] > x[0] + 0.005), turun = p.filter(x => x[1] < x[0] - 0.005);
    return { n: p.length, minR: Math.min.apply(null, p.map(x => x[0])), maxR: Math.max.apply(null, p.map(x => x[0])), meanR: rata(p.map(x => x[0])), minK: Math.min.apply(null, p.map(x => x[1])), maxK: Math.max.apply(null, p.map(x => x[1])), meanK: rata(p.map(x => x[1])), naik: naik.length, turun: turun.length, tuntasR: p.filter(x => x[0] >= kkm).length, tuntasK: p.filter(x => x[1] >= kkm).length, naikMaks: naik.length ? Math.max.apply(null, naik.map(x => x[1] - x[0])) : 0 };
  };

  /* ---------------- Perhitungan nilai kelas ---------------- */
  /** ctx: { siswa[], komponen[] (tanpa AKHIR), akhir: rec|null, hasil[], ljk[], manual[], kkm } */
  N.hitung = function (ctx) {
    const hasil = {}, ljk = {}, manual = {};
    (ctx.hasil || []).forEach(h => { hasil[h.ujianId + '|' + h.siswaId] = h; });
    (ctx.ljk || []).forEach(l => { ljk[l.ujianId + '|' + l.siswaId] = l; });
    (ctx.manual || []).forEach(m => { manual[m.komponenId + '|' + m.siswaId] = m; });
    const kkm = +ctx.kkm || 0, S = ctx.siswa, K = ctx.komponen;
    const ambil = (k, sid) => {
      if (k.sumber === 'LJK') {
        const h = hasil[k.ujianId + '|' + sid]; if (h) return { v: +h.nilaiAkhir, src: 'LJK', st: h.status };
      }
      const m = manual[k.id + '|' + sid]; if (m) return { v: +m.nilai, src: 'MANUAL', cat: m.catatan };
      if (k.sumber === 'LJK') { const l = ljk[k.ujianId + '|' + sid]; if (l) return { v: null, src: 'PROSES', st: l.status }; }
      return { v: null, src: '' };
    };
    const kolRaw = {}, kolKat = {};
    K.forEach(k => {
      kolRaw[k.id] = S.map(s => ambil(k, s.id));
      const vals = kolRaw[k.id].map(x => x.v);
      kolKat[k.id] = N.katrol(k.katrolMetode, k.katrolA, k.katrolB, vals, kkm);
    });
    const tot = K.reduce((t, k) => t + (+k.bobot > 0 ? +k.bobot : 0), 0), samaRata = tot === 0;
    const rows = S.map((s, i) => {
      const c = {}; let sa = 0, sk = 0, sw = 0, terisi = 0;
      K.forEach(k => {
        const x = kolRaw[k.id][i], kt = kolKat[k.id][i], w = samaRata ? 1 : (+k.bobot > 0 ? +k.bobot : 0);
        c[k.id] = { raw: x.v, kat: kt, src: x.src, st: x.st, cat: x.cat };
        if (x.v != null) { terisi++; sa += w * x.v; sk += w * kt; sw += w; }
      });
      return { s, c, terisi, lengkap: K.length > 0 && terisi === K.length, awal: sw > 0 ? r2(sa / sw) : null, antara: sw > 0 ? r2(sk / sw) : null, akhir: null };
    });
    const ak = ctx.akhir, antara = rows.map(r => r.antara);
    const fin = ak ? N.katrol(ak.katrolMetode, ak.katrolA, ak.katrolB, antara, kkm) : antara;
    rows.forEach((r, i) => { r.akhir = fin[i] == null ? null : r2(Math.max(fin[i], r.awal == null ? 0 : r.awal)); r.tuntas = r.akhir != null && r.akhir >= kkm; });
    return { rows, kolRaw, kolKat, ringkas: N.ringkas(rows.map(r => r.awal), rows.map(r => r.akhir), kkm) };
  };

  /* ---------------- Impor: CSV / tempel ---------------- */
  N.parseCSV = function (teks) {
    teks = String(teks || '').replace(/^﻿/, '');
    const baris = teks.split(/\r?\n/).filter(x => x.trim() !== '');
    if (!baris.length) return [];
    const cnt = (s, ch) => (s.match(new RegExp(ch === '\t' ? '\\t' : '\\' + ch, 'g')) || []).length;
    const sep = ['\t', ';', ','].map(c => [c, cnt(baris[0], c)]).sort((a, b) => b[1] - a[1])[0];
    const d = sep[1] > 0 ? sep[0] : ',';
    return baris.map(b => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < b.length; i++) {
        const ch = b[i];
        if (q) { if (ch === '"') { if (b[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
        else if (ch === '"') q = true; else if (ch === d) { out.push(cur); cur = ''; } else cur += ch;
      }
      out.push(cur); return out.map(x => x.trim());
    });
  };
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const nisBersih = s => String(s == null ? '' : s).trim().replace(/\.0+$/, '');
  /** Mencocokkan baris impor ke siswa (NIS lebih dulu, lalu nama). */
  N.cocokkan = function (rows, kolNis, kolNama, kolNilai, siswa) {
    const byNis = {}, byNama = {};
    siswa.forEach(s => { byNis[nisBersih(s.nis)] = s; byNis[nisBersih(s.nisn)] = byNis[nisBersih(s.nisn)] || s; byNama[norm(s.nama)] = s; });
    const cocok = [], gagal = [], pakai = {};
    rows.forEach((r, i) => {
      const nis = kolNis >= 0 ? nisBersih(r[kolNis]) : '', nama = kolNama >= 0 ? r[kolNama] : '';
      const mentah = String(r[kolNilai] == null ? '' : r[kolNilai]).trim().replace(',', '.');
      if (!nis && !nama && mentah === '') return;
      const s = (nis && byNis[nis]) || (nama && byNama[norm(nama)]) || null;
      const n = mentah === '' ? null : Number(mentah);
      if (!s) { gagal.push({ baris: i + 1, nis, nama, alasan: 'Siswa tidak ditemukan di kelas ini' }); return; }
      if (n != null && (isNaN(n) || n < 0 || n > 100)) { gagal.push({ baris: i + 1, nis, nama: s.nama, alasan: 'Nilai "' + mentah + '" bukan angka 0–100' }); return; }
      if (pakai[s.id]) { gagal.push({ baris: i + 1, nis, nama: s.nama, alasan: 'Siswa muncul lebih dari sekali (baris pertama dipakai)' }); return; }
      pakai[s.id] = true; cocok.push({ siswaId: s.id, nama: s.nama, nis: s.nis, nilai: n == null ? '' : r2(n) });
    });
    return { cocok, gagal };
  };
  N.tebakKolom = function (head, namaKomp) {
    const idx = re => head.findIndex(h => re.test(String(h || '').toLowerCase()));
    const nis = idx(/^(nis|nipd|nisn|no\.?\s*induk|nomor\s*induk)/);
    const nama = idx(/nama/);
    let nilai = namaKomp ? head.findIndex(h => norm(h) && norm(h) === norm(namaKomp)) : -1;
    if (nilai < 0) nilai = idx(/nilai|skor|score|angka/);
    if (nilai < 0) { for (let i = head.length - 1; i >= 0; i--) if (i !== nis && i !== nama) { nilai = i; break; } }
    return { nis, nama, nilai };
  };
})();
