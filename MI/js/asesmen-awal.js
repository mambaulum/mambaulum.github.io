/* ============================================================
   ASESMEN AWAL (v8.735; v8.760: durasi wawancara durasiOrtu/durasiAnak (detik); v8.757: saklar Buka/Tutup per bagian untuk semua kelas, node asesmen_awal_status/tutup) -- pemetaan awal siswa MI, DUA BAGIAN YANG DIISI TERPISAH oleh wali kelas (atau Admin):
   1) Bagian ORANG TUA (7 pertanyaan + kondisi khusus + harapan): wali kelas mewawancarai orang tua. Orang tua TIDAK mengisi sendiri.
   2) Bagian SISWA     (6 pertanyaan cek langsung ke anak): wali kelas mengecek kemampuan anak.
   Semua jawaban cukup DIKLIK (3 pilihan). Kedua bagian disimpan di satu node: asesmen_awal/<tahunAjaran>/<siswaKey>
   (Rules: blok "asesmen_awal" dari v8.733, TIDAK berubah). Label per bidang (Perlu Bimbingan / Berkembang / Mahir) baru muncul
   bila SEMUA pertanyaan pada bidang itu terjawab; bidang Ibadah & BTQ butuh kedua bagian.
   - Yang boleh melihat: Admin & Kepala (semua kelas), wali kelas (kelasnya sendiri). Guru lain tidak.
   - Daftar pertanyaan ada di AA_PERTANYAAN: id (o1.., a1..) jangan diubah artinya setelah ada jawaban; pertanyaan baru pakai id baru.
   - Batas label (AA_BATAS) usulan, bukan standar resmi: rata-rata di bawah 1,7 = Perlu Bimbingan, di bawah 2,4 = Berkembang.
   Dimuat SESUDAH app.js (lihat index.html). Hanya memakai fungsi/variabel bersama dari app.js; tidak mengubah modul lain.
============================================================ */
(function () {
  'use strict';

  var AA_PERTANYAAN = [
    // Bagian orang tua (wawancara)
    { id: 'o1', g: 'ortu', t: 'Belajar di rumah',               o: ['Jarang', 'Kadang', 'Rutin'] },
    { id: 'o2', g: 'ortu', t: 'Pendamping belajar di rumah',    o: ['Tidak ada', 'Kadang ada', 'Selalu ada'] },
    { id: 'o3', g: 'ortu', t: 'Salat lima waktu',               o: ['Belum terbiasa', 'Sering bolong', 'Terbiasa'] },
    { id: 'o4', g: 'ortu', t: 'Mengaji di luar madrasah',       o: ['Tidak', 'Kadang', 'Rutin'] },
    { id: 'o5', g: 'ortu', t: 'Pemakaian HP per hari',          o: ['Lebih dari 3 jam', '1–3 jam', 'Kurang dari 1 jam'] },
    { id: 'o6', g: 'ortu', t: 'Kemandirian',                    o: ['Masih dibantu', 'Perlu diingatkan', 'Mandiri'] },
    { id: 'o7', g: 'ortu', t: 'Semangat berangkat ke madrasah', o: ['Sering menolak', 'Kadang malas', 'Senang'] },
    // Bagian siswa (cek langsung)
    { id: 'a1', g: 'anak', t: 'Membaca',                        o: ['Masih mengeja', 'Kurang lancar', 'Lancar'] },
    { id: 'a2', g: 'anak', t: 'Menulis',                        o: ['Belum bisa', 'Perlu bimbingan', 'Rapi dan benar'] },
    { id: 'a3', g: 'anak', t: 'Berhitung (sesuai kelas)',       o: ['Belum bisa', 'Sebagian', 'Menguasai'] },
    { id: 'a4', g: 'anak', t: 'Baca Al-Qur’an / jilid',         o: ['Belum lancar', 'Cukup', 'Lancar'] },
    { id: 'a5', g: 'anak', t: 'Hafalan surat pendek',           o: ['Sedikit', 'Sebagian', 'Sesuai target'] },
    { id: 'a6', g: 'anak', t: 'Percaya diri',                   o: ['Pemalu', 'Cukup', 'Berani'] }
  ];
  var AA_BAGIAN = {
    ortu: { l: 'Orang tua', ikon: '', judul: 'Wawancara orang tua' },
    anak: { l: 'Siswa',     ikon: '',     judul: 'Cek langsung ke anak' }
  };
  var AA_BIDANG = [
    { id: 'rumah',     l: 'Belajar di rumah',       q: ['o1', 'o2', 'o5'] },
    { id: 'ibadah',    l: 'Ibadah & BTQ',           q: ['o3', 'o4', 'a4', 'a5'] },
    { id: 'karakter',  l: 'Kemandirian & karakter', q: ['o6', 'o7', 'a6'] },
    { id: 'calistung', l: 'Calistung',              q: ['a1', 'a2', 'a3'] }
  ];
  var AA_LABEL = ['Perlu Bimbingan', 'Berkembang', 'Mahir'];
  var AA_BATAS = [1.7, 2.4];

  var AA = { tab: 'isi', kelas: '', rekapKelas: '*', data: {}, memuat: false, formKey: null, formBagian: null, tutup: { ortu: false, anak: false }, sem: '', mulai: 0 };
  function el(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function js(s) { return (typeof escapeJs === 'function') ? escapeJs(s) : String(s); }
  // Semester: Ganjil disimpan di asesmen_awal/<tahun> (seperti sebelumnya); Genap di asesmen_awal/<tahun>-genap, sehingga hasil Ganjil tidak tertimpa.
  function semAktif() { return (typeof currentSemesterAktif !== 'undefined' && currentSemesterAktif === 'Genap') ? 'Genap' : 'Ganjil'; }
  function semPilih() { return AA.sem || semAktif(); }
  function tahunKey() { return String((typeof getTahunAjaran === 'function') ? getTahunAjaran() : '').replace('/', '-') + (semPilih() === 'Genap' ? '-genap' : ''); }
  function tahunLabel() { return 'Tahun ajaran ' + ((typeof getTahunAjaran === 'function') ? getTahunAjaran() : '') + ' · Semester ' + semPilih(); }
  function kelasDaftar() { return (typeof KELAS_LIST !== 'undefined' && KELAS_LIST.length) ? KELAS_LIST.slice() : []; }
  function adaWali() { return !!(typeof isWaliKelasAssigned === 'function' && isWaliKelasAssigned()); }
  function canInput() { return v4IsAdmin() || adaWali(); }
  function canLihatSemua() { return v4IsAdmin() || v4IsHead(); }
  // Saklar tutup (node asesmen_awal_status/tutup/{ortu|anak}, berlaku SEMUA kelas): wali kelas tidak bisa isi/ubah/hapus bagian yang ditutup; Admin selalu bisa.
  function ditutup(bagian) { return !!(AA.tutup && AA.tutup[bagian]); }
  function bolehIsi(kelas, bagian) { return v4IsAdmin() || (adaWali() && currentUser.waliKelasOf === kelas && !(bagian && (ditutup(bagian) || semPilih() !== semAktif()))); }
  function pesanTutup(bagian) { if (semPilih() !== semAktif() && !ditutup(bagian)) return 'Hanya semester ' + semAktif() + ' (semester aktif) yang bisa diisi. Semester ' + semPilih() + ' hanya untuk dilihat.'; return 'Asesmen Awal bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' sedang ditutup oleh Admin.'; }
  function siswaKelas(kelas) {
    return allSiswa.filter(function (s) { return s.kelas === kelas; })
      .sort(function (a, b) { return COLLATOR_ID.compare(a.name || '', b.name || ''); });
  }
  function fmtDurasi(d) { d = Math.round(d); if (!(d > 0)) return ''; return d < 60 ? d + ' dtk' : Math.floor(d / 60) + ' mnt' + (d % 60 ? ' ' + (d % 60) + ' dtk' : ''); }
  function fDur(bagian) { return bagian === 'ortu' ? 'durasiOrtu' : 'durasiAnak'; }
  function durasiRec(key, bagian) { var r = AA.data[key]; var v = r && r[fDur(bagian)]; return (typeof v === 'number' && v > 0) ? v : 0; }
  function tglPendek(w) { return w ? String(w).slice(0, 10) : ''; }

  // ---------- Gabungan data dua bagian (termasuk data lama v8.733) ----------
  function jawabanBagian(key, bagian) {
    var hasil = {}, jaw = (AA.data[key] && AA.data[key].jawaban) || {};
    AA_PERTANYAAN.forEach(function (q) { if (q.g === bagian && jaw[q.id] >= 1 && jaw[q.id] <= 3) hasil[q.id] = jaw[q.id]; });
    return hasil;
  }
  function jawabanGabung(key) {
    var a = jawabanBagian(key, 'ortu'), b = jawabanBagian(key, 'anak'), o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) o[k] = b[k];
    return o;
  }
  function bagianLengkap(key, bagian) {
    var jaw = jawabanBagian(key, bagian);
    return AA_PERTANYAAN.every(function (q) { return q.g !== bagian || jaw[q.id]; });
  }
  function bagianAda(key, bagian) { return Object.keys(jawabanBagian(key, bagian)).length > 0; }
  function teksOrtu(key, field) { return (AA.data[key] && AA.data[key][field]) || ''; }
  function adaData(key) { return bagianAda(key, 'ortu') || bagianAda(key, 'anak'); }

  // Rata-rata satu bidang; null bila ada pertanyaan pada bidang itu yang belum terjawab (bagian lain belum diisi).
  function rataBidang(jaw, bidang) {
    var sum = 0;
    for (var i = 0; i < bidang.q.length; i++) { var v = jaw && jaw[bidang.q[i]]; if (!(v >= 1 && v <= 3)) return null; sum += v; }
    return sum / bidang.q.length;
  }
  function levelDari(rata) { return rata == null ? -1 : (rata < AA_BATAS[0] ? 0 : (rata < AA_BATAS[1] ? 1 : 2)); }
  function chipLevel(rata) {
    var lv = levelDari(rata);
    return lv < 0 ? '<span class="sr-chip" title="Menunggu bagian orang tua / siswa untuk bidang ini">menunggu</span>' : '<span class="aa-lv aa-l' + (lv + 1) + '">' + AA_LABEL[lv] + '</span>';
  }

  window.asesmenAwalBolehBuka = function () { return v4IsAdmin() || v4IsHead() || adaWali(); };

  window.asesmenAwalBuka = function () {
    AA.sem = semAktif();
    AA.tab = canInput() ? 'isi' : 'rekap';
    if (adaWali() && !v4IsAdmin()) AA.kelas = currentUser.waliKelasOf;
    else if (!AA.kelas) AA.kelas = kelasDaftar()[0] || '';
    AA.rekapKelas = '*';
    var t = el('pageTitle'); if (t) t.innerHTML = 'Asesmen Awal';
    muat();
  };

  function muat() {
    var ref = db.ref('asesmen_awal/' + tahunKey());
    // Wali kelas hanya mengunduh kelasnya (sesuai Rules); Admin/Kepala mengunduh satu tahun ajaran penuh.
    var q = canLihatSemua() ? ref : ref.orderByChild('kelas').equalTo(AA.kelas);
    AA.memuat = true; render();
    // Status tutup dibaca terpisah; bila gagal dibaca dianggap terbuka (perilaku lama).
    var pStatus = db.ref('asesmen_awal_status/tutup').once('value').then(function (x) { var v = x.val() || {}; AA.tutup = { ortu: v.ortu === true, anak: v.anak === true }; }, function () {});
    return Promise.all([pStatus, q.once('value')]).then(function (hs) {
      var r = hs[1];
      AA.data = r.val() || {};
      AA.memuat = false; render();
    }).catch(function (e) {
      AA.memuat = false; render();
      toast('Gagal memuat asesmen awal: ' + ((e && e.message) || e), true);
    });
  }
  window.asesmenAwalMuat = muat;

  window.asesmenAwalTab = function (t) { AA.tab = t; render(); };
  window.asesmenAwalSemester = function (v) { AA.sem = (v === 'Genap') ? 'Genap' : 'Ganjil'; muat(); };
  window.asesmenAwalKelas = function (k) { AA.kelas = k; render(); };
  window.asesmenAwalRekapKelas = function (k) { AA.rekapKelas = k; render(); };

  function render() {
    var root = el('aaRoot'); if (!root) return;
    var per = el('aaPeriode'); if (per) per.textContent = tahunLabel() + ' — wali kelas mengisi bagian orang tua dan bagian siswa secara terpisah.';
    var tabs = '<div class="sr-tabs">' +
      (canInput() ? '<button type="button" class="btn ' + (AA.tab === 'isi' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'isi\')">Isi Asesmen</button>' : '') +
      '<button type="button" class="btn ' + (AA.tab === 'rekap' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'rekap\')">Rekap Kelas</button>' +
      '<select class="field" style="max-width:160px;" onchange="asesmenAwalSemester(this.value)" title="Semester"><option value="Ganjil"' + (semPilih() === 'Ganjil' ? ' selected' : '') + '>Semester Ganjil</option><option value="Genap"' + (semPilih() === 'Genap' ? ' selected' : '') + '>Semester Genap</option></select>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalMuat()" title="Muat ulang data"></button></div>';
    var isi = AA.memuat ? '<p class="nilai-kosong">Memuat…</p>' : (AA.tab === 'isi' ? renderIsi() : renderRekap());
    root.innerHTML = tabs + isi;
    beriTahuLuar();
  }

  // ---------- Dipakai halaman lain (js/absensi-raport.js: tombol Asesmen di baris orang tua yang hadir) ----------
  function beriTahuLuar() { if (typeof window.asesmenAwalPadaUbah === 'function') { try { window.asesmenAwalPadaUbah(); } catch (e) { console.warn('[SI MAMBA] asesmenAwalPadaUbah gagal:', e); } } }
  // Jendela isian aslinya ada di dalam halaman Asesmen Awal (tersembunyi bila halaman lain aktif); pindahkan ke <body> supaya bisa tampil di mana saja.
  function pastikanModal() { var m = el('aaModal'); if (m && m.parentNode !== document.body) document.body.appendChild(m); }
  window.asesmenAwalSiapkan = function (kelas) {
    AA.sem = semAktif();
    if (adaWali() && !v4IsAdmin()) AA.kelas = currentUser.waliKelasOf; else if (kelas) AA.kelas = kelas;
    return muat();
  };
  window.asesmenAwalStatus = function (key) { return { ortu: bagianLengkap(key, 'ortu'), anak: bagianLengkap(key, 'anak'), ortuAda: bagianAda(key, 'ortu') }; };
  window.asesmenAwalFormDari = function (key, bagian) { pastikanModal(); window.asesmenAwalForm(key, bagian); };

  // ---------- TAB ISI ----------
  function tombolBagian(s, bagian) {
    var ok = bagianLengkap(s.key, bagian), ada = bagianAda(s.key, bagian);
    var label = AA_BAGIAN[bagian].l + (ok ? ' ✓' : (ada ? ' …' : ''));
    if (!v4IsAdmin() && (ditutup(bagian) || semPilih() !== semAktif())) return '<button type="button" class="btn btn-soft" disabled title="' + esc(pesanTutup(bagian)) + '">🔒 ' + label + '</button>';
    return '<button type="button" class="btn ' + (ok ? 'btn-soft' : 'btn-primary') + '" onclick="asesmenAwalForm(\'' + js(s.key) + '\',\'' + bagian + '\')">' + label + '</button>';
  }

  function renderIsi() {
    var kl = kelasDaftar(), sis = siswaKelas(AA.kelas);
    var nOrtu = sis.filter(function (s) { return bagianLengkap(s.key, 'ortu'); }).length;
    var nAnak = sis.filter(function (s) { return bagianLengkap(s.key, 'anak'); }).length;
    var pct = sis.length ? Math.round((nOrtu + nAnak) * 100 / (2 * sis.length)) : 0;
    var pilihKelas = v4IsAdmin()
      ? '<select id="aaKelas" class="field" style="max-width:220px;" onchange="asesmenAwalKelas(this.value)">' + kl.map(function (k) { return '<option value="' + esc(k) + '"' + (k === AA.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>'
      : '<b>' + esc(AA.kelas) + '</b>';
    var h = '<div class="sr-kepala">' + pilihKelas + '<span class="text-muted">Orang tua ' + nOrtu + '/' + sis.length + ' · Siswa ' + nAnak + '/' + sis.length + '</span></div>' +
      '<div class="sr-prog"><div class="sr-prog-bar" style="width:' + pct + '%"></div></div>' +
      '<p class="nilai-info"><b>Orang tua</b>: tanyakan langsung kepada orang tua, lalu klik jawabannya. <b>Siswa</b>: cek kemampuan anak, lalu klik hasilnya. Kedua bagian diisi terpisah; ketuk salah satu tombol di samping nama.</p>';
    h = panelSaklar() + h;
    if (!sis.length) return h + '<p class="nilai-kosong">Belum ada siswa aktif di ' + esc(AA.kelas || 'kelas ini') + '.</p>';
    h += '<div class="sr-daftar">';
    sis.forEach(function (s) {
      h += '<div class="sr-row aa-row"><div class="sr-nama">' + esc(s.name) + '</div><div class="aa-bag">' + tombolBagian(s, 'ortu') + tombolBagian(s, 'anak') + '</div></div>';
    });
    return h + '</div>';
  }

  function panelSaklar() {
    if (v4IsAdmin()) {
      var baris = ['ortu', 'anak'].map(function (b) {
        var t = ditutup(b);
        return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:4px 0;"><span style="flex:1 1 150px;">Bagian ' + AA_BAGIAN[b].l.toLowerCase() + ': <b>' + (t ? '🔒 Ditutup' : 'Terbuka') + '</b></span>' +
          '<button type="button" class="btn ' + (t ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalSaklar(\'' + b + '\')">' + (t ? 'Buka' : 'Tutup') + '</button></div>';
      }).join('');
      return '<div class="nilai-info" style="margin-bottom:10px;"><b>Buka / tutup pengisian (semua kelas)</b>' + baris +
        '<div class="text-muted" style="font-size:12px;">Berlaku untuk wali kelas; Admin tetap bisa mengisi. Buka lagi bagian Siswa saat asesmen awal semester Genap.</div></div>';
    }
    var tutupList = ['ortu', 'anak'].filter(ditutup);
    if (!tutupList.length) return '';
    return '<p class="nilai-info">🔒 Pengisian ditutup oleh Admin untuk bagian: <b>' + tutupList.map(function (b) { return AA_BAGIAN[b].l.toLowerCase(); }).join(' dan ') + '</b>. Anda masih bisa melihat hasilnya di tab Rekap Kelas.</p>';
  }
  window.asesmenAwalSaklar = function (bagian) {
    if (!v4IsAdmin() || !AA_BAGIAN[bagian]) return;
    var baru = !ditutup(bagian);
    if (typeof doubleConfirm === 'function' && baru && !doubleConfirm('Tutup pengisian Asesmen Awal bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' untuk SEMUA kelas?')) return;
    siapTulis().then(function () { return db.ref('asesmen_awal_status/tutup/' + bagian).set(baru ? true : null); }).then(function () {
      AA.tutup[bagian] = baru;
      if (typeof addLog === 'function') addLog((baru ? 'tutup' : 'buka') + '_asesmen_awal_' + bagian, 'semua kelas');
      toast(baru ? 'Pengisian ditutup.' : 'Pengisian dibuka.'); render();
    }).catch(function (e) { toast('Gagal mengubah status: ' + ((e && e.message) || e), true); });
  };

  window.asesmenAwalForm = function (key, bagian) {
    bagian = (bagian === 'ortu') ? 'ortu' : 'anak';
    pastikanModal();
    var s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    if (!bolehIsi(s.kelas, bagian)) return toast(pesanTutup(bagian), true);
    AA.formKey = key; AA.formBagian = bagian; AA.mulai = Date.now();   // pencatat durasi wawancara
    var jaw = jawabanBagian(key, bagian);
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">' + esc(s.name) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:12px;">' + esc(s.kelas) + ' — bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ': ' + AA_BAGIAN[bagian].judul.toLowerCase() + '</div>';
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== bagian) return;
      h += '<div class="sr-q"><div class="sr-qt">' + esc(q.t) + '</div><div class="aa-skala" role="radiogroup" aria-label="' + esc(q.t) + '">';
      q.o.forEach(function (lbl, i) {
        var v = i + 1;
        h += '<label class="aa-opt aa-o' + v + '"><input type="radio" name="aa_' + q.id + '" value="' + v + '"' + (jaw[q.id] === v ? ' checked' : '') + '><span>' + esc(lbl) + '</span></label>';
      });
      h += '</div></div>';
    });
    if (bagian === 'ortu') {
      h += '<label class="label" style="margin-top:12px;">Kondisi khusus yang perlu diketahui guru (opsional)</label><textarea id="aaKondisi" class="field" rows="2" maxlength="500">' + esc(teksOrtu(key, 'kondisi')) + '</textarea>' +
        '<label class="label" style="margin-top:8px;">Harapan orang tua (opsional)</label><textarea id="aaHarapan" class="field" rows="2" maxlength="500">' + esc(teksOrtu(key, 'harapan')) + '</textarea>';
    }
    var adaIsian = bagianAda(key, bagian) || (bagian === 'ortu' && (teksOrtu(key, 'kondisi') || teksOrtu(key, 'harapan')));
    h += '<div class="sr-aksi"><button type="button" id="aaBtnSimpan" class="btn btn-success" onclick="asesmenAwalSimpan(false)">Simpan</button>' +
      '<button type="button" id="aaBtnLanjut" class="btn btn-primary" onclick="asesmenAwalSimpan(true)">Simpan &amp; berikutnya</button>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalTutup()">Batal</button>' +
      (adaIsian ? '<button type="button" class="btn btn-danger" style="margin-left:auto;" onclick="asesmenAwalHapus()">Hapus</button>' : '') + '</div>';
    el('aaModalIsi').innerHTML = h;
    el('aaModal').classList.add('show');
    var box = el('aaModal').querySelector('.modal-box'); if (box) box.scrollTop = 0;
  };
  window.asesmenAwalTutup = function () { var m = el('aaModal'); if (m) m.classList.remove('show'); AA.formKey = null; AA.formBagian = null; };

  function siapTulis() {
    return v4IsAdmin()
      ? ((typeof window.kredAdminSiap === 'function') ? window.kredAdminSiap() : Promise.resolve(true))
      : ((typeof window.kredGuruSiap === 'function') ? window.kredGuruSiap() : Promise.resolve(true));
  }
  function pathSiswa(key) { return 'asesmen_awal/' + tahunKey() + '/' + key; }

  window.asesmenAwalSimpan = function (lanjut) {
    var key = AA.formKey, bagian = AA.formBagian, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !bagian) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    if (!bolehIsi(s.kelas, bagian)) return toast(pesanTutup(bagian), true);
    var jaw = {}, kosong = 0;
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== bagian) return;
      var r = document.querySelector('input[name="aa_' + q.id + '"]:checked');
      if (r) jaw[q.id] = parseInt(r.value, 10); else kosong++;
    });
    if (kosong) return toast('Masih ada ' + kosong + ' pertanyaan yang belum dipilih.', true);
    var waktu = new Date().toISOString(), oleh = (currentUser && currentUser.name) || '', guruKey = (currentUser && currentUser.key) || '';
    // update (bukan set) supaya jawaban bagian lain di node yang sama tidak terhapus
    var upd = { siswaNama: s.name || '', kelas: s.kelas, guruKey: guruKey, oleh: oleh, waktu: waktu };
    // Durasi wawancara (dari form dibuka sampai Simpan) dicatat HANYA saat bagian ini pertama kali lengkap; ubah isian belakangan tidak menimpanya.
    var durasi = 0;
    if (!bagianLengkap(key, bagian) && AA.mulai) { durasi = Math.round((Date.now() - AA.mulai) / 1000); if (durasi < 1) durasi = 0; if (durasi > 10800) durasi = 10800; if (durasi) upd[fDur(bagian)] = durasi; }
    Object.keys(jaw).forEach(function (id) { upd['jawaban/' + id] = jaw[id]; });
    var kondisi = null, harapan = null;
    if (bagian === 'ortu') {
      kondisi = (el('aaKondisi').value || '').trim().slice(0, 500); harapan = (el('aaHarapan').value || '').trim().slice(0, 500);
      upd.kondisi = kondisi || null; upd.harapan = harapan || null;
    }
    var tulis = function () {
      return db.ref(pathSiswa(key)).update(upd).then(function () {
        var rec = AA.data[key] || (AA.data[key] = { jawaban: {} });
        rec.siswaNama = upd.siswaNama; rec.kelas = upd.kelas; rec.guruKey = guruKey; rec.oleh = oleh; rec.waktu = waktu;
        if (durasi) rec[fDur(bagian)] = durasi;
        rec.jawaban = rec.jawaban || {}; Object.keys(jaw).forEach(function (id) { rec.jawaban[id] = jaw[id]; });
        if (bagian === 'ortu') { if (kondisi) rec.kondisi = kondisi; else delete rec.kondisi; if (harapan) rec.harapan = harapan; else delete rec.harapan; }
      });
    };
    if (isBusy('aaSimpan')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el(lanjut ? 'aaBtnLanjut' : 'aaBtnSimpan'); setBusy('aaSimpan', btn);
    siapTulis().then(tulis).then(function () {
      clearBusy('aaSimpan', btn);
      if (typeof addLog === 'function') addLog('isi_asesmen_awal_' + bagian, s.name + ' - ' + s.kelas);
      toast('Tersimpan');
      var berikut = null;
      if (lanjut) {
        var daftar = siswaKelas(s.kelas), i = daftar.findIndex(function (x) { return x.key === key; });
        for (var n = 1; n <= daftar.length; n++) { var c = daftar[(i + n) % daftar.length]; if (c && c.key !== key && !bagianLengkap(c.key, bagian)) { berikut = c.key; break; } }
      }
      render();
      if (berikut) window.asesmenAwalForm(berikut, bagian);
      else { window.asesmenAwalTutup(); if (lanjut) toast('Bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' di kelas ini sudah lengkap.'); }
    }).catch(function (e) {
      clearBusy('aaSimpan', btn);
      toast('Gagal menyimpan: ' + ((e && e.message) || e), true);
    });
  };

  window.asesmenAwalHapus = function () {
    var key = AA.formKey, bagian = AA.formBagian, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !bagian) return;
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa menghapus.', true);
    if (!bolehIsi(s.kelas, bagian)) return toast(pesanTutup(bagian), true);
    if (typeof doubleConfirm === 'function' && !doubleConfirm('Hapus bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' asesmen awal ' + s.name + '?')) return;
    var rec = AA.data[key] || {}, awal = bagian === 'ortu' ? 'o' : 'a';
    var sisa = Object.keys(rec.jawaban || {}).filter(function (id) { return id.charAt(0) !== awal; });
    var hapus;
    if (sisa.length) {
      var nul = {}; Object.keys(rec.jawaban || {}).forEach(function (id) { if (id.charAt(0) === awal) nul['jawaban/' + id] = null; });
      if (bagian === 'ortu') { nul.kondisi = null; nul.harapan = null; }
      nul[fDur(bagian)] = null;
      hapus = function () {
        return db.ref(pathSiswa(key)).update(nul).then(function () {
          Object.keys(nul).forEach(function (p) { if (p.indexOf('jawaban/') === 0) delete rec.jawaban[p.slice(8)]; else delete rec[p]; });
        });
      };
    } else {
      hapus = function () { return db.ref(pathSiswa(key)).remove().then(function () { delete AA.data[key]; }); };
    }
    siapTulis().then(hapus).then(function () {
      if (typeof addLog === 'function') addLog('hapus_asesmen_awal_' + bagian, s.name + ' - ' + s.kelas);
      toast('Isian dihapus.'); window.asesmenAwalTutup(); render();
    }).catch(function (e) { toast('Gagal menghapus: ' + ((e && e.message) || e), true); });
  };

  // ---------- TAB REKAP ----------
  function renderRekap() {
    var kl = kelasDaftar();
    var filterKelas = canLihatSemua() ? AA.rekapKelas : (currentUser.waliKelasOf || '*');
    var h = '';
    if (canLihatSemua()) {
      h += '<div class="sr-kepala"><select class="field" style="max-width:220px;" onchange="asesmenAwalRekapKelas(this.value)"><option value="*">Semua kelas</option>' +
        kl.map(function (k) { return '<option value="' + esc(k) + '"' + (k === filterKelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>';
    } else h += '<div class="sr-kepala"><b>' + esc(filterKelas) + '</b></div>';

    var kelasTampil = (filterKelas === '*') ? kl : [filterKelas];
    var siswaTampil = allSiswa.filter(function (s) { return kelasTampil.indexOf(s.kelas) >= 0; })
      .sort(function (a, b) { return (kl.indexOf(a.kelas) - kl.indexOf(b.kelas)) || COLLATOR_ID.compare(a.name || '', b.name || ''); });
    var terisi = siswaTampil.filter(function (s) { return adaData(s.key); });
    var nOrtu = siswaTampil.filter(function (s) { return bagianLengkap(s.key, 'ortu'); }).length;
    var nAnak = siswaTampil.filter(function (s) { return bagianLengkap(s.key, 'anak'); }).length;
    var nLengkap = siswaTampil.filter(function (s) { return bagianLengkap(s.key, 'ortu') && bagianLengkap(s.key, 'anak'); }).length;
    h += '<div class="sr-ringkas"><div><b>' + nOrtu + ' / ' + siswaTampil.length + '</b><span>orang tua sudah mengisi</span></div><div><b>' + nAnak + ' / ' + siswaTampil.length + '</b><span>siswa sudah dicek</span></div><div><b>' + nLengkap + '</b><span>kedua bagian lengkap</span></div></div>';
    var rataDur = function (bg) { var a = siswaTampil.map(function (x) { return durasiRec(x.key, bg); }).filter(function (v) { return v > 0; }); return a.length ? fmtDurasi(a.reduce(function (t, v) { return t + v; }, 0) / a.length) + ' (' + a.length + ' siswa)' : ''; };
    var dO = rataDur('ortu'), dA = rataDur('anak');
    if (dO || dA) h += '<p class="text-muted" style="font-size:12.5px;margin:6px 0;">⏱ Rata-rata durasi pengisian: ' + (dO ? 'orang tua ' + dO : '') + (dO && dA ? ' · ' : '') + (dA ? 'siswa ' + dA : '') + '</p>';
    if (!terisi.length) return h + '<p class="nilai-kosong">Belum ada isian asesmen awal untuk ' + (filterKelas === '*' ? 'tahun ajaran ini' : esc(filterKelas)) + '.</p>';

    var rows = '';
    AA_BIDANG.forEach(function (b) {
      var c = [0, 0, 0], tunggu = 0;
      siswaTampil.forEach(function (s) {
        if (!adaData(s.key)) return;
        var lv = levelDari(rataBidang(jawabanGabung(s.key), b)); if (lv >= 0) c[lv]++; else tunggu++;
      });
      rows += '<tr><td>' + esc(b.l) + '</td><td class="sr-ang"><b>' + c[0] + '</b></td><td class="sr-ang">' + c[1] + '</td><td class="sr-ang">' + c[2] + '</td><td class="sr-ang text-muted">' + tunggu + '</td></tr>';
    });
    h += '<h4 class="sr-judul">Jumlah siswa per bidang</h4><div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Bidang</th><th class="sr-ang">' + AA_LABEL[0] + '</th><th class="sr-ang">' + AA_LABEL[1] + '</th><th class="sr-ang">' + AA_LABEL[2] + '</th><th class="sr-ang">Menunggu</th></tr></thead><tbody>' + rows + '</tbody></table></div>';

    var kepala = '<th>Siswa</th>' + (filterKelas === '*' ? '<th>Kelas</th>' : '') + '<th>Bagian terisi</th><th>Durasi</th>' + AA_BIDANG.map(function (b) { return '<th>' + esc(b.l) + '</th>'; }).join('') + '<th></th>';
    var baris = terisi.map(function (s) {
      var jaw = jawabanGabung(s.key);
      var tanda = 'Ortu ' + (bagianLengkap(s.key, 'ortu') ? '✓' : (bagianAda(s.key, 'ortu') ? '…' : '–')) + ' · Siswa ' + (bagianLengkap(s.key, 'anak') ? '✓' : (bagianAda(s.key, 'anak') ? '…' : '–'));
      return '<tr><td><b>' + esc(s.name) + '</b></td>' + (filterKelas === '*' ? '<td>' + esc(s.kelas) + '</td>' : '') + '<td class="sr-ang">' + tanda + '</td><td class="sr-ang">' + ([['ortu', 'Ortu'], ['anak', 'Siswa']].map(function (x) { var d = fmtDurasi(durasiRec(s.key, x[0])); return d ? x[1] + ' ' + d : ''; }).filter(Boolean).join(' · ') || '–') + '</td>' +
        AA_BIDANG.map(function (b) { return '<td>' + chipLevel(rataBidang(jaw, b)) + '</td>'; }).join('') +
        '<td><button type="button" class="btn btn-soft" onclick="asesmenAwalLihat(\'' + js(s.key) + '\')">Detail</button></td></tr>';
    }).join('');
    h += '<h4 class="sr-judul">Daftar siswa</h4><div class="jr-scroll"><table class="jr-tbl"><thead><tr>' + kepala + '</tr></thead><tbody>' + baris + '</tbody></table></div>' +
      '<p class="text-muted" style="font-size:12px;margin-top:8px;">Label bidang muncul setelah semua pertanyaan pada bidang itu terjawab (Ibadah &amp; BTQ butuh bagian orang tua dan siswa). Di bawah ' + String(AA_BATAS[0]).replace('.', ',') + ' = ' + AA_LABEL[0] + ', di bawah ' + String(AA_BATAS[1]).replace('.', ',') + ' = ' + AA_LABEL[1] + ', selebihnya ' + AA_LABEL[2] + '. Batas ini usulan dan bisa disesuaikan.</p>';
    return h;
  }

  function infoPengisi(key, bagian) {
    var rec = AA.data[key];
    if (!rec || !bagianAda(key, bagian)) return '<span class="text-muted">belum diisi</span>';
    var tgl = tglPendek(rec.waktu), dd = fmtDurasi(durasiRec(key, bagian));
    return '<span class="text-muted">terakhir diisi ' + esc(rec.oleh || 'wali kelas') + (tgl ? ', ' + esc(tgl) : '') + (dd ? ' · durasi ' + dd : '') + '</span>';
  }

  window.asesmenAwalLihat = function (key) {
    if (!adaData(key)) return;
    pastikanModal();
    var s = allSiswa.find(function (x) { return x.key === key; });
    var nama = (s && s.name) || (AA.data[key] && AA.data[key].siswaNama) || '';
    var kelas = (s && s.kelas) || (AA.data[key] && AA.data[key].kelas) || '';
    var jaw = jawabanGabung(key);
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">' + esc(nama) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:10px;">' + esc(kelas) + '</div>';
    h += '<div class="aa-bidang">' + AA_BIDANG.map(function (b) { return '<div><span>' + esc(b.l) + '</span>' + chipLevel(rataBidang(jaw, b)) + '</div>'; }).join('') + '</div>';
    ['ortu', 'anak'].forEach(function (bg) {
      h += '<h4 class="sr-judul">' + 'Bagian ' + AA_BAGIAN[bg].l.toLowerCase() + '</h4><div style="font-size:12px;margin-bottom:4px;">' + infoPengisi(key, bg) + '</div>';
      AA_PERTANYAAN.forEach(function (q) {
        if (q.g !== bg) return;
        var v = jaw[q.id];
        h += '<div class="aa-baris"><span>' + esc(q.t) + '</span><b class="aa-v' + (v || 0) + '">' + (v ? esc(q.o[v - 1]) : '-') + '</b></div>';
      });
    });
    var kondisi = teksOrtu(key, 'kondisi'), harapan = teksOrtu(key, 'harapan');
    if (kondisi) h += '<h4 class="sr-judul">Kondisi khusus (dari orang tua)</h4><p style="font-size:13.5px;line-height:1.5;overflow-wrap:anywhere;">' + esc(kondisi) + '</p>';
    if (harapan) h += '<h4 class="sr-judul">Harapan orang tua</h4><p style="font-size:13.5px;line-height:1.5;overflow-wrap:anywhere;">' + esc(harapan) + '</p>';
    h += '<div class="sr-aksi"><button type="button" class="btn btn-soft" onclick="asesmenAwalTutup()">Tutup</button>' +
      (s && bolehIsi(s.kelas) ? '<button type="button" class="btn btn-primary" onclick="asesmenAwalForm(\'' + js(key) + '\',\'ortu\')">Ubah orang tua</button><button type="button" class="btn btn-primary" onclick="asesmenAwalForm(\'' + js(key) + '\',\'anak\')">Ubah siswa</button>' : '') + '</div>';
    el('aaModalIsi').innerHTML = h;
    el('aaModal').classList.add('show');
    var box = el('aaModal').querySelector('.modal-box'); if (box) box.scrollTop = 0;
  };

  // Tutup jendela lewat klik latar atau tombol Esc.
  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'aaModal') window.asesmenAwalTutup(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var m = el('aaModal'); if (m && m.classList.contains('show')) window.asesmenAwalTutup(); } });
})();
