/* Absensi Pengambilan Raport (v8.748): wali kelas menceklis orang tua yang hadir.
   Data: raport_hadir/<tahun-ajaran>_<semester>/<siswaKey>. Tampil di atas halaman Survei Raport.
   Baris orang tua yang SUDAH hadir menampilkan tombol Asesmen (= bagian orang tua dari Asesmen Awal; js/asesmen-awal.js). Survei diisi orang tua
   sendiri lewat Portal; kolom Survei pada cetak hanya menandai yang sudah mengisi.
   Info pelaksanaan pembagian raport (v8.747): form Admin/Kepala -> raport_info; kartu di Portal Ortu (js/raport-info-ortu.js); isian bawaan Ingatkan.
   Lencana status per siswa + pencatatan tombol WA/Ingatkan (v8.745; node raport_wa, Rules: rules-raport-wa_v8.745.txt).
   Tombol Ingatkan (v8.744): pengingat jadwal pengambilan raport lewat WA untuk orang tua yang BELUM hadir.
   Rekap semua kelas (v8.743, Admin/Kepala): hadir, asesmen ortu, survei diisi per kelas + cetak.
   Tombol WA (v8.742): kirim terima kasih + ajakan isi survei (bila survei DIBUKA dan belum diisi) ke noWaKey orang tua.
   Dimuat SESUDAH survei-raport.js dan asesmen-awal.js. */
