/* ============================================================
   SURVEI RAPORT (v8.740) -- survei kepuasan layanan madrasah. DIISI ORANG TUA SENDIRI lewat Portal Orang Tua (js/survei-raport-ortu.js).
   Halaman ini untuk MELIHAT: Admin dan Kepala Madrasah membuka/menutup survei di Portal dan melihat hasil semua kelas; wali kelas melihat
   hasil kelasnya sendiri. Wali kelas TIDAK mengisi survei (wali kelas hanya mengisi Asesmen Awal: js/asesmen-awal.js).
   - Data: survei_raport/<tahunAjaran>_<semester>/<siswaKey> (Rules: rules-survei-raport_v8.740.txt). Halaman ini hanya MEMBACA node itu
     dan menulis survei_raport_status (tombol Buka/Tutup).
   - Hasil tidak menampilkan nama anak; kolom saran hanya diberi label kelas.
   - Daftar pertanyaan ada di SR_PERTANYAAN di bawah: ubah kalimatnya di sini bila perlu (id q1..qN jangan diubah urutan/artinya
     setelah ada jawaban tersimpan; untuk pertanyaan baru pakai id baru, mis. q11).
   Dimuat SESUDAH app.js (lihat index.html). Hanya memakai fungsi/variabel bersama dari app.js; tidak mengubah logika modul lain.
============================================================ */
(function () {
  'use strict';

  // ---- Isi survei (draf; boleh disunting) ----
  var SR_PERTANYAAN = [
    { id: 'q1',  t: 'Penjelasan wali kelas tentang isi raport mudah dipahami.' },
    { id: 'q2',  t: 'Anak saya mendapat bimbingan belajar yang baik di madrasah.' },
    { id: 'q3',  t: 'Guru berkomunikasi dengan baik kepada orang tua (nilai, tugas, kejadian di kelas).' },
    { id: 'q4',  t: 'Pembinaan akhlak dan ibadah (sholat, mengaji, tahfidz) berjalan baik.' },
    { id: 'q5',  t: 'Anak saya merasa aman dan nyaman di madrasah.' },
    { id: 'q6',  t: 'Kebersihan dan kenyamanan lingkungan madrasah.' },
    { id: 'q7',  t: 'Pelayanan petugas dan administrasi madrasah ramah dan cepat.' },
    { id: 'q8',  t: 'Informasi dan pengumuman madrasah (WA, Portal Orang Tua) jelas dan tepat waktu.' },
    { id: 'q9',  t: 'Kegiatan pembiasaan dan ekstrakurikuler (amalan harian, pramuka, dll.) bermanfaat bagi anak.' },
    { id: 'q10', t: 'Secara keseluruhan, saya puas dengan madrasah ini.' }
  ];
  var SR_SKALA = [{ v: 1, l: 'Kurang' }, { v: 2, l: 'Cukup' }, { v: 3, l: 'Baik' }, { v: 4, l: 'Sangat Baik' }];

  var SR = { kelas: '', hasilKelas: '*', data: {}, memuat: false, portalAktif: false };
  function el(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function periodeKey() {
    var ta = (typeof getTahunAjaran === 'function') ? getTahunAjaran() : '';
    var sem = (typeof currentSemesterAktif !== 'undefined') ? currentSemesterAktif : 'Ganjil';
    return String(ta).replace('/', '-') + '_' + sem;
  }
  function periodeLabel() {
    var sem = (typeof currentSemesterAktif !== 'undefined') ? currentSemesterAktif : '';
    return 'Semester ' + sem + ' ' + ((typeof getTahunAjaran === 'function') ? getTahunAjaran() : '');
  }
  function kelasDaftar() { return (typeof KELAS_LIST !== 'undefined' && KELAS_LIST.length) ? KELAS_LIST.slice() : []; }
  function adaWali() { return !!(typeof isWaliKelasAssigned === 'function' && isWaliKelasAssigned()); }
  function canLihatSemua() { return v4IsAdmin() || v4IsHead(); }

  // Dipakai js/survei-raport-ortu.js (kartu di Portal Orang Tua) supaya pertanyaan dan periode SAMA dengan halaman hasil ini.
  window.surveiRaportKonfig = function () { return { pertanyaan: SR_PERTANYAAN, skala: SR_SKALA, periodeKey: periodeKey(), periodeLabel: periodeLabel() }; };

  window.surveiRaportBolehBuka = function () { return v4IsAdmin() || v4IsHead() || adaWali(); };

  window.surveiRaportBuka = function () {
    if (adaWali() && !v4IsAdmin()) SR.kelas = currentUser.waliKelasOf;
    else if (!SR.kelas) SR.kelas = kelasDaftar()[0] || '';
    SR.hasilKelas = '*';
    var t = el('pageTitle'); if (t) t.innerHTML = 'Daftar Hadir Raport';
    var det = el('srDetail'); if (det) { det.open = false; det.removeAttribute('open'); }   // hasil survei tertutup secara bawaan; daftar hadir yang utama
    muat();
  };

  function muat() {
    var p = periodeKey();
    var ref = db.ref('survei_raport/' + p);
    // Wali kelas hanya mengunduh kelasnya (hemat kuota Firebase); Admin/Kepsek mengunduh satu periode penuh.
    var q = canLihatSemua() ? ref : ref.orderByChild('kelas').equalTo(SR.kelas);
    SR.memuat = true; render();
    // Status kartu survei di Portal Orang Tua (default DITUTUP; Admin/Kepala yang membuka)
    db.ref('survei_raport_status/aktif').once('value').then(function (x) { SR.portalAktif = x.val() === true; render(); }, function () { SR.portalAktif = false; });
    q.once('value').then(function (s) {
      SR.data = s.val() || {};
      SR.memuat = false; render();
      if (typeof window.surveiRaportPadaMuat === 'function') window.surveiRaportPadaMuat();   // js/absensi-raport.js: segarkan lencana Survei
    }).catch(function (e) {
      SR.memuat = false; render();
      toast('Gagal memuat survei: ' + ((e && e.message) || e), true);
    });
  }
  window.surveiRaportMuat = muat;
  // Dipakai js/absensi-raport.js untuk kolom Survei pada cetak Daftar Hadir.
  window.surveiRaportSudah = function (key) { return !!(SR.data && SR.data[key]); };

  window.surveiRaportKelas = function (k) { SR.kelas = k; render(); };
  window.surveiRaportHasilKelas = function (k) { SR.hasilKelas = k; render(); };

  function render() {
    var root = el('srRoot'); if (!root) return;
    var per = el('srPeriode'); if (per) per.textContent = periodeLabel() + ' — diisi orang tua sendiri lewat Portal Orang Tua; halaman ini menampilkan hasilnya.';
    var portal = '<div class="sr-kepala"><span>Survei di Portal Orang Tua: <b>' + (SR.portalAktif ? 'DIBUKA' : 'DITUTUP') + '</b></span>' +
      (canLihatSemua() ? '<button type="button" class="btn ' + (SR.portalAktif ? 'btn-soft' : 'btn-primary') + '" onclick="surveiRaportPortalToggle()">' + (SR.portalAktif ? 'Tutup survei' : 'Buka survei') + '</button>' : '') +
      '<button type="button" class="btn btn-soft" onclick="surveiRaportMuat()">Muat ulang</button></div>';
    root.innerHTML = portal + (SR.memuat ? '<p class="nilai-kosong">Memuat…</p>' : renderHasil());
  }

  // Admin/Kepala membuka atau menutup kartu Survei di Portal Orang Tua.
  window.surveiRaportPortalToggle = function () {
    if (!canLihatSemua()) return toast('Hanya Admin atau Kepala Madrasah yang bisa mengatur ini.', true);
    var baru = SR.portalAktif !== true;
    var siap = v4IsAdmin() ? ((typeof window.kredAdminSiap === 'function') ? window.kredAdminSiap() : Promise.resolve(true)) : Promise.resolve(true);
    siap.then(function () {
      return db.ref('survei_raport_status').set({ aktif: baru, diubahOleh: String((currentUser && currentUser.name) || '').slice(0, 100), diubahAt: new Date().toISOString() });
    }).then(function () {
      SR.portalAktif = baru; render();
      toast(baru ? 'Survei dibuka di Portal Orang Tua.' : 'Survei ditutup di Portal Orang Tua.');
    }).catch(function (e) { toast('Gagal mengubah pengaturan: ' + ((e && e.message) || e), true); });
  };

  // ---------- TAB HASIL ----------
  var WARNA = ['#dc2626', '#f59e0b', '#34d399', '#059669'];
  function renderHasil() {
    var semua = Object.keys(SR.data).map(function (k) { return SR.data[k]; });
    var kl = kelasDaftar();
    var filterKelas = canLihatSemua() ? SR.hasilKelas : (currentUser.waliKelasOf || '*');
    var terpilih = semua.filter(function (r) { return filterKelas === '*' || r.kelas === filterKelas; });
    var h = '';
    if (canLihatSemua()) {
      h += '<div class="sr-kepala"><select class="field" style="max-width:220px;" onchange="surveiRaportHasilKelas(this.value)"><option value="*">Semua kelas</option>' +
        kl.map(function (k) { return '<option value="' + esc(k) + '"' + (k === filterKelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>';
    } else h += '<div class="sr-kepala"><b>' + esc(filterKelas) + '</b></div>';

    // partisipasi per kelas
    var kelasTampil = (canLihatSemua() ? kl : [filterKelas]);
    var totSiswa = 0, totIsi = 0, bar = '';
    kelasTampil.forEach(function (k) {
      var total = allSiswa.filter(function (s) { return s.kelas === k; }).length;
      var isi = semua.filter(function (r) { return r.kelas === k; }).length;
      totSiswa += total; totIsi += isi;
      var p = total ? Math.min(100, Math.round(isi * 100 / total)) : 0;
      bar += '<tr><td>' + esc(k) + '</td><td class="sr-ang">' + isi + ' / ' + total + '</td><td><div class="sr-prog"><div class="sr-prog-bar" style="width:' + p + '%"></div></div></td><td class="sr-ang">' + p + '%</td></tr>';
    });
    h += '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Kelas</th><th class="sr-ang">Sudah mengisi</th><th style="min-width:120px;">Partisipasi</th><th class="sr-ang">%</th></tr></thead><tbody>' + bar + '</tbody></table></div>';

    if (!terpilih.length) return h + '<p class="nilai-kosong">Belum ada isian survei untuk ' + (filterKelas === '*' ? 'periode ini' : esc(filterKelas)) + '.</p>';

    // statistik per pertanyaan
    var rows = '', sumSemua = 0, nSemua = 0, puasSemua = 0;
    SR_PERTANYAAN.forEach(function (q, i) {
      var c = [0, 0, 0, 0], n = 0, sum = 0;
      terpilih.forEach(function (r) { var v = r.jawaban && r.jawaban[q.id]; if (v >= 1 && v <= 4) { c[v - 1]++; n++; sum += v; } });
      var rata = n ? sum / n : 0, puas = n ? Math.round((c[2] + c[3]) * 100 / n) : 0;
      sumSemua += sum; nSemua += n; puasSemua += c[2] + c[3];
      var seg = c.map(function (x, j) { return x ? '<span style="width:' + (x * 100 / n) + '%;background:' + WARNA[j] + ';" title="' + SR_SKALA[j].l + ': ' + x + '"></span>' : ''; }).join('');
      rows += '<tr' + (n && rata < 3 ? ' class="sr-perhatian"' : '') + '><td>' + (i + 1) + '. ' + esc(q.t) + '</td><td class="sr-ang"><b>' + (n ? rata.toFixed(2) : '-') + '</b></td><td class="sr-ang">' + (n ? puas + '%' : '-') + '</td><td style="min-width:130px;"><div class="sr-stack">' + seg + '</div></td></tr>';
    });
    var rataSemua = nSemua ? (sumSemua / nSemua).toFixed(2) : '-', puasPct = nSemua ? Math.round(puasSemua * 100 / nSemua) : 0;
    h += '<div class="sr-ringkas"><div><b>' + terpilih.length + '</b><span>orang tua mengisi</span></div><div><b>' + rataSemua + '</b><span>rata-rata (skala 1–4)</span></div><div><b>' + puasPct + '%</b><span>menjawab Baik / Sangat Baik</span></div></div>';
    h += '<div class="sr-legenda">' + SR_SKALA.map(function (o, j) { return '<span><i style="background:' + WARNA[j] + '"></i>' + o.l + '</span>'; }).join('') + '<span class="text-muted">Baris kuning: rata-rata di bawah 3,00</span></div>';
    h += '<div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Pertanyaan</th><th class="sr-ang">Rata-rata</th><th class="sr-ang">% Baik+</th><th>Sebaran jawaban</th></tr></thead><tbody>' + rows + '</tbody></table></div>';

    // komentar (tanpa nama anak)
    function daftarKomentar(judul, field) {
      var it = terpilih.filter(function (r) { return r[field]; });
      if (!it.length) return '';
      return '<h4 class="sr-judul">' + judul + ' <span class="text-muted">(' + it.length + ')</span></h4><ul class="sr-komentar">' +
        it.map(function (r) { return '<li><span class="sr-kls">' + esc(r.kelas) + '</span>' + esc(r[field]) + '</li>'; }).join('') + '</ul>';
    }
    h += daftarKomentar('Saran perbaikan', 'saran') + daftarKomentar('Yang sudah baik', 'baik');
    return h;
  }

})();
