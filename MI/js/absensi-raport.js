/* Absensi Pengambilan Raport (v8.738): wali kelas menceklis orang tua yang hadir.
   Data: raport_hadir/<tahun-ajaran>_<semester>/<siswaKey>. Tampil di atas halaman Survei Raport.
   Baris orang tua yang SUDAH hadir menampilkan tombol Survei dan Asesmen (Asesmen = bagian orang tua dari Asesmen Awal; js/asesmen-awal.js).
   Dimuat SESUDAH survei-raport.js dan asesmen-awal.js. */
(function () {
  'use strict';
  var H = { kelas: '', data: {}, muat: false, ref: null };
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
  function lepas() { if (H.ref) { H.ref.off(); H.ref = null; } }

  function buka() {
    var page = el('page-survei-raport'); if (!page) return;
    if (!el('ahKartu')) {
      var c = document.createElement('div');
      c.className = 'card'; c.id = 'ahKartu';
      page.insertBefore(c, page.firstChild);
      c.addEventListener('click', klik);
      c.addEventListener('change', function (e) { if (e.target.id === 'ahKelas') { H.kelas = e.target.value; muat(); } });
    }
    if (!semua()) H.kelas = wali();
    else if (!H.kelas) H.kelas = wali() || KELAS_LIST[0] || '';
    muat();
  }

  // Langsung tersinkron: ceklis dari HP lain ikut muncul.
  function muat() {
    lepas(); H.data = {}; H.muat = true; render();
    window.asesmenAwalPadaUbah = function () { if (el('ahKartu')) render(); };   // status Asesmen ikut berubah setelah disimpan
    if (typeof window.asesmenAwalSiapkan === 'function') window.asesmenAwalSiapkan(H.kelas);
    H.ref = db.ref('raport_hadir/' + periode()).orderByChild('kelas').equalTo(H.kelas);
    H.ref.on('value', function (s) { H.data = s.val() || {}; H.muat = false; render(); },
      function (e) { H.muat = false; render(); toast('Gagal memuat daftar hadir: ' + e.message, true); });
  }

  function render() {
    var c = el('ahKartu'); if (!c) return;
    var list = siswa();
    var n = list.filter(function (s) { return H.data[s.key]; }).length;
    var h = '<h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">Daftar Hadir Pengambilan Raport</h3>' +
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
          (boleh() ? '<button type="button" class="btn btn-soft" data-a="batal"' + k + '>Batal</button><button type="button" class="btn btn-soft" data-a="survei"' + k + '>Survei</button>' + tombolAsesmen(s.key, k) : '')
        : (boleh() ? SIAPA.map(function (p) { return '<button type="button" class="btn btn-soft" data-a="hadir" data-p="' + p + '"' + k + '>' + p + '</button>'; }).join('') : '<span class="sr-chip">Belum</span>');
      return '<div class="sr-row" style="flex-wrap:wrap;"><div class="sr-nama">' + esc(s.name) + '</div>' + aksi + '</div>';
    }).join('') + '</div>';
    c.innerHTML = h;
  }

  // Tombol Asesmen hanya muncul untuk orang tua yang sudah ditandai hadir. Membuka bagian ORANG TUA (wawancara) dari Asesmen Awal.
  function tombolAsesmen(key, k) {
    if (typeof window.asesmenAwalFormDari !== 'function') return '';
    var st = (typeof window.asesmenAwalStatus === 'function') ? window.asesmenAwalStatus(key) : { ortu: false };
    return '<button type="button" class="btn ' + (st.ortu ? 'btn-soft' : 'btn-primary') + '" data-a="asesmen"' + k + ' title="Asesmen Awal, bagian orang tua">Asesmen' + (st.ortu ? ' ✓' : '') + '</button>';
  }

  function klik(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), key = b.getAttribute('data-k');
    if (a === 'cetak') return cetak();
    var s = siswa().filter(function (x) { return x.key === key; })[0];
    if (!s || !boleh()) return;
    if (a === 'survei') { window.surveiRaportKelas(H.kelas); window.surveiRaportForm(key); return; }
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

  var asli = window.surveiRaportBuka;
  window.surveiRaportBuka = function () { asli(); buka(); };
})();
