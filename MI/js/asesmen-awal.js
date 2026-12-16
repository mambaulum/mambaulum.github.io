/* ============================================================
   ASESMEN AWAL (v8.734) -- pemetaan awal siswa MI, DUA BAGIAN YANG DIISI TERPISAH:
   1) Bagian ORANG TUA  (7 pertanyaan + kondisi khusus + harapan): diisi orang tua sendiri di Portal Orang Tua,
      atau oleh wali kelas/Admin bila orang tua tidak mengisi sendiri.   Data: asesmen_awal_ortu/<tahunAjaran>/<siswaKey>
   2) Bagian SISWA      (6 pertanyaan cek langsung ke anak): diisi wali kelas/Admin.  Data: asesmen_awal/<tahunAjaran>/<siswaKey>
   Semua jawaban cukup DIKLIK (3 pilihan). Label per bidang (Perlu Bimbingan / Berkembang / Mahir) baru muncul bila SEMUA
   pertanyaan pada bidang itu sudah terjawab; bidang Ibadah & BTQ butuh kedua bagian.
   - Rules: rules-asesmen-awal_v8.734.txt (blok "asesmen_awal" dari v8.733 tetap dipakai; tambah blok "asesmen_awal_ortu").
   - Data lama v8.733 (semua jawaban di asesmen_awal) tetap terbaca: bagian orang tua memakai asesmen_awal_ortu bila ada, bila tidak memakai jawaban o* lama.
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
    ortu: { l: 'Orang tua', ikon: '👨‍👩‍👧', judul: 'Wawancara orang tua' },
    anak: { l: 'Siswa',     ikon: '🧒',     judul: 'Cek langsung ke anak' }
  };
  var AA_BIDANG = [
    { id: 'rumah',     l: 'Belajar di rumah',       q: ['o1', 'o2', 'o5'] },
    { id: 'ibadah',    l: 'Ibadah & BTQ',           q: ['o3', 'o4', 'a4', 'a5'] },
    { id: 'karakter',  l: 'Kemandirian & karakter', q: ['o6', 'o7', 'a6'] },
    { id: 'calistung', l: 'Calistung',              q: ['a1', 'a2', 'a3'] }
  ];
  var AA_LABEL = ['Perlu Bimbingan', 'Berkembang', 'Mahir'];
  var AA_BATAS = [1.7, 2.4];

  var AA = { tab: 'isi', kelas: '', rekapKelas: '*', data: {}, ortu: {}, memuat: false, formKey: null, formBagian: null };
  function el(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function js(s) { return (typeof escapeJs === 'function') ? escapeJs(s) : String(s); }
  function tahunKey() { return String((typeof getTahunAjaran === 'function') ? getTahunAjaran() : '').replace('/', '-'); }
  function tahunLabel() { return 'Tahun ajaran ' + ((typeof getTahunAjaran === 'function') ? getTahunAjaran() : ''); }
  function kelasDaftar() { return (typeof KELAS_LIST !== 'undefined' && KELAS_LIST.length) ? KELAS_LIST.slice() : []; }
  function adaWali() { return !!(typeof isWaliKelasAssigned === 'function' && isWaliKelasAssigned()); }
  function canInput() { return v4IsAdmin() || adaWali(); }
  function canLihatSemua() { return v4IsAdmin() || v4IsHead(); }
  function bolehIsi(kelas) { return v4IsAdmin() || (adaWali() && currentUser.waliKelasOf === kelas); }
  function siswaKelas(kelas) {
    return allSiswa.filter(function (s) { return s.kelas === kelas; })
      .sort(function (a, b) { return COLLATOR_ID.compare(a.name || '', b.name || ''); });
  }
  function tglPendek(w) { return w ? String(w).slice(0, 10) : ''; }

  // ---------- Gabungan data dua bagian (termasuk data lama v8.733) ----------
  function jawabanBagian(key, bagian) {
    var hasil = {}, lama = (AA.data[key] && AA.data[key].jawaban) || {}, baru = (AA.ortu[key] && AA.ortu[key].jawaban) || {};
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== bagian) return;
      var v = (bagian === 'ortu' && AA.ortu[key]) ? baru[q.id] : lama[q.id];
      if (v >= 1 && v <= 3) hasil[q.id] = v;
    });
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
  function teksOrtu(key, field) { return (AA.ortu[key] && AA.ortu[key][field]) || (!AA.ortu[key] && AA.data[key] && AA.data[key][field]) || ''; }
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

  // Dipakai Portal Orang Tua untuk menampilkan formulir bagian orang tua.
  window.asesmenAwalPertanyaanOrtu = function () { return AA_PERTANYAAN.filter(function (q) { return q.g === 'ortu'; }); };

  window.asesmenAwalBolehBuka = function () { return v4IsAdmin() || v4IsHead() || adaWali(); };

  window.asesmenAwalBuka = function () {
    AA.tab = canInput() ? 'isi' : 'rekap';
    if (adaWali() && !v4IsAdmin()) AA.kelas = currentUser.waliKelasOf;
    else if (!AA.kelas) AA.kelas = kelasDaftar()[0] || '';
    AA.rekapKelas = '*';
    var t = el('pageTitle'); if (t) t.innerHTML = 'Asesmen Awal';
    muat();
  };

  function muat() {
    var th = tahunKey();
    var refA = db.ref('asesmen_awal/' + th), refO = db.ref('asesmen_awal_ortu/' + th);
    // Wali kelas hanya mengunduh kelasnya (sesuai Rules); Admin/Kepala mengunduh satu tahun ajaran penuh.
    var qA = canLihatSemua() ? refA : refA.orderByChild('kelas').equalTo(AA.kelas);
    var qO = canLihatSemua() ? refO : refO.orderByChild('kelas').equalTo(AA.kelas);
    AA.memuat = true; render();
    Promise.all([qA.once('value'), qO.once('value')]).then(function (r) {
      AA.data = r[0].val() || {};
      AA.ortu = r[1].val() || {};
      AA.memuat = false; render();
    }).catch(function (e) {
      AA.memuat = false; render();
      toast('Gagal memuat asesmen awal: ' + ((e && e.message) || e), true);
    });
  }
  window.asesmenAwalMuat = muat;

  window.asesmenAwalTab = function (t) { AA.tab = t; render(); };
  window.asesmenAwalKelas = function (k) { AA.kelas = k; render(); };
  window.asesmenAwalRekapKelas = function (k) { AA.rekapKelas = k; render(); };

  function render() {
    var root = el('aaRoot'); if (!root) return;
    var per = el('aaPeriode'); if (per) per.textContent = tahunLabel() + ' — bagian orang tua dan bagian siswa diisi terpisah.';
    var tabs = '<div class="sr-tabs">' +
      (canInput() ? '<button type="button" class="btn ' + (AA.tab === 'isi' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'isi\')">✍️ Isi Asesmen</button>' : '') +
      '<button type="button" class="btn ' + (AA.tab === 'rekap' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'rekap\')">📊 Rekap Kelas</button>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalMuat()" title="Muat ulang data">🔄</button></div>';
    var isi = AA.memuat ? '<p class="nilai-kosong">Memuat…</p>' : (AA.tab === 'isi' ? renderIsi() : renderRekap());
    root.innerHTML = tabs + isi;
  }

  // ---------- TAB ISI ----------
  function tombolBagian(s, bagian) {
    var ok = bagianLengkap(s.key, bagian), ada = bagianAda(s.key, bagian);
    var portal = bagian === 'ortu' && AA.ortu[s.key] && AA.ortu[s.key].via === 'portal';
    var label = AA_BAGIAN[bagian].ikon + ' ' + AA_BAGIAN[bagian].l + (ok ? ' ✅' : (ada ? ' …' : '')) + (portal ? ' 📱' : '');
    return '<button type="button" class="btn ' + (ok ? 'btn-soft' : 'btn-primary') + '" title="' + (portal ? 'Diisi sendiri oleh orang tua lewat portal' : '') + '" onclick="asesmenAwalForm(\'' + js(s.key) + '\',\'' + bagian + '\')">' + label + '</button>';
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
      '<p class="nilai-info"><b>👨‍👩‍👧 Orang tua</b>: orang tua bisa mengisi sendiri di Portal Orang Tua (tanda 📱); bila belum, wali kelas bisa mengisikan sambil bertanya. <b>🧒 Siswa</b>: diisi wali kelas setelah mengecek langsung kemampuan anak. Ketuk salah satu tombol di samping nama.</p>';
    if (!sis.length) return h + '<p class="nilai-kosong">Belum ada siswa aktif di ' + esc(AA.kelas || 'kelas ini') + '.</p>';
    h += '<div class="sr-daftar">';
    sis.forEach(function (s) {
      h += '<div class="sr-row aa-row"><div class="sr-nama">' + esc(s.name) + '</div><div class="aa-bag">' + tombolBagian(s, 'ortu') + tombolBagian(s, 'anak') + '</div></div>';
    });
    return h + '</div>';
  }

  window.asesmenAwalForm = function (key, bagian) {
    bagian = (bagian === 'ortu') ? 'ortu' : 'anak';
    var s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    AA.formKey = key; AA.formBagian = bagian;
    var jaw = jawabanBagian(key, bagian), meta = bagian === 'ortu' ? AA.ortu[key] : AA.data[key];
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">' + AA_BAGIAN[bagian].ikon + ' ' + esc(s.name) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:12px;">' + esc(s.kelas) + ' — bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ': ' + AA_BAGIAN[bagian].judul.toLowerCase() + '</div>';
    if (bagian === 'ortu' && AA.ortu[key] && AA.ortu[key].via === 'portal') {
      h += '<p class="nilai-info">📱 Bagian ini sudah diisi sendiri oleh orang tua lewat portal. Menyimpan di sini akan menimpa isian mereka.</p>';
    }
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
    var adaIsian = bagianAda(key, bagian) || !!meta;
    h += '<div class="sr-aksi"><button type="button" id="aaBtnSimpan" class="btn btn-success" onclick="asesmenAwalSimpan(false)">💾 Simpan</button>' +
      '<button type="button" id="aaBtnLanjut" class="btn btn-primary" onclick="asesmenAwalSimpan(true)">💾 Simpan &amp; berikutnya</button>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalTutup()">✖️ Batal</button>' +
      (adaIsian ? '<button type="button" class="btn btn-danger" style="margin-left:auto;" onclick="asesmenAwalHapus()">🗑️ Hapus</button>' : '') + '</div>';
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
  function pathAnak(key) { return 'asesmen_awal/' + tahunKey() + '/' + key; }
  function pathOrtu(key) { return 'asesmen_awal_ortu/' + tahunKey() + '/' + key; }

  window.asesmenAwalSimpan = function (lanjut) {
    var key = AA.formKey, bagian = AA.formBagian, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !bagian) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    var jaw = {}, kosong = 0;
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== bagian) return;
      var r = document.querySelector('input[name="aa_' + q.id + '"]:checked');
      if (r) jaw[q.id] = parseInt(r.value, 10); else kosong++;
    });
    if (kosong) return toast('Masih ada ' + kosong + ' pertanyaan yang belum dipilih.', true);
    var waktu = new Date().toISOString(), oleh = (currentUser && currentUser.name) || '', guruKey = (currentUser && currentUser.key) || '';
    var tulis;
    if (bagian === 'ortu') {
      var data = { siswaNama: s.name || '', kelas: s.kelas, jawaban: jaw, guruKey: guruKey, oleh: oleh, via: 'wali', waktu: waktu };
      var kondisi = (el('aaKondisi').value || '').trim(), harapan = (el('aaHarapan').value || '').trim();
      if (kondisi) data.kondisi = kondisi.slice(0, 500);
      if (harapan) data.harapan = harapan.slice(0, 500);
      tulis = function () { return db.ref(pathOrtu(key)).set(data).then(function () { AA.ortu[key] = data; }); };
    } else {
      // update (bukan set) supaya jawaban lama di node yang sama tidak terhapus
      var upd = { siswaNama: s.name || '', kelas: s.kelas, guruKey: guruKey, oleh: oleh, waktu: waktu };
      Object.keys(jaw).forEach(function (id) { upd['jawaban/' + id] = jaw[id]; });
      tulis = function () {
        return db.ref(pathAnak(key)).update(upd).then(function () {
          var rec = AA.data[key] || (AA.data[key] = { jawaban: {} });
          rec.siswaNama = upd.siswaNama; rec.kelas = upd.kelas; rec.guruKey = guruKey; rec.oleh = oleh; rec.waktu = waktu;
          rec.jawaban = rec.jawaban || {}; Object.keys(jaw).forEach(function (id) { rec.jawaban[id] = jaw[id]; });
        });
      };
    }
    if (isBusy('aaSimpan')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el(lanjut ? 'aaBtnLanjut' : 'aaBtnSimpan'); setBusy('aaSimpan', btn);
    siapTulis().then(tulis).then(function () {
      clearBusy('aaSimpan', btn);
      if (typeof addLog === 'function') addLog('isi_asesmen_awal_' + bagian, s.name + ' - ' + s.kelas);
      toast('✅ Tersimpan');
      var berikut = null;
      if (lanjut) {
        var daftar = siswaKelas(s.kelas), i = daftar.findIndex(function (x) { return x.key === key; });
        for (var n = 1; n <= daftar.length; n++) { var c = daftar[(i + n) % daftar.length]; if (c && c.key !== key && !bagianLengkap(c.key, bagian)) { berikut = c.key; break; } }
      }
      render();
      if (berikut) window.asesmenAwalForm(berikut, bagian);
      else { window.asesmenAwalTutup(); if (lanjut) toast('🎉 Bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' di kelas ini sudah lengkap.'); }
    }).catch(function (e) {
      clearBusy('aaSimpan', btn);
      toast('Gagal menyimpan: ' + ((e && e.message) || e), true);
    });
  };

  window.asesmenAwalHapus = function () {
    var key = AA.formKey, bagian = AA.formBagian, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !bagian) return;
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa menghapus.', true);
    if (typeof doubleConfirm === 'function' && !doubleConfirm('Hapus bagian ' + AA_BAGIAN[bagian].l.toLowerCase() + ' asesmen awal ' + s.name + '?')) return;
    var hapus;
    if (bagian === 'ortu') {
      hapus = function () { return db.ref(pathOrtu(key)).remove().then(function () { delete AA.ortu[key]; }); };
    } else {
      var rec = AA.data[key] || {}, sisa = Object.keys(rec.jawaban || {}).filter(function (id) { return id.charAt(0) !== 'a'; });
      if (sisa.length) {
        var nul = {}; Object.keys(rec.jawaban || {}).forEach(function (id) { if (id.charAt(0) === 'a') nul['jawaban/' + id] = null; });
        hapus = function () { return db.ref(pathAnak(key)).update(nul).then(function () { Object.keys(nul).forEach(function (p) { delete rec.jawaban[p.slice(8)]; }); }); };
      } else {
        hapus = function () { return db.ref(pathAnak(key)).remove().then(function () { delete AA.data[key]; }); };
      }
    }
    siapTulis().then(hapus).then(function () {
      if (typeof addLog === 'function') addLog('hapus_asesmen_awal_' + bagian, s.name + ' - ' + s.kelas);
      toast('🗑️ Isian dihapus.'); window.asesmenAwalTutup(); render();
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

    var kepala = '<th>Siswa</th>' + (filterKelas === '*' ? '<th>Kelas</th>' : '') + '<th>Bagian terisi</th>' + AA_BIDANG.map(function (b) { return '<th>' + esc(b.l) + '</th>'; }).join('') + '<th></th>';
    var baris = terisi.map(function (s) {
      var jaw = jawabanGabung(s.key);
      var tanda = (bagianLengkap(s.key, 'ortu') ? '👨‍👩‍👧✅' : (bagianAda(s.key, 'ortu') ? '👨‍👩‍👧…' : '👨‍👩‍👧–')) + ' ' + (bagianLengkap(s.key, 'anak') ? '🧒✅' : (bagianAda(s.key, 'anak') ? '🧒…' : '🧒–'));
      return '<tr><td><b>' + esc(s.name) + '</b></td>' + (filterKelas === '*' ? '<td>' + esc(s.kelas) + '</td>' : '') + '<td class="sr-ang">' + tanda + '</td>' +
        AA_BIDANG.map(function (b) { return '<td>' + chipLevel(rataBidang(jaw, b)) + '</td>'; }).join('') +
        '<td><button type="button" class="btn btn-soft" onclick="asesmenAwalLihat(\'' + js(s.key) + '\')">Detail</button></td></tr>';
    }).join('');
    h += '<h4 class="sr-judul">Daftar siswa</h4><div class="jr-scroll"><table class="jr-tbl"><thead><tr>' + kepala + '</tr></thead><tbody>' + baris + '</tbody></table></div>' +
      '<p class="text-muted" style="font-size:12px;margin-top:8px;">Label bidang muncul setelah semua pertanyaan pada bidang itu terjawab (Ibadah &amp; BTQ butuh bagian orang tua dan siswa). Di bawah ' + String(AA_BATAS[0]).replace('.', ',') + ' = ' + AA_LABEL[0] + ', di bawah ' + String(AA_BATAS[1]).replace('.', ',') + ' = ' + AA_LABEL[1] + ', selebihnya ' + AA_LABEL[2] + '. Batas ini usulan dan bisa disesuaikan.</p>';
    return h;
  }

  function infoPengisi(key, bagian) {
    var rec = bagian === 'ortu' ? (AA.ortu[key] || (bagianAda(key, 'ortu') ? AA.data[key] : null)) : AA.data[key];
    if (!rec || !bagianAda(key, bagian)) return '<span class="text-muted">belum diisi</span>';
    var tgl = tglPendek(rec.waktu);
    if (bagian === 'ortu' && rec.via === 'portal') return '<span class="text-muted">diisi sendiri oleh orang tua (portal)' + (tgl ? ', ' + esc(tgl) : '') + '</span>';
    return '<span class="text-muted">diisi ' + esc(rec.oleh || 'wali kelas') + (tgl ? ', ' + esc(tgl) : '') + '</span>';
  }

  window.asesmenAwalLihat = function (key) {
    if (!adaData(key)) return;
    var s = allSiswa.find(function (x) { return x.key === key; });
    var nama = (s && s.name) || (AA.data[key] && AA.data[key].siswaNama) || (AA.ortu[key] && AA.ortu[key].siswaNama) || '';
    var kelas = (s && s.kelas) || (AA.data[key] && AA.data[key].kelas) || (AA.ortu[key] && AA.ortu[key].kelas) || '';
    var jaw = jawabanGabung(key);
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">🧭 ' + esc(nama) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:10px;">' + esc(kelas) + '</div>';
    h += '<div class="aa-bidang">' + AA_BIDANG.map(function (b) { return '<div><span>' + esc(b.l) + '</span>' + chipLevel(rataBidang(jaw, b)) + '</div>'; }).join('') + '</div>';
    ['ortu', 'anak'].forEach(function (bg) {
      h += '<h4 class="sr-judul">' + AA_BAGIAN[bg].ikon + ' Bagian ' + AA_BAGIAN[bg].l.toLowerCase() + '</h4><div style="font-size:12px;margin-bottom:4px;">' + infoPengisi(key, bg) + '</div>';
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
