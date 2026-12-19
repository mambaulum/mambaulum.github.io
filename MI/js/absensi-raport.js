/* Absensi Pengambilan Raport (v8.752): wali kelas menceklis orang tua yang hadir.
   Data: raport_hadir/<tahun-ajaran>_<semester>/<siswaKey>. Tampil di atas halaman Survei Raport.
   Baris orang tua yang SUDAH hadir menampilkan tombol Asesmen (= bagian orang tua dari Asesmen Awal; js/asesmen-awal.js). Survei diisi orang tua
   sendiri lewat Portal; kolom Survei pada cetak hanya menandai yang sudah mengisi.
   Rincian konfirmasi per siswa + kolom Belum konfirmasi di rekap (v8.752).
   Konfirmasi hadir dari Portal Ortu (v8.751; node raport_konfirmasi, Rules: rules-raport-konfirmasi_v8.751.txt): lencana di daftar + kolom rekap.
   Info pelaksanaan pembagian raport (v8.747): form Admin/Kepala -> raport_info; kartu di Portal Ortu (js/raport-info-ortu.js); isian bawaan Ingatkan.
   Lencana status per siswa + pencatatan tombol WA/Ingatkan (v8.745; node raport_wa, Rules: rules-raport-wa_v8.745.txt).
   Tombol Ingatkan (v8.744): pengingat jadwal pengambilan raport lewat WA untuk orang tua yang BELUM hadir.
   Rekap semua kelas (v8.743, Admin/Kepala): hadir, asesmen ortu, survei diisi per kelas + cetak.
   Tombol WA (v8.742): kirim terima kasih + ajakan isi survei (bila survei DIBUKA dan belum diisi) ke noWaKey orang tua.
   Dimuat SESUDAH survei-raport.js dan asesmen-awal.js. */
