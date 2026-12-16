/* ============================================================
   ASESMEN AWAL (v8.733) -- pemetaan awal siswa MI.
   Wali kelas (atau Admin) mewawancarai orang tua dan mengecek kemampuan anak secara langsung; semua jawaban cukup DIKLIK
   (3 pilihan per pertanyaan). Aplikasi menghitung label per bidang: Perlu Bimbingan / Berkembang / Mahir.
   - Data: asesmen_awal/<tahunAjaran>/<siswaKey> (lihat rules-asesmen-awal_v8.733.txt). Satu isian per anak per tahun ajaran.
   - Yang boleh melihat: Admin & Kepala Madrasah (semua kelas), wali kelas (kelasnya sendiri). Guru lain tidak.
   - Daftar pertanyaan ada di AA_PERTANYAAN: kalimat boleh disunting; id (o1.., a1..) jangan diubah artinya setelah ada
     jawaban tersimpan; pertanyaan baru pakai id baru (mis. o8, a7) dan masukkan ke bidang di AA_BIDANG.
   - Batas label (AA_BATAS) adalah usulan, bukan standar resmi: rata-rata di bawah 1,7 = Perlu Bimbingan, di bawah 2,4 = Berkembang.
   Dimuat SESUDAH app.js (lihat index.html). Hanya memakai fungsi/variabel bersama dari app.js; tidak mengubah modul lain.
============================================================ */
(function () {
  'use strict';

  // ---- Isi asesmen (draf; boleh disunting). Pilihan ke-1 = nilai 1 (paling perlu perhatian), ke-3 = nilai 3. ----
  var AA_PERTANYAAN = [
    // Wawancara orang tua
    { id: 'o1', g: 'ortu', t: 'Belajar di rumah',               o: ['Jarang', 'Kadang', 'Rutin'] },
    { id: 'o2', g: 'ortu', t: 'Pendamping belajar di rumah',    o: ['Tidak ada', 'Kadang ada', 'Selalu ada'] },
    { id: 'o3', g: 'ortu', t: 'Salat lima waktu',               o: ['Belum terbiasa', 'Sering bolong', 'Terbiasa'] },
    { id: 'o4', g: 'ortu', t: 'Mengaji di luar madrasah',       o: ['Tidak', 'Kadang', 'Rutin'] },
    { id: 'o5', g: 'ortu', t: 'Pemakaian HP per hari',          o: ['Lebih dari 3 jam', '1–3 jam', 'Kurang dari 1 jam'] },
    { id: 'o6', g: 'ortu', t: 'Kemandirian',                    o: ['Masih dibantu', 'Perlu diingatkan', 'Mandiri'] },
    { id: 'o7', g: 'ortu', t: 'Semangat berangkat ke madrasah', o: ['Sering menolak', 'Kadang malas', 'Senang'] },
    // Cek langsung ke anak
    { id: 'a1', g: 'anak', t: 'Membaca',                        o: ['Masih mengeja', 'Kurang lancar', 'Lancar'] },
    { id: 'a2', g: 'anak', t: 'Menulis',                        o: ['Belum bisa', 'Perlu bimbingan', 'Rapi dan benar'] },
    { id: 'a3', g: 'anak', t: 'Berhitung (sesuai kelas)',       o: ['Belum bisa', 'Sebagian', 'Menguasai'] },
    { id: 'a4', g: 'anak', t: 'Baca Al-Qur’an / jilid',         o: ['Belum lancar', 'Cukup', 'Lancar'] },
    { id: 'a5', g: 'anak', t: 'Hafalan surat pendek',           o: ['Sedikit', 'Sebagian', 'Sesuai target'] },
    { id: 'a6', g: 'anak', t: 'Percaya diri',                   o: ['Pemalu', 'Cukup', 'Berani'] }
  ];
  var AA_GRUP = { ortu: '👨‍👩‍👧 Wawancara orang tua', anak: '🧒 Cek langsung ke anak' };
  var AA_BIDANG = [
    { id: 'rumah',     l: 'Belajar di rumah',      q: ['o1', 'o2', 'o5'] },
    { id: 'ibadah',    l: 'Ibadah & BTQ',          q: ['o3', 'o4', 'a4', 'a5'] },
    { id: 'karakter',  l: 'Kemandirian & karakter', q: ['o6', 'o7', 'a6'] },
    { id: 'calistung', l: 'Calistung',             q: ['a1', 'a2', 'a3'] }
  ];
  var AA_LABEL = ['Perlu Bimbingan', 'Berkembang', 'Mahir'];
  var AA_BATAS = [1.7, 2.4];

  var AA = { tab: 'isi', kelas: '', rekapKelas: '*', data: {}, memuat: false, formKey: null };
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
  function pertanyaan(id) { return AA_PERTANYAAN.find(function (q) { return q.id === id; }); }

  // Rata-rata satu bidang dari jawaban; null bila belum ada jawaban pada bidang itu.
  function rataBidang(jaw, bidang) {
    var n = 0, sum = 0;
    bidang.q.forEach(function (id) { var v = jaw && jaw[id]; if (v >= 1 && v <= 3) { n++; sum += v; } });
    return n ? sum / n : null;
  }
  function levelDari(rata) { return rata == null ? -1 : (rata < AA_BATAS[0] ? 0 : (rata < AA_BATAS[1] ? 1 : 2)); }
  function chipLevel(rata) {
    var lv = levelDari(rata);
    return lv < 0 ? '<span class="sr-chip">-</span>' : '<span class="aa-lv aa-l' + (lv + 1) + '">' + AA_LABEL[lv] + '</span>';
  }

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
    var ref = db.ref('asesmen_awal/' + tahunKey());
    // Wali kelas hanya mengunduh kelasnya (sesuai Rules); Admin/Kepala mengunduh satu tahun ajaran penuh.
    var q = canLihatSemua() ? ref : ref.orderByChild('kelas').equalTo(AA.kelas);
    AA.memuat = true; render();
    q.once('value').then(function (s) {
      AA.data = s.val() || {};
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
    var per = el('aaPeriode'); if (per) per.textContent = tahunLabel() + ' — diisi wali kelas dengan mewawancarai orang tua dan mengecek anak.';
    var tabs = '<div class="sr-tabs">' +
      (canInput() ? '<button type="button" class="btn ' + (AA.tab === 'isi' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'isi\')">✍️ Isi Asesmen</button>' : '') +
      '<button type="button" class="btn ' + (AA.tab === 'rekap' ? 'btn-primary' : 'btn-soft') + '" onclick="asesmenAwalTab(\'rekap\')">📊 Rekap Kelas</button>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalMuat()" title="Muat ulang data">🔄</button></div>';
    var isi = AA.memuat ? '<p class="nilai-kosong">Memuat…</p>' : (AA.tab === 'isi' ? renderIsi() : renderRekap());
    root.innerHTML = tabs + isi;
  }

  // ---------- TAB ISI ----------
  function renderIsi() {
    var kl = kelasDaftar(), sis = siswaKelas(AA.kelas);
    var sudah = sis.filter(function (s) { return AA.data[s.key]; }).length;
    var pct = sis.length ? Math.round(sudah * 100 / sis.length) : 0;
    var pilihKelas = v4IsAdmin()
      ? '<select id="aaKelas" class="field" style="max-width:220px;" onchange="asesmenAwalKelas(this.value)">' + kl.map(function (k) { return '<option value="' + esc(k) + '"' + (k === AA.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>'
      : '<b>' + esc(AA.kelas) + '</b>';
    var h = '<div class="sr-kepala">' + pilihKelas + '<span class="text-muted">' + sudah + ' dari ' + sis.length + ' siswa sudah dipetakan</span></div>' +
      '<div class="sr-prog"><div class="sr-prog-bar" style="width:' + pct + '%"></div></div>' +
      '<p class="nilai-info">Tanyakan kepada orang tua, cek kemampuan anak, lalu ketuk <b>Isi</b> pada nama anaknya. Cukup klik pilihan; yang sudah terisi bisa <b>Ubah</b>.</p>';
    if (!sis.length) return h + '<p class="nilai-kosong">Belum ada siswa aktif di ' + esc(AA.kelas || 'kelas ini') + '.</p>';
    h += '<div class="sr-daftar">';
    sis.forEach(function (s) {
      var ok = !!AA.data[s.key];
      h += '<div class="sr-row"><div class="sr-nama">' + esc(s.name) + '</div>' +
        '<span class="sr-chip' + (ok ? ' sr-ok' : '') + '">' + (ok ? '✅ Sudah' : 'Belum') + '</span>' +
        '<button type="button" class="btn ' + (ok ? 'btn-soft' : 'btn-primary') + '" onclick="asesmenAwalForm(\'' + js(s.key) + '\')">' + (ok ? 'Ubah' : 'Isi') + '</button></div>';
    });
    return h + '</div>';
  }

  window.asesmenAwalForm = function (key) {
    var s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    AA.formKey = key;
    var lama = AA.data[key] || null, jaw = (lama && lama.jawaban) || {};
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">🧭 ' + esc(s.name) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:12px;">' + esc(s.kelas) + ' — pemetaan awal, diisi oleh wali kelas</div>';
    var grupSekarang = '';
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== grupSekarang) { grupSekarang = q.g; h += '<h4 class="sr-judul">' + AA_GRUP[q.g] + '</h4>'; }
      h += '<div class="sr-q"><div class="sr-qt">' + esc(q.t) + '</div><div class="aa-skala" role="radiogroup" aria-label="' + esc(q.t) + '">';
      q.o.forEach(function (lbl, i) {
        var v = i + 1;
        h += '<label class="aa-opt aa-o' + v + '"><input type="radio" name="aa_' + q.id + '" value="' + v + '"' + (jaw[q.id] === v ? ' checked' : '') + '><span>' + esc(lbl) + '</span></label>';
      });
      h += '</div></div>';
    });
    h += '<label class="label" style="margin-top:12px;">Kondisi khusus yang perlu diketahui guru (opsional)</label><textarea id="aaKondisi" class="field" rows="2" maxlength="500">' + esc(lama && lama.kondisi || '') + '</textarea>' +
      '<label class="label" style="margin-top:8px;">Harapan orang tua (opsional)</label><textarea id="aaHarapan" class="field" rows="2" maxlength="500">' + esc(lama && lama.harapan || '') + '</textarea>' +
      '<div class="sr-aksi"><button type="button" id="aaBtnSimpan" class="btn btn-success" onclick="asesmenAwalSimpan(false)">💾 Simpan</button>' +
      '<button type="button" id="aaBtnLanjut" class="btn btn-primary" onclick="asesmenAwalSimpan(true)">💾 Simpan &amp; berikutnya</button>' +
      '<button type="button" class="btn btn-soft" onclick="asesmenAwalTutup()">✖️ Batal</button>' +
      (lama ? '<button type="button" class="btn btn-danger" style="margin-left:auto;" onclick="asesmenAwalHapus()">🗑️ Hapus</button>' : '') + '</div>';
    el('aaModalIsi').innerHTML = h;
    el('aaModal').classList.add('show');
    var box = el('aaModal').querySelector('.modal-box'); if (box) box.scrollTop = 0;
  };
  window.asesmenAwalTutup = function () { var m = el('aaModal'); if (m) m.classList.remove('show'); AA.formKey = null; };

  function siapTulis() {
    return v4IsAdmin()
      ? ((typeof window.kredAdminSiap === 'function') ? window.kredAdminSiap() : Promise.resolve(true))
      : ((typeof window.kredGuruSiap === 'function') ? window.kredGuruSiap() : Promise.resolve(true));
  }
  function pathSiswa(key) { return 'asesmen_awal/' + tahunKey() + '/' + key; }

  window.asesmenAwalSimpan = function (lanjut) {
    var key = AA.formKey, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s) return toast('Siswa tidak ditemukan.', true);
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa mengisi.', true);
    var jaw = {}, kosong = 0;
    AA_PERTANYAAN.forEach(function (q) {
      var r = document.querySelector('input[name="aa_' + q.id + '"]:checked');
      if (r) jaw[q.id] = parseInt(r.value, 10); else kosong++;
    });
    if (kosong) return toast('Masih ada ' + kosong + ' pertanyaan yang belum dipilih.', true);
    var data = { siswaNama: s.name || '', kelas: s.kelas, jawaban: jaw, guruKey: (currentUser && currentUser.key) || '', oleh: (currentUser && currentUser.name) || '', waktu: new Date().toISOString() };
    var kondisi = (el('aaKondisi').value || '').trim(), harapan = (el('aaHarapan').value || '').trim();
    if (kondisi) data.kondisi = kondisi.slice(0, 500);
    if (harapan) data.harapan = harapan.slice(0, 500);
    if (isBusy('aaSimpan')) return toast('Sedang menyimpan…', false, 1500);
    var btn = el(lanjut ? 'aaBtnLanjut' : 'aaBtnSimpan'); setBusy('aaSimpan', btn);
    siapTulis().then(function () { return db.ref(pathSiswa(key)).set(data); }).then(function () {
      clearBusy('aaSimpan', btn);
      AA.data[key] = data;
      if (typeof addLog === 'function') addLog('isi_asesmen_awal', s.name + ' - ' + s.kelas);
      toast('✅ Tersimpan');
      var berikut = null;
      if (lanjut) {
        var daftar = siswaKelas(s.kelas), i = daftar.findIndex(function (x) { return x.key === key; });
        for (var n = 1; n <= daftar.length; n++) { var c = daftar[(i + n) % daftar.length]; if (c && c.key !== key && !AA.data[c.key]) { berikut = c.key; break; } }
      }
      render();
      if (berikut) window.asesmenAwalForm(berikut);
      else { window.asesmenAwalTutup(); if (lanjut) toast('🎉 Semua siswa di kelas ini sudah dipetakan.'); }
    }).catch(function (e) {
      clearBusy('aaSimpan', btn);
      toast('Gagal menyimpan: ' + ((e && e.message) || e), true);
    });
  };

  window.asesmenAwalHapus = function () {
    var key = AA.formKey, s = allSiswa.find(function (x) { return x.key === key; });
    if (!s || !AA.data[key]) return;
    if (!bolehIsi(s.kelas)) return toast('Hanya Admin atau wali kelasnya yang bisa menghapus.', true);
    if (typeof doubleConfirm === 'function' && !doubleConfirm('Hapus isian asesmen awal ' + s.name + '?')) return;
    siapTulis().then(function () { return db.ref(pathSiswa(key)).remove(); }).then(function () {
      delete AA.data[key];
      if (typeof addLog === 'function') addLog('hapus_asesmen_awal', s.name + ' - ' + s.kelas);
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
    var terisi = siswaTampil.filter(function (s) { return AA.data[s.key]; });
    var pct = siswaTampil.length ? Math.round(terisi.length * 100 / siswaTampil.length) : 0;
    h += '<div class="sr-ringkas"><div><b>' + terisi.length + ' / ' + siswaTampil.length + '</b><span>siswa sudah dipetakan</span></div><div><b>' + pct + '%</b><span>kelengkapan</span></div><div><b>' + (siswaTampil.length - terisi.length) + '</b><span>belum diisi</span></div></div>';
    if (!terisi.length) return h + '<p class="nilai-kosong">Belum ada isian asesmen awal untuk ' + (filterKelas === '*' ? 'tahun ajaran ini' : esc(filterKelas)) + '.</p>';

    // Ringkasan jumlah siswa per bidang dan label
    var rows = '';
    AA_BIDANG.forEach(function (b) {
      var c = [0, 0, 0];
      terisi.forEach(function (s) { var lv = levelDari(rataBidang(AA.data[s.key].jawaban, b)); if (lv >= 0) c[lv]++; });
      rows += '<tr><td>' + esc(b.l) + '</td><td class="sr-ang"><b>' + c[0] + '</b></td><td class="sr-ang">' + c[1] + '</td><td class="sr-ang">' + c[2] + '</td></tr>';
    });
    h += '<h4 class="sr-judul">Jumlah siswa per bidang</h4><div class="jr-scroll"><table class="jr-tbl"><thead><tr><th>Bidang</th><th class="sr-ang">' + AA_LABEL[0] + '</th><th class="sr-ang">' + AA_LABEL[1] + '</th><th class="sr-ang">' + AA_LABEL[2] + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';

    // Daftar siswa
    var kepala = '<th>Siswa</th>' + (filterKelas === '*' ? '<th>Kelas</th>' : '') + AA_BIDANG.map(function (b) { return '<th>' + esc(b.l) + '</th>'; }).join('') + '<th></th>';
    var baris = terisi.map(function (s) {
      var r = AA.data[s.key];
      return '<tr><td><b>' + esc(s.name) + '</b></td>' + (filterKelas === '*' ? '<td>' + esc(s.kelas) + '</td>' : '') +
        AA_BIDANG.map(function (b) { return '<td>' + chipLevel(rataBidang(r.jawaban, b)) + '</td>'; }).join('') +
        '<td><button type="button" class="btn btn-soft" onclick="asesmenAwalLihat(\'' + js(s.key) + '\')">Detail</button></td></tr>';
    }).join('');
    h += '<h4 class="sr-judul">Daftar siswa</h4><div class="jr-scroll"><table class="jr-tbl"><thead><tr>' + kepala + '</tr></thead><tbody>' + baris + '</tbody></table></div>' +
      '<p class="text-muted" style="font-size:12px;margin-top:8px;">Label dihitung dari rata-rata pilihan per bidang: di bawah ' + String(AA_BATAS[0]).replace('.', ',') + ' = ' + AA_LABEL[0] + ', di bawah ' + String(AA_BATAS[1]).replace('.', ',') + ' = ' + AA_LABEL[1] + ', selebihnya ' + AA_LABEL[2] + '. Batas ini usulan dan bisa disesuaikan.</p>';
    return h;
  }

  window.asesmenAwalLihat = function (key) {
    var r = AA.data[key]; if (!r) return;
    var s = allSiswa.find(function (x) { return x.key === key; });
    var nama = (s && s.name) || r.siswaNama || '';
    var h = '<h4 style="font-weight:700;margin-bottom:2px;">🧭 ' + esc(nama) + '</h4><div class="text-muted" style="font-size:12.5px;margin-bottom:10px;">' + esc(r.kelas) + (r.oleh ? ' — diisi ' + esc(r.oleh) : '') + '</div>';
    h += '<div class="aa-bidang">' + AA_BIDANG.map(function (b) { return '<div><span>' + esc(b.l) + '</span>' + chipLevel(rataBidang(r.jawaban, b)) + '</div>'; }).join('') + '</div>';
    var grupSekarang = '';
    AA_PERTANYAAN.forEach(function (q) {
      if (q.g !== grupSekarang) { grupSekarang = q.g; h += '<h4 class="sr-judul">' + AA_GRUP[q.g] + '</h4>'; }
      var v = r.jawaban && r.jawaban[q.id];
      h += '<div class="aa-baris"><span>' + esc(q.t) + '</span><b class="aa-v' + (v || 0) + '">' + (v ? esc(q.o[v - 1]) : '-') + '</b></div>';
    });
    if (r.kondisi) h += '<h4 class="sr-judul">Kondisi khusus</h4><p style="font-size:13.5px;line-height:1.5;overflow-wrap:anywhere;">' + esc(r.kondisi) + '</p>';
    if (r.harapan) h += '<h4 class="sr-judul">Harapan orang tua</h4><p style="font-size:13.5px;line-height:1.5;overflow-wrap:anywhere;">' + esc(r.harapan) + '</p>';
    h += '<div class="sr-aksi"><button type="button" class="btn btn-soft" onclick="asesmenAwalTutup()">Tutup</button>' +
      (s && bolehIsi(s.kelas) ? '<button type="button" class="btn btn-primary" onclick="asesmenAwalForm(\'' + js(key) + '\')">Ubah</button>' : '') + '</div>';
    el('aaModalIsi').innerHTML = h;
    el('aaModal').classList.add('show');
    var box = el('aaModal').querySelector('.modal-box'); if (box) box.scrollTop = 0;
  };

  // Tutup jendela lewat klik latar atau tombol Esc.
  document.addEventListener('click', function (e) { if (e.target && e.target.id === 'aaModal') window.asesmenAwalTutup(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var m = el('aaModal'); if (m && m.classList.contains('show')) window.asesmenAwalTutup(); } });
})();
