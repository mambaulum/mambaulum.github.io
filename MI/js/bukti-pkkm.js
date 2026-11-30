/* ============================================================
   SI MAMBA - js/bukti-pkkm.js  (v1)
   Menu "Bukti PKKM" (grup Sistem; hanya Admin & Kepala Madrasah).
   Satu halaman berisi seluruh daftar bukti untuk Pengawas Madrasah (PKKM):
   tombol "Buka & cetak" membawa Anda ke menu/tab yang tepat dan menyorot tombol cetaknya,
   kolom "Untuk indikator" dan centang "Siap" bisa diisi, lalu seluruh daftar bisa dicetak (A4 lanskap).

   WAJIB dimuat SESUDAH js/app.js dan js/menu-hub.js. Halaman (#page-bukti-pkkm) dan item menu dibuat sendiri oleh file ini.
   Tidak membaca/menulis Firebase, tidak butuh Rules. Centang & isian indikator disimpan di perangkat ini (localStorage).
   Dependensi global (opsional, ada pengaman): navigateTo, isAdmin, isKepsek, currentUser, toast, MADRASAH, currentTahunAjaran.
============================================================ */
(function () {
  'use strict';
  var KEY = 'si_mamba_bukti_pkkm_v1';
  var PAGE = 'bukti-pkkm';

  // pg = id halaman SI MAMBA; pk = tab PKG yang harus dibuka berurutan; ac = data-act tombol cetak; re = teks tombol (cadangan)
  var BAGIAN = [
    { k: 'A', t: 'Penilaian Kinerja Guru (PKG)', r: [
      { id: 'a1', ik: '4.3', b: 'Laporan Ringkas PKG (tanpa nama guru, A4)', l: 'PKG Guru → tab Ringkasan', c: 'Tombol Cetak Laporan Ringkas', pg: 'pkg', pk: ['ringkasan'], ac: 'cetak-ringkas' },
      { id: 'a2', ik: '4.2, 4.3', b: 'Rekap Nilai PKG semua guru', l: 'PKG Guru → daftar guru', c: 'Tombol Cetak Rekap Nilai (semua guru)', pg: 'pkg', pk: ['daftar'], ac: 'cetak-rekap' },
      { id: 'a3', ik: '4.2', b: 'Rekap Supervisi semua guru (lanskap)', l: 'PKG Guru → tab Supervisi', c: 'Tombol Cetak Rekap Supervisi', pg: 'pkg', pk: ['supervisi'], ac: 'cetak-rekap-sv' },
      { id: 'a4', ik: '4.1, 4.2', b: 'Lembar Supervisi per guru (tiga tahap)', l: 'PKG Guru → tab Supervisi → Buka', c: 'Buka guru yang dimaksud, lalu Cetak (terisi)', pg: 'pkg', pk: ['supervisi'] },
      { id: 'a5', ik: '4.3', b: 'Laporan PKG per guru', l: 'PKG Guru → Lihat', c: 'Tombol Cetak laporan (QR Kepala bila status Ditetapkan)', pg: 'pkg', pk: ['daftar'] },
      { id: 'a6', ik: '4.3', b: 'SK Penetapan Hasil PKG beserta lampiran', l: 'PKG Guru', c: 'Isi Nomor SK dan tanggal, simpan, lalu Cetak SK Penetapan (hanya guru berstatus Ditetapkan)', pg: 'pkg', pk: ['pengaturan'], ac: 'cetak-skset' },
      { id: 'a7', ik: '4.3, 2.10', b: 'Lembar Pengendalian Internal PKG', l: 'PKG Guru → Lainnya → Pengendalian', c: 'Tombol Cetak Pengendalian Internal (kolom tanda tangan Pengawas Madrasah)', pg: 'pkg', pk: ['analisis', 'kendali'], ac: 'kd-cetak' },
      { id: 'a8', ik: '4.3', b: 'Kelengkapan PKG per guru (PDF)', l: 'PKG Guru → tab Ringkasan', c: 'Tekan Muat kelengkapan dulu, lalu tombol PDF pada tabel kelengkapan', pg: 'pkg', pk: ['ringkasan'], ac: ['kl-pdf', 'kl-muat'] },
      { id: 'a9', ik: '4.3', b: 'Rekap Bukti Otomatis (PDF)', l: 'PKG Guru → tab Rekap Bukti', c: 'Tombol Cetak / PDF', pg: 'pkg', pk: ['rekapoto'], ac: 'rk-pdf' }
    ] },
    { k: 'B', t: 'Pembelajaran dan penilaian siswa', r: [
      { id: 'b1', ik: '1.4, 2.7', b: 'Perangkat pembelajaran (ATP, modul ajar, bank soal, kartu soal)', l: 'Pembelajaran → Perangkat Pembelajaran dan Modul Pembelajaran', c: 'Cetak dari masing-masing menu', pg: 'perangkat-v4' },
      { id: 'b2', ik: '1.4, 2.7', b: 'Jurnal mengajar', l: 'Menu Jurnal Mengajar / Rekap Jurnal', c: 'Laporan Resmi / rekap jurnal', pg: 'rekap-jurnal' },
      { id: 'b3', ik: '1.4', b: 'Raport dan dokumen siswa', l: 'Penilaian & Raport → Raport & Dokumen', c: 'PDF raport per siswa atau per kelas', pg: 'raport-v4' },
      { id: 'b4', ik: '1.4', b: 'Nilai dan catatan nilai harian', l: 'Penilaian & Raport → Nilai & Sikap, Catatan Nilai Harian', c: 'Rekap Nilai', pg: 'rekap-nilai' },
      { id: 'b5', ik: '1.4, 2.3', b: 'Sikap dan kedisiplinan siswa', l: 'Menu Sikap Siswa', c: 'Rekap dan grafik di Dashboard', pg: 'sikap-siswa' },
      { id: 'b6', ik: '2.6, 2.9', b: 'Buku Induk siswa', l: 'Menu Buku Induk', c: 'Cetak urutan A–F', pg: 'buku-induk' }
    ] },
    { k: 'C', t: 'Kegiatan ujian', r: [
      { id: 'c1', ik: '1.4', b: 'Jadwal ujian ASAS/ASAT', l: 'Penilaian & Raport → Ujian → Administrasi Ujian → Jadwal Ujian', c: 'Cetak jadwal', pg: 'administrasi-ujian' },
      { id: 'c2', ik: '1.4', b: 'SK Panitia ujian', l: 'Administrasi Ujian → SK Panitia', c: 'Cetak SK', pg: 'administrasi-ujian' },
      { id: 'c3', ik: '1.4', b: 'Daftar hadir, tata tertib, denah, kartu peserta, berita acara', l: 'Administrasi Ujian (tab masing-masing)', c: 'Cetak Semua Berkas', pg: 'administrasi-ujian', re: 'cetak semua' },
      { id: 'c4', ik: '1.4', b: 'Pemantauan kehadiran pengawas dan siswa saat ujian', l: 'Administrasi Ujian → Pantau', c: 'Tampilan layar (tidak ada cetakan): siapkan tangkapan layar', pg: 'administrasi-ujian', layar: true }
    ] },
    { k: 'D', t: 'Administrasi dan pengelolaan madrasah', r: [
      { id: 'd1', ik: '2.10, 2.1', b: 'KPI Madrasah (indikator, target, arsip bulanan)', l: 'Menu KPI Madrasah', c: 'Cetak / PDF', pg: 'kpi' },
      { id: 'd2', ik: '2.2, 2.7', b: 'Absensi guru dan kehadiran', l: 'Menu Absen Guru, Kelola Absen Guru', c: 'Laporan Resmi / rekap', pg: 'kelola-absen-guru' },
      { id: 'd3', ik: '2.4, 2.1', b: 'Rapat dan daftar hadir rapat', l: 'Menu Rapat', c: 'Data rapat dan kehadiran', pg: 'rapat' },
      { id: 'd4', ik: '2.9', b: 'Surat, agenda surat, dan surat tugas', l: 'Menu Surat dan Agenda Surat', c: 'Cetak dengan penomoran otomatis', pg: 'surat' },
      { id: 'd5', ik: '2.8', b: 'Kas Madrasah dan infaq (Kas Umum, Kas Infaq, Setoran Infaq)', l: 'Keuangan → Kas Madrasah, Infaq', c: 'Rekap dan unduhan PDF/Excel', pg: 'kas-umum' },
      { id: 'd6', ik: '2.8', b: 'Honor guru dan pengawas ujian', l: 'Menu Honor', c: 'Slip dan rekap honor', pg: 'honor' }
    ] },
    { k: 'E', t: 'Keterlibatan orang tua', r: [
      { id: 'e1', ik: '2.7, 2.1', b: 'Kalender akademik dan profil madrasah', l: 'Menu Kalender Akademik, Profil Madrasah', c: 'Tampilan layar / cetak', pg: 'kalender-akademik' },
      { id: 'e2', ik: '1.3, 2.9', b: 'Buku tamu', l: 'Menu Buku Tamu', c: 'Data buku tamu', pg: 'buku-tamu' },
      { id: 'e3', ik: '1.6, 1.7', b: 'Portal Orang Tua (nilai, amalan harian, jadwal, infaq)', l: 'Portal Orang Tua', c: 'Tangkapan layar atau demonstrasi langsung (masuk lewat akun Portal Orang Tua)', pg: null, layar: true },
      { id: 'e4', ik: '1.6, 2.9', b: 'Persetujuan orang tua', l: 'Buku Induk → tab Persetujuan', c: 'Rekap persetujuan', pg: 'buku-induk' },
      { id: 'e5', ik: '1.6, 2.6', b: 'Ijin dan sakit siswa dari orang tua', l: 'Menu Ijin/Sakit Ortu', c: 'Rekap ijin', pg: 'ijin-ortu' },
      { id: 'e6', ik: '2.10, 1.3', b: 'Angket (peserta didik, orang tua, sejawat)', l: 'Menu Angket', c: 'Hasil angket per guru', pg: 'angket' }
    ] },
    { k: 'F', t: 'Dokumen Kepala Madrasah (RKJM, RKT, dan dokumen perencanaan lain)', r: [
      { id: 'f1', ik: '1.1, 2.1, 2.7, 2.10', b: 'Daftar Dokumen Kepala (status, tautan, tanggal pengesahan tiap dokumen)', l: 'Dokumen Kepala → tab Daftar Dokumen', c: 'Tombol Unduh CSV; isi status dan tautan tiap dokumen lebih dulu', pg: 'dokumen-kepala', tb: 'dtab', pk: ['dokumen'], sel: '#dkCsv' },
      { id: 'f2', ik: '2.1, 2.8, 2.10', b: 'Rencana Kerja Jangka Menengah (RKJM)', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), isi dan sesuaikan, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="rkjm"]' },
      { id: 'f3', ik: '2.1, 2.8', b: 'Rencana Kerja Tahunan (RKT)', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), isi dan sesuaikan, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="rkt"]' },
      { id: 'f4', ik: '2.10', b: 'Laporan Pelaksanaan RKT', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), isi dan sesuaikan, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="laporan_rkt"]' },
      { id: 'f5', ik: '2.1', b: 'Visi, misi, dan tujuan madrasah', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="visi_misi"]' },
      { id: 'f6', ik: '2.1', b: 'Data pendukung Evaluasi Diri Madrasah (EDM)', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="edm"]' },
      { id: 'f7', ik: '1.1', b: 'Struktur organisasi madrasah', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), terisi dari Data Guru, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="struktur"]' },
      { id: 'f8', ik: '1.1, 2.7', b: 'SK pembagian tugas guru dan tenaga kependidikan', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="sk_tugas"]' },
      { id: 'f9', ik: '2.7', b: 'Pembagian tugas mengajar dan jadwal pelajaran', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), terisi dari menu Jadwal, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="jadwal"]' },
      { id: 'f10', ik: '2.7', b: 'Kalender pendidikan', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Unduh Word (.docx), terisi dari Kalender Akademik, lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="kalender"]' },
      { id: 'f11', ik: '4.1', b: 'Program supervisi akademik', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Pilih periode PKG, Unduh Word (.docx), lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="prog_supervisi"]' },
      { id: 'f12', ik: '4.3', b: 'Laporan hasil supervisi dan tindak lanjut', l: 'Dokumen Kepala → tab Kerangka Dokumen', c: 'Pilih periode PKG, Unduh Word (.docx), lalu cetak', pg: 'dokumen-kepala', tb: 'dtab', pk: ['kerangka'], sel: '[data-unduhker="lap_supervisi"]' },
      { id: 'f13', ik: '2.1, 2.10', b: 'Pemantau RKT (program per bidang, progres, tenggat)', l: 'Dokumen Kepala → tab Pemantau RKT', c: 'Tampilan layar (tidak ada cetakan): siapkan tangkapan layar', pg: 'dokumen-kepala', tb: 'dtab', pk: ['rkt'], layar: true },
      { id: 'f14', ik: '2.10', b: 'Audit kepatuhan data dan hasil EDM/SKPM', l: 'Dokumen Kepala → tab Audit', c: 'Tombol Unduh CSV', pg: 'dokumen-kepala', tb: 'dtab', pk: ['audit'], sel: '#dkAudCsv' }
    ] }
  ];

  var CEK = [
    'Nama menu dan tombol di daftar ini mengikuti kode aplikasi; nama tab/tombol di layar bisa sedikit berbeda, jadi cek sekali sebelum cetak.',
    'Pastikan PKG berstatus Ditetapkan untuk guru yang masuk SK Penetapan, dan yang mencetak adalah Admin atau Kepala supaya QR pengesahan terbit.',
    'Beberapa bukti hanya berupa tampilan layar (Pantau, Portal Orang Tua): siapkan tangkapan layar atau peragaan langsung.',
    'Tanyakan ke pengawas: jenis penilaian tahun ini (tahunan atau empat tahunan), tenggat dan format unggah dokumen, serta siapa yang harus hadir saat kunjungan.',
    'Kolom "Untuk indikator" memakai nomor indikator Instrumen PKKM empat tahunan (Kompetensi A–D: 1.1–1.7, 2.1–2.10, 3.1–3.5, 4.1–4.3). Isinya usulan; cocokkan dengan pengawas, lalu ubah bila perlu.',
    'Bagian F (Dokumen Kepala): RKJM, RKT, dan dokumen lain diunduh sebagai kerangka Word yang harus Anda isi dan sesuaikan dulu. Pastikan status tiap dokumen di tab Daftar Dokumen sudah Disahkan dan tautannya terisi.',
    'Penilaian tahun ke-1 sampai ke-3 hanya memakai Kompetensi A–D. Kompetensi E (prestasi peserta didik, pendidik, madrasah, dan kepala madrasah, ijazah, diklat, penelitian) baru diisi pada tahun ke-4, jadi tidak perlu disiapkan sekarang.'
  ];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function me() { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; }
  function boleh() { var a = typeof isAdmin === 'function' && isAdmin(), k = typeof isKepsek === 'function' && isKepsek(); return !!(a || k); }
  function pesan(t) { if (typeof toast === 'function') { try { return toast(t); } catch (e) { } } try { alert(t); } catch (e) { } }

  // ---------- penyimpanan lokal (per perangkat) ----------
  function muat() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { siap: o.siap || {}, ind: o.ind || {} }; } catch (e) { return { siap: {}, ind: {} }; } }
  function simpan(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } }
  var D = muat();

  function semua() { var a = []; BAGIAN.forEach(function (b) { b.r.forEach(function (x) { a.push(x); }); }); return a; }
  function cari(id) { var s = semua(); for (var i = 0; i < s.length; i++) if (s[i].id === id) return s[i]; return null; }
  function ind(x) { return Object.prototype.hasOwnProperty.call(D.ind, x.id) ? D.ind[x.id] : (x.ik || ''); }   // isian pengguna menang atas usulan
  function jmlSiap() { return semua().filter(function (x) { return D.siap[x.id]; }).length; }

  // ---------- gaya ----------
  function pasangGaya() {
    if ($('bpkGaya')) return;
    var s = document.createElement('style'); s.id = 'bpkGaya';
    s.textContent = '@keyframes bpkf{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,.0)}50%{box-shadow:0 0 0 8px rgba(245,158,11,.55)}}' +
      '.bpk-flash{outline:3px solid #f59e0b!important;outline-offset:2px;animation:bpkf 1s ease-in-out 8}' +
      '#page-bukti-pkkm table{width:100%;border-collapse:collapse;font-size:13px}#page-bukti-pkkm th,#page-bukti-pkkm td{border-bottom:1px solid #e5e7eb;padding:6px 8px;text-align:left;vertical-align:top}' +
      '#page-bukti-pkkm th{background:#f3f4f6;font-size:12px}#page-bukti-pkkm input.bpk-ind{width:100%;min-width:130px;padding:5px 7px;border:1px solid #d1d5db;border-radius:6px;font-size:13px}' +
      '#page-bukti-pkkm .bpk-bar{height:8px;background:#e5e7eb;border-radius:6px;overflow:hidden;margin-top:6px}#page-bukti-pkkm .bpk-bar i{display:block;height:100%;background:#16a34a}';
    document.head.appendChild(s);
  }

  // ---------- tampilan halaman ----------
  function render() {
    var root = $('page-' + PAGE); if (!root) return;
    if (!boleh()) { root.innerHTML = '<div class="card"><p>Menu ini hanya untuk Admin dan Kepala Madrasah.</p></div>'; return; }
    var tot = semua().length, sp = jmlSiap();
    var h = '<div class="card"><h3 style="margin:0 0 6px">📁 Bukti PKKM untuk Pengawas Madrasah</h3>' +
      '<p style="margin:0 0 8px;font-size:13px">Klik <b>Buka &amp; cetak</b> pada baris bukti: aplikasi membuka menu/tab yang tepat dan menyorot tombol cetaknya (berkedip jeda oranye). Klik tombol itu untuk mencetak. Angka dan data tercetak langsung dari data madrasah di aplikasi.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn btn-success" data-bp="cetak-daftar">🖨️ Cetak Daftar Bukti + Ceklis</button>' +
      '<span id="bpkProg" style="font-size:13px"><b>' + sp + ' / ' + tot + '</b> bukti sudah siap</span></div>' +
      '<div class="bpk-bar"><i id="bpkBar" style="width:' + (tot ? Math.round(sp * 100 / tot) : 0) + '%"></i></div></div>';
    BAGIAN.forEach(function (b) {
      h += '<div class="card" style="overflow-x:auto"><h4 style="margin:0 0 8px">' + esc(b.k) + '. ' + esc(b.t) + '</h4><table><thead><tr><th>Bukti</th><th>Letak di SI MAMBA</th><th style="min-width:140px">Untuk indikator <span style="font-weight:400">(usulan, bisa diubah)</span></th><th style="width:44px">Siap</th><th style="width:130px"></th></tr></thead><tbody>';
      b.r.forEach(function (x) {
        var tbl = x.pg ? '<button type="button" class="btn ' + (x.layar ? 'btn-soft' : 'btn-success') + '" style="padding:4px 10px;font-size:12px" data-bp="buka" data-i="' + x.id + '">' + (x.layar ? '👁️ Buka' : (x.sel ? '📥 Buka &amp; unduh' : '🖨️ Buka &amp; cetak')) + '</button>' :
          '<span style="font-size:12px;color:#6b7280">📸 lewat Portal Ortu</span>';
        h += '<tr><td><b>' + esc(x.b) + '</b><div style="font-size:12px;color:#6b7280">' + esc(x.c) + '</div></td><td>' + esc(x.l) + '</td>' +
          '<td><input class="bpk-ind" data-bp-ind="' + x.id + '" value="' + esc(ind(x)) + '" placeholder="nomor indikator"></td>' +
          '<td><input type="checkbox" data-bp-siap="' + x.id + '"' + (D.siap[x.id] ? ' checked' : '') + ' style="width:20px;height:20px"></td><td>' + tbl + '</td></tr>';
      });
      h += '</tbody></table></div>';
    });
    h += '<div class="card"><h4 style="margin:0 0 6px">Hal yang perlu dicek sebelum diserahkan</h4><ol style="margin:0;padding-left:20px;font-size:13px;line-height:1.6">' +
      CEK.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol><p style="font-size:12px;color:#6b7280;margin:8px 0 0">Centang &quot;Siap&quot; dan isian indikator tersimpan di perangkat ini saja.</p></div>';
    root.innerHTML = h;
  }

  function segarProg() {
    var tot = semua().length, sp = jmlSiap(), p = $('bpkProg'), b = $('bpkBar');
    if (p) p.innerHTML = '<b>' + sp + ' / ' + tot + '</b> bukti sudah siap';
    if (b) b.style.width = (tot ? Math.round(sp * 100 / tot) : 0) + '%';
  }

  // ---------- buka menu + sorot tombol cetak ----------
  function cariTombol(rootEl, x) {
    if (!rootEl) return null;
    var el = null, acs = [].concat(x.ac || []);
    for (var k = 0; k < acs.length && !el; k++) { var c = rootEl.querySelector('[data-act="' + acs[k] + '"]'); if (c && c.offsetParent !== null) el = c; }
    if (!el && x.sel) { var cs = rootEl.querySelector(x.sel); if (cs && cs.offsetParent !== null) el = cs; }
    if (!el && x.re) {
      var bs = rootEl.querySelectorAll('button, a.btn'), re = new RegExp(x.re, 'i');
      for (var i = 0; i < bs.length; i++) if (re.test(bs[i].textContent || '')) { el = bs[i]; break; }
    }
    return (el && el.offsetParent !== null) ? el : null;
  }

  function klikTab(x, daftar, i, t0, lanjut) {
    if (i >= daftar.length) return lanjut();
    var rootEl = $('page-' + x.pg), q = x.tb === 'dtab' ? '[data-dtab="' + daftar[i] + '"]' : '[data-act="tab"][data-tab="' + daftar[i] + '"]';
    var tb = rootEl && rootEl.querySelector(q);
    if (tb) { if (!tb.classList.contains('on') && !tb.classList.contains('active')) tb.click(); return setTimeout(function () { klikTab(x, daftar, i + 1, t0, lanjut); }, 300); }
    if (Date.now() - t0 < 10000) setTimeout(function () { klikTab(x, daftar, i, t0, lanjut); }, 300);
  }

  function sorot(x, t0) {
    var rootEl = $('page-' + x.pg), el = cariTombol(rootEl, x);
    if (el) {
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { }
      el.classList.add('bpk-flash'); setTimeout(function () { el.classList.remove('bpk-flash'); }, 9000);
      return;
    }
    if (Date.now() - t0 < 10000) setTimeout(function () { sorot(x, t0); }, 300);
  }

  function buka(x) {
    if (!x || !x.pg) return;
    if (typeof navigateTo !== 'function') return pesan('Menu belum siap, muat ulang aplikasi.');
    navigateTo(x.pg);
    pesan((x.layar ? 'Siapkan tangkapan layar: ' : 'Cara: ') + x.c);
    var t0 = Date.now();
    var adaTombol = !!(x.ac || x.re || x.sel);
    if (x.pk && x.pk.length) klikTab(x, x.pk, 0, t0, function () { if (adaTombol) sorot(x, t0); });
    else if (adaTombol) setTimeout(function () { sorot(x, t0); }, 400);
  }

  // ---------- cetak daftar bukti + ceklis ----------
  function tahun() { try { return typeof currentTahunAjaran === 'function' ? currentTahunAjaran() : (typeof currentTahunAjaran !== 'undefined' ? currentTahunAjaran : ''); } catch (e) { return ''; } }
  function cetakDaftar() {
    var w = window.open('', '_blank', 'width=1100,height=900');
    if (!w) return pesan('Popup diblokir browser.');
    var logo = ''; try { logo = new URL('logo/logo-lembaga.png', location.href).href; } catch (e) { }
    var M = (typeof MADRASAH !== 'undefined' && MADRASAH) ? MADRASAH : { nama: 'MADRASAH', alamat: '' };
    var tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    var o = '<div style="display:flex;gap:12px;align-items:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:10px">' +
      (logo ? '<img src="' + esc(logo) + '" style="width:60px;height:60px;object-fit:contain" onerror="this.style.display=\'none\'">' : '') +
      '<div style="text-align:center;flex:1"><div style="font-weight:700;font-size:15px">' + esc(M.nama) + '</div><div style="font-size:11px">' + esc(M.alamat || M.jalan || '') + '</div></div></div>' +
      '<h2 style="text-align:center;margin:6px 0 2px;font-size:15px">DAFTAR BUKTI SI MAMBA UNTUK PENGAWAS MADRASAH (PKKM)</h2>' +
      '<div style="text-align:center;font-size:12px;margin-bottom:2px">Instrumen PKKM empat tahunan · tahun ke-1 (Kompetensi A–D)</div><div style="text-align:center;font-size:12px;margin-bottom:8px">' + esc(tahun() ? 'Tahun Ajaran ' + tahun() + ' · ' : '') + 'Dicetak ' + esc(tgl) + ' · ' + jmlSiap() + ' dari ' + semua().length + ' bukti siap</div>';
    var no = 0;
    BAGIAN.forEach(function (b) {
      o += '<h3 style="font-size:13px;margin:12px 0 4px">' + esc(b.k) + '. ' + esc(b.t) + '</h3><table><thead><tr><th style="width:26px">No</th><th>Bukti</th><th>Letak di SI MAMBA</th><th>Cara mendapatkan</th><th style="width:22%">Untuk indikator</th><th style="width:38px">Siap</th></tr></thead><tbody>';
      b.r.forEach(function (x) {
        no++;
        o += '<tr><td style="text-align:center">' + no + '</td><td>' + esc(x.b) + '</td><td>' + esc(x.l) + '</td><td>' + esc(x.c) + '</td><td>' + esc(ind(x)) + '</td><td style="text-align:center;font-size:15px">' + (D.siap[x.id] ? '☑' : '☐') + '</td></tr>';
      });
      o += '</tbody></table>';
    });
    o += '<div style="display:flex;justify-content:space-between;margin-top:26px;font-size:12px;page-break-inside:avoid"><div style="text-align:center;width:40%">Pengawas Madrasah<br><br><br><br>(................................)</div><div style="text-align:center;width:40%">Kepala Madrasah<br><br><br><br>(................................)</div></div>' +
      '<p style="font-size:10px;margin-top:14px">Catatan: angka dan data sebenarnya tidak dicantumkan di daftar ini; cetak langsung dari aplikasi pada menu yang tertera.</p>';
    var dok = '<!doctype html><html><head><meta charset="utf-8"><title>Daftar Bukti PKKM</title><style>@page{size:A4 landscape;margin:14mm}body{font-family:Arial,sans-serif;font-size:11px;color:#000}table{width:100%;border-collapse:collapse}th,td{border:1px solid #000;padding:4px 6px;vertical-align:top;text-align:left}th{background:#e5e7eb}tr{page-break-inside:avoid}</style></head><body>' + o + '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>';
    w.document.open(); w.document.write(dok); w.document.close();
  }

  // ---------- pemasangan ----------
  function aturMenu() {
    var it = document.querySelector('#v4SidebarMenu .menu-item[data-page="' + PAGE + '"]');
    if (it) it.classList.toggle('hidden-tab', !boleh());
  }

  function pasang() {
    pasangGaya();
    var dash = $('page-dashboard');
    if (dash && !$('page-' + PAGE)) {
      var div = document.createElement('div'); div.id = 'page-' + PAGE; div.className = 'page-content hidden';
      dash.parentNode.appendChild(div);
      div.addEventListener('click', function (ev) {
        var el = ev.target.closest('[data-bp]'); if (!el || !div.contains(el)) return;
        var a = el.getAttribute('data-bp');
        if (a === 'buka') buka(cari(el.getAttribute('data-i')));
        else if (a === 'cetak-daftar') cetakDaftar();
      });
      div.addEventListener('change', function (ev) {
        var t = ev.target, id = t.getAttribute && t.getAttribute('data-bp-siap');
        if (id) { if (t.checked) D.siap[id] = true; else delete D.siap[id]; simpan(D); segarProg(); }
      });
      div.addEventListener('input', function (ev) {
        var t = ev.target, id = t.getAttribute && t.getAttribute('data-bp-ind');
        if (id) { D.ind[id] = t.value; simpan(D); }
      });
    }
    var grup = document.querySelector('.menu-group[data-group="sistem-v4"] .menu-group-items');
    if (grup && !grup.querySelector('[data-page="' + PAGE + '"]')) {
      var item = document.createElement('div'); item.className = 'menu-item hidden-tab'; item.setAttribute('data-page', PAGE);
      item.innerHTML = '<span class="icon">📁</span> Bukti PKKM';
      item.addEventListener('click', function () { if (typeof navigateTo === 'function') navigateTo(PAGE); });
      grup.appendChild(item);
    }
    aturMenu();
  }

  var terakhirBuka = 0, navAsli = window.navigateTo;
  if (typeof navAsli === 'function') {
    window.navigateTo = function (page) {
      var hasil = navAsli.apply(this, arguments);
      if (page === PAGE) {
        var skr = Date.now();   // cegah render ganda bila klik menu juga ditangani pendengar lain
        if (skr - terakhirBuka > 400) { terakhirBuka = skr; var t = $('pageTitle'); if (t) t.textContent = 'Bukti PKKM'; D = muat(); render(); }
      }
      return hasil;
    };
  }

  // v4ApplyMode (app.js) menghitung ulang kelas hidden-tab tiap login / ganti mode kerja -> terapkan lagi aturan peran.
  var modeAsli = window.v4ApplyMode;
  if (typeof modeAsli === 'function') {
    window.v4ApplyMode = function () { var r = modeAsli.apply(this, arguments); try { aturMenu(); } catch (e) { } return r; };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
