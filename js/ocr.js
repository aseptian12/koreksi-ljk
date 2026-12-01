/* OCR tulisan tangan di peramban (Tesseract.js, dimuat malas dari CDN). Mesin dapat diganti lewat L.ocr.engine.
   OCR hanya MEMBACA teks dari potongan kotak; penilaian dilakukan lokal di server (kunci, variasi, toleransi salah ketik, rubrik).
   Bila OCR tidak tersedia (offline/gagal), jawaban yang ada tintanya diteruskan ke verifikasi guru — tidak pernah otomatis disalahkan. */
(function () {
  'use strict';
  const L = window.L, K = L.ocr = { engine: null, status: 'idle', pesan: '', worker: null };
  const SRC = 'https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js';

  function muatSkrip() {
    return new Promise((ok, no) => {
      if (window.Tesseract) return ok();
      const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error('Pustaka OCR tidak dapat dimuat (offline?)')); document.head.appendChild(s);
    });
  }
  async function pekerja() {
    if (K.worker) return K.worker;
    K.status = 'muat'; await muatSkrip();
    const w = await window.Tesseract.createWorker('eng'); K.worker = w; K.status = 'siap'; return w;
  }
  /** Siapkan potongan untuk OCR: tinggi huruf dinormalkan (isian satu baris ±40 px), bingkai putih. varian 1 = lebih tebal & lembut. */
  function siap(cv, jenis, varian) {
    if (jenis !== 'ISIAN') return cv;
    const H = varian ? 56 : 40, k = H / cv.height, w = Math.max(8, Math.round(cv.width * k)), pad = 20, c = document.createElement('canvas'); c.width = w + pad * 2; c.height = H + pad * 2;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; try { if (varian) x.filter = 'blur(1.1px)'; } catch (e) { }
    x.drawImage(cv, pad, pad, w, H); return c;
  }
  const KAPITAL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  /** Baca satu potongan. varian 0 = huruf kapital (whitelist); varian 1 = bebas. Kembali {t, c} atau lempar galat. */
  K.baca = async function (canvas, jenis, varian) {
    if (K.engine) return K.engine(canvas, jenis, varian || 0);
    const w = await pekerja();
    await w.setParameters({ tessedit_pageseg_mode: jenis === 'URAIAN' ? '6' : '7', preserve_interword_spaces: '1', tessedit_char_whitelist: jenis === 'ISIAN' && !varian ? KAPITAL : '' });
    const lim = new Promise((_, no) => setTimeout(() => no(new Error('OCR terlalu lama')), jenis === 'URAIAN' ? 45000 : 20000));
    const r = await Promise.race([w.recognize(siap(canvas, jenis, varian || 0)), lim]);
    return { t: String((r.data && r.data.text) || '').replace(/\s+\n/g, '\n').trim(), c: Math.round((r.data && r.data.confidence) || 0) };
  };
  /**
   * Jalankan OCR untuk semua kotak yang bertinta. Kembali {no:{t,c,ink,bbox,ok}}; kotak kosong tidak di-OCR (t='' c=96).
   * ok=false: ada tinta tetapi tidak terbaca mesin -> server meneruskan ke guru.
   */
  K.semua = async function (kotak, opt) {
    const out = {}, daftar = Object.keys(kotak || {}), kirimFoto = !!(opt && opt.foto);
    for (const no of daftar) {
      const k = kotak[no], base = { ink: k.ink, mm2: k.mm2, bbox: k.bbox };
      if (!k.canvas) { out[no] = Object.assign(base, { t: '', c: 96, ok: true }); continue; } // tidak bertinta
      // potongan keabuan untuk AI opsional (hanya bila AI tersambung); dibatasi ukurannya
      if (kirimFoto && k.foto) { try { const u = k.foto.toDataURL('image/jpeg', 0.72); if (u.length < 160000) base.img = u.split(',')[1]; } catch (e) { /* tanpa foto */ } }
      if (opt && opt.nonaktif) { out[no] = Object.assign(base, { t: '', c: 0, ok: false }); continue; }
      try {
        const r = await K.baca(k.canvas, k.jenis, 0); out[no] = Object.assign(base, { t: r.t, c: r.c, ok: true });
        if (k.jenis === 'ISIAN') { // bacaan kedua (tanpa whitelist, huruf lebih tebal): server memilih bacaan yang cocok dengan kunci
          try { const r2 = await K.baca(k.canvas, k.jenis, 1); if (r2.t && r2.t !== r.t) out[no].alt = [r2.t]; if (!r.t && r2.t) { out[no].t = r2.t; out[no].c = r2.c; delete out[no].alt; } } catch (e2) { /* bacaan kedua opsional */ }
        }
      } catch (e) { K.pesan = e.message; K.status = 'gagal'; out[no] = Object.assign(base, { t: '', c: 0, ok: false }); }
    }
    return out;
  };
})();