(function () {
  'use strict';
  var H = { kelas: '', data: {}, muat: false, ref: null, wa: {}, refWa: null, konf: {}, refKonf: null };
  var SIAPA = ['Ayah', 'Ibu', 'Wali'];
  function el(id) { return document.getElementById(id); }
  function esc(s) { return escapeHtml(String(s == null ? '' : s)); }
  function periode() { return String(getTahunAjaran()).replace('/', '-') + '_' + currentSemesterAktif; }
  function wali() { return (typeof isWaliKelasAssigned === 'function' && isWaliKelasAssigned()) ? currentUser.waliKelasOf : ''; }
  function semua() { return v4IsAdmin() || v4IsHead(); }
  function boleh() { return v4IsAdmin() || (!!wali() && wali() === H.kelas); }
  function siswa() {
    return allSiswa.filter(function (s) { return s.kelas === H.kelas; })
      .sort(function (a, b) { return COLLATOR_ID.compare(a.name || '', b.name || ''); });
  }
  function jam(ms) {
    return typeof ms === 'number' ? new Date(ms).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  }
  // ---------- INFO PELAKSANAAN PEMBAGIAN RAPORT (raport_info/<periode>) ----------
  // Diisi Admin/Kepala; tampil sebagai kartu di Portal Orang Tua (js/raport-info-ortu.js) dan jadi isian bawaan tombol Ingatkan.
  var I = { data: null, ref: null };
  var NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function fmtTanggal(t) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ''); if (!m) return t || '';
    return NAMA_HARI[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] + ', ' + (+m[3]) + ' ' + NAMA_BULAN[+m[2] - 1] + ' ' + m[1];
  }
  function fmtInfo(d) { return (d && d.tanggal) ? fmtTanggal(d.tanggal) + (d.jam ? ' pukul ' + d.jam : '') + (d.tempat ? ', ' + d.tempat : '') : ''; }
  function mulaiInfo() {
    if (I.ref) { I.ref.off(); I.ref = null; }
    I.ref = db.ref('raport_info/' + periode());
    I.ref.on('value', function (x) { I.data = x.val(); renderInfo(); if (el('ahKartu') && !H.muat) render(); },
      function () { I.data = null; renderInfo(); });
  }
  function renderInfo() {
    var c = el('ahInfo'); if (!c || c.querySelector('input:focus')) return;   // jangan menimpa isian yang sedang diketik (tombol tidak dihitung)
    var d = I.data || {};
    var f = function (id, label, nilai, ph, maks) { return '<label style="font-size:12px;font-weight:600;display:block;">' + label + '<input id="' + id + '" class="field" maxlength="' + maks + '" placeholder="' + ph + '" value="' + esc(nilai || '') + '" style="font-weight:400;margin-top:2px;"></label>'; };
    c.innerHTML = '<h3 style="font-size:16px;font-weight:700;margin-bottom:4px;">Info Pelaksanaan Pembagian Raport</h3>' +
      '<p class="text-muted" style="font-size:12px;margin-bottom:8px;">Tampil sebagai kartu di Portal Orang Tua sampai tanggalnya lewat, dan menjadi isian bawaan tombol Ingatkan.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">' +
        '<label style="font-size:12px;font-weight:600;display:block;">Tanggal<input id="ahInfoTgl" type="date" class="field" value="' + esc(d.tanggal || '') + '" style="font-weight:400;margin-top:2px;"></label>' +
        f('ahInfoJam', 'Jam', d.jam, '08.00 - selesai', 40) + f('ahInfoTempat', 'Tempat', d.tempat, 'Ruang kelas masing-masing', 100) + '</div>' +
      '<div style="margin-top:8px;">' + f('ahInfoCatatan', 'Catatan (opsional)', d.catatan, 'Contoh: mohon membawa kartu pembagian raport', 300) + '</div>' +
      '<div class="sr-kepala" style="margin-top:8px;"><button type="button" class="btn btn-primary" data-a="info-simpan">Simpan</button>' +
      (I.data ? '<button type="button" class="btn btn-soft" data-a="info-hapus">Hapus info</button><span class="text-muted" style="font-size:12px;">Diperbarui oleh ' + esc(d.oleh || '-') + '</span>' : '<span class="text-muted" style="font-size:12px;">Belum ada info. Orang tua belum melihat kartu apa pun.</span>') + '</div>';
  }
  function nilaiInfo(id) { var x = el(id); return x ? String(x.value || '').trim() : ''; }
  function klikInfo(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), ref = db.ref('raport_info/' + periode());
    var siap = (v4IsAdmin() && typeof window.kredAdminSiap === 'function') ? window.kredAdminSiap() : Promise.resolve(true);
    var gagal = function (err) { toast('Gagal menyimpan: ' + ((err && err.message) || err), true); };
    if (a === 'info-simpan') {
      var tgl = nilaiInfo('ahInfoTgl');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) { toast('Isi tanggal pelaksanaan dulu.', true); return; }
      var d = { tanggal: tgl, jam: nilaiInfo('ahInfoJam').slice(0, 40), tempat: nilaiInfo('ahInfoTempat').slice(0, 100), catatan: nilaiInfo('ahInfoCatatan').slice(0, 300),
        oleh: String((currentUser && currentUser.name) || '').slice(0, 100), waktu: firebase.database.ServerValue.TIMESTAMP };
      siap.then(function () { return ref.set(d); }).then(function () { toast('Info pembagian raport disimpan. Orang tua akan melihatnya di Portal.'); }).catch(gagal);
    } else if (a === 'info-hapus') {
      if (confirm('Hapus info pelaksanaan pembagian raport? Kartu di Portal Orang Tua akan hilang.')) siap.then(function () { return ref.remove(); }).then(function () { toast('Info dihapus.'); }).catch(gagal);
    }
  }

  function lepas() { if (H.ref) { H.ref.off(); H.ref = null; } if (H.refWa) { H.refWa.off(); H.refWa = null; } if (H.refKonf) { H.refKonf.off(); H.refKonf = null; } }

  function buka() {
    var page = el('page-survei-raport'); if (!page) return;
    if (!el('ahKartu')) {
      var c = document.createElement('div');
      c.className = 'card'; c.id = 'ahKartu';
      page.insertBefore(c, page.firstChild);
      c.addEventListener('click', klik);
      c.addEventListener('change', function (e) { if (e.target.id === 'ahKelas') { H.kelas = e.target.value; muat(); } });
    }
    var rk = el('ahRekap');
    if (semua() && !rk) {
      rk = document.createElement('div');
      rk.className = 'card'; rk.id = 'ahRekap';
      page.insertBefore(rk, page.firstChild);
      rk.addEventListener('click', klikRekap);
    } else if (!semua() && rk) { rk.remove(); rk = null; }
    var inf = el('ahInfo');
    if (semua() && !inf) {
      inf = document.createElement('div');
      inf.className = 'card'; inf.id = 'ahInfo';
      page.insertBefore(inf, el('ahKartu'));
      inf.addEventListener('click', klikInfo);
    } else if (!semua() && inf) { inf.remove(); inf = null; }
    if (!semua()) H.kelas = wali();
    else if (!H.kelas) H.kelas = wali() || KELAS_LIST[0] || '';
    muat();
    mulaiInfo();
    if (rk) muatRekap();
  }

  // ---------- REKAP SEMUA KELAS (Admin & Kepala) ----------
  // Membaca raport_hadir/<periode>, asesmen_awal/<tahun> (bagian ortu lengkap), survei_raport/<periode> SEKALI (hemat kuota); tombol "Muat ulang" untuk menyegarkan.
  var R = { data: null, muat: false };
  function tahunKey() { return String(getTahunAjaran()).replace('/', '-'); }
  // Asesmen Awal: Ganjil di asesmen_awal/<tahun>, Genap di asesmen_awal/<tahun>-genap (sama dengan js/asesmen-awal.js).
  function tahunAsesmen() { return tahunKey() + ((typeof currentSemesterAktif !== 'undefined' && currentSemesterAktif === 'Genap') ? '-genap' : ''); }
  // Asesmen Awal disimpan di asesmen_awal/<tahun>/<siswaKey> (bagian ortu = jawaban o1..o7). Yang dihitung: bagian ortu LENGKAP.
  function asesmenOrtuLengkap(obj) {
    if (obj === null) return null;
    var out = {};
    Object.keys(obj).forEach(function (k) {
      var r = obj[k], j = r && r.jawaban;
      if (!j) return;
      for (var i = 1; i <= 7; i++) { if (!j['o' + i]) return; }
      out[k] = r;
    });
    return out;
  }
  function bacaAman(path) { return db.ref(path).once('value').then(function (x) { return x.val() || {}; }, function () { return null; }); }
  function hitung(obj, kelas) {
    if (obj === null) return null;
    var n = 0; Object.keys(obj).forEach(function (k) { if (obj[k] && obj[k].kelas === kelas) n++; });
    return n;
  }
  function hitungS(obj, kelas, nilai) {
    if (obj === null) return null;
    var n = 0; Object.keys(obj).forEach(function (k) { if (obj[k] && obj[k].kelas === kelas && obj[k].s === nilai) n++; });
    return n;
  }
  function konfTampil(h, t) { return (h === null && t === null) ? '-' : (h === null ? '-' : h) + ' / ' + (t === null ? '-' : t); }
  // Belum konfirmasi = siswa kelas itu yang BELUM ditandai hadir dan BELUM mengonfirmasi (null bila datanya gagal dibaca).
  function hitungBelum(kelas) {
    var d = R.data; if (!d || d.hadir === null || d.konf === null) return null;
    return allSiswa.filter(function (x) { return x.kelas === kelas && !d.hadir[x.key] && !d.konf[x.key]; }).length;
  }
  function hitungAnak(obj, kelas, anak) {
    if (obj === null) return null;
    var n = 0; Object.keys(obj).forEach(function (k) { if (obj[k] && obj[k].kelas === kelas && obj[k][anak]) n++; });
    return n;
  }
  function jumlah(arr, f) {
    var t = 0; for (var i = 0; i < arr.length; i++) { if (arr[i][f] === null) return null; t += arr[i][f]; }
    return t;
  }
  function pct(h, t) { return (t && h !== null) ? Math.round(h * 100 / t) : 0; }
  function tampil(n) { return n === null ? '-' : String(n); }
  function barisRekap() {
    var d = R.data;
    return KELAS_LIST.map(function (k) {
      return { kelas: k, total: allSiswa.filter(function (x) { return x.kelas === k; }).length,
        hadir: hitung(d.hadir, k), asesmen: hitung(d.asesmen, k), survei: hitung(d.survei, k),
        wa: hitungAnak(d.wa, k, 'terima'), ingat: hitungAnak(d.wa, k, 'ingat'), konfH: hitungS(d.konf, k, 'hadir'), konfT: hitungS(d.konf, k, 'tidak'), belum: hitungBelum(k) };
    });
  }
  function muatRekap() {
    if (!semua()) return;
    R.muat = true; renderRekap();
    Promise.all([bacaAman('raport_hadir/' + periode()), bacaAman('asesmen_awal/' + tahunAsesmen()).then(asesmenOrtuLengkap), bacaAman('survei_raport/' + periode()), bacaAman('raport_wa/' + periode()), bacaAman('raport_konfirmasi/' + periode())]).then(function (r) {
      R.data = { hadir: r[0], asesmen: r[1], survei: r[2], wa: r[3], konf: r[4] }; R.muat = false; renderRekap();
      if (r[0] === null) toast('Rekap kehadiran gagal dimuat (izin baca).', true);
    });
  }
  // Ceklis yang baru diubah di daftar kelas ikut masuk ke rekap tanpa baca ulang.
  function sinkronRekap() {
    if (!R.data || R.data.hadir === null || H.muat) return;
    var o = R.data.hadir;
    Object.keys(o).forEach(function (k) { if (o[k] && o[k].kelas === H.kelas) delete o[k]; });
    Object.keys(H.data).forEach(function (k) { o[k] = H.data[k]; });
    renderRekap();
  }
  function sinkronRekapWa() {
    if (!R.data || R.data.wa === null || H.muat) return;
    var o = R.data.wa;
    Object.keys(o).forEach(function (k) { if (o[k] && o[k].kelas === H.kelas) delete o[k]; });
    Object.keys(H.wa).forEach(function (k) { o[k] = H.wa[k]; });
    renderRekap();
  }
  function sinkronRekapKonf() {
    if (!R.data || R.data.konf === null || H.muat) return;
    var o = R.data.konf;
    Object.keys(o).forEach(function (k) { if (o[k] && o[k].kelas === H.kelas) delete o[k]; });
    Object.keys(H.konf).forEach(function (k) { o[k] = H.konf[k]; });
    renderRekap();
  }
  function renderRekap() {
    var c = el('ahRekap'); if (!c) return;
    var h = '<h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">Rekap Kehadiran Semua Kelas</h3>' +
      '<div class="sr-kepala"><span class="text-muted">Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + '</span>' +
      '<button type="button" class="btn btn-soft" data-a="rek-muat">Muat ulang</button>' +
      '<button type="button" class="btn btn-soft" data-a="rek-konf">Rincian konfirmasi</button>' +
      '<button type="button" class="btn btn-soft" data-a="rek-cetak">Cetak rekap</button></div>';
    if (R.muat || !R.data) { c.innerHTML = h + '<p class="nilai-kosong">Memuat…</p>'; return; }
    var b = barisRekap();
    var T = { total: jumlah(b, 'total'), hadir: jumlah(b, 'hadir'), asesmen: jumlah(b, 'asesmen'), survei: jumlah(b, 'survei'), wa: jumlah(b, 'wa'), ingat: jumlah(b, 'ingat'), konfH: jumlah(b, 'konfH'), konfT: jumlah(b, 'konfT'), belum: jumlah(b, 'belum') };
    h += '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Kelas</th><th class="sr-ang">Hadir / Total</th><th class="sr-ang">%</th><th class="sr-ang">Asesmen ortu</th><th class="sr-ang">Survei diisi</th><th class="sr-ang">WA terima kasih</th><th class="sr-ang">Diingatkan</th><th class="sr-ang">Konfirmasi (hadir / tidak)</th><th class="sr-ang">Belum konfirmasi</th></tr></thead><tbody>' +
      b.map(function (r) {
        var p = pct(r.hadir, r.total), rendah = r.hadir !== null && r.total && p < 50;
        return '<tr data-a="rek-kelas" data-kelas="' + esc(r.kelas) + '" style="cursor:pointer;' + (rendah ? 'background:#fef9c3;' : '') + '"><td>' + esc(r.kelas) + '</td><td class="sr-ang">' + tampil(r.hadir) + ' / ' + r.total + '</td><td class="sr-ang">' + (r.hadir === null ? '-' : p + '%') + '</td><td class="sr-ang">' + tampil(r.asesmen) + '</td><td class="sr-ang">' + tampil(r.survei) + '</td><td class="sr-ang">' + tampil(r.wa) + '</td><td class="sr-ang">' + tampil(r.ingat) + '</td><td class="sr-ang">' + konfTampil(r.konfH, r.konfT) + '</td><td class="sr-ang">' + tampil(r.belum) + '</td></tr>';
      }).join('') +
      '<tr style="font-weight:700;"><td>Semua</td><td class="sr-ang">' + tampil(T.hadir) + ' / ' + T.total + '</td><td class="sr-ang">' + (T.hadir === null ? '-' : pct(T.hadir, T.total) + '%') + '</td><td class="sr-ang">' + tampil(T.asesmen) + '</td><td class="sr-ang">' + tampil(T.survei) + '</td><td class="sr-ang">' + tampil(T.wa) + '</td><td class="sr-ang">' + tampil(T.ingat) + '</td><td class="sr-ang">' + konfTampil(T.konfH, T.konfT) + '</td><td class="sr-ang">' + tampil(T.belum) + '</td></tr>' +
      '</tbody></table></div><p class="text-muted" style="font-size:12px;margin-top:6px;">Ketuk baris kelas untuk membuka daftar hadirnya. Baris kuning: kehadiran di bawah 50%.</p>';
    c.innerHTML = h;
  }
  function klikRekap(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'rek-muat') return muatRekap();
    if (a === 'rek-cetak') return cetakRekap();
    if (a === 'rek-konf') return bukaRincian();
    if (a === 'rek-kelas') {
      H.kelas = b.getAttribute('data-kelas'); muat();
      var k = el('ahKartu'); if (k && k.scrollIntoView) k.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  // ---------- RINCIAN KONFIRMASI (per siswa, bisa disaring, bisa dicetak) ----------
  var F = { kelas: '', st: '' };
  var ST_LABEL = { akan: 'Akan hadir', tidak: 'Berhalangan', belum: 'Belum konfirmasi', sudah: 'Sudah hadir' };
  function barisRincian() {
    var d = R.data || {}, hd = d.hadir || {}, kf = d.konf || {}, urut = KELAS_LIST.slice();
    return allSiswa.filter(function (x) { return !F.kelas || x.kelas === F.kelas; }).map(function (x) {
      var k = kf[x.key], st = hd[x.key] ? 'sudah' : (k ? (k.s === 'hadir' ? 'akan' : 'tidak') : 'belum');
      return { nama: x.name || '', kelas: x.kelas || '', st: st, alasan: (k && k.alasan) || '', waktu: k && k.waktu };
    }).filter(function (r) { return !F.st || r.st === F.st; }).sort(function (a, b) {
      return (urut.indexOf(a.kelas) - urut.indexOf(b.kelas)) || String(a.nama).localeCompare(String(b.nama), 'id');
    });
  }
  function gambarRincian() {
    var m = el('ahRincian'); if (!m) return;
    var box = el('ahRincianIsi'); if (!box) return;
    if (!R.data) { box.innerHTML = '<p class="nilai-kosong">Memuat…</p>'; return; }
    var rows = barisRincian(), hit = { akan: 0, tidak: 0, belum: 0, sudah: 0 };
    rows.forEach(function (r) { hit[r.st]++; });
    el('ahRincianInfo').textContent = rows.length + ' siswa · ' + hit.akan + ' akan hadir · ' + hit.tidak + ' berhalangan · ' + hit.belum + ' belum konfirmasi · ' + hit.sudah + ' sudah hadir';
    box.innerHTML = rows.length ? '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Nama siswa</th><th>Kelas</th><th>Status</th><th>Alasan</th><th>Jam konfirmasi</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var warna = r.st === 'akan' ? '#047857' : r.st === 'tidak' ? '#b45309' : '#64748b';
        return '<tr><td>' + esc(r.nama) + '</td><td>' + esc(r.kelas) + '</td><td style="font-weight:700;color:' + warna + ';">' + ST_LABEL[r.st] + '</td><td>' + esc(r.alasan || '-') + '</td><td>' + esc(r.waktu ? jam(r.waktu) : '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="nilai-kosong">Tidak ada data.</p>';
  }
  function bukaRincian() {
    tutupRincian();
    var m = document.createElement('div');
    m.id = 'ahRincian';
    m.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;';
    var opsiKelas = '<option value="">Semua kelas</option>' + KELAS_LIST.map(function (k) { return '<option value="' + esc(k) + '"' + (F.kelas === k ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('');
    var opsiSt = '<option value="">Semua status</option>' + Object.keys(ST_LABEL).map(function (k) { return '<option value="' + k + '"' + (F.st === k ? ' selected' : '') + '>' + ST_LABEL[k] + '</option>'; }).join('');
    m.innerHTML = '<div style="background:#f9fafb;color:#16261f;width:100%;max-width:760px;max-height:92vh;border-radius:18px 18px 0 0;display:flex;flex-direction:column;overflow:hidden;">' +
      '<div style="padding:14px 16px 8px;display:flex;align-items:center;gap:8px;"><h3 style="flex:1;font-size:16px;font-weight:800;margin:0;">Rincian Konfirmasi Hadir</h3>' +
      '<button type="button" class="btn btn-soft" data-a="rin-cetak" style="padding:4px 12px;">Cetak</button><button type="button" class="btn btn-soft" data-a="rin-tutup" style="padding:4px 12px;">✕</button></div>' +
      '<p style="font-size:12px;color:#46594f;margin:0 16px 8px;">Konfirmasi dari Portal Orang Tua hanyalah niat hadir. Status "Sudah hadir" berasal dari daftar hadir.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;padding:0 16px 8px;"><select id="ahRinKelas" class="field" style="width:auto;">' + opsiKelas + '</select><select id="ahRinSt" class="field" style="width:auto;">' + opsiSt + '</select></div>' +
      '<div id="ahRincianInfo" style="font-size:12px;color:#46594f;padding:0 16px 6px;"></div>' +
      '<div id="ahRincianIsi" style="padding:0 16px 16px;overflow-y:auto;flex:1;"></div></div>';
    m.addEventListener('click', function (e) {
      if (e.target === m) return tutupRincian();
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'rin-tutup') tutupRincian(); else if (a === 'rin-cetak') cetakRincian();
    });
    m.addEventListener('change', function (e) {
      if (e.target.id === 'ahRinKelas') F.kelas = e.target.value;
      if (e.target.id === 'ahRinSt') F.st = e.target.value;
      gambarRincian();
    });
    document.body.appendChild(m);
    gambarRincian();
    if (!R.data && !R.muat) muatRekap();   // data belum ada: muat, lalu isi panel
    else if (R.muat) { var t = setInterval(function () { if (!R.muat) { clearInterval(t); gambarRincian(); } }, 300); }
  }
  function tutupRincian() { var m = el('ahRincian'); if (m) m.remove(); }
  function cetakRincian() {
    if (!R.data) { toast('Data belum selesai dimuat.', true); return; }
    var M = (typeof MADRASAH !== 'undefined') ? MADRASAH : {};
    var w = window.open('', '_blank');
    if (!w) { toast('Izinkan pop-up untuk mencetak.', true); return; }
    var rows = barisRincian();
    var baris = rows.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.kelas) + '</td><td>' + ST_LABEL[r.st] + '</td><td>' + esc(r.alasan || '-') + '</td><td>' + esc(r.waktu ? jam(r.waktu) : '-') + '</td></tr>';
    }).join('');
    w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Rincian Konfirmasi Hadir</title>' +
      '<style>@page{size:A4;margin:15mm}body{font:12px Arial,sans-serif}h2,p.t{text-align:center;margin:2px}h2{font-size:16px}hr{border:0;border-top:3px double #000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:5px}</style>' +
      '<h2>' + esc(M.nama_madrasah || M.nama || 'MI Mambaul Ulum') + '</h2><hr>' +
      '<p class="t"><b>RINCIAN KONFIRMASI KEHADIRAN PENGAMBILAN RAPORT</b></p><p class="t">Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + ' · ' + esc(F.kelas || 'Semua kelas') + ' · ' + esc(F.st ? ST_LABEL[F.st] : 'Semua status') + '</p>' +
      '<table><tr><th>No</th><th>Nama Siswa</th><th>Kelas</th><th>Status</th><th>Alasan</th><th>Jam Konfirmasi</th></tr>' + baris + '</table>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 400);
  }
  function cetakRekap() {
    if (!R.data) { toast('Rekap belum selesai dimuat.', true); return; }
    var M = (typeof MADRASAH !== 'undefined') ? MADRASAH : {};
    var w = window.open('', '_blank');
    if (!w) { toast('Izinkan pop-up untuk mencetak.', true); return; }
    var b = barisRekap();
    var T = { total: jumlah(b, 'total'), hadir: jumlah(b, 'hadir'), asesmen: jumlah(b, 'asesmen'), survei: jumlah(b, 'survei'), wa: jumlah(b, 'wa'), ingat: jumlah(b, 'ingat'), konfH: jumlah(b, 'konfH'), konfT: jumlah(b, 'konfT'), belum: jumlah(b, 'belum') };
    var baris = b.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.kelas) + '</td><td class="c">' + r.total + '</td><td class="c">' + tampil(r.hadir) + '</td><td class="c">' + (r.hadir === null ? '-' : pct(r.hadir, r.total) + '%') + '</td><td class="c">' + tampil(r.asesmen) + '</td><td class="c">' + tampil(r.survei) + '</td><td class="c">' + tampil(r.wa) + '</td><td class="c">' + tampil(r.ingat) + '</td><td class="c">' + konfTampil(r.konfH, r.konfT) + '</td><td class="c">' + tampil(r.belum) + '</td></tr>';
    }).join('') + '<tr style="font-weight:bold"><td></td><td>Semua</td><td class="c">' + T.total + '</td><td class="c">' + tampil(T.hadir) + '</td><td class="c">' + (T.hadir === null ? '-' : pct(T.hadir, T.total) + '%') + '</td><td class="c">' + tampil(T.asesmen) + '</td><td class="c">' + tampil(T.survei) + '</td><td class="c">' + tampil(T.wa) + '</td><td class="c">' + tampil(T.ingat) + '</td><td class="c">' + konfTampil(T.konfH, T.konfT) + '</td><td class="c">' + tampil(T.belum) + '</td></tr>';
    w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Rekap Kehadiran Raport</title>' +
      '<style>@page{size:A4;margin:15mm}body{font:12px Arial,sans-serif}h2,p.t{text-align:center;margin:2px}h2{font-size:16px}hr{border:0;border-top:3px double #000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:6px}td.c{text-align:center}.ttd{display:flex;justify-content:flex-end;margin-top:30px;text-align:center}</style>' +
      '<h2>' + esc(M.nama_madrasah || M.nama || 'MI Mambaul Ulum') + '</h2><hr>' +
      '<p class="t"><b>REKAP KEHADIRAN PENGAMBILAN RAPORT</b></p><p class="t">Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + '</p>' +
      '<table><tr><th>No</th><th>Kelas</th><th>Jumlah Siswa</th><th>Hadir</th><th>%</th><th>Asesmen Ortu</th><th>Survei Diisi</th><th>WA Terima Kasih</th><th>Diingatkan</th><th>Konfirmasi (hadir/tidak)</th><th>Belum Konfirmasi</th></tr>' + baris + '</table>' +
      '<div class="ttd"><div>Mengetahui,<br>Kepala Madrasah<br><br><br><br><u>' + esc(M.kepala_sekolah || '....................') + '</u></div></div>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 400);
  }

  // Langsung tersinkron: ceklis dari HP lain ikut muncul.
  function muat() {
    lepas(); H.data = {}; H.muat = true; render();
    window.asesmenAwalPadaUbah = function () { if (el('ahKartu')) render(); };   // status Asesmen ikut berubah setelah disimpan
    if (typeof window.asesmenAwalSiapkan === 'function') window.asesmenAwalSiapkan(H.kelas);
    H.ref = db.ref('raport_hadir/' + periode()).orderByChild('kelas').equalTo(H.kelas);
    // Catatan tombol WA (raport_wa). Bila Rules belum dipasang, pembacaan gagal diam-diam dan lencana WA tidak tampil.
    H.wa = {};
    H.refWa = db.ref('raport_wa/' + periode()).orderByChild('kelas').equalTo(H.kelas);
    H.refWa.on('value', function (s) { H.wa = s.val() || {}; if (!H.muat) render(); sinkronRekapWa(); }, function () { H.wa = {}; });
    H.konf = {};
    H.refKonf = db.ref('raport_konfirmasi/' + periode()).orderByChild('kelas').equalTo(H.kelas);
    H.refKonf.on('value', function (s) { H.konf = s.val() || {}; if (!H.muat) render(); sinkronRekapKonf(); }, function () { H.konf = {}; });
    H.ref.on('value', function (s) { H.data = s.val() || {}; H.muat = false; render(); sinkronRekap(); },
      function (e) { H.muat = false; render(); toast('Gagal memuat daftar hadir: ' + e.message, true); });
  }

  function render() {
    var c = el('ahKartu'); if (!c) return;
    if (!document.getElementById('ahCompactCss')) { var st = document.createElement('style'); st.id = 'ahCompactCss'; st.textContent = '.ah-aksi .btn{padding:6px 12px;font-size:13px;min-height:0;line-height:1.3}.ah-aksi .sr-chip{font-size:12px}'; document.head.appendChild(st); }
    var list = siswa();
    var n = list.filter(function (s) { return H.data[s.key]; }).length;
    var h = '<h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">Daftar Hadir Pengambilan Raport</h3>' +
      (I.data && I.data.tanggal ? '<p class="text-muted" style="font-size:12px;margin:-4px 0 8px;">📅 Pembagian raport: <b>' + esc(fmtInfo(I.data)) + '</b></p>' : '') +
      '<div class="sr-kepala">' + (semua()
        ? '<select id="ahKelas" class="field" style="max-width:220px;">' + KELAS_LIST.map(function (k) { return '<option' + (k === H.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>'
        : '<b>' + esc(H.kelas) + '</b>') +
      '<span class="text-muted">' + n + ' dari ' + list.length + ' hadir</span>' +
      '<button type="button" class="btn btn-soft" data-a="cetak">Cetak / PDF</button></div>' +
      '<div class="sr-prog"><div class="sr-prog-bar" style="width:' + (list.length ? Math.round(n * 100 / list.length) : 0) + '%"></div></div>';
    if (H.muat) { c.innerHTML = h + '<p class="nilai-kosong">Memuat…</p>'; return; }
    h += '<div class="sr-daftar" style="max-height:60vh;overflow:auto;">' + list.map(function (s) {
      var d = H.data[s.key], k = ' data-k="' + esc(s.key) + '"';
      var aksi = d
        ? '<span class="sr-chip sr-ok">' + esc(d.oleh) + (d.nama ? ' (' + esc(d.nama) + ')' : '') + ' · ' + jam(d.waktu) + '</span>' +
          (boleh() ? '<button type="button" class="btn btn-soft" data-a="batal"' + k + '>Batal</button>' + tombolAsesmen(s.key, k) + tombolWa(k) : '')
        : (boleh() ? SIAPA.map(function (p) { return '<button type="button" class="btn btn-soft" data-a="hadir" data-p="' + p + '"' + k + '>' + p + '</button>'; }).join('') + '<button type="button" class="btn btn-soft" data-a="ingat"' + k + ' title="Kirim pengingat pengambilan raport lewat WhatsApp">Ingatkan</button>' : '<span class="sr-chip">Belum</span>');
      return '<div class="sr-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;"><div class="sr-nama" style="flex:1 1 100%;min-width:0;">' + esc(s.name) + lencana(s, d) + '</div><div class="ah-aksi" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:1 1 100%;">' + aksi + '</div></div>';
    }).join('') + '</div>';
    c.innerHTML = h;
  }

  // Lencana status ringkas di bawah nama: Hadir / Asesmen / Survei / WA, supaya wali kelas langsung tahu siapa yang masih kurang.
  function lencana(s, d) {
    function b(ok, teks, nada) {
      return '<span style="display:inline-block;white-space:nowrap;font-size:11px;font-weight:600;padding:1px 8px;margin:3px 4px 0 0;border-radius:999px;' +
        (nada === 'warn' ? 'background:#fef3c7;color:#b45309;' : ok ? 'background:#d1fae5;color:#047857;' : 'background:#f1f5f9;color:#64748b;') + '">' + (nada === 'warn' ? '✗ ' : ok ? '✓ ' : '○ ') + teks + '</span>';
    }
    var w = H.wa[s.key] || {}, h = '<div style="font-weight:400;">' + (d ? '' : b(false, 'Belum hadir'));
    if (d && typeof window.asesmenAwalStatus === 'function') h += b(!!window.asesmenAwalStatus(s.key).ortu, 'Asesmen');
    if (typeof window.surveiRaportSudah === 'function') h += b(!!window.surveiRaportSudah(s.key), 'Survei');
    if (d) h += b(!!w.terima, w.terima ? 'WA ' + jam(w.terima.waktu) : 'WA');
    else if (w.ingat) h += b(true, 'Diingatkan ' + jam(w.ingat.waktu));
    // Konfirmasi orang tua dari Portal (hanya niat hadir). Hanya untuk yang belum hadir, dan hanya bila jadwal sudah diisi (konfirmasi baru bisa dikirim setelah itu).
    if (!d && I.data && I.data.tanggal) {
      var kf = H.konf[s.key];
      h += kf ? (kf.s === 'hadir' ? b(true, 'Akan hadir') : b(false, 'Berhalangan' + (kf.alasan ? ': ' + esc(String(kf.alasan).slice(0, 40)) : ''), 'warn')) : b(false, 'Belum konfirmasi');
    }
    return h + '</div>';
  }
  // Catat bahwa tombol WA/Ingatkan ditekan (bukan bukti pesan terkirim atau terbaca). Gagal diam-diam bila Rules raport_wa belum dipasang.
  function catatWa(s, jenis) {
    var u = { kelas: s.kelas, siswaNama: String(s.name).slice(0, 100) };
    u[jenis] = { waktu: firebase.database.ServerValue.TIMESTAMP, oleh: String((currentUser && currentUser.name) || '').slice(0, 100) };
    db.ref('raport_wa/' + periode() + '/' + s.key).update(u).catch(function () {});
  }

  // Tombol Asesmen hanya muncul untuk orang tua yang sudah ditandai hadir. Membuka bagian ORANG TUA (wawancara) dari Asesmen Awal.
  function tombolAsesmen(key, k) {
    if (typeof window.asesmenAwalFormDari !== 'function') return '';
    var st = (typeof window.asesmenAwalStatus === 'function') ? window.asesmenAwalStatus(key) : { ortu: false };
    return '<button type="button" class="btn ' + (st.ortu ? 'btn-soft' : 'btn-primary') + '" data-a="asesmen"' + k + ' title="Asesmen Awal, bagian orang tua">Asesmen' + (st.ortu ? ' ✓' : '') + '</button>';
  }

  // Tombol WA: kirim ucapan terima kasih (+ ajakan isi survei di Portal bila survei DIBUKA dan orang tua belum mengisi) ke nomor WA orang tua.
  function tombolWa(k) {
    return '<button type="button" class="btn btn-primary" data-a="wa"' + k + ' title="Kirim terima kasih + link survei lewat WhatsApp">WA</button>';
  }
  function pesanWa(s, ajakSurvei) {
    var link = location.origin + location.pathname.replace(/index\.html$/, '') + '?app=ortu';
    var t = "Assalamu'alaikum Bapak/Ibu wali dari " + s.name + ".\n\nTerima kasih telah hadir mengambil raport " + s.name + " di MI Mambaul Ulum. \uD83D\uDE4F";
    if (ajakSurvei) {
      t += "\n\nMohon bantu kami mengisi *survei singkat* (2-3 menit) lewat Portal Orang Tua. Ketuk link berikut, lalu pilih kartu *Survei*:\n" + link +
        "\n\nNama anak tidak ditampilkan pada hasil survei. Masukan Bapak/Ibu sangat berarti bagi perbaikan layanan madrasah.";
    }
    return t + "\n\nJazakumullahu khairan.\nWali Kelas " + s.kelas;
  }
  function nomorWa(s) {
    var wa = s.noWaKey || ((s.noWaOrtu && typeof ortuWaKey === 'function') ? ortuWaKey(s.noWaOrtu) : '');
    if (!/^62[0-9]{8,13}$/.test(String(wa || ''))) { toast('Nomor WA orang tua ' + s.name + ' belum ada atau tidak valid. Lengkapi dulu di data siswa.', true); return ''; }
    return String(wa);
  }
  // Pengingat untuk orang tua yang BELUM hadir. Jadwal diketik sekali (diingat selama aplikasi terbuka), boleh dikosongkan.
  function ingatkanWa(s) {
    var wa = nomorWa(s); if (!wa) return;
    var j = prompt('Jadwal pengambilan raport (contoh: Sabtu, 20 Desember 2026 pukul 08.00).\nKosongkan bila tidak ingin mencantumkan jadwal:', H.jadwal || fmtInfo(I.data));
    if (j === null) return;
    H.jadwal = j.trim().slice(0, 120);
    var t = "Assalamu'alaikum Bapak/Ibu wali dari " + s.name + ".\n\nKami mengingatkan bahwa pengambilan raport " + s.name + " (Kelas " + s.kelas + ", Semester " + currentSemesterAktif + " " + getTahunAjaran() + ")" +
      (H.jadwal ? " dijadwalkan pada:\n*" + H.jadwal + "*" : " segera dilaksanakan.") +
      "\n\nMohon Bapak/Ibu berkenan hadir. Jika berhalangan, mohon memberi kabar kepada wali kelas.\n\nJazakumullahu khairan.\nWali Kelas " + s.kelas;
    var w = window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(t), '_blank');
    if (w) catatWa(s, 'ingat');
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { catatWa(s, 'ingat'); toast('Pop-up diblokir. Pesan sudah disalin, tempel manual di WhatsApp.'); });
    else toast('Izinkan pop-up untuk membuka WhatsApp.', true);
  }
  function kirimWa(s) {
    var wa = nomorWa(s); if (!wa) return;
    var w = window.open('', '_blank');   // dibuka dulu (sinkron) supaya tidak diblokir popup-blocker
    var sudah = typeof window.surveiRaportSudah === 'function' && window.surveiRaportSudah(s.key);
    var cek = sudah ? Promise.resolve(false)
      : db.ref('survei_raport_status/aktif').once('value').then(function (x) { return x.val() === true; }, function () { return false; });
    cek.then(function (ajak) {
      var pesan = pesanWa(s, ajak);
      if (w) { w.location.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(pesan); catatWa(s, 'terima'); }
      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pesan).then(function () { catatWa(s, 'terima'); toast('Pop-up diblokir. Pesan sudah disalin, tempel manual di WhatsApp.'); });
      else toast('Izinkan pop-up untuk membuka WhatsApp.', true);
    });
  }

  function klik(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), key = b.getAttribute('data-k');
    if (a === 'cetak') return cetak();
    var s = siswa().filter(function (x) { return x.key === key; })[0];
    if (!s || !boleh()) return;
    if (a === 'wa') return kirimWa(s);
    if (a === 'ingat') return ingatkanWa(s);
    if (a === 'asesmen') { if (typeof window.asesmenAwalFormDari === 'function') window.asesmenAwalFormDari(key, 'ortu'); else toast('Modul Asesmen Awal belum dimuat.', true); return; }
    var ref = db.ref('raport_hadir/' + periode() + '/' + key);
    var gagal = function (err) { toast('Gagal menyimpan: ' + err.message, true); };
    if (a === 'batal') {
      if (confirm('Batalkan kehadiran orang tua ' + s.name + '?')) ref.remove().catch(gagal);
      return;
    }
    var p = b.getAttribute('data-p'), nama = '';
    if (p === 'Wali') {
      nama = prompt('Nama wali yang mengambil raport ' + s.name + ':');
      if (nama === null) return;
    }
    ref.set({
      kelas: s.kelas, siswaNama: String(s.name).slice(0, 100), oleh: p, nama: nama.trim().slice(0, 100),
      waktu: firebase.database.ServerValue.TIMESTAMP, dicatatOleh: String(currentUser.name || '').slice(0, 100)
    }).catch(gagal);
  }

  function cetak() {
    var M = (typeof MADRASAH !== 'undefined') ? MADRASAH : {};
    var w = window.open('', '_blank');
    if (!w) { toast('Izinkan pop-up untuk mencetak.', true); return; }
    var baris = siswa().map(function (s, i) {
      var d = H.data[s.key] || {};
      var sv = (typeof window.surveiRaportSudah === 'function' && window.surveiRaportSudah(s.key)) ? '✓' : '';
      var asm = (typeof window.asesmenAwalStatus === 'function' && window.asesmenAwalStatus(s.key).ortu) ? '✓' : '';
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.name) + '</td><td>' + esc(d.oleh || '') + (d.nama ? ' (' + esc(d.nama) + ')' : '') + '</td><td>' + jam(d.waktu) + '</td><td class="c">' + sv + '</td><td class="c">' + asm + '</td><td></td></tr>';
    }).join('');
    w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Daftar Hadir Raport ' + esc(H.kelas) + '</title>' +
      '<style>@page{size:A4;margin:15mm}body{font:12px Arial,sans-serif}h2,p.t{text-align:center;margin:2px}h2{font-size:16px}hr{border:0;border-top:3px double #000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:6px}td:last-child{width:110px}td.c{text-align:center;width:48px}.ttd{display:flex;justify-content:space-between;margin-top:30px;text-align:center}</style>' +
      '<h2>' + esc(M.nama_madrasah || M.nama || 'MI Mambaul Ulum') + '</h2><hr>' +
      '<p class="t"><b>DAFTAR HADIR PENGAMBILAN RAPORT</b></p><p class="t">Kelas ' + esc(H.kelas) + ' · Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + '</p>' +
      '<table><tr><th>No</th><th>Nama Siswa</th><th>Diambil oleh</th><th>Waktu</th><th>Survei</th><th>Asesmen</th><th>Tanda Tangan</th></tr>' + baris + '</table>' +
      '<div class="ttd"><div>Mengetahui,<br>Kepala Madrasah<br><br><br><br><u>' + esc(M.kepala_sekolah || '....................') + '</u></div><div><br>Wali Kelas<br><br><br><br>....................</div></div>');
    w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 400);
  }

  window.surveiRaportPadaMuat = function () { if (el('ahKartu')) render(); };   // lencana Survei ikut terbarui setelah data survei selesai dimuat
  var asli = window.surveiRaportBuka;
  window.surveiRaportBuka = function () { asli(); buka(); };
})();