(function () {
  'use strict';
  var H = { kelas: '', data: {}, muat: false, ref: null, wa: {}, refWa: null };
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

  function lepas() { if (H.ref) { H.ref.off(); H.ref = null; } if (H.refWa) { H.refWa.off(); H.refWa = null; } }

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
  // Membaca raport_hadir/<periode>, asesmen_awal_ortu/<tahun>, survei_raport/<periode> SEKALI (hemat kuota); tombol "Muat ulang" untuk menyegarkan.
  var R = { data: null, muat: false };
  function tahunKey() { return String(getTahunAjaran()).replace('/', '-'); }
  function bacaAman(path) { return db.ref(path).once('value').then(function (x) { return x.val() || {}; }, function () { return null; }); }
  function hitung(obj, kelas) {
    if (obj === null) return null;
    var n = 0; Object.keys(obj).forEach(function (k) { if (obj[k] && obj[k].kelas === kelas) n++; });
    return n;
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
        wa: hitungAnak(d.wa, k, 'terima'), ingat: hitungAnak(d.wa, k, 'ingat') };
    });
  }
  function muatRekap() {
    if (!semua()) return;
    R.muat = true; renderRekap();
    Promise.all([bacaAman('raport_hadir/' + periode()), bacaAman('asesmen_awal_ortu/' + tahunKey()), bacaAman('survei_raport/' + periode()), bacaAman('raport_wa/' + periode())]).then(function (r) {
      R.data = { hadir: r[0], asesmen: r[1], survei: r[2], wa: r[3] }; R.muat = false; renderRekap();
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
  function renderRekap() {
    var c = el('ahRekap'); if (!c) return;
    var h = '<h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">Rekap Kehadiran Semua Kelas</h3>' +
      '<div class="sr-kepala"><span class="text-muted">Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + '</span>' +
      '<button type="button" class="btn btn-soft" data-a="rek-muat">Muat ulang</button>' +
      '<button type="button" class="btn btn-soft" data-a="rek-cetak">Cetak rekap</button></div>';
    if (R.muat || !R.data) { c.innerHTML = h + '<p class="nilai-kosong">Memuat…</p>'; return; }
    var b = barisRekap();
    var T = { total: jumlah(b, 'total'), hadir: jumlah(b, 'hadir'), asesmen: jumlah(b, 'asesmen'), survei: jumlah(b, 'survei'), wa: jumlah(b, 'wa'), ingat: jumlah(b, 'ingat') };
    h += '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Kelas</th><th class="sr-ang">Hadir / Total</th><th class="sr-ang">%</th><th class="sr-ang">Asesmen ortu</th><th class="sr-ang">Survei diisi</th><th class="sr-ang">WA terima kasih</th><th class="sr-ang">Diingatkan</th></tr></thead><tbody>' +
      b.map(function (r) {
        var p = pct(r.hadir, r.total), rendah = r.hadir !== null && r.total && p < 50;
        return '<tr data-a="rek-kelas" data-kelas="' + esc(r.kelas) + '" style="cursor:pointer;' + (rendah ? 'background:#fef9c3;' : '') + '"><td>' + esc(r.kelas) + '</td><td class="sr-ang">' + tampil(r.hadir) + ' / ' + r.total + '</td><td class="sr-ang">' + (r.hadir === null ? '-' : p + '%') + '</td><td class="sr-ang">' + tampil(r.asesmen) + '</td><td class="sr-ang">' + tampil(r.survei) + '</td><td class="sr-ang">' + tampil(r.wa) + '</td><td class="sr-ang">' + tampil(r.ingat) + '</td></tr>';
      }).join('') +
      '<tr style="font-weight:700;"><td>Semua</td><td class="sr-ang">' + tampil(T.hadir) + ' / ' + T.total + '</td><td class="sr-ang">' + (T.hadir === null ? '-' : pct(T.hadir, T.total) + '%') + '</td><td class="sr-ang">' + tampil(T.asesmen) + '</td><td class="sr-ang">' + tampil(T.survei) + '</td><td class="sr-ang">' + tampil(T.wa) + '</td><td class="sr-ang">' + tampil(T.ingat) + '</td></tr>' +
      '</tbody></table></div><p class="text-muted" style="font-size:12px;margin-top:6px;">Ketuk baris kelas untuk membuka daftar hadirnya. Baris kuning: kehadiran di bawah 50%.</p>';
    c.innerHTML = h;
  }
  function klikRekap(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'rek-muat') return muatRekap();
    if (a === 'rek-cetak') return cetakRekap();
    if (a === 'rek-kelas') {
      H.kelas = b.getAttribute('data-kelas'); muat();
      var k = el('ahKartu'); if (k && k.scrollIntoView) k.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  function cetakRekap() {
    if (!R.data) { toast('Rekap belum selesai dimuat.', true); return; }
    var M = (typeof MADRASAH !== 'undefined') ? MADRASAH : {};
    var w = window.open('', '_blank');
    if (!w) { toast('Izinkan pop-up untuk mencetak.', true); return; }
    var b = barisRekap();
    var T = { total: jumlah(b, 'total'), hadir: jumlah(b, 'hadir'), asesmen: jumlah(b, 'asesmen'), survei: jumlah(b, 'survei'), wa: jumlah(b, 'wa'), ingat: jumlah(b, 'ingat') };
    var baris = b.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.kelas) + '</td><td class="c">' + r.total + '</td><td class="c">' + tampil(r.hadir) + '</td><td class="c">' + (r.hadir === null ? '-' : pct(r.hadir, r.total) + '%') + '</td><td class="c">' + tampil(r.asesmen) + '</td><td class="c">' + tampil(r.survei) + '</td><td class="c">' + tampil(r.wa) + '</td><td class="c">' + tampil(r.ingat) + '</td></tr>';
    }).join('') + '<tr style="font-weight:bold"><td></td><td>Semua</td><td class="c">' + T.total + '</td><td class="c">' + tampil(T.hadir) + '</td><td class="c">' + (T.hadir === null ? '-' : pct(T.hadir, T.total) + '%') + '</td><td class="c">' + tampil(T.asesmen) + '</td><td class="c">' + tampil(T.survei) + '</td><td class="c">' + tampil(T.wa) + '</td><td class="c">' + tampil(T.ingat) + '</td></tr>';
    w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Rekap Kehadiran Raport</title>' +
      '<style>@page{size:A4;margin:15mm}body{font:12px Arial,sans-serif}h2,p.t{text-align:center;margin:2px}h2{font-size:16px}hr{border:0;border-top:3px double #000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:6px}td.c{text-align:center}.ttd{display:flex;justify-content:flex-end;margin-top:30px;text-align:center}</style>' +
      '<h2>' + esc(M.nama_madrasah || M.nama || 'MI Mambaul Ulum') + '</h2><hr>' +
      '<p class="t"><b>REKAP KEHADIRAN PENGAMBILAN RAPORT</b></p><p class="t">Semester ' + esc(currentSemesterAktif) + ' ' + esc(getTahunAjaran()) + '</p>' +
      '<table><tr><th>No</th><th>Kelas</th><th>Jumlah Siswa</th><th>Hadir</th><th>%</th><th>Asesmen Ortu</th><th>Survei Diisi</th><th>WA Terima Kasih</th><th>Diingatkan</th></tr>' + baris + '</table>' +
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
    H.ref.on('value', function (s) { H.data = s.val() || {}; H.muat = false; render(); sinkronRekap(); },
      function (e) { H.muat = false; render(); toast('Gagal memuat daftar hadir: ' + e.message, true); });
  }

  function render() {
    var c = el('ahKartu'); if (!c) return;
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
      return '<div class="sr-row" style="flex-wrap:wrap;"><div class="sr-nama">' + esc(s.name) + lencana(s, d) + '</div>' + aksi + '</div>';
    }).join('') + '</div>';
    c.innerHTML = h;
  }

  // Lencana status ringkas di bawah nama: Hadir / Asesmen / Survei / WA, supaya wali kelas langsung tahu siapa yang masih kurang.
  function lencana(s, d) {
    function b(ok, teks) {
      return '<span style="display:inline-block;font-size:11px;font-weight:600;padding:1px 8px;margin:3px 4px 0 0;border-radius:999px;' +
        (ok ? 'background:#d1fae5;color:#047857;' : 'background:#f1f5f9;color:#64748b;') + '">' + (ok ? '✓ ' : '○ ') + teks + '</span>';
    }
    var w = H.wa[s.key] || {}, h = '<div style="font-weight:400;">' + b(!!d, d ? 'Hadir' : 'Belum hadir');
    if (d && typeof window.asesmenAwalStatus === 'function') h += b(!!window.asesmenAwalStatus(s.key).ortu, 'Asesmen');
    if (typeof window.surveiRaportSudah === 'function') h += b(!!window.surveiRaportSudah(s.key), 'Survei');
    if (d) h += b(!!w.terima, w.terima ? 'WA ' + jam(w.terima.waktu) : 'WA');
    else if (w.ingat) h += b(true, 'Diingatkan ' + jam(w.ingat.waktu));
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
