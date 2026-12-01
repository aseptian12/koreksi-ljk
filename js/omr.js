/* OMR di peramban: meluruskan foto LJK lewat 4 kotak sudut, lalu MENGUKUR kehitaman tiap bulatan.
   Lebih akurat daripada meminta AI "melihat" bulatan; AI hanya dipakai untuk tulisan tangan (isian/uraian). */
(function () {
  'use strict';
  const L = window.L, O = L.omr = {};
  const LEBAR = 215, TINGGI = 330;

  /* ---------- Templat: posisi bulatan (mm) diambil dari tata letak LJK yang sama dengan yang dicetak ---------- */
  O.templat = function (uj, siswa) {
    const soal = L.d.soalUjian(uj.id).slice().sort((a, b) => a.nomor - b.nomor).map(su => ({ nomor: su.nomor, b: L.d.bank(su.soalId) })).filter(x => x.b);
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0;width:215mm;visibility:hidden';
    host.innerHTML = L.lembarLJK(uj, siswa || { id: 'x', nis: '0', nama: 'X' }, soal, { qr: false }); document.body.appendChild(host);
    try {
      L.fitSheets(host);
      const sh = host.querySelector('.sheet'), r = sh.getBoundingClientRect(), k = LEBAR / r.width;
      const mm = e => { const b = e.getBoundingClientRect(); return { x: (b.left + b.width / 2 - r.left) * k, y: (b.top + b.height / 2 - r.top) * k, r: b.width * k / 2 }; };
      const fid = {}; ['tl', 'tr', 'bl', 'br'].forEach(n => { fid[n] = mm(sh.querySelector('.fid.' + n)); });
      const bub = [...sh.querySelectorAll('.bub[data-n]')].map(e => Object.assign(mm(e), { n: +e.dataset.n, c: +e.dataset.c, k: e.dataset.k }));
      const kotak = [...sh.querySelectorAll('[data-box]')].map(e => { const b = e.getBoundingClientRect(), q = e.classList.contains('ur') ? e.querySelector('.q') : null; return { n: +e.dataset.box, jenis: q ? 'URAIAN' : 'ISIAN', x0: (b.left - r.left) * k, y0: (b.top - r.top) * k, x1: (b.right - r.left) * k, y1: (b.bottom - r.top) * k, qoff: q ? (q.getBoundingClientRect().bottom - b.top) * k : 0 }; });
      const kol = {}; bub.forEach(b => { (kol[b.c] = kol[b.c] || new Set()).add(b.n); });
      const cs = Object.keys(kol).map(Number).sort((a, b) => a - b), colNums = cs.map(c => [...kol[c]].sort((a, b) => a - b));
      const opsi = Math.max.apply(null, bub.map(b => { return bub.filter(x => x.n === b.n).length; }));
      const dy = [], dx = []; for (let i = 1; i < bub.length; i++) { const a = bub[i - 1], b = bub[i]; if (a.n === b.n) dx.push(b.x - a.x); else if (a.c === b.c && Math.abs(b.y - a.y) < 12 && b.y > a.y) dy.push(b.y - a.y); }
      const med = v => { v = v.slice().sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; };
      return { fid, bub, kotak, tinggi: r.height * k, colNums, opsi, hurufOpsi: bub.filter(b => b.n === bub[0].n).map(b => b.k), pitchRow: med(dy) || 6.4, pitchOpt: med(dx) || 6.6, rad: bub[0].r };
    } finally { host.remove(); }
  };

  /* ---------- Citra ---------- */
  function keAbuAbu(im, maks) {
    const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, k = Math.min(1, maks / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    return { g, w, h };
  }
  function otsu(g) {
    const hs = new Array(256).fill(0); for (let i = 0; i < g.length; i += 3) hs[Math.max(0, Math.min(255, g[i] | 0))]++;
    let tot = 0, sum = 0; for (let i = 0; i < 256; i++) { tot += hs[i]; sum += i * hs[i]; }
    let wB = 0, sB = 0, best = 0, thr = 128;
    for (let t = 0; t < 256; t++) { wB += hs[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * hs[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; thr = t; } }
    return thr;
  }

  /** Mencari 4 kotak hitam sudut. Kembali {tl,tr,bl,br} dalam piksel gambar kerja, atau null. */
  O.cariFid = function (A) {
    const { g, w, h } = A, thr = Math.min(150, Math.max(70, otsu(g) * 0.85)), gelap = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) gelap[i] = g[i] < thr ? 1 : 0;
    const lab = new Int32Array(w * h), cand = [], stack = [], mx = Math.max(w, h);
    const sMin = mx * 0.008, sMax = mx * 0.07;
    for (let s = 0; s < w * h; s++) {
      if (!gelap[s] || lab[s]) continue;
      let n = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; stack.length = 0; stack.push(s); lab[s] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p / w) | 0; n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && gelap[p - 1] && !lab[p - 1]) { lab[p - 1] = 1; stack.push(p - 1); }
        if (x < w - 1 && gelap[p + 1] && !lab[p + 1]) { lab[p + 1] = 1; stack.push(p + 1); }
        if (y > 0 && gelap[p - w] && !lab[p - w]) { lab[p - w] = 1; stack.push(p - w); }
        if (y < h - 1 && gelap[p + w] && !lab[p + w]) { lab[p + w] = 1; stack.push(p + w); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bw < sMin || bh < sMin || bw > sMax || bh > sMax) continue;
      if (bw / bh < 0.6 || bw / bh > 1.6 || n / (bw * bh) < 0.78) continue;
      // harus dikelilingi area terang (kertas), bukan bagian dari bayangan/meja gelap
      let t = 0, c = 0; const m = Math.round(bw * 0.7);
      for (let yy = y0 - m; yy <= y1 + m; yy += 2) for (let xx = x0 - m; xx <= x1 + m; xx += 2) { if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; if (xx >= x0 && xx <= x1 && yy >= y0 && yy <= y1) continue; t += g[yy * w + xx]; c++; }
      if (!c || t / c < thr + 35) continue;
      cand.push({ x: sx / n, y: sy / n, s: (bw + bh) / 2 });
    }
    if (cand.length < 4) return null;
    const ext = f => cand.reduce((a, b) => f(b) > f(a) ? b : a);
    const fid = { tl: ext(p => -(p.x + p.y)), br: ext(p => p.x + p.y), tr: ext(p => p.x - p.y), bl: ext(p => p.y - p.x) };
    const u = [fid.tl, fid.tr, fid.bl, fid.br]; if (new Set(u).size < 4) return null;
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), W1 = d(fid.tl, fid.tr), W2 = d(fid.bl, fid.br), H1 = d(fid.tl, fid.bl), H2 = d(fid.tr, fid.br);
    const rasio = ((W1 + W2) / 2) / ((H1 + H2) / 2), ideal = (LEBAR - 15) / (TINGGI - 15);
    if (rasio < ideal * 0.8 || rasio > ideal * 1.25) return null;
    if (Math.max(W1, W2) / Math.min(W1, W2) > 1.5 || Math.max(H1, H2) / Math.min(H1, H2) > 1.5) return null;
    const ss = u.map(p => p.s); if (Math.max.apply(null, ss) / Math.min.apply(null, ss) > 2) return null;
    return fid;
  };

  /** Homografi (mm -> piksel) dari 4 pasangan titik. */
  function homografi(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) { const x = src[i].x, y = src[i].y, u = dst[i].x, v = dst[i].y; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    const n = 8; for (let i = 0; i < n; i++) A[i].push(b[i]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null; [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
    }
    const h = A.map((r, i) => r[n] / r[i]); h.push(1);
    const f = (x, y) => { const z = h[6] * x + h[7] * y + 1; return { x: (h[0] * x + h[1] * y + h[2]) / z, y: (h[3] * x + h[4] * y + h[5]) / z }; }; f.h = h; return f;
  }

  /* ---------- Pengukuran ---------- */
  function rata(A, cx, cy, r) { // rata-rata keabuan dalam cakram
    const { g, w, h } = A, r2 = r * r; let t = 0, n = 0;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) { if (y < 0 || y >= h) continue; for (let x = Math.floor(cx - r); x <= cx + r; x++) { if (x < 0 || x >= w) continue; const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy <= r2) { t += g[y * w + x]; n++; } } }
    return n ? t / n : 255;
  }
  function cincin(A, cx, cy, r) { // rata-rata keabuan pada lingkaran (12 titik)
    const { g, w, h } = A; let t = 0, n = 0;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.round(cx + r * Math.cos(a)), y = Math.round(cy + r * Math.sin(a)); if (x >= 0 && y >= 0 && x < w && y < h) { t += g[y * w + x]; n++; } }
    return n ? t / n : 255;
  }

  /** Meluruskan foto ke koordinat mm (s piksel per mm) memakai homografi H. */
  function luruskan(A, H, s) {
    const W = Math.round(LEBAR * s), Ht = Math.round(TINGGI * s), g = new Float32Array(W * Ht), h = H.h, S = A.g, aw = A.w, ah = A.h;
    for (let y = 0; y < Ht; y++) {
      const my = y / s;
      for (let x = 0; x < W; x++) {
        const mx = x / s, z = h[6] * mx + h[7] * my + 1, u = (h[0] * mx + h[1] * my + h[2]) / z, v = (h[3] * mx + h[4] * my + h[5]) / z;
        const x0 = Math.floor(u), y0 = Math.floor(v); if (x0 < 0 || y0 < 0 || x0 >= aw - 1 || y0 >= ah - 1) { g[y * W + x] = 255; continue; }
        const fx = u - x0, fy = v - y0, i = y0 * aw + x0;
        g[y * W + x] = S[i] * (1 - fx) * (1 - fy) + S[i + 1] * fx * (1 - fy) + S[i + aw] * (1 - fx) * fy + S[i + aw + 1] * fx * fy;
      }
    }
    return { g, w: W, h: Ht, s };
  }
  const med = v => { v = v.slice().sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; };

  /** Mencari bulatan (cincin/cakram ~5 mm) pada citra yang sudah lurus. Mengembalikan pusat dalam mm. */
  function cariBulatan(R, putih) {
    const { g, w, h, s } = R, thr = putih * 0.8, gel = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) gel[i] = g[i] < thr ? 1 : 0;
    const lab = new Uint8Array(w * h), out = [], st = [], mn = 3.9 * s, mx = 6.6 * s;
    for (let q = 0; q < w * h; q++) {
      if (!gel[q] || lab[q]) continue;
      let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; st.length = 0; st.push(q); lab[q] = 1;
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p / w) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && gel[p - 1] && !lab[p - 1]) { lab[p - 1] = 1; st.push(p - 1); }
        if (x < w - 1 && gel[p + 1] && !lab[p + 1]) { lab[p + 1] = 1; st.push(p + 1); }
        if (y > 0 && gel[p - w] && !lab[p - w]) { lab[p - w] = 1; st.push(p - w); }
        if (y < h - 1 && gel[p + w] && !lab[p + w]) { lab[p + w] = 1; st.push(p + w); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bw < mn || bh < mn || bw > mx || bh > mx) continue;
      const as = bw / bh; if (as < 0.8 || as > 1.25) continue;
      const isi = n / (bw * bh); if (isi > 0.9 || (isi > 0.45 && isi < 0.6)) continue; // persegi padat (QR/sudut) atau bentuk lain
      out.push({ x: (x0 + x1) / 2 / s, y: (y0 + y1) / 2 / s });
    }
    return out;
  }

  /**
   * Membaca jawaban PG. Posisi bulatan DITEMUKAN dari gambar (bukan dari asumsi tata letak), lalu disusun menjadi
   * kolom/baris sesuai struktur LJK. Kembali {ok, alasan?, pg:{no:{a,c,f}}, ...}; ok=false -> pemanggil memakai AI.
   */
  /** Geometri lembar: temukan 4 kotak sudut, luruskan foto ke mm. Dipakai PG dan kotak tulisan. */
  O.geometri = function (im, T) {
    const kecil = keAbuAbu(im, 1000), fidK = O.cariFid(kecil); if (!fidK) return { ok: false, alasan: 'Kotak sudut tidak ditemukan' };
    const A = keAbuAbu(im, 2600), sk = A.w / kecil.w, P = n => ({ x: fidK[n].x * sk, y: fidK[n].y * sk });
    const ord = ['tl', 'tr', 'bl', 'br'], H = homografi(ord.map(n => ({ x: T.fid[n].x, y: T.fid[n].y })), ord.map(P)); if (!H) return { ok: false, alasan: 'Geometri tidak valid' };
    const pxmm = Math.hypot(H(10, 0).x - H(0, 0).x, H(10, 0).y - H(0, 0).y) / 10;
    if (pxmm < 3.2) return { ok: false, alasan: 'Resolusi foto terlalu rendah' };
    const R = luruskan(A, H, Math.min(8, Math.max(5, pxmm * 1.1)));
    const putih = (() => { const v = []; for (let y = 20; y < 310; y += 4) for (let x = 15; x < 200; x += 4) v.push(R.g[Math.round(y * R.s) * R.w + Math.round(x * R.s)]); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.85)] || 230; })();
    if (putih < 90) return { ok: false, alasan: 'Foto terlalu gelap' };
    return { ok: true, R, H, A, putih };
  };

  /** Garis horizontal panjang (bingkai kotak) pada citra yang sudah lurus. Kembali [{y,x0,x1}] dalam mm. */
  function garisPanjang(R, putih, minMm) {
    const s = R.s, thr = putih * 0.45, thrT = putih * 0.8, sel = putih * 0.12, d = Math.max(2, Math.round(0.45 * s)), w = R.w, h = R.h, minL = Math.round(minMm * s), gap = Math.max(2, Math.round(0.6 * s)), g = R.g, lines = []; let open = [];
    for (let y = 0; y < h; y++) {
      const runs = []; let st = -1, last = -1, n = 0, base = y * w, ya = (y - d >= 0 ? y - d : y) * w, yb = (y + d < h ? y + d : y) * w;
      const tutup = () => { if (st >= 0 && last - st + 1 >= minL && n >= 0.82 * (last - st + 1)) runs.push([st, last]); st = -1; n = 0; };
      for (let x = 0; x < w; x++) {
        const v = g[base + x], ya_ = g[ya + x], yb_ = g[yb + x];
        const gelap = v < thr || (v < thrT && ya_ - v > sel && yb_ - v > sel);
        if (gelap) { if (st < 0) st = x; last = x; n++; } else if (st >= 0 && x - last > gap) tutup();
      }
      tutup();
      const next = [];
      runs.forEach(r => { const m = open.find(l => l.y1 === y - 1 && Math.min(l.x1, r[1]) - Math.max(l.x0, r[0]) > 0.5 * (r[1] - r[0])); if (m) { m.y1 = y; m.x0 = Math.min(m.x0, r[0]); m.x1 = Math.max(m.x1, r[1]); next.push(m); } else { const l = { y0: y, y1: y, x0: r[0], x1: r[1] }; lines.push(l); next.push(l); } });
      open = next;
    }
    return lines.filter(l => l.y1 - l.y0 + 1 <= 3.2 * s).map(l => ({ y0: l.y0 / s, y1: (l.y1 + 1) / s, x0: l.x0 / s, x1: (l.x1 + 1) / s }));
  }

  O._garis = garisPanjang;
  function bingkai(garis, tm) {
    if (!tm.length) return [];
    const wT = med(tm.map(b => b.x1 - b.x0)), hT = med(tm.map(b => b.y1 - b.y0)), ur = tm[0].jenis === 'URAIAN';
    const hMin = ur ? 12 : hT * 0.55, hMax = ur ? 75 : hT * 1.8, N = tm.length;
    const kand = garis.filter(l => { const w = l.x1 - l.x0; return w >= wT * 0.5 && w <= wT * 1.25; }).sort((a, b) => a.y0 - b.y0);
    // 1) semua pasangan garis atas-bawah yang sejajar dan TIDAK memuat garis lain di dalamnya (bingkai sejati)
    let det = [];
    for (let i = 0; i < kand.length; i++) for (let k = i + 1; k < kand.length; k++) {
      const a = kand[i], b = kand[k], sep = b.y1 - a.y0; if (sep > hMax + 3) break; if (b.y0 - a.y1 + (a.y1 - a.y0) < hMin) continue;
      if (!(Math.abs(a.x0 - b.x0) < 3.5 || Math.abs(a.x1 - b.x1) < 3.5)) continue;
      const x0 = Math.min(a.x0, b.x0), x1 = Math.max(a.x1, b.x1); if (x1 - x0 < wT * 0.8 || x1 - x0 > wT * 1.25) continue;
      if (kand.some((c, m) => m > i && m < k && c.y0 > a.y1 && c.y1 < b.y0 && Math.min(c.x1, x1) - Math.max(c.x0, x0) > 0.4 * (x1 - x0))) continue;
      det.push({ x0, x1, y0: a.y0, y1: b.y1, a, b });
    }
    // satu garis hanya boleh milik satu bingkai: utamakan bingkai yang tingginya mendekati median
    const m0 = med(det.map(f => f.y1 - f.y0)) || hT; det.sort((p, q) => Math.abs(p.y1 - p.y0 - m0) - Math.abs(q.y1 - q.y0 - m0));
    const pakai = new Set(), uniq = []; det.forEach(f => { if (pakai.has(f.a) || pakai.has(f.b)) return; pakai.add(f.a); pakai.add(f.b); uniq.push(f); }); det = uniq;
    // 2) lengkapi bingkai yang garis bawah/atasnya tertutup tulisan: garis sisa yang sejajar kolom bingkai lain, bertinggi median
    const h = med(det.map(f => f.y1 - f.y0)) || hT, pakaiLagi = new Set(); det.forEach(f => { pakaiLagi.add(f.a); pakaiLagi.add(f.b); });
    const tumpang = (y0, y1, x0, x1, daftar) => daftar.some(f => y0 < f.y1 - 0.5 && y1 > f.y0 + 0.5 && Math.min(x1, f.x1) - Math.max(x0, f.x0) > 5);
    const semua = det.slice();
    kand.forEach(l => {
      if (pakaiLagi.has(l)) return;
      const kol = det.find(f => Math.abs(f.x0 - l.x0) < 3.5 || Math.abs(f.x1 - l.x1) < 3.5); if (!kol) return;
      if (!tumpang(l.y0, l.y0 + h, kol.x0, kol.x1, semua)) semua.push({ x0: kol.x0, x1: kol.x1, y0: l.y0, y1: l.y0 + h, infer: true });
      else if (!tumpang(l.y1 - h, l.y1, kol.x0, kol.x1, semua)) semua.push({ x0: kol.x0, x1: kol.x1, y0: l.y1 - h, y1: l.y1, infer: true });
    });
    return semua;
  }
  const urutBaris = a => { const v = a.slice().sort((p, q) => p.y0 - q.y0), g = []; v.forEach(b => { const l = g[g.length - 1]; if (l && Math.abs(b.y0 - l[0].y0) < 3) l.push(b); else g.push([b]); }); return [].concat.apply([], g.map(l => l.sort((p, q) => p.x0 - q.x0))); };

  /** Rencana kotak: posisi dari gambar bila jumlahnya cocok dengan templat; jika tidak, posisi templat. */
  O.rencanaKotak = function (G, T) {
    const hasil = [], garisAll = garisPanjang(G.R, G.putih, Math.min.apply(null, (T.kotak || []).map(b => b.x1 - b.x0).concat([200])) * 0.6);
    let batas = Infinity;
    ['URAIAN', 'ISIAN'].forEach(jenis => {   // uraian dulu: kotak isian pasti berada di atasnya
      const tm = urutBaris((T.kotak || []).filter(b => b.jenis === jenis)); if (!tm.length) return;
      let det = [];
      try {
        const cand = bingkai(garisAll, tm).filter(f => f.y1 <= batas + 0.5).sort((p, q) => p.y0 - q.y0);
        det = urutBaris(cand.slice(Math.max(0, cand.length - tm.length)));   // N bingkai terbawah sebelum batas (judul bagian/kop ada di atasnya)
      } catch (e) { det = []; }
      const dariGambar = det.length === tm.length;
      if (dariGambar && jenis === 'URAIAN') batas = Math.min.apply(null, det.map(f => f.y0));
      tm.forEach((b, i) => { const f = dariGambar ? det[i] : b; hasil.push({ n: b.n, jenis, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, qoff: b.qoff, sumber: dariGambar ? 'gambar' : 'templat' }); });
    });
    return hasil;
  };

  /** Kotak isian/uraian: ukur tinta, hitung bbox (0-1000 pada foto), siapkan kanvas potongan bersih untuk OCR. */
  O.kotak = function (G, T) {
    const out = {}; if (!G || !G.ok) return out;
    const { R, H, A, putih } = G, s = R.s;
    O.rencanaKotak(G, T).forEach(b => {
      const ur = b.jenis === 'URAIAN', x0 = Math.round((b.x0 + 1.0) * s), x1 = Math.round((b.x1 - 1.0) * s), y0 = Math.round((ur ? b.y0 + b.qoff + 0.5 : b.y0 - 0.3) * s), y1 = Math.round((ur ? b.y1 - 2.8 : b.y1 + 0.4) * s);
      const w = x1 - x0, h = y1 - y0; if (w < 10 || h < 10) return;
      const thr = putih * 0.5, bin = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) bin[y * w + x] = R.g[(y0 + y) * R.w + x0 + x] < thr ? 1 : 0;
      // buang garis panjang (bingkai, garis tulis, garis goresan pemindai) tetapi pertahankan goresan tulisan yang MENYILANG garis
      const baris = new Uint8Array(h), kolom = new Uint8Array(w);
      for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += bin[y * w + x]; if (n > 0.6 * w) baris[y] = 1; }
      for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) n += bin[y * w + x]; if (n > 0.6 * h) kolom[x] = 1; }
      for (let y = 0; y < h; y++) if (baris[y]) { let e = y; while (e + 1 < h && baris[e + 1]) e++; const a0 = Math.max(0, y - 1), b0 = Math.min(h - 1, e + 1), ua = a0 - 2, ub = b0 + 2; for (let x = 0; x < w; x++) { const lintas = ua >= 0 && ub < h && bin[ua * w + x] && bin[ub * w + x] && !kolom[x]; for (let q = a0; q <= b0; q++) bin[q * w + x] = lintas ? 1 : 0; } y = e; }
      for (let x = 0; x < w; x++) if (kolom[x]) { let e = x; while (e + 1 < w && kolom[e + 1]) e++; const a0 = Math.max(0, x - 1), b0 = Math.min(w - 1, e + 1), ua = a0 - 2, ub = b0 + 2; for (let y = 0; y < h; y++) { const lintas = ua >= 0 && ub < w && bin[y * w + ua] && bin[y * w + ub]; for (let q = a0; q <= b0; q++) bin[y * w + q] = lintas ? 1 : 0; } x = e; }
      // bersihkan bintik: komponen < 0.12 mm2 dianggap noise
      let tinta = 0, minx = w, maxx = -1, miny = h, maxy = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bin[y * w + x]) { tinta++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      const ink = tinta / (w * h), mm2 = tinta / (s * s);
      // bbox kotak pada foto asli (0-1000)
      const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(q => H(q[0], q[1])), xs = pts.map(q => q.x / A.w * 1000), ys = pts.map(q => q.y / A.h * 1000);
      const bbox = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)].map(v => Math.round(Math.max(0, Math.min(1000, v))));
      // kanvas OCR: putih di latar, hitam tinta, dipangkas ke area tulisan + margin
      const m = Math.round(1.2 * s), cx0 = Math.max(0, minx - m), cx1 = Math.min(w - 1, maxx + m), cy0 = Math.max(0, miny - m), cy1 = Math.min(h - 1, maxy + m), cw = Math.max(1, cx1 - cx0 + 1), ch = Math.max(1, cy1 - cy0 + 1);
      let canvas = null;
      if (mm2 >= 3 && maxx >= 0 && typeof document !== 'undefined') {
        canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch; const cc = canvas.getContext('2d'), id = cc.createImageData(cw, ch);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const v = bin[(cy0 + y) * w + cx0 + x] ? 0 : 255, q = (y * cw + x) * 4; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
        cc.putImageData(id, 0, 0);
      }
      // foto keabuan potongan (untuk AI opsional membaca tulisan): lebar maks 900 px
      let foto = null;
      if (canvas) {
        const sk = Math.min(1, 900 / cw), fw = Math.max(1, Math.round(cw * sk)), fh = Math.max(1, Math.round(ch * sk)), tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; const tc = tmp.getContext('2d'), gi = tc.createImageData(cw, ch);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const v = Math.max(0, Math.min(255, R.g[(y0 + cy0 + y) * R.w + x0 + cx0 + x] / putih * 245)), q = (y * cw + x) * 4; gi.data[q] = gi.data[q + 1] = gi.data[q + 2] = v; gi.data[q + 3] = 255; }
        tc.putImageData(gi, 0, 0); foto = document.createElement('canvas'); foto.width = fw; foto.height = fh; foto.getContext('2d').drawImage(tmp, 0, 0, fw, fh);
      }
      out[b.n] = { foto, jenis: b.jenis, sumber: b.sumber, ink: Math.round(ink * 1000) / 1000, mm2: Math.round(mm2 * 10) / 10, bbox, canvas };
    });
    return out;
  };

  /**
   * Membaca lembar: PG (OMR) + ukur kotak tulisan. Kembali {ok, alasan?, pg, ..., kotak:{no:{ink,bbox,canvas}}, geo}.
   * ok=false hanya berarti PG tidak terbaca; kotak tulisan tetap diisi bila geometri lembar berhasil.
   */
  O.baca = async function (im, uj, siswa, opt) {
    let T, G;
    try { T = O.templat(uj, siswa); G = O.geometri(im, T); } catch (e) { return { ok: false, alasan: 'OMR gagal: ' + e.message, kotak: {} }; }
    const kotak = G.ok ? O.kotak(G, T) : {};
    const r = T.bub.length ? await pgDari(G, T, opt) : { ok: false, alasan: 'tanpa PG' };
    r.kotak = kotak; r.geo = !!G.ok; if (!G.ok && T.bub.length) r.alasan = G.alasan;
    return r;
  };

  async function pgDari(G, T, opt) {
    try {
      if (!G.ok) return { ok: false, alasan: G.alasan };
      const { R, putih } = G;
      const det = cariBulatan(R, putih), nCol = T.colNums.length, maxRow = Math.max.apply(null, T.colNums.map(c => c.length)), opsi = T.opsi;
      if (det.length < opsi * Math.max(3, Math.ceil(maxRow * 0.5))) return { ok: false, alasan: 'Bulatan tidak terdeteksi (foto kabur?)' };
      // 1) kelompokkan menurut baris (y sama)
      det.sort((a, b) => a.y - b.y);
      const grp = []; det.forEach(d => { const g = grp[grp.length - 1]; if (g && Math.abs(d.y - g.y) < 1.3) { g.m.push(d); g.y = g.m.reduce((t, e) => t + e.y, 0) / g.m.length; } else grp.push({ y: d.y, m: [d] }); });
      const kand = grp.filter(g => g.m.length >= Math.min(opsi, 3));
      // 2) rantai baris dengan jarak seragam ~ pitchRow
      let rantai = [], pr = T.pitchRow;
      kand.forEach((g0, i) => { const c = [g0]; for (let j = i + 1; j < kand.length; j++) { const last = c[c.length - 1], dy = kand[j].y - last.y; if (dy > 2.4 * pr) break; if (dy >= 0.75 * pr) { const k = Math.round(dy / pr); if (Math.abs(dy - k * pr) <= 0.28 * pr) c.push(kand[j]); } } if (c.length > rantai.length) rantai = c; });
      if (rantai.length < Math.max(2, Math.ceil(maxRow * 0.6))) return { ok: false, alasan: 'Susunan baris bulatan tidak dikenali' };
      const y0 = rantai[0].y, idx = rantai.map(g => Math.round((g.y - y0) / pr));
      // regresi linear y = y0' + idx * pitch
      const n = rantai.length, mi = idx.reduce((a, b) => a + b, 0) / n, my = rantai.reduce((a, g) => a + g.y, 0) / n; let sxy = 0, sxx = 0; idx.forEach((v, i) => { sxy += (v - mi) * (rantai[i].y - my); sxx += (v - mi) * (v - mi); });
      const pitch = sxx > 0 ? sxy / sxx : pr, yb = my - mi * pitch; if (Math.abs(pitch - pr) > 0.2 * pr) return { ok: false, alasan: 'Jarak baris tidak sesuai' };
      const yBar = r => yb + r * pitch;
      // 3) kolom: kelompokkan menurut x
      const semua = []; rantai.forEach(g => g.m.forEach(d => semua.push(d))); semua.sort((a, b) => a.x - b.x);
      const kol = []; semua.forEach(d => { const k = kol[kol.length - 1]; if (k && d.x - k[k.length - 1].x < 1.6 * T.pitchOpt) k.push(d); else kol.push([d]); });
      // gabungkan kelompok kecil yang bertetangga (cincin hilang) menjadi kolom melalui jarak antar-kolom
      const kolom = []; kol.forEach(k => { const l = kolom[kolom.length - 1]; if (l && k[0].x - l[l.length - 1].x < 1.6 * T.pitchOpt) l.push.apply(l, k); else kolom.push(k); });
      if (kolom.length !== nCol) return { ok: false, alasan: 'Jumlah kolom bulatan ' + kolom.length + ' (seharusnya ' + nCol + ')' };
      const xOpsi = kolom.map(k => { const x0 = k[0].x, po = T.pitchOpt, per = Array.from({ length: opsi }, () => []); k.forEach(d => { const j = Math.round((d.x - x0) / po); if (j >= 0 && j < opsi) per[j].push(d.x); }); const base = []; per.forEach((a, j) => { if (a.length) base.push(med(a) - j * po); }); const b0 = med(base); return per.map((a, j) => a.length >= 2 ? med(a) : b0 + j * po); });
      // 4) ukur kehitaman & putuskan
      const hasil = {}; let lemah = 0, terukur = 0; const rs = R.s * 2.5 * 0.58, dbg = [];
      T.colNums.forEach((nums, ci) => {
        nums.forEach((no, r) => {
          const yy = yBar(r), f = xOpsi[ci].map(xx => { const m = rata(R, xx * R.s, yy * R.s, rs); return Math.max(0, Math.min(1, (putih - m) / (putih * 0.75))); });
          const urut = f.slice().sort((a, b) => a - b), dasar = (urut[0] + urut[1]) / 2, top = urut[urut.length - 1];
          const gelap = f.map((v, i) => ({ v, i })).filter(o => o.v >= 0.28 && o.v - dasar >= 0.17).sort((a, b) => b.v - a.v), hk = T.hurufOpsi;
          let a = '', c;
          if (gelap.length >= 2 && gelap[1].v >= gelap[0].v * 0.7) { a = gelap.slice(0, 3).map(o => hk[o.i]).sort().join(','); c = 80; }
          else if (gelap.length) { a = hk[gelap[0].i]; const lain = Math.max.apply(null, f.filter((_, i) => i !== gelap[0].i)); c = Math.round(Math.max(50, Math.min(99, 62 + (gelap[0].v - lain) * 70))); }
          else if (top - dasar >= 0.08) { a = hk[f.indexOf(top)]; c = 42; lemah++; }
          else c = 90;
          hasil[no] = { a, c, f: f.map(v => Math.round(v * 100) / 100) }; terukur++;
          if (opt && opt.debug) dbg.push({ no, y: yy, x: xOpsi[ci], a });
        });
      });
      const frac = semua.length / (T.bub.length), kual = Math.round(Math.max(40, Math.min(100, 60 + Math.min(1, frac) * 40)));
      const out = { ok: true, pg: hasil, deteksi: Math.round(frac * 100) / 100, lemah, kualitas: { score: kual, issues: [] }, selaras: Math.round(Math.min(1, frac) * 100) / 100 };
      if (opt && opt.debug) { out.dbg = dbg; out.R = R; }
      return out;
    } catch (e) { return { ok: false, alasan: 'OMR gagal: ' + e.message }; }
  };

  /** Ringkas untuk dikirim ke server. */
  O.ringkas = r => (r && r.ok) ? { ok: true, selaras: r.selaras, pg: Object.keys(r.pg).reduce((o, n) => { o[n] = { a: r.pg[n].a, c: r.pg[n].c }; return o; }, {}) } : null;

  /** Dari LJK yang sudah tersimpan (gambar di server/cache). */
  O.dariLJK = async function (ljkId, uj, siswa) {
    try { const im = await L.img.load(await L.gambar(ljkId)); return O.ringkas(await O.baca(im, uj, siswa)); } catch (e) { return null; }
  };
})();
