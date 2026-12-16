/* ============================================================
   ANALISIS RAPOR PENDIDIKAN (v8.732) -- menu "Rapor Pendidikan" di hub Kepala Madrasah (dekat Dokumen Kepala). Admin & Kepala.
   Fungsi: (1) menyimpan hasil Rapor Pendidikan per TAHUN (daftar indikator yang bisa diubah tiap tahun: skor, kategori, pembanding),
   (2) analisis: ringkasan, perbandingan antar tahun, daftar prioritas pembenahan, (3) rencana perbaikan yang bisa dikirim ke RKT
   (dokumen_kepala_v1/rkt/<tahun ajaran>) sesuai skema Rules RKT yang sudah ada, (4) laporan siap cetak untuk Kepala.
   - Daftar indikator TIDAK ditanam di kode: ketik / tempel teks / unggah CSV, dan "Salin daftar indikator" dari tahun sebelumnya.
   - Kategori (Baik/Sedang/Kurang) sebaiknya diisi sesuai yang tampil di Rapor Pendidikan; bila kosong dan skor ada, kategori diperkirakan
     dari "ambang bantu" (bisa diubah) dan diberi tanda ~.
   - Data: rapor_pendidikan/<tahun> (lihat rules-rapor-pendidikan_v8.732.txt). Satu-satunya tulisan lain: entri RKT yang dikirim sendiri.
   Dimuat SESUDAH app.js (lihat index.html).
============================================================ */
(function () {
  'use strict';

  var WARNA = { Baik: '#059669', Sedang: '#d97706', Kurang: '#dc2626' };
  var KATEGORI = ['Baik', 'Sedang', 'Kurang'];
  var RP = { all: {}, tahun: '', tab: 'data', draft: null, dirty: false, rencana: [], dirtyR: false, banding: '', rktTa: '', memuat: false, impor: 'tambah' };

  function el(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function nz(v) { if (v === '' || v == null) return null; var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function f1(n) { return n == null ? '-' : (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function normNama(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function uid() { return db.ref('rapor_pendidikan').push().key; }
  function bolehTulis() { return v4IsAdmin() || v4IsHead(); }
  window.raporPendidikanBolehBuka = function () { return v4IsAdmin() || v4IsHead(); };

  function tahunDaftar() {
    var now = new Date().getFullYear(), set = {};
    for (var y = now + 1; y >= now - 4; y--) set[y] = true;
    Object.keys(RP.all).forEach(function (k) { set[k] = true; });
    return Object.keys(set).sort(function (a, b) { return b - a; });
  }
  function tahunAdaData() { return Object.keys(RP.all).filter(function (k) { return RP.all[k] && RP.all[k].indikator && Object.keys(RP.all[k].indikator).length; }).sort(); }

  // ---------- Data <-> draf ----------
  function ambilDraf(tahun) {
    var d = RP.all[tahun] || {}, rows = [];
    var ind = d.indikator || {};
    Object.keys(ind).forEach(function (id) {
      var r = ind[id];
      rows.push({ id: id, kelompok: r.kelompok || '', nama: r.nama || '', skor: r.skor == null ? '' : String(r.skor), kategori: r.kategori || '', pembanding: r.pembanding == null ? '' : String(r.pembanding), urut: r.urut == null ? 9999 : r.urut });
    });
    rows.sort(function (a, b) { return a.urut - b.urut; });
    var rc = [], rn = d.rencana || {};
    Object.keys(rn).forEach(function (id) { var r = rn[id]; rc.push({ id: id, indikatorId: r.indikatorId || '', indikatorNama: r.indikatorNama || '', masalah: r.masalah || '', tindakan: r.tindakan || '', pj: r.pj || '', tenggat: r.tenggat || '', target: r.target || '', rktId: r.rktId || '', rktTa: r.rktTa || '' }); });
    return { rows: rows, ambang: { baik: d.ambang && d.ambang.baik != null ? d.ambang.baik : 70, sedang: d.ambang && d.ambang.sedang != null ? d.ambang.sedang : 50 }, pembLabel: d.pembLabel || '', rencana: rc };
  }
  function pakaiTahun(tahun) {
    RP.tahun = tahun;
    var dr = ambilDraf(tahun);
    RP.draft = dr; RP.rencana = dr.rencana; RP.dirty = false; RP.dirtyR = false;
    var ada = tahunAdaData().filter(function (y) { return y < tahun; });
    RP.banding = ada.length ? ada[ada.length - 1] : '';
  }

  // ---------- Perhitungan ----------
  function kategoriEfektif(r, ambang) {
    if (r.kategori) return { k: r.kategori, kira: false };
    var s = nz(r.skor); if (s == null) return { k: '', kira: false };
    return { k: s >= ambang.baik ? 'Baik' : (s >= ambang.sedang ? 'Sedang' : 'Kurang'), kira: true };
  }
  function barisTahun(tahun) {   // tahun terpilih memakai DRAF (layar), tahun lain memakai data tersimpan
    if (tahun === RP.tahun && RP.draft) return { rows: RP.draft.rows, ambang: RP.draft.ambang };
    var d = ambilDraf(tahun); return { rows: d.rows, ambang: d.ambang };
  }
  function petaTahun(tahun) { var m = {}, b = barisTahun(tahun); b.rows.forEach(function (r) { if (normNama(r.nama)) m[normNama(r.nama)] = r; }); return m; }
  function analisis() {
    var b = barisTahun(RP.tahun), prev = RP.banding ? petaTahun(RP.banding) : {};
    var tahunUrut = tahunAdaData().filter(function (y) { return y <= RP.tahun; });
    if (tahunUrut.indexOf(RP.tahun) < 0) tahunUrut.push(RP.tahun);
    tahunUrut = tahunUrut.slice(-5);
    var peta = {}; tahunUrut.forEach(function (y) { peta[y] = petaTahun(y); });
    var out = b.rows.filter(function (r) { return normNama(r.nama); }).map(function (r) {
      var s = nz(r.skor), p = prev[normNama(r.nama)], ps = p ? nz(p.skor) : null, pb = nz(r.pembanding), ke = kategoriEfektif(r, b.ambang);
      var seri = tahunUrut.map(function (y) { var x = peta[y][normNama(r.nama)]; return x ? nz(x.skor) : null; });
      return { kelompok: r.kelompok, nama: r.nama, skor: s, kat: ke.k, kira: ke.kira, prev: ps, delta: (s != null && ps != null) ? s - ps : null, pemb: pb, gap: (s != null && pb != null) ? s - pb : null, seri: seri };
    });
    var cnt = { Baik: 0, Sedang: 0, Kurang: 0, Belum: 0 }, sum = 0, n = 0;
    out.forEach(function (o) { if (o.kat) cnt[o.kat]++; else cnt.Belum++; if (o.skor != null) { sum += o.skor; n++; } });
    // prioritas pembenahan: kategori + penurunan + selisih terhadap pembanding + skor rendah
    var prio = out.map(function (o) {
      var sc = 0, alasan = [];
      if (o.kat === 'Kurang') { sc += 3; alasan.push('kategori Kurang'); } else if (o.kat === 'Sedang') { sc += 1.5; alasan.push('kategori Sedang'); }
      if (o.delta != null && o.delta < 0) { sc += Math.min(3, -o.delta / 5); alasan.push('turun ' + f1(-o.delta) + ' poin dari ' + RP.banding); }
      if (o.gap != null && o.gap < 0) { sc += Math.min(3, -o.gap / 5); alasan.push(f1(-o.gap) + ' poin di bawah pembanding'); }
      if (o.skor != null) sc += (100 - Math.min(100, o.skor)) / 50;
      return { o: o, sc: sc, alasan: alasan };
    }).filter(function (x) { return x.alasan.length; }).sort(function (a, b) { return b.sc - a.sc; });
    return { rows: out, cnt: cnt, rata: n ? sum / n : null, prio: prio, tahunUrut: tahunUrut, ambang: b.ambang };
  }

  // ---------- Muat & kerangka ----------
  window.raporPendidikanBuka = function () {
    var t = el('pageTitle'); if (t) t.innerHTML = 'Rapor Pendidikan';
    RP.memuat = true; render();
    db.ref('rapor_pendidikan').once('value').then(function (s) {
      RP.all = s.val() || {};
      var tahun = RP.tahun || (function () { var a = tahunAdaData(); return a.length ? a[a.length - 1] : String(new Date().getFullYear()); })();
      pakaiTahun(tahun);
      RP.rktTa = RP.rktTa || taRktDefault();
      RP.memuat = false; render();
    }).catch(function (e) { RP.memuat = false; render(); toast('Gagal memuat Rapor Pendidikan: ' + ((e && e.message) || e), true); });
  };
  function taRktDefault() {
    var ta = (typeof getTahunAjaran === 'function') ? String(getTahunAjaran()) : '';
    var m = /^(\d{4})\/(\d{4})$/.exec(ta); if (!m) return '';
    return (parseInt(m[1], 10) + 1) + '-' + (parseInt(m[2], 10) + 1);   // rapor tahun ini -> bahan perencanaan tahun ajaran berikutnya
  }
  function taRktOpsi() {
    var ta = (typeof getTahunAjaran === 'function') ? String(getTahunAjaran()) : '', m = /^(\d{4})\/(\d{4})$/.exec(ta); if (!m) return [];
    var a = parseInt(m[1], 10); return [a + '-' + (a + 1), (a + 1) + '-' + (a + 2)];
  }
  window.raporPendidikanTab = function (t) { RP.tab = t; render(); };
  window.raporPendidikanTahun = function (y) {
    if ((RP.dirty || RP.dirtyR) && typeof doubleConfirm === 'function' && !doubleConfirm('Ada perubahan yang belum disimpan. Pindah tahun dan buang perubahan?')) { render(); return; }
    pakaiTahun(y); render();
  };
  window.raporPendidikanBanding = function (y) { RP.banding = y; render(); };

  function render() {
    var root = el('rpRoot'); if (!root) return;
    var sub = el('rpSub'); if (sub) sub.textContent = 'Simpan hasil Rapor Pendidikan tiap tahun, bandingkan, tentukan prioritas pembenahan, dan jadikan rencana kerja.';
    if (RP.memuat) { root.innerHTML = '<p class="nilai-kosong">Memuat…</p>'; return; }
    var yrs = tahunDaftar();
    var tabs = [['data', '🗂️ Data'], ['analisis', '📊 Analisis'], ['rencana', '🛠️ Rencana'], ['laporan', '🖨️ Laporan']];
    var h = '<div class="sr-kepala"><label class="label" style="margin:0;">Tahun Rapor</label><select class="field" style="max-width:130px;" onchange="raporPendidikanTahun(this.value)">' +
      yrs.map(function (y) { return '<option value="' + y + '"' + (y === RP.tahun ? ' selected' : '') + '>' + y + (RP.all[y] ? ' •' : '') + '</option>'; }).join('') + '</select>' +
      '<span class="text-muted" style="font-size:12px;">• = sudah ada data</span></div>' +
      '<div class="sr-tabs">' + tabs.map(function (t) { return '<button type="button" class="btn ' + (RP.tab === t[0] ? 'btn-primary' : 'btn-soft') + '" onclick="raporPendidikanTab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>';
    if (RP.tab === 'data') h += renderData();
    else if (RP.tab === 'analisis') h += renderAnalisis();
    else if (RP.tab === 'rencana') h += renderRencana();
    else h += renderLaporan();
    root.innerHTML = h;
  }

  // ---------- TAB DATA ----------
  function renderData() {
    var d = RP.draft, h = '';
    var sebelum = tahunAdaData().filter(function (y) { return y < RP.tahun; });
    if (!d.rows.length) {
      h += '<p class="nilai-info">Belum ada indikator untuk tahun ' + RP.tahun + '. ' + (sebelum.length ? 'Anda bisa menyalin <b>daftar indikator</b> tahun ' + sebelum[sebelum.length - 1] + ' (skornya dikosongkan), lalu mengisi skor tahun ini.' : 'Ketik satu per satu, atau tempel/unggah dari file.') + '</p>';
    }
    h += '<div class="sr-aksi" style="margin:0 0 10px;">' +
      (sebelum.length ? '<button type="button" class="btn btn-soft" onclick="raporPendidikanSalinDaftar()">📋 Salin daftar dari ' + sebelum[sebelum.length - 1] + '</button>' : '') +
      '<button type="button" class="btn btn-soft" onclick="raporPendidikanTambah()">➕ Tambah indikator</button>' +
      '<button type="button" class="btn btn-soft" onclick="raporPendidikanImpor()">📥 Tempel / unggah data</button></div>';
    h += '<div class="rp-ambang"><span>Pembanding:</span><input class="field rp-in" style="max-width:150px;" placeholder="mis. Kab/Kota" maxlength="40" value="' + esc(d.pembLabel) + '" oninput="raporPendidikanEditMeta(\'pembLabel\',this.value)">' +
      '<span>Ambang bantu — Baik ≥</span><input class="field rp-in" type="number" style="max-width:70px;" value="' + d.ambang.baik + '" oninput="raporPendidikanEditMeta(\'baik\',this.value)">' +
      '<span>Sedang ≥</span><input class="field rp-in" type="number" style="max-width:70px;" value="' + d.ambang.sedang + '" oninput="raporPendidikanEditMeta(\'sedang\',this.value)"></div>' +
      '<p class="rj-info">Isi <b>Kategori</b> sesuai yang tampil di Rapor Pendidikan. Ambang bantu hanya dipakai bila Kategori dikosongkan (hasilnya diberi tanda ~).</p>';
    if (d.rows.length) {
      var kel = {}; d.rows.forEach(function (r) { if (r.kelompok) kel[r.kelompok] = true; });
      h += '<datalist id="rpKel">' + Object.keys(kel).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>';
      h += '<div class="jr-scroll"><table class="jr-tbl rp-edit"><thead><tr><th>Kelompok</th><th style="min-width:210px;">Indikator</th><th>Skor</th><th>Kategori</th><th>Pembanding</th><th></th></tr></thead><tbody>';
      d.rows.forEach(function (r, i) {
        h += '<tr><td><input class="field rp-in" list="rpKel" maxlength="80" value="' + esc(r.kelompok) + '" oninput="raporPendidikanEdit(' + i + ',\'kelompok\',this.value)"></td>' +
          '<td><input class="field rp-in" maxlength="150" value="' + esc(r.nama) + '" oninput="raporPendidikanEdit(' + i + ',\'nama\',this.value)"></td>' +
          '<td><input class="field rp-in rp-num" type="text" inputmode="decimal" value="' + esc(r.skor) + '" oninput="raporPendidikanEdit(' + i + ',\'skor\',this.value)"></td>' +
          '<td><select class="field rp-in" onchange="raporPendidikanEdit(' + i + ',\'kategori\',this.value)"><option value="">—</option>' + KATEGORI.map(function (k) { return '<option' + (r.kategori === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></td>' +
          '<td><input class="field rp-in rp-num" type="text" inputmode="decimal" value="' + esc(r.pembanding) + '" oninput="raporPendidikanEdit(' + i + ',\'pembanding\',this.value)"></td>' +
          '<td><button type="button" class="btn btn-danger rp-x" title="Hapus baris" onclick="raporPendidikanHapusBaris(' + i + ')">🗑️</button></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '<div class="sr-aksi"><button type="button" id="rpBtnSimpan" class="btn btn-success" onclick="raporPendidikanSimpan()">💾 Simpan data ' + RP.tahun + '</button>' + (RP.dirty ? '<span class="text-muted" style="align-self:center;">● ada perubahan belum disimpan</span>' : '') + '</div>';
    return h;
  }
  window.raporPendidikanEdit = function (i, f, v) { var r = RP.draft.rows[i]; if (!r) return; r[f] = v; RP.dirty = true; };
  window.raporPendidikanEditMeta = function (f, v) {
    if (f === 'pembLabel') RP.draft.pembLabel = v; else { var n = nz(v); if (n != null) RP.draft.ambang[f] = n; }
    RP.dirty = true;
  };
  window.raporPendidikanTambah = function () { RP.draft.rows.push({ id: '', kelompok: (RP.draft.rows.length ? RP.draft.rows[RP.draft.rows.length - 1].kelompok : ''), nama: '', skor: '', kategori: '', pembanding: '', urut: RP.draft.rows.length }); RP.dirty = true; render(); };
  window.raporPendidikanHapusBaris = function (i) { RP.draft.rows.splice(i, 1); RP.dirty = true; render(); };
  window.raporPendidikanSalinDaftar = function () {
    var sebelum = tahunAdaData().filter(function (y) { return y < RP.tahun; }); if (!sebelum.length) return;
    if (RP.draft.rows.length && typeof doubleConfirm === 'function' && !doubleConfirm('Daftar indikator tahun ini sudah ada. Ganti dengan daftar tahun ' + sebelum[sebelum.length - 1] + '?')) return;
    var src = ambilDraf(sebelum[sebelum.length - 1]);
    RP.draft.rows = src.rows.map(function (r, i) { return { id: '', kelompok: r.kelompok, nama: r.nama, skor: '', kategori: '', pembanding: '', urut: i }; });
    RP.draft.ambang = src.ambang; RP.draft.pembLabel = src.pembLabel; RP.dirty = true; render();
    toast('📋 Daftar indikator disalin. Isi skor tahun ini lalu Simpan.');
  };

  function siapTulis() {
    var f = v4IsAdmin() ? window.kredAdminSiap : (window.kredKepsekSiap || window.kredKepalaSiap);
    try { return (typeof f === 'function') ? Promise.resolve(f()) : Promise.resolve(true); } catch (e) { return Promise.resolve(true); }
  }
  function oleh() { return (currentUser && currentUser.name) || ''; }

  window.raporPendidikanSimpan = function () {
    if (!bolehTulis()) return toast('Hanya Admin atau Kepala Madrasah yang bisa menyimpan.', true);
    var d = RP.draft, ind = {}, urut = 0, ganda = {}, adaGanda = false, skorSalah = '';
    d.rows.forEach(function (r) {
      var nama = (r.nama || '').trim(); if (!nama) return;
      var k = normNama(nama); if (ganda[k]) adaGanda = true; ganda[k] = true;
      var id = r.id || uid(); r.id = id;
      var o = { nama: nama.slice(0, 150), urut: urut++ };
      if ((r.kelompok || '').trim()) o.kelompok = r.kelompok.trim().slice(0, 80);
      var s = nz(r.skor);
      if (s != null) { if (s < 0 || s > 1000) skorSalah = skorSalah || nama; else o.skor = s; }
      if (r.kategori) o.kategori = r.kategori;
      var p = nz(r.pembanding); if (p != null) { if (p < 0 || p > 1000) skorSalah = skorSalah || nama; else o.pembanding = p; }
      ind[id] = o;
    });
    if (skorSalah) return toast('Skor/pembanding "' + skorSalah + '" di luar rentang 0–1000.', true);
    if (adaGanda) return toast('Ada nama indikator yang sama. Samakan atau hapus yang dobel agar perbandingan antar tahun tepat.', true);
    if (!Object.keys(ind).length) return toast('Belum ada indikator untuk disimpan.', true);
    var upd = { indikator: ind, ambang: { baik: d.ambang.baik, sedang: d.ambang.sedang }, updatedAt: new Date().toISOString(), updatedBy: oleh().slice(0, 100) };
    if ((d.pembLabel || '').trim()) upd.pembLabel = d.pembLabel.trim().slice(0, 40);
    if (isBusy('rpSimpan')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el('rpBtnSimpan'); setBusy('rpSimpan', btn);
    siapTulis().then(function () { return db.ref('rapor_pendidikan/' + RP.tahun).update(upd); }).then(function () {
      clearBusy('rpSimpan', btn);
      var cur = RP.all[RP.tahun] || {}; cur.indikator = ind; cur.ambang = upd.ambang; cur.pembLabel = upd.pembLabel || ''; RP.all[RP.tahun] = cur;
      RP.dirty = false; if (typeof addLog === 'function') addLog('simpan_rapor_pendidikan', 'Tahun ' + RP.tahun + ' - ' + Object.keys(ind).length + ' indikator');
      toast('✅ Data Rapor Pendidikan ' + RP.tahun + ' tersimpan.'); render();
    }).catch(function (e) { clearBusy('rpSimpan', btn); toast('Gagal menyimpan: ' + ((e && e.message) || e), true); });
  };

  // ---------- Impor (tempel / unggah) ----------
  window.raporPendidikanImpor = function () {
    el('rpModalIsi').innerHTML = '<h4 style="font-weight:700;margin-bottom:8px;">📥 Tempel / unggah data indikator</h4>' +
      '<p class="rj-info">Satu indikator per baris, kolom dipisah <b>tab</b> (tempel dari Excel), <b>;</b> atau <b>|</b>:<br><code>Kelompok ; Nama indikator ; Skor ; Kategori ; Pembanding</code><br>Kategori &amp; Pembanding boleh kosong. Format <code>Nama ; Skor</code> juga diterima. Baris judul diabaikan otomatis. Angka desimal boleh memakai koma.</p>' +
      '<input type="file" id="rpFile" accept=".csv,.txt,text/csv,text/plain" class="field" onchange="raporPendidikanBacaFile(this)" style="margin-bottom:8px;">' +
      '<textarea id="rpTeks" class="field" rows="8" placeholder="Literasi ; Kemampuan literasi ; 62,5 ; Sedang\nNumerasi ; Kemampuan numerasi ; 48 ; Kurang"></textarea>' +
      '<div style="margin:8px 0;font-size:13px;"><label style="margin-right:14px;"><input type="radio" name="rpMode" value="tambah" checked> Tambahkan / perbarui (cocokkan nama)</label><label><input type="radio" name="rpMode" value="ganti"> Ganti semua</label></div>' +
      '<div class="sr-aksi"><button type="button" class="btn btn-primary" onclick="raporPendidikanTerapkanImpor()">✅ Terapkan</button><button type="button" class="btn btn-soft" onclick="raporPendidikanTutupModal()">✖️ Batal</button></div>';
    el('rpModal').classList.add('show');
  };
  window.raporPendidikanTutupModal = function () { var m = el('rpModal'); if (m) m.classList.remove('show'); };
  window.raporPendidikanBacaFile = function (inp) {
    var f = inp.files && inp.files[0]; if (!f) return;
    var rd = new FileReader(); rd.onload = function () { el('rpTeks').value = String(rd.result || '').replace(/^\uFEFF/, ''); }; rd.readAsText(f);
  };
  function katDari(s) {
    var t = String(s || '').toLowerCase().trim();
    if (/^(baik|hijau|tinggi)/.test(t)) return 'Baik'; if (/^(sedang|kuning|cukup)/.test(t)) return 'Sedang'; if (/^(kurang|merah|rendah)/.test(t)) return 'Kurang'; return '';
  }
  function parseTeks(teks) {
    var baris = String(teks || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean), hasil = [], lewat = 0;
    var delim = /\t/.test(teks) ? '\t' : (/;/.test(teks) ? ';' : (/\|/.test(teks) ? '|' : ','));
    baris.forEach(function (ln, idx) {
      var c = ln.split(delim).map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
      var kel = '', nama = '', skor = null, kat = '', pemb = null, ok = true;
      if (c.length >= 4) { kel = c[0]; nama = c[1]; skor = nz(c[2]); kat = katDari(c[3]); pemb = nz(c[4]); }
      else if (c.length === 3) {
        if (nz(c[1]) != null && nz(c[2]) == null) { nama = c[0]; skor = nz(c[1]); kat = katDari(c[2]); } else { kel = c[0]; nama = c[1]; skor = nz(c[2]); }
      } else if (c.length === 2) { nama = c[0]; skor = nz(c[1]); } else ok = false;
      if (!ok || !nama) { lewat++; return; }
      var ada = (c.length >= 4 ? c[2] : (c.length === 2 ? c[1] : c[2]));
      if (idx === 0 && skor == null && !katDari(ada) && /indikator|nama|skor|kelompok/i.test(ln)) return;   // baris judul
      if (skor != null && (skor < 0 || skor > 1000)) { lewat++; return; }
      hasil.push({ kelompok: kel, nama: nama, skor: skor, kategori: kat, pembanding: pemb });
    });
    return { rows: hasil, lewat: lewat };
  }
  window.raporPendidikanTerapkanImpor = function () {
    var p = parseTeks(el('rpTeks').value), mode = (document.querySelector('input[name="rpMode"]:checked') || {}).value || 'tambah';
    if (!p.rows.length) return toast('Tidak ada baris yang bisa dibaca. Periksa format kolom.', true);
    if (mode === 'ganti') RP.draft.rows = [];
    var peta = {}; RP.draft.rows.forEach(function (r) { peta[normNama(r.nama)] = r; });
    var baru = 0, ubah = 0;
    p.rows.forEach(function (x) {
      var r = peta[normNama(x.nama)];
      if (r) { if (x.kelompok) r.kelompok = x.kelompok; if (x.skor != null) r.skor = String(x.skor); if (x.kategori) r.kategori = x.kategori; if (x.pembanding != null) r.pembanding = String(x.pembanding); ubah++; }
      else { RP.draft.rows.push({ id: '', kelompok: x.kelompok, nama: x.nama, skor: x.skor == null ? '' : String(x.skor), kategori: x.kategori, pembanding: x.pembanding == null ? '' : String(x.pembanding), urut: RP.draft.rows.length }); baru++; }
    });
    RP.dirty = true; window.raporPendidikanTutupModal(); render();
    toast('📥 ' + baru + ' ditambah, ' + ubah + ' diperbarui' + (p.lewat ? ', ' + p.lewat + ' baris dilewati' : '') + '. Periksa lalu Simpan.');
  };

  // ---------- TAB ANALISIS ----------
  function spark(seri) {
    var pts = seri.map(function (v, i) { return v == null ? null : { i: i, v: v }; }).filter(Boolean);
    if (pts.length < 2) return '<span class="text-muted">—</span>';
    var mn = Math.min.apply(null, pts.map(function (p) { return p.v; })), mx = Math.max.apply(null, pts.map(function (p) { return p.v; })), w = 64, hh = 20, sp = mx - mn || 1, n = Math.max(1, seri.length - 1);
    var d = pts.map(function (p) { return (2 + p.i * (w - 4) / n).toFixed(1) + ',' + (hh - 2 - (p.v - mn) * (hh - 4) / sp).toFixed(1); }).join(' ');
    var last = pts[pts.length - 1], up = pts[pts.length - 1].v >= pts[0].v;
    return '<svg width="' + w + '" height="' + hh + '" viewBox="0 0 ' + w + ' ' + hh + '" aria-hidden="true"><polyline fill="none" stroke="' + (up ? '#059669' : '#dc2626') + '" stroke-width="1.8" points="' + d + '"/><circle cx="' + (2 + last.i * (w - 4) / n).toFixed(1) + '" cy="' + (hh - 2 - (last.v - mn) * (hh - 4) / sp).toFixed(1) + '" r="2.4" fill="' + (up ? '#059669' : '#dc2626') + '"/></svg>';
  }
  function chipKat(k, kira) { return k ? '<span class="rp-kat" style="background:' + WARNA[k] + ';">' + (kira ? '~' : '') + k + '</span>' : '<span class="text-muted">—</span>'; }
  function delta(d) { return d == null ? '<span class="text-muted">—</span>' : '<span style="color:' + (d > 0 ? '#059669' : (d < 0 ? '#dc2626' : 'inherit') ) + ';font-weight:700;">' + (d > 0 ? '▲ +' : (d < 0 ? '▼ ' : '')) + f1(d) + '</span>'; }

  function renderAnalisis() {
    var a = analisis();
    if (!a.rows.length) return '<p class="nilai-kosong">Belum ada indikator untuk tahun ' + RP.tahun + '. Isi di tab Data.</p>';
    var prevOpsi = tahunAdaData().filter(function (y) { return y < RP.tahun; });
    var h = '<div class="sr-ringkas rp-ring4"><div><b>' + a.rows.length + '</b><span>indikator</span></div>' +
      '<div><b style="color:' + WARNA.Baik + '">' + a.cnt.Baik + '</b><span>Baik</span></div><div><b style="color:' + WARNA.Sedang + '">' + a.cnt.Sedang + '</b><span>Sedang</span></div><div><b style="color:' + WARNA.Kurang + '">' + a.cnt.Kurang + '</b><span>Kurang</span></div></div>' +
      '<p class="rj-info">Rata-rata skor: <b>' + f1(a.rata) + '</b>' + (a.cnt.Belum ? ' • ' + a.cnt.Belum + ' indikator belum berskor/berkategori' : '') + ' • ~ = kategori diperkirakan dari ambang bantu.</p>';
    // prioritas
    h += '<h4 class="sr-judul">🎯 Prioritas pembenahan</h4>';
    if (!a.prio.length) h += '<p class="nilai-kosong" style="padding:10px;">Tidak ada indikator yang perlu diprioritaskan (semua Baik dan tidak menurun).</p>';
    else {
      h += '<ol class="rp-prio">' + a.prio.slice(0, 8).map(function (x) {
        return '<li><b>' + esc(x.o.nama) + '</b> ' + chipKat(x.o.kat, x.o.kira) + (x.o.skor != null ? ' <span class="text-muted">skor ' + f1(x.o.skor) + '</span>' : '') + '<div class="rp-alasan">' + esc(x.alasan.join(' • ')) + '</div></li>';
      }).join('') + '</ol>';
    }
    // tabel perbandingan
    h += '<h4 class="sr-judul">📈 Perbandingan antar tahun</h4><div class="sr-kepala"><label class="label" style="margin:0;">Bandingkan dengan</label><select class="field" style="max-width:120px;" onchange="raporPendidikanBanding(this.value)"><option value="">—</option>' + prevOpsi.map(function (y) { return '<option' + (y === RP.banding ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
    h += '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Indikator</th>' + a.tahunUrut.map(function (y) { return '<th class="sr-ang">' + y + '</th>'; }).join('') + '<th class="sr-ang">Δ</th><th>Kategori</th><th class="sr-ang">vs pembanding</th><th>Tren</th></tr></thead><tbody>';
    var kelPrev = null;
    a.rows.forEach(function (o) {
      if (o.kelompok !== kelPrev) { h += '<tr class="rp-kel"><td colspan="' + (a.tahunUrut.length + 5) + '">' + esc(o.kelompok || 'Tanpa kelompok') + '</td></tr>'; kelPrev = o.kelompok; }
      h += '<tr><td>' + esc(o.nama) + '</td>' + o.seri.map(function (v) { return '<td class="sr-ang">' + (v == null ? '-' : f1(v)) + '</td>'; }).join('') + '<td class="sr-ang">' + delta(o.delta) + '</td><td>' + chipKat(o.kat, o.kira) + '</td><td class="sr-ang">' + delta(o.gap) + '</td><td>' + spark(o.seri) + '</td></tr>';
    });
    return h + '</tbody></table></div>' + ((RP.dirty) ? '<p class="rj-info">⚠️ Analisis memakai data di layar yang belum disimpan.</p>' : '');
  }

  // ---------- TAB RENCANA ----------
  function renderRencana() {
    var a = analisis(), d = RP.draft, h = '';
    if (!d.rows.length) return '<p class="nilai-kosong">Isi data indikator tahun ' + RP.tahun + ' dulu di tab Data.</p>';
    var opsiInd = d.rows.filter(function (r) { return normNama(r.nama); });
    h += '<p class="nilai-info">Susun rencana perbaikan dari indikator yang perlu dibenahi. Rencana yang sudah lengkap dapat <b>dikirim ke RKT</b> (Dokumen Kepala) sebagai program kerja.</p>';
    h += '<div class="sr-aksi" style="margin:0 0 10px;"><button type="button" class="btn btn-soft" onclick="raporPendidikanDariPrioritas()">🎯 Buat dari daftar prioritas</button><button type="button" class="btn btn-soft" onclick="raporPendidikanTambahRencana()">➕ Tambah rencana</button></div>';
    if (!RP.rencana.length) return h + '<p class="nilai-kosong">Belum ada rencana perbaikan.</p>';
    RP.rencana.forEach(function (r, i) {
      h += '<div class="rp-rencana"><div class="sr-kepala" style="margin-bottom:6px;"><select class="field" style="flex:1;min-width:200px;" onchange="raporPendidikanEditR(' + i + ',\'indikatorNama\',this.value)"><option value="">— pilih indikator —</option>' +
        opsiInd.map(function (o) { return '<option' + (o.nama === r.indikatorNama ? ' selected' : '') + ' value="' + esc(o.nama) + '">' + esc(o.nama) + '</option>'; }).join('') + '</select>' +
        (r.rktId ? '<span class="sr-chip sr-ok" title="TA ' + esc(r.rktTa) + '">✅ Di RKT ' + esc(r.rktTa) + '</span>' : '<span class="sr-chip">Belum di RKT</span>') +
        '<button type="button" class="btn btn-danger rp-x" onclick="raporPendidikanHapusRencana(' + i + ')">🗑️</button></div>' +
        '<label class="label">Masalah / akar penyebab</label><textarea class="field" rows="2" maxlength="600" oninput="raporPendidikanEditR(' + i + ',\'masalah\',this.value)">' + esc(r.masalah) + '</textarea>' +
        '<label class="label">Tindakan perbaikan</label><textarea class="field" rows="2" maxlength="600" oninput="raporPendidikanEditR(' + i + ',\'tindakan\',this.value)">' + esc(r.tindakan) + '</textarea>' +
        '<div class="rp-grid3"><div><label class="label">Penanggung jawab</label><input class="field" maxlength="100" value="' + esc(r.pj) + '" oninput="raporPendidikanEditR(' + i + ',\'pj\',this.value)"></div>' +
        '<div><label class="label">Tenggat</label><input class="field" type="date" value="' + esc(r.tenggat) + '" onchange="raporPendidikanEditR(' + i + ',\'tenggat\',this.value)"></div>' +
        '<div><label class="label">Target</label><input class="field" maxlength="200" placeholder="mis. naik ke kategori Sedang" value="' + esc(r.target) + '" oninput="raporPendidikanEditR(' + i + ',\'target\',this.value)"></div></div></div>';
    });
    var ops = taRktOpsi();
    h += '<div class="sr-aksi"><button type="button" id="rpBtnSimpanR" class="btn btn-success" onclick="raporPendidikanSimpanRencana()">💾 Simpan rencana</button>' +
      '<span style="display:inline-flex;align-items:center;gap:6px;">RKT tahun ajaran <select id="rpRktTa" class="field" style="max-width:130px;" onchange="raporPendidikanRktTa(this.value)">' + ops.map(function (o) { return '<option' + (o === RP.rktTa ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></span>' +
      '<button type="button" id="rpBtnRkt" class="btn btn-primary" onclick="raporPendidikanKirimRkt()">📤 Kirim ke RKT</button>' + (RP.dirtyR ? '<span class="text-muted" style="align-self:center;">● belum disimpan</span>' : '') + '</div>';
    return h;
  }
  window.raporPendidikanRktTa = function (v) { RP.rktTa = v; };
  window.raporPendidikanEditR = function (i, f, v) { var r = RP.rencana[i]; if (!r) return; r[f] = v; if (f === 'indikatorNama') { var x = RP.draft.rows.find(function (z) { return z.nama === v; }); r.indikatorId = x ? x.id : ''; } RP.dirtyR = true; };
  window.raporPendidikanTambahRencana = function () { RP.rencana.push({ id: '', indikatorId: '', indikatorNama: '', masalah: '', tindakan: '', pj: '', tenggat: '', target: '', rktId: '', rktTa: '' }); RP.dirtyR = true; render(); };
  window.raporPendidikanHapusRencana = function (i) { RP.rencana.splice(i, 1); RP.dirtyR = true; render(); };
  window.raporPendidikanDariPrioritas = function () {
    var a = analisis(), ada = {}; RP.rencana.forEach(function (r) { ada[normNama(r.indikatorNama)] = true; });
    var n = 0;
    a.prio.slice(0, 5).forEach(function (x) {
      if (ada[normNama(x.o.nama)]) return;
      var row = RP.draft.rows.find(function (z) { return normNama(z.nama) === normNama(x.o.nama); });
      RP.rencana.push({ id: '', indikatorId: row ? row.id : '', indikatorNama: x.o.nama, masalah: ('Rapor Pendidikan ' + RP.tahun + ': ' + x.alasan.join('; ') + '.').slice(0, 600), tindakan: '', pj: '', tenggat: '', target: x.o.kat === 'Kurang' ? 'Naik ke kategori Sedang' : (x.o.kat === 'Sedang' ? 'Naik ke kategori Baik' : ''), rktId: '', rktTa: '' });
      n++;
    });
    RP.dirtyR = RP.dirtyR || n > 0; render();
    toast(n ? ('🎯 ' + n + ' rencana dibuat dari prioritas. Lengkapi tindakan dan penanggung jawabnya.') : 'Semua indikator prioritas sudah punya rencana.');
  };
  function rencanaObj() {
    var out = {}, rc = RP.rencana.filter(function (r) { return (r.indikatorNama || '').trim(); });
    rc.forEach(function (r) {
      var id = r.id || uid(); r.id = id;
      var o = { indikatorNama: r.indikatorNama.slice(0, 150) };
      if (r.indikatorId) o.indikatorId = r.indikatorId.slice(0, 60);
      if ((r.masalah || '').trim()) o.masalah = r.masalah.trim().slice(0, 600);
      if ((r.tindakan || '').trim()) o.tindakan = r.tindakan.trim().slice(0, 600);
      if ((r.pj || '').trim()) o.pj = r.pj.trim().slice(0, 100);
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.tenggat || '')) o.tenggat = r.tenggat;
      if ((r.target || '').trim()) o.target = r.target.trim().slice(0, 200);
      if (r.rktId) { o.rktId = r.rktId.slice(0, 60); o.rktTa = r.rktTa; }
      out[id] = o;
    });
    return out;
  }
  window.raporPendidikanSimpanRencana = function () {
    if (!bolehTulis()) return toast('Hanya Admin atau Kepala Madrasah yang bisa menyimpan.', true);
    var ob = rencanaObj();
    if (isBusy('rpSimpanR')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el('rpBtnSimpanR'); setBusy('rpSimpanR', btn);
    return siapTulis().then(function () { return db.ref('rapor_pendidikan/' + RP.tahun).update({ rencana: ob, updatedAt: new Date().toISOString(), updatedBy: oleh().slice(0, 100) }); }).then(function () {
      clearBusy('rpSimpanR', btn);
      var cur = RP.all[RP.tahun] || {}; cur.rencana = ob; RP.all[RP.tahun] = cur; RP.dirtyR = false;
      if (typeof addLog === 'function') addLog('simpan_rencana_rapor_pendidikan', 'Tahun ' + RP.tahun + ' - ' + Object.keys(ob).length + ' rencana');
      toast('✅ Rencana tersimpan.'); render();
    }).catch(function (e) { clearBusy('rpSimpanR', btn); toast('Gagal menyimpan: ' + ((e && e.message) || e), true); });
  };
  // Kirim ke RKT: menulis ke dokumen_kepala_v1/rkt/<tahun ajaran>/<id> sesuai skema Rules RKT. Entri yang sudah pernah dikirim hanya
  // diperbarui isinya (status & progres yang diatur Kepala di Pemantau RKT tidak ditimpa).
  window.raporPendidikanKirimRkt = function () {
    if (!bolehTulis()) return toast('Hanya Admin atau Kepala Madrasah yang bisa mengirim ke RKT.', true);
    var ta = RP.rktTa; if (!/^20\d\d-20\d\d$/.test(ta || '')) return toast('Pilih tahun ajaran RKT.', true);
    var kirim = RP.rencana.filter(function (r) { return (r.indikatorNama || '').trim() && (r.tindakan || '').trim(); });
    if (!kirim.length) return toast('Belum ada rencana yang tindakannya terisi.', true);
    if (typeof doubleConfirm === 'function' && !doubleConfirm('Kirim ' + kirim.length + ' rencana ke RKT ' + ta + '?')) return;
    if (isBusy('rpRkt')) return toast('Sedang mengirim…', false, 1500);
    var btn = el('rpBtnRkt'); setBusy('rpRkt', btn);
    var b = barisTahun(RP.tahun), now = Date.now(), updates = {}, baru = 0, ubah = 0;
    kirim.forEach(function (r) {
      var row = b.rows.find(function (z) { return normNama(z.nama) === normNama(r.indikatorNama); }) || {};
      var ke = kategoriEfektif(row, b.ambang), s = nz(row.skor);
      var ind = ('Rapor Pendidikan ' + RP.tahun + ': ' + r.indikatorNama + (s != null ? ' (skor ' + f1(s) + (ke.k ? ', ' + ke.k : '') + ')' : (ke.k ? ' (' + ke.k + ')' : ''))).slice(0, 1000);
      var sudah = r.rktId && r.rktTa === ta, id = sudah ? r.rktId : db.ref('dokumen_kepala_v1/rkt/' + ta).push().key;
      var base = 'dokumen_kepala_v1/rkt/' + ta + '/' + id + '/';
      updates[base + 'bidang'] = (row.kelompok || 'Rapor Pendidikan').slice(0, 100);
      updates[base + 'program'] = r.tindakan.trim().slice(0, 300);
      updates[base + 'indikator'] = ind;
      updates[base + 'target'] = ((r.target || '').trim() || 'Perbaikan capaian indikator').slice(0, 1000);
      updates[base + 'pj'] = ((r.pj || '').trim() || '-').slice(0, 300);
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.tenggat || '')) updates[base + 'tenggat'] = r.tenggat;
      if (r.masalah) updates[base + 'catatan'] = r.masalah.trim().slice(0, 1000);
      updates[base + 'upd'] = now;
      if (!sudah) { updates[base + 'status'] = 'belum'; updates[base + 'progres'] = 0; updates[base + 'kpi'] = 'Rapor Pendidikan'; baru++; } else ubah++;
      r._id = id;
    });
    siapTulis().then(function () { return db.ref().update(updates); }).then(function () {
      kirim.forEach(function (r) { r.rktId = r._id; r.rktTa = ta; delete r._id; });
      clearBusy('rpRkt', btn);
      if (typeof addLog === 'function') addLog('kirim_rapor_pendidikan_ke_rkt', 'TA ' + ta + ' - ' + baru + ' baru, ' + ubah + ' diperbarui');
      toast('📤 ' + baru + ' ditambahkan, ' + ubah + ' diperbarui di RKT ' + ta + '.');
      return window.raporPendidikanSimpanRencana();
    }).catch(function (e) { clearBusy('rpRkt', btn); toast('Gagal mengirim ke RKT: ' + ((e && e.message) || e), true); });
  };

  // ---------- TAB LAPORAN ----------
  function ttdSrc() { var b = (typeof MADRASAH !== 'undefined' && MADRASAH.ttdKepalaBase64) || ''; return b ? (/^data:/.test(b) ? b : 'data:image/png;base64,' + b) : ''; }
  function laporanHtml() {
    var a = analisis(), M = (typeof MADRASAH !== 'undefined') ? MADRASAH : {};
    var tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    var s = '<div class="lp-kop"><div class="lp-nama">' + esc(M.nama || 'MADRASAH') + '</div><div>' + esc(M.alamat || '') + '</div></div>' +
      '<h2 class="lp-judul">LAPORAN ANALISIS RAPOR PENDIDIKAN<br>TAHUN ' + esc(RP.tahun) + '</h2>';
    s += '<h3>1. Ringkasan</h3><p>Dari <b>' + a.rows.length + '</b> indikator, <b>' + a.cnt.Baik + '</b> berkategori Baik, <b>' + a.cnt.Sedang + '</b> Sedang, dan <b>' + a.cnt.Kurang + '</b> Kurang' + (a.cnt.Belum ? ' (' + a.cnt.Belum + ' belum berkategori)' : '') + '. Rata-rata skor <b>' + f1(a.rata) + '</b>.' + (RP.banding ? ' Perbandingan dilakukan terhadap tahun ' + esc(RP.banding) + '.' : '') + '</p>';
    s += '<h3>2. Capaian per Indikator' + (a.tahunUrut.length > 1 ? ' dan Perbandingan Antar Tahun' : '') + '</h3><table><thead><tr><th>No</th><th>Indikator</th>' + a.tahunUrut.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th>Δ</th><th>Kategori</th></tr></thead><tbody>';
    var no = 0, kp = null;
    a.rows.forEach(function (o) {
      if (o.kelompok !== kp) { s += '<tr class="kel"><td colspan="' + (a.tahunUrut.length + 4) + '">' + esc(o.kelompok || 'Tanpa kelompok') + '</td></tr>'; kp = o.kelompok; }
      s += '<tr><td class="c">' + (++no) + '</td><td>' + esc(o.nama) + '</td>' + o.seri.map(function (v) { return '<td class="c">' + (v == null ? '-' : f1(v)) + '</td>'; }).join('') + '<td class="c">' + (o.delta == null ? '-' : (o.delta > 0 ? '+' : '') + f1(o.delta)) + '</td><td class="c">' + (o.kat ? (o.kira ? '~' : '') + o.kat : '-') + '</td></tr>';
    });
    s += '</tbody></table>';
    s += '<h3>3. Prioritas Pembenahan</h3>';
    s += a.prio.length ? '<ol>' + a.prio.slice(0, 8).map(function (x) { return '<li><b>' + esc(x.o.nama) + '</b> — ' + esc(x.alasan.join('; ')) + '.</li>'; }).join('') + '</ol>' : '<p>Tidak ada indikator yang perlu diprioritaskan.</p>';
    var rc = RP.rencana.filter(function (r) { return (r.indikatorNama || '').trim(); });
    s += '<h3>4. Rencana Perbaikan</h3>';
    s += rc.length ? '<table><thead><tr><th>No</th><th>Indikator</th><th>Masalah / Penyebab</th><th>Tindakan</th><th>PJ</th><th>Tenggat</th><th>Target</th></tr></thead><tbody>' + rc.map(function (r, i) { return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(r.indikatorNama) + '</td><td>' + esc(r.masalah) + '</td><td>' + esc(r.tindakan) + '</td><td>' + esc(r.pj) + '</td><td class="c">' + esc(r.tenggat) + '</td><td>' + esc(r.target) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>Belum ada rencana perbaikan.</p>';
    s += '<div class="lp-ttd"><div>' + esc(tgl) + '<br>Kepala Madrasah,</div>' + (ttdSrc() ? '<img src="' + ttdSrc() + '" alt="">' : '<div style="height:70px"></div>') + '<div><b><u>' + esc(M.kepala_sekolah || '') + '</u></b><br>' + (M.nip_kepala_sekolah ? 'NIP. ' + esc(M.nip_kepala_sekolah) : '') + '</div></div>';
    return s;
  }
  function renderLaporan() {
    if (!RP.draft.rows.length) return '<p class="nilai-kosong">Isi data indikator tahun ' + RP.tahun + ' dulu di tab Data.</p>';
    return '<div class="sr-aksi" style="margin:0 0 10px;"><button type="button" class="btn btn-primary" onclick="raporPendidikanCetak()">🖨️ Cetak / Simpan PDF</button></div>' +
      (RP.dirty || RP.dirtyR ? '<p class="rj-info">⚠️ Ada perubahan yang belum disimpan. Laporan memakai data di layar.</p>' : '') +
      '<div class="rp-kertas">' + laporanHtml() + '</div>';
  }
  var CSS_CETAK = '@page{size:A4;margin:16mm 14mm}body{font:12px/1.45 Arial,Helvetica,sans-serif;color:#111}.lp-kop{text-align:center;border-bottom:3px double #111;padding-bottom:8px;margin-bottom:14px}.lp-nama{font-size:16px;font-weight:700}.lp-judul{text-align:center;font-size:14px;margin:10px 0 14px}h3{font-size:13px;margin:16px 0 6px}table{width:100%;border-collapse:collapse;margin:4px 0 8px;page-break-inside:auto}tr{page-break-inside:avoid}th,td{border:1px solid #333;padding:4px 6px;vertical-align:top}th{background:#eee}td.c{text-align:center}tr.kel td{background:#f3f3f3;font-weight:700}ol{margin:4px 0 8px 18px;padding:0}.lp-ttd{margin:26px 0 0 55%;text-align:center;page-break-inside:avoid}.lp-ttd img{display:block;margin:4px auto;max-height:80px}';
  window.raporPendidikanCetak = function () {
    var w = window.open('', '_blank');
    if (!w) return toast('Pop-up diblokir peramban. Izinkan pop-up untuk situs ini, lalu coba lagi.', true);
    w.document.write('<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Rapor Pendidikan ' + esc(RP.tahun) + '</title><style>' + CSS_CETAK + '</style></head><body>' + laporanHtml() + '</body></html>');
    w.document.close(); w.focus(); setTimeout(function () { try { w.print(); } catch (e) { } }, 500);
  };

  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'rpModal') window.raporPendidikanTutupModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') window.raporPendidikanTutupModal(); });
})();
