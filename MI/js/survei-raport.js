/* ============================================================
   SURVEI RAPORT (v8.731) -- survei kepuasan orang tua yang datang mengambil raport.
   Wali kelas (atau Admin) mengisi SAMBIL BERTANYA langsung kepada orang tua di hari pengambilan raport: satu isian per anak.
   Kepala Madrasah dan Admin melihat hasil gabungan; wali kelas melihat hasil kelasnya sendiri.
   - Data: survei_raport/<tahunAjaran>_<semester>/<siswaKey> (lihat rules-survei-raport_v8.731.txt). Hanya menulis ke node itu.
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

  var SR = { tab: 'isi', kelas: '', hasilKelas: '*', data: {}, memuat: false, formKey: null, portalAktif: false };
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
  function canInput() { return v4IsAdmin() || adaWali(); }
  function canLihatSemua() { return v4IsAdmin() || v4IsHead(); }
  function bolehIsi(kelas) { return v4IsAdmin() || (adaWali() && currentUser.waliKelasOf === kelas); }
  function siswaKelas(kelas) {
    return allSiswa.filter(function (s) { return s.kelas === kelas; })
      .sort(function (a, b) { return COLLATOR_ID.compare(a.name || '', b.name || ''); });
  }

  // Dipakai js/survei-raport-ortu.js (kartu di Portal Orang Tua) supaya pertanyaan dan periode SAMA dengan sisi wali kelas.
  window.surveiRaportKonfig = function () { return { pertanyaan: SR_PERTANYAAN, skala: SR_SKALA, periodeKey: periodeKey(), periodeLabel: periodeLabel() }; };

  window.surveiRaportBolehBuka = function () { return v4IsAdmin() || v4IsHead() || adaWali(); };

  window.surveiRaportBuka = function () {
    SR.tab = canInput() ? 'isi' : 'hasil';
    if (adaWali() && !v4IsAdmin()) SR.kelas = currentUser.waliKelasOf;
    else if (!SR.kelas) SR.kelas = kelasDaftar()[0] || '';
    SR.hasilKelas = '*';
    var t = el('pageTitle'); if (t) t.innerHTML = 'Survei Raport';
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
    }).catch(function (e) {
      SR.memuat = false; render();
      toast('Gagal memuat survei: ' + ((e && e.message) || e), true);
    });
  }
  window.surveiRaportMuat = muat;
  // Dipakai js/absensi-raport.js untuk kolom Survei pada cetak Daftar Hadir.
  window.surveiRaportSudah = function (key) { return !!(SR.data && SR.data[key]); };

  window.surveiRaportTab = function (t) { SR.tab = t; render(); };
  window.surveiRaportKelas = function (k) { SR.kelas = k; render(); };
  window.surveiRaportHasilKelas = function (k) { SR.hasilKelas = k; render(); };

  function render() {
    var root = el('srRoot'); if (!root) return;
    var per = el('srPeriode'); if (per) per.textContent = periodeLabel() + ' — diisi wali kelas bersama orang tua yang mengambil raport.';
    var tabs = '<div class="sr-tabs">' +
      (canInput() ? '<button type="button" class="btn ' + (SR.tab === 'isi' ? 'btn-primary' : 'btn-soft') + '" onclick="surveiRaportTab(\'isi\')">Isi Survei</button>' : '') +
      '<button type="button" class="btn ' + (SR.tab === 'hasil' ? 'btn-primary' : 'btn-soft') + '" onclick="surveiRaportTab(\'hasil\')">Hasil</button>' +
      '<button type="button" class="btn btn-soft" onclick="surveiRaportMuat()" title="Muat ulang data"></button></div>';
    var portal = '<div class="sr-kepala"><span>Isi dari Portal Orang Tua: <b>' + (SR.portalAktif ? 'DIBUKA' : 'DITUTUP') + '</b></span>' +
      (canLihatSemua() ? '<button type="button" class="btn ' + (SR.portalAktif ? 'btn-soft' : 'btn-primary') + '" onclick="surveiRaportPortalToggle()">' + (SR.portalAktif ? 'Tutup' : 'Buka') + '</button>' : '') + '</div>';
    var isi = SR.memuat ? '<p class="nilai-kosong">Memuat…</p>' : (SR.tab === 'isi' ? renderIsi() : renderHasil());
    root.innerHTML = tabs + portal + isi;
  }

  // ---------- TAB ISI ----------
  function renderIsi() {
    var kl = kelasDaftar(), sis = siswaKelas(SR.kelas);
    var sudah = sis.filter(function (s) { return SR.data[s.key]; }).length;
    var pct = sis.length ? Math.round(sudah * 100 / sis.length) : 0;
    var pilihKelas = (v4IsAdmin())
      ? '<select id="srKelas" class="field" style="max-width:220px;" onchange="surveiRaportKelas(this.value)">' + kl.map(function (k) { return '<option value="' + esc(k) + '"' + (k === SR.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>'
      : '<b>' + esc(SR.kelas) + '</b>';
    var h = '<div class="sr-kepala">' + pilihKelas + '<span class="text-muted">' + sudah + ' dari ' + sis.length + ' orang tua sudah mengisi</span></div>' +
      '<div class="sr-prog"><div class="sr-prog-bar" style="width:' + pct + '%"></div></div>' +
      '<p class="nilai-info">Tanyakan langsung kepada orang tua yang datang, lalu ketuk <b>Isi</b> pada nama anaknya. Satu orang tua mengisi satu kali per anak; yang sudah mengisi bisa <b>Ubah</b>.</p>';
    if (!sis.length) return h + '<p class="nilai-kosong">Belum ada siswa aktif di ' + esc(SR.kelas || 'kelas ini') + '.</p>';
    h += '<div class="sr-daftar">';
    sis.forEach(function (s) {
      var ok = !!SR.data[s.key];
      h += '<div class="sr-row"><div class="sr-nama">' + esc(s.name) + '</div>' +
        '<span class="sr-chip' + (ok ? ' sr-ok' : '') + '">' + (ok ? (SR.data[s.key].via === 'portal' ? 'Sudah (portal)' : 'Sudah') : 'Belum') + '</span>' +
        '<button type="button" class="btn ' + (ok ? 'btn-soft' : 'btn-primary') + '" onclick="surveiRaportForm(\'' + (typeof escapeJs === 'function' ? escapeJs(s.key) : s.key) + '\')">' + (ok ? 'Ubah' : 'Isi') + '</button></div>';
    });
    return h + '</div>';
  }

  window.surveiRaportForm = function (key) {
    var s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    SR.formKey = key;
    var lama = SR.data[key] || null, jaw = (lama && lama.jawaban) || {};
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">' + esc(s.name) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:12px;">' + esc(s.kelas) + ' — jawaban orang tua, diisi oleh wali kelas</div>';
    SR_PERTANYAAN.forEach(function (q, i) {
      h += '<div class="sr-q"><div class="sr-qt">' + (i + 1) + '. ' + esc(q.t) + '</div><div class="sr-skala" role="radiogroup">';
      SR_SKALA.forEach(function (o) {
        h += '<label class="sr-opt sr-o' + o.v + '"><input type="radio" name="sr_' + q.id + '" value="' + o.v + '"' + (jaw[q.id] === o.v ? ' checked' : '') + '><span>' + o.l + '</span></label>';
      });
      h += '</div></div>';
    });
    h += '<label class="label" style="margin-top:12px;">Yang sudah baik (opsional)</label><textarea id="srBaik" class="field" rows="2" maxlength="500">' + esc(lama && lama.baik || '') + '</textarea>' +
      '<label class="label" style="margin-top:8px;">Saran perbaikan (opsional)</label><textarea id="srSaran" class="field" rows="2" maxlength="500">' + esc(lama && lama.saran || '') + '</textarea>' +
      '<div class="sr-aksi"><button type="button" id="srBtnSimpan" class="btn btn-success" onclick="surveiRaportSimpan(false)">Simpan</button>' +
      '<button type="button" id="srBtnLanjut" class="btn btn-primary" onclick="surveiRaportSimpan(true)">Simpan &amp; berikutnya</button>' +
      '<button type="button" class="btn btn-soft" onclick="surveiRaportTutup()">Batal</button>' +
      (lama ? '<button type="button" class="btn btn-danger" style="margin-left:auto;" onclick="surveiRaportHapus()">Hapus</button>' : '') + '</div>';
    el('srModalIsi').innerHTML = h;
    el('srModal').classList.add('show');
    var box = el('srModal').querySelector('.modal-box'); if (box) box.scrollTop = 0;
  };
  window.surveiRaportTutup = function () { var m = el('srModal'); if (m) m.classList.remove('show'); SR.formKey = null; };

  function siapTulis() {
    return v4IsAdmin()
      ? ((typeof window.kredAdminSiap === 'function') ? window.kredAdminSiap() : Promise.resolve(true))
      : ((typeof window.kredGuruSiap === 'function') ? window.kredGuruSiap() : Promise.resolve(true));
  }
  function pathSiswa(key) { return 'survei_raport/' + periodeKey() + '/' + key; }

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

  window.surveiRaportSimpan = function (lanjut) {
    var key = SR.formKey, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    var jaw = {}, kosong = 0;
    SR_PERTANYAAN.forEach(function (q) {
      var r = document.querySelector('input[name="sr_' + q.id + '"]:checked');
      if (r) jaw[q.id] = parseInt(r.value, 10); else kosong++;
    });
    if (kosong) return toast('Masih ada ' + kosong + ' pertanyaan yang belum dijawab.', true);
    var data = { siswaNama: s.name || '', kelas: s.kelas, jawaban: jaw, guruKey: (currentUser && currentUser.key) || '', oleh: (currentUser && currentUser.name) || '', waktu: new Date().toISOString() };
    var baik = (el('srBaik').value || '').trim(), saran = (el('srSaran').value || '').trim();
    if (baik) data.baik = baik.slice(0, 500);
    if (saran) data.saran = saran.slice(0, 500);
    if (isBusy('srSimpan')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el(lanjut ? 'srBtnLanjut' : 'srBtnSimpan'); setBusy('srSimpan', btn);
    siapTulis().then(function () { return db.ref(pathSiswa(key)).set(data); }).then(function () {
      clearBusy('srSimpan', btn);
      SR.data[key] = data;
      if (typeof addLog === 'function') addLog('isi_survei_raport', s.name + ' - ' + s.kelas);
      toast('Tersimpan');
      var berikut = null;
      if (lanjut) {
        var daftar = siswaKelas(s.kelas), i = daftar.findIndex(function (x) { return x.key === key; });
        for (var n = 1; n <= daftar.length; n++) { var c = daftar[(i + n) % daftar.length]; if (c && c.key !== key && !SR.data[c.key]) { berikut = c.key; break; } }
      }
      render();
      if (berikut) window.surveiRaportForm(berikut);
      else { window.surveiRaportTutup(); if (lanjut) toast('Semua orang tua di kelas ini sudah mengisi.'); }
    }).catch(function (e) {
      clearBusy('srSimpan', btn);
      toast('Gagal menyimpan: ' + ((e && e.message) || e), true);
    });
  };

  window.surveiRaportHapus = function () {
    var key = SR.formKey, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !SR.data[key]) return;
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa menghapus.', true);
    if (typeof doubleConfirm === 'function' && !doubleConfirm('Hapus isian survei ' + s.name + '?')) return;
    siapTulis().then(function () { return db.ref(pathSiswa(key)).remove(); }).then(function () {
      delete SR.data[key];
      if (typeof addLog === 'function') addLog('hapus_survei_raport', s.name + ' - ' + s.kelas);
      toast('Isian dihapus.'); window.surveiRaportTutup(); render();
    }).catch(function (e) { toast('Gagal menghapus: ' + ((e && e.message) || e), true); });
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

  // Tutup jendela isian lewat klik latar atau tombol Esc.
  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'srModal') window.surveiRaportTutup(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var m = el('srModal'); if (m && m.classList.contains('show')) window.surveiRaportTutup(); } });
})();
