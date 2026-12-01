/* ===== pages-d.js — halaman Pengolahan Nilai ===== */
(function () {
  'use strict';
  const L = window.L, $ = L.$, esc = L.esc, ic = L.ic, P = (L.page = L.page || {}), N = L.nilai;
  const fx = x => (x == null || !isFinite(x)) ? '–' : String(Math.round(x * 100) / 100);
  const urutNama = a => a.slice().sort((x, y) => String(x.nama).localeCompare(String(y.nama)));

  function kelasBoleh() {
    const u = (L.S && L.S.user) || {}, semua = L.S.d.kelas || [];
    return u.peran === 'admin' ? semua : semua.filter(k => (u.kelasDiampu || []).indexOf(k.id) >= 0);
  }
  const metodeTxt = k => {
    const m = N.METODE[k.katrolMetode] || N.METODE.none; if (!k.katrolMetode || k.katrolMetode === 'none') return 'Tanpa katrol';
    const p = []; if (m.a && +k.katrolA) p.push(m.a.replace(/ \(.*\)/, '') + ' ' + k.katrolA); if (m.b && +k.katrolB) p.push(m.b.replace(/ \(.*\)/, '') + ' ' + k.katrolB);
    return m.t + (p.length ? ' · ' + p.join(', ') : '');
  };

  P.nilai = {
    tab: 'rekap',
    view(a) {
      const bol = kelasBoleh(); let kid = a[0], mid = a[1];
      if (!bol.some(k => k.id === kid)) kid = (bol.find(k => (L.S.d.ujian || []).some(u => u.kelasId === k.id)) || bol[0] || {}).id;
      if (!mid || !L.d.mapel(mid)) { const u = (L.S.d.ujian || []).find(x => x.kelasId === kid); mid = (u && u.mapelId) || ((L.S.d.mapel || [])[0] || {}).id; }
      this.kid = kid; this.mid = mid;
      const head = L.pageHead('Modul pengolahan nilai · rapor', 'Pengolahan Nilai', 'Nilai ujian hasil scan LJK masuk otomatis; siswa tanpa LJK dapat diisi manual atau diimpor. Katrol tidak pernah menurunkan nilai siswa.',
        '<button class="btn" data-a="xls">' + ic('xls') + ' Unduh Excel</button><button class="btn pri" data-a="pdf">' + ic('dl') + ' Cetak PDF</button>');
      if (!bol.length) return head + L.kosong('users', 'Belum ada kelas', 'Anda belum diberi akses ke kelas mana pun. Hubungi Administrator.');
      return head + '<div class="card flat mb"><div class="fbar"><select class="in" id="nk" aria-label="Kelas" style="width:auto;min-width:160px">' + L.opt(bol, 'id', 'nama', kid) + '</select><select class="in" id="nm" aria-label="Mata pelajaran" style="width:auto;min-width:200px">' + L.opt(L.S.d.mapel, 'id', 'nama', mid) + '</select><span class="grow"></span><button class="btn pri" data-a="tambah">' + ic('plus') + ' Tambah komponen nilai</button></div></div><div id="nbox"><div class="empty"><span class="spin"></span><b>Memuat nilai…</b></div></div>';
    },
    async mount() {
      const self = this, kid = this.kid, mid = this.mid; if (!kid) return;
      const go = () => { location.hash = '#/nilai/' + encodeURIComponent($('#nk').value) + '/' + encodeURIComponent($('#nm').value); };
      $('#nk').onchange = go; $('#nm').onchange = go;
      let D = null;
      const muat = async () => {
        try { D = await L.api('nilai.muat', { kelasId: kid, mapelId: mid }); } catch (e) { if ($('#nbox')) $('#nbox').innerHTML = '<div class="note err">' + ic('warn') + '<div>' + esc(e.message) + '</div></div>'; return false; }
        return true;
      };
      const siswa = () => urutNama(L.d.siswaKelas(kid)), kkm = () => +L.d.set().kkm || 0;
      const komps = () => D.komponen.filter(k => k.sumber !== 'AKHIR'), akhirRec = () => D.komponen.find(k => k.sumber === 'AKHIR') || null;
      const hitung = () => N.hitung({ siswa: siswa(), komponen: komps(), akhir: akhirRec(), hasil: D.hasil, ljk: D.ljk, manual: D.manual, kkm: kkm() });
      this.ambil = () => ({ D, kid, mid, siswa: siswa(), komps: komps(), akhir: akhirRec(), H: hitung(), kkm: kkm() });

      const sumberBadge = c => c.src === 'LJK' ? '<span class="badge sky" title="Dari scan LJK">LJK</span>' : c.src === 'MANUAL' ? '<span class="badge" title="Input/impor manual">Manual</span>' : c.src === 'PROSES' ? '<span class="badge warn" title="LJK sedang diproses / menunggu verifikasi">' + esc(c.st || 'proses') + '</span>' : '';
      const sel = c => c.raw == null ? '<span class="muted">—</span>' : '<b>' + fx(c.kat) + '</b>' + (c.kat > c.raw + 0.005 ? ' <span class="tiny muted">(' + fx(c.raw) + ')</span>' : '') + '<div style="margin-top:2px">' + sumberBadge(c) + '</div>';

      const gambar = () => {
        const box = $('#nbox'); if (!box) return;
        const K = komps(), S = siswa(), H = hitung(), set = L.d.set(), R = H.ringkas, AK = akhirRec();
        const kp = (c, ik, lb, v, s) => '<div class="kpi ' + c + '"><div><div class="lb">' + lb + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div><div class="ico">' + ic(ik, 22) + '</div></div>';
        const nLJK = K.filter(k => k.sumber === 'LJK').length;
        let h = '<div class="g4 mb" style="display:grid;gap:12px">' + kp('pri', 'users', 'Siswa', S.length, 'kelas ' + esc(L.d.namaKelas(kid))) + kp('sky', 'file', 'Komponen nilai', K.length, nLJK + ' dari LJK · ' + (K.length - nLJK) + ' manual') + kp('ok', 'trend', 'Rata-rata nilai akhir', R ? fx(R.meanK) : '–', R ? 'sebelum katrol ' + fx(R.meanR) : 'belum ada nilai') + kp('warn', 'checkc', 'Tuntas (KKM ' + kkm() + ')', R ? R.tuntasK + ' / ' + R.n : '–', R ? 'sebelum katrol ' + R.tuntasR : '') + '</div>';
        h += '<div class="seg mb" role="tablist"><button data-tab="rekap" class="' + (self.tab === 'rekap' ? 'on' : '') + '">Rekap nilai</button><button data-tab="komponen" class="' + (self.tab === 'komponen' ? 'on' : '') + '">Komponen &amp; katrol</button></div>';
        if (self.tab === 'rekap') {
          if (!K.length) h += L.kosong('file', 'Belum ada komponen nilai', 'Tambahkan komponen (mis. Ulangan Harian, UTS, UAS). Komponen dapat ditautkan ke ujian LJK sehingga nilainya masuk otomatis setelah LJK dipindai.', '<button class="btn pri" data-a="tambah">' + ic('plus') + ' Tambah komponen nilai</button>');
          else if (!S.length) h += L.kosong('users', 'Kelas belum memiliki siswa', 'Tambahkan siswa di Master Data.');
          else {
            h += '<div class="card pad0"><div class="tw"><table class="t" id="trek"><thead><tr><th>No</th><th>Nama siswa</th>' + K.map(k => '<th class="right">' + esc(k.nama) + '<div class="tiny" style="text-transform:none;letter-spacing:0">' + (+k.bobot || 0) + '% · ' + (k.sumber === 'LJK' ? 'LJK' : 'Manual') + '</div></th>').join('') + '<th class="right">Nilai akhir</th><th>Status</th></tr></thead><tbody>' +
              H.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.s.nama) + '</b><div class="tiny muted mono">' + esc(r.s.nis) + '</div></td>' + K.map(k => '<td class="right">' + sel(r.c[k.id]) + '</td>').join('') +
                '<td class="right">' + (r.akhir == null ? '<span class="muted">—</span>' : '<b style="font-size:1.05rem">' + fx(r.akhir) + '</b>' + (r.akhir > r.awal + 0.005 ? '<div class="tiny muted">asli ' + fx(r.awal) + '</div>' : '')) + '</td><td>' + (r.akhir == null ? '<span class="badge">Belum ada nilai</span>' : (r.tuntas ? '<span class="badge ok">Tuntas</span>' : '<span class="badge err">Remedial</span>') + (r.lengkap ? '' : ' <span class="badge warn" title="Ada komponen yang belum terisi — tidak dihitung 0">Belum lengkap</span>')) + '</td></tr>').join('') + '</tbody></table></div></div>' +
              '<p class="tiny muted mt">Nilai akhir = Σ(bobot × nilai komponen terkatrol) ÷ Σ bobot komponen yang sudah terisi. Komponen yang belum terisi <b>tidak dihitung 0</b> sehingga tidak merugikan siswa. Angka dalam kurung = nilai asli sebelum katrol.</p>';
          }
        } else {
          h += '<div class="g2" style="display:grid;gap:12px">' + K.map(k => {
            const kol = H.kolRaw[k.id], terisi = kol.filter(x => x.v != null).length, dr = kol.filter(x => x.src === 'LJK').length, uj = k.sumber === 'LJK' ? L.d.ujian(k.ujianId) : null;
            return '<div class="card"><div class="row between"><div><b>' + esc(k.nama) + '</b><div class="tiny muted">' + (k.sumber === 'LJK' ? 'Tautan LJK: ' + (uj ? esc(uj.nama) : 'ujian tidak ditemukan') : 'Input / impor manual') + '</div></div><span class="badge pri">' + (+k.bobot || 0) + '%</span></div>' +
              '<div class="small mt">Terisi <b>' + terisi + '</b> dari ' + S.length + ' siswa' + (k.sumber === 'LJK' ? ' (' + dr + ' dari scan LJK)' : '') + '</div><div class="small muted">Katrol: ' + esc(metodeTxt(k)) + '</div>' +
              '<div class="row wrap mt"><button class="btn sm" data-ed="' + k.id + '">' + ic('edit', 14) + ' Ubah</button><button class="btn sm" data-in="' + k.id + '">' + ic('edit', 14) + ' Input nilai</button><button class="btn sm" data-im="' + k.id + '">' + ic('upload', 14) + ' Impor</button><button class="btn sm" data-kt="' + k.id + '">' + ic('trend', 14) + ' Katrol</button><button class="btn sm dng" data-del="' + k.id + '">' + ic('trash', 14) + '</button></div></div>';
          }).join('') +
            '<div class="card" style="border-style:dashed"><div class="row between"><div><b>Nilai akhir</b><div class="tiny muted">Katrol tambahan pada nilai akhir gabungan</div></div></div><div class="small muted mt">Katrol: ' + esc(AK ? metodeTxt(AK) : 'Tanpa katrol') + '</div><div class="row wrap mt"><button class="btn sm" data-kt="AKHIR">' + ic('trend', 14) + ' Atur katrol nilai akhir</button></div></div></div>' +
            (K.length ? '' : L.kosong('file', 'Belum ada komponen nilai', 'Klik “Tambah komponen nilai”.')) +
            '<div class="note warn mt">' + ic('info') + '<div><b>Jaminan rumus katrol.</b> Semua metode memakai pengaman: nilai terkatrol = <code>maks(nilai asli, hasil rumus)</code> dan tidak pernah melebihi 100. Karena itu tidak ada siswa yang nilainya turun, dan urutan peringkat antarsiswa tidak berubah.</div></div>';
        }
        box.innerHTML = h;
      };

      /* ---------- Dialog: komponen ---------- */
      const formKomp = rec => {
        const baru = !rec, dipakai = {}; D.komponen.forEach(k => { if (k.sumber === 'LJK' && (!rec || k.id !== rec.id)) dipakai[k.ujianId] = 1; });
        const ujs = D.ujianTersedia.filter(x => !dipakai[x.id] || (rec && rec.ujianId === x.id));
        const m = L.modal({ title: ic('edit') + ' ' + (baru ? 'Tambah komponen nilai' : 'Ubah komponen nilai'), size: 'w-m',
          body: '<label class="f">Nama komponen <span class="req">*</span></label><input class="in" id="f_nama" value="' + esc(rec ? rec.nama : '') + '" placeholder="mis. Ulangan Harian 1, UTS, Tugas, UAS">' +
            '<label class="f">Sumber nilai</label><select class="in" id="f_src"' + (baru ? '' : ' disabled') + '><option value="LJK"' + (rec && rec.sumber === 'LJK' ? ' selected' : '') + '>Ujian LJK (otomatis dari hasil scan)</option><option value="MANUAL"' + (rec && rec.sumber === 'MANUAL' ? ' selected' : '') + '>Manual (input / impor)</option></select>' +
            '<div id="f_ujw"><label class="f">Tautkan ke ujian</label><select class="in" id="f_uj">' + (ujs.length ? L.opt(ujs, 'id', x => x.nama + (x.tanggal ? ' (' + L.tgl(x.tanggal, true) + ')' : ''), rec ? rec.ujianId : '') : '<option value="">(tidak ada ujian untuk kelas &amp; mapel ini)</option>') + '</select><div class="tiny muted">Siswa yang LJK-nya sudah dipindai terisi otomatis. Siswa tanpa LJK dapat diisi manual.</div></div>' +
            '<label class="f">Bobot (%)</label><input class="in" id="f_bobot" type="number" min="0" max="1000" step="1" value="' + (rec ? rec.bobot : 20) + '"><div class="tiny muted">Bobot dibandingkan antarkomponen (tidak harus berjumlah 100).</div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan</button>' });
        const tampil = () => { m.$('#f_ujw').style.display = m.$('#f_src').value === 'LJK' ? '' : 'none'; }; tampil(); m.$('#f_src').onchange = tampil;
        m.$('#ok').onclick = async () => {
          const src = m.$('#f_src').value;
          const r = { id: rec ? rec.id : '', kelasId: kid, mapelId: mid, nama: m.$('#f_nama').value.trim(), sumber: src, ujianId: src === 'LJK' ? m.$('#f_uj').value : '', bobot: +m.$('#f_bobot').value || 0, katrolMetode: rec ? rec.katrolMetode : 'none', katrolA: rec ? rec.katrolA : 0, katrolB: rec ? rec.katrolB : 0 };
          if (!r.nama) { m.$('#ferr').innerHTML = '<div class="note err">Nama komponen wajib diisi.</div>'; return; }
          if (src === 'LJK' && !r.ujianId) { m.$('#ferr').innerHTML = '<div class="note err">Pilih ujian yang akan ditautkan.</div>'; return; }
          L.btnBusy(m.$('#ok'), true);
          try { await L.api('nilai.komponen.simpan', r); m.close(); L.toast('Komponen disimpan.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: katrol (dengan pratinjau) ---------- */
      const formKatrol = id => {
        const akhir = id === 'AKHIR', kom = akhir ? (akhirRec() || { sumber: 'AKHIR', katrolMetode: 'none', katrolA: 0, katrolB: 0, kelasId: kid, mapelId: mid }) : D.komponen.find(k => k.id === id);
        const H = hitung(), S = siswa();
        const rawKol = () => akhir ? H.rows.map(r => r.antara) : H.kolRaw[id].map(x => x.v);
        const awalKol = akhir ? H.rows.map(r => r.awal) : rawKol();
        const opsi = Object.keys(N.METODE).map(k => '<option value="' + k + '"' + (kom.katrolMetode === k ? ' selected' : '') + '>' + N.METODE[k].t + '</option>').join('');
        const m = L.modal({ title: ic('trend') + ' Katrol — ' + esc(akhir ? 'Nilai akhir' : kom.nama), size: 'w-l',
          body: '<label class="f">Metode katrol</label><select class="in" id="k_m">' + opsi + '</select><div class="tiny muted" id="k_d"></div>' +
            '<div class="g2" style="display:grid;gap:10px"><div id="k_aw"><label class="f" id="k_al"></label><input class="in" type="number" min="0" max="100" step="0.5" id="k_a" value="' + (+kom.katrolA || 0) + '"></div><div id="k_bw"><label class="f" id="k_bl"></label><input class="in" type="number" min="0" max="100" step="0.5" id="k_b" value="' + (+kom.katrolB || 0) + '"></div></div>' +
            '<div class="note ok mt" id="k_ok">' + ic('checkc') + '<div>Tidak ada nilai yang turun.</div></div><div id="k_sum" class="small mt"></div><div class="tw mt" style="max-height:280px;overflow:auto"><table class="t"><thead><tr><th>Siswa</th><th class="right">Sebelum</th><th class="right">Sesudah</th><th class="right">Selisih</th></tr></thead><tbody id="k_tb"></tbody></table></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan katrol</button>' });
        const pratinjau = () => {
          const mt = m.$('#k_m').value, def = N.METODE[mt];
          m.$('#k_d').textContent = def.d; m.$('#k_aw').style.display = def.a ? '' : 'none'; m.$('#k_bw').style.display = def.b ? '' : 'none'; m.$('#k_al').textContent = def.a || ''; m.$('#k_bl').textContent = def.b || '';
          const vals = rawKol(), kat = N.katrol(mt, +m.$('#k_a').value, +m.$('#k_b').value, vals, kkm()), rg = N.ringkas(vals, kat, kkm());
          m.$('#k_ok').style.display = rg && rg.turun ? 'none' : '';
          m.$('#k_sum').innerHTML = rg ? 'Rata-rata <b>' + fx(rg.meanR) + '</b> → <b>' + fx(rg.meanK) + '</b> · terendah ' + fx(rg.minR) + ' → ' + fx(rg.minK) + ' · tertinggi ' + fx(rg.maxR) + ' → ' + fx(rg.maxK) + ' · <b>' + rg.naik + '</b> siswa naik (maks +' + fx(rg.naikMaks) + ') · tuntas ' + rg.tuntasR + ' → <b>' + rg.tuntasK + '</b> dari ' + rg.n + (rg.n > 1 && rg.maxR !== rg.minR && rg.maxK === rg.minK ? '<div class="note warn mt">' + ic('warn') + '<div>Semua nilai menjadi sama. Naikkan <b>nilai tertinggi baru</b> (atau turunkan nilai terendah baru) agar perbedaan antarsiswa tetap terlihat.</div></div>' : '') : '<span class="muted">Belum ada nilai pada komponen ini untuk dipratinjau.</span>';
          m.$('#k_tb').innerHTML = S.map((s, i) => vals[i] == null ? '' : '<tr><td>' + esc(s.nama) + '</td><td class="right">' + fx(vals[i]) + '</td><td class="right"><b>' + fx(kat[i]) + '</b></td><td class="right ' + (kat[i] > vals[i] ? 'oktx' : 'muted') + '">' + (kat[i] > vals[i] + 0.005 ? '+' + fx(kat[i] - vals[i]) : '0') + '</td></tr>').join('');
        };
        m.el.addEventListener('input', pratinjau); m.el.addEventListener('change', pratinjau); pratinjau();
        m.$('#ok').onclick = async () => {
          const r = Object.assign({}, kom, { id: akhir ? (kom.id || '') : kom.id, kelasId: kid, mapelId: mid, katrolMetode: m.$('#k_m').value, katrolA: +m.$('#k_a').value || 0, katrolB: +m.$('#k_b').value || 0 });
          L.btnBusy(m.$('#ok'), true);
          try { await L.api('nilai.komponen.simpan', r); m.close(); L.toast('Katrol disimpan.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: input nilai manual ---------- */
      const inputNilai = id => {
        const k = D.komponen.find(x => x.id === id), H = hitung(), S = siswa(), man = {}; D.manual.forEach(x => { if (x.komponenId === id) man[x.siswaId] = x; });
        const m = L.modal({ title: ic('edit') + ' Input nilai — ' + esc(k.nama), size: 'w-l',
          body: '<div class="tiny muted mb">' + (k.sumber === 'LJK' ? 'Siswa yang LJK-nya sudah dipindai terisi otomatis (terkunci). Isi manual hanya untuk siswa tanpa LJK. ' : '') + 'Kosongkan kolom untuk menghapus nilai. Rentang 0–100; boleh koma/titik.</div><div class="tw" style="max-height:60vh;overflow:auto"><table class="t"><thead><tr><th>No</th><th>Nama siswa</th><th class="right">Dari LJK</th><th style="width:160px">Nilai manual</th></tr></thead><tbody>' +
            S.map((s, i) => { const x = H.kolRaw[id][i], kunci = x.src === 'LJK'; return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.nama) + '<div class="tiny muted mono">' + esc(s.nis) + '</div></td><td class="right">' + (kunci ? '<b>' + fx(x.v) + '</b> ' + sumberBadge(x) : (x.src === 'PROSES' ? sumberBadge(x) : '<span class="muted">—</span>')) + '</td><td><input class="in nv" inputmode="decimal" data-s="' + s.id + '" data-awal="' + (man[s.id] ? man[s.id].nilai : '') + '" value="' + (man[s.id] ? man[s.id].nilai : '') + '"' + (kunci ? ' disabled placeholder="otomatis"' : '') + ' aria-label="Nilai ' + esc(s.nama) + '"></td></tr>'; }).join('') + '</tbody></table></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan nilai</button>' });
        m.el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('nv')) { e.preventDefault(); const a = m.$$('.nv:not(:disabled)'), i = a.indexOf(e.target); if (a[i + 1]) a[i + 1].focus(); } });
        m.$('#ok').onclick = async () => {
          const rows = m.$$('.nv:not(:disabled)').filter(x => x.value.trim() !== x.dataset.awal).map(x => ({ siswaId: x.dataset.s, nilai: x.value.trim().replace(',', '.') }));
          const salah = rows.find(r => r.nilai !== '' && (isNaN(+r.nilai) || +r.nilai < 0 || +r.nilai > 100)); if (salah) { m.$('#ferr').innerHTML = '<div class="note err">Nilai harus angka 0–100.</div>'; return; }
          if (!rows.length) { m.close(); return; }
          L.btnBusy(m.$('#ok'), true);
          try { const r = await L.api('nilai.simpan', { komponenId: id, rows }); m.close(); L.toast(r.disimpan + ' nilai disimpan' + (r.dihapus ? ', ' + r.dihapus + ' dihapus' : '') + '.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: impor ---------- */
      const impor = id => {
        const k = D.komponen.find(x => x.id === id), S = siswa(); let tabel = [], hasil = null;
        const m = L.modal({ title: ic('upload') + ' Impor nilai — ' + esc(k.nama), size: 'w-l',
          body: '<div class="note warn">' + ic('info') + '<div>Berkas CSV / Excel (.xlsx) dengan kolom <b>NIS</b> (atau Nama) dan <b>Nilai</b>. <a href="#" id="tpl">Unduh templat berisi daftar siswa kelas ini</a>.</div></div><label class="f">Pilih berkas</label><input class="in" type="file" id="im_f" accept=".csv,.txt,.tsv,.xlsx,.xls"><label class="f">…atau tempel dari Excel / Sheets</label><textarea class="in" id="im_t" rows="4" placeholder="NIS&#9;Nama&#9;Nilai"></textarea><div id="im_map" class="mt"></div><div id="im_prev" class="mt"></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok" disabled>Terapkan nilai</button>' });
        m.$('#tpl').onclick = e => { e.preventDefault(); L.download(new Blob([L.csv([['NIS', 'Nama', 'Nilai']].concat(S.map(s => [s.nis, s.nama, ''])))], { type: 'text/csv;charset=utf-8' }), 'templat-nilai-' + k.nama.replace(/\s+/g, '-') + '.csv'); };
        const cekMap = () => {
          if (tabel.length < 1) { m.$('#im_map').innerHTML = ''; m.$('#im_prev').innerHTML = ''; m.$('#ok').disabled = true; return; }
          const head = tabel[0], g = N.tebakKolom(head, k.nama), adaHead = g.nis >= 0 || g.nama >= 0 || /nilai|skor/i.test(head.join(' '));
          const pilih = (idn, val, opsi0) => '<select class="in" id="' + idn + '" style="width:auto">' + (opsi0 ? '<option value="-1">(tidak ada)</option>' : '') + head.map((h, i) => '<option value="' + i + '"' + (i === val ? ' selected' : '') + '>' + esc(h || ('Kolom ' + (i + 1))) + '</option>').join('') + '</select>';
          if (!m.$('#im_nis')) m.$('#im_map').innerHTML = '<div class="row wrap"><label class="small">Kolom NIS ' + pilih('im_nis', g.nis, true) + '</label><label class="small">Kolom Nama ' + pilih('im_nm', g.nama, true) + '</label><label class="small">Kolom Nilai ' + pilih('im_nl', g.nilai, false) + '</label><label class="small"><input type="checkbox" id="im_h"' + (adaHead ? ' checked' : '') + '> Baris pertama adalah judul</label></div>';
          const body = tabel.slice(m.$('#im_h').checked ? 1 : 0);
          hasil = N.cocokkan(body, +m.$('#im_nis').value, +m.$('#im_nm').value, +m.$('#im_nl').value, S);
          const ljk = hasil.cocok.filter(x => (D.hasil || []).some(h => k.sumber === 'LJK' && h.ujianId === k.ujianId && h.siswaId === x.siswaId)).length;
          m.$('#im_prev').innerHTML = '<div class="row wrap"><span class="badge ok">' + hasil.cocok.length + ' cocok</span>' + (hasil.gagal.length ? '<span class="badge err">' + hasil.gagal.length + ' dilewati</span>' : '') + (ljk ? '<span class="badge warn">' + ljk + ' siswa sudah punya nilai LJK (LJK diutamakan)</span>' : '') + '</div>' +
            '<div class="tw mt" style="max-height:220px;overflow:auto"><table class="t"><thead><tr><th>Siswa</th><th class="right">Nilai</th></tr></thead><tbody>' + hasil.cocok.slice(0, 80).map(x => '<tr><td>' + esc(x.nama) + ' <span class="tiny muted mono">' + esc(x.nis) + '</span></td><td class="right">' + (x.nilai === '' ? '<span class="muted">(kosong → hapus)</span>' : fx(x.nilai)) + '</td></tr>').join('') + '</tbody></table></div>' +
            (hasil.gagal.length ? '<details class="mt"><summary class="small">Baris yang dilewati (' + hasil.gagal.length + ')</summary><ul class="small">' + hasil.gagal.slice(0, 50).map(x => '<li>Baris ' + x.baris + ' — ' + esc(x.nama || x.nis || '?') + ': ' + esc(x.alasan) + '</li>').join('') + '</ul></details>' : '');
          m.$('#ok').disabled = !hasil.cocok.length;
        };
        m.el.addEventListener('change', e => { if (/^im_(nis|nm|nl|h)$/.test(e.target.id)) cekMap(); });
        m.$('#im_t').addEventListener('input', () => { tabel = N.parseCSV(m.$('#im_t').value); m.$('#im_map').innerHTML = ''; cekMap(); });
        m.$('#im_f').onchange = async e => {
          const f = e.target.files[0]; if (!f) return; m.$('#im_map').innerHTML = '';
          try {
            if (/\.xlsx?$/i.test(f.name)) { await L.libs.xlsx(); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); tabel = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }).filter(r => r.some(c => String(c).trim() !== '')).map(r => r.map(c => String(c).trim())); }
            else tabel = N.parseCSV(await f.text());
            cekMap();
          } catch (err) { m.$('#ferr').innerHTML = '<div class="note err">Gagal membaca berkas: ' + esc(err.message) + '</div>'; }
        };
        m.$('#ok').onclick = async () => {
          if (!hasil || !hasil.cocok.length) return; L.btnBusy(m.$('#ok'), true, 'Menerapkan…');
          try { let simp = 0, hps = 0; for (let i = 0; i < hasil.cocok.length; i += 400) { const r = await L.api('nilai.simpan', { komponenId: id, rows: hasil.cocok.slice(i, i + 400).map(x => ({ siswaId: x.siswaId, nilai: x.nilai })) }); simp += r.disimpan; hps += r.dihapus; } m.close(); L.toast(simp + ' nilai diimpor' + (hps ? ', ' + hps + ' dihapus' : '') + '.', 'ok'); if (await muat()) gambar(); }
          catch (err) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(err.message) + '</div>'; }
        };
      };

      /* ---------- Ekspor ---------- */
      const modelLap = () => {
        const K = komps(), H = hitung(), set = L.d.set(), mp = L.d.namaMapel(mid), kl = L.d.namaKelas(kid);
        return { K, H, set, mp, kl, sekolah: set.namaSekolah || '', meta: [['Mata Pelajaran', mp], ['Kelas', kl], ['Semester', set.semester || ''], ['Tahun Ajaran', set.tahunAjaran || ''], ['KKM', set.kkm], ['Komponen', K.map(k => k.nama + ' (' + (+k.bobot || 0) + '%)').join(', ') || '-'], ['Jumlah Siswa', H.rows.length]] };
      };
      const excel = () => {
        const M = modelLap(), K = M.K, H = M.H, a = akhirRec();
        const rek = [[M.sekolah], ['REKAP PENGOLAHAN NILAI'], []].concat(M.meta, [[], ['No', 'NIPD', 'Nama Siswa'].concat(K.map(k => k.nama + ' (asli)'), K.map(k => k.nama + ' (katrol)'), ['Nilai Asli', 'Nilai Akhir', 'Status'])]);
        H.rows.forEach((r, i) => rek.push([i + 1, r.s.nis, r.s.nama].concat(K.map(k => r.c[k.id].raw == null ? '' : r.c[k.id].raw), K.map(k => r.c[k.id].kat == null ? '' : r.c[k.id].kat), [r.awal == null ? '' : r.awal, r.akhir == null ? '' : r.akhir, r.akhir == null ? 'Belum ada nilai' : r.tuntas ? 'Tuntas' : 'Remedial'])));
        const kmp = [['Komponen', 'Sumber', 'Ujian LJK', 'Bobot (%)', 'Katrol']].concat(K.map(k => [k.nama, k.sumber === 'LJK' ? 'LJK' : 'Manual', k.sumber === 'LJK' ? ((L.d.ujian(k.ujianId) || {}).nama || '') : '', +k.bobot || 0, metodeTxt(k)]), [['Nilai Akhir', '', '', '', a ? metodeTxt(a) : 'Tanpa katrol']]);
        L.exportBuku('Pengolahan-Nilai-' + M.kl.replace(/\s+/g, '') + '-' + M.mp.replace(/\s+/g, ''), [{ nama: 'Rekap Nilai', rows: rek }, { nama: 'Komponen', rows: kmp }]);
      };
      const cetak = () => {
        const M = modelLap(), K = M.K, H = M.H, R = L.laporan, k = K.length;
        if (!k || !H.rows.length) { L.toast('Belum ada komponen/siswa untuk dicetak.', 'warn'); return; }
        const sisa = 100 - 5 - 29 - 9 - 12, w = [5, 29].concat(K.map(() => sisa / k), [9, 12]);
        const head = '<tr>' + R.k.th('No') + R.k.th('Nama Siswa') + K.map(x => R.k.th(esc(x.nama) + '<br><span style="font-weight:400">' + (+x.bobot || 0) + '%</span>')).join('') + R.k.th('Nilai Akhir') + R.k.th('Status') + '</tr>';
        const rows = H.rows.map((r, i) => '<tr>' + R.k.td(i + 1, 'c') + R.k.td(esc(r.s.nama)) + K.map(x => R.k.td(r.c[x.id].raw == null ? '-' : fx(r.c[x.id].kat), 'c')).join('') + R.k.td(r.akhir == null ? '-' : fx(r.akhir), 'c b') + R.k.td(r.akhir == null ? '-' : r.tuntas ? 'TUNTAS' : 'REMEDIAL', 'c b ' + (r.tuntas ? 'hjo' : 'mrh')) + '</tr>');
        const rg = H.ringkas, blok = [{ h: R.kop(M.sekolah, 'REKAP PENGOLAHAN NILAI', M.meta) }, { h: R.k.h('RINGKASAN') + '<ul class="lt-ul"><li>Rata-rata nilai akhir : ' + (rg ? fx(rg.meanK) : '-') + '</li><li>Ketuntasan : ' + (rg ? rg.tuntasK + ' dari ' + rg.n + ' siswa' : '-') + '</li><li>Katrol : tidak ada nilai siswa yang diturunkan</li></ul>' }, { judul: R.k.h('DAFTAR NILAI'), cls: '', w, head, rows }];
        R.cetak(blok, (M.sekolah || 'Sekolah') + ' — Rekap Pengolahan Nilai');
      };

      /* ---------- Event ---------- */
      const root = $('#pg') || document;
      this._klik = async e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.tab) { self.tab = t.dataset.tab; gambar(); return; }
        if (t.dataset.a === 'tambah') { if (D) formKomp(null); return; }
        if (t.dataset.a === 'xls') { if (D) excel(); return; }
        if (t.dataset.a === 'pdf') { if (D) cetak(); return; }
        if (t.dataset.ed) return formKomp(D.komponen.find(k => k.id === t.dataset.ed));
        if (t.dataset.in) return inputNilai(t.dataset.in);
        if (t.dataset.im) return impor(t.dataset.im);
        if (t.dataset.kt) return formKatrol(t.dataset.kt);
        if (t.dataset.del) { const k = D.komponen.find(x => x.id === t.dataset.del); if (await L.confirm('Hapus komponen nilai?', 'Komponen <b>' + esc(k.nama) + '</b> beserta seluruh nilai manualnya akan dihapus. Nilai hasil scan LJK tidak terhapus.', 'Hapus', true)) { try { await L.api('nilai.komponen.hapus', { id: k.id }); L.toast('Komponen dihapus.', 'ok'); if (await muat()) gambar(); } catch (err) { L.toast(err.message, 'err'); } } }
      };
      root.onclick = this._klik;
      if (await muat() && $('#nbox')) gambar();
    }
  };
})();
