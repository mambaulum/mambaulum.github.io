// ============================================================
// EKSPOR KE RDM -- js/ekspor-rdm.js   (v8.683)
// Dimuat SESUDAH js/app.js dan js/nilai-harian.js. Tidak menulis apa pun ke Firebase (hanya membaca),
// jadi Rules Firebase TIDAK berubah.
//
// Alur: di halaman Nilai (kelas + mapel + semester terpilih), tombol "Ekspor ke RDM" membuka panel.
//   1. Pilih komponen yang dikirim sebagai Lingkup Materi (LM): NH1, NH2, NH3, MID (urutan LM 1, 2, 3, 4).
//      Isi Materi tiap LM boleh diedit (topik/ringkasan TP; di rapor RDM tampil sebagai "Menunjukkan penguasaan yang ... dalam [Materi]").
//   2. Unggah TEMPLATE Nilai Sumatif yang diunduh dari RDM (dialog Upload > Template) -> unduh berkas terisi.
//   3. Unggah TEMPLATE SAS dari RDM -> nilai PAS diisi -> unduh berkas terisi.
// Siswa dicocokkan lewat NISN (cadangan: nama persis, ditandai). Nilai dibulatkan ke bilangan bulat (syarat RDM).
// Sel yang diisi: pilihan LM (B2, bila kosong), Materi (B3), dan kolom Nilai. ID Siswa dan KKTP (B5, terkunci) tidak disentuh.
// Rumus nilai akhir SI MAMBA (app.js v8.682) = 70% rata-rata sumatif (NH1-NH3 + MID) + 30% PAS; di RDM menu Bobot
// harus diatur Sumatif 7 : SAS 3 agar nilai akhir kedua rapor sama.
// ============================================================
(function () {
  'use strict';

  var ROOT = (typeof window !== 'undefined') ? window : globalThis;
  var KOMPONEN = [['h1', 'NH1'], ['h2', 'NH2'], ['h3', 'NH3'], ['mid', 'MID']];
  var MAKS_LM = 15;      // template RDM punya lembar 1..15

  // ---------- fungsi murni (diuji terpisah dari tampilan) ----------
  function angka(v) {
    if (v === undefined || v === null) return null;
    var t = String(v).trim().replace(',', '.'); if (t === '') return null;
    var n = Number(t); return isFinite(n) ? n : null;
  }
  function bulat(v) { var n = angka(v); if (n === null) return null; return Math.max(0, Math.min(100, Math.round(n))); }
  function teks(c) { return (c && c.v !== undefined && c.v !== null) ? String(c.v).trim() : ''; }
  function digit(s) { return String(s == null ? '' : s).replace(/\D/g, '').replace(/^0+/, ''); }   // angka NISN; nol di depan dibuang (Excel menyimpannya sebagai angka)
  function namaNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function bersihFile(s) { return String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

  // Cari baris judul (yang memuat "Nisn" dan "Nilai") + kolomnya; baris data = sesudahnya.
  function cariLayout(XLSX, ws) {
    if (!ws || !ws['!ref']) return null;
    var rg = XLSX.utils.decode_range(ws['!ref']);
    var batas = Math.min(rg.e.r, 40);
    for (var r = rg.s.r; r <= batas; r++) {
      var kol = {};
      for (var c = rg.s.c; c <= rg.e.c; c++) {
        var t = teks(ws[XLSX.utils.encode_cell({ r: r, c: c })]).toLowerCase();
        if (t === 'nisn' || t === 'nilai' || t === 'nama' || t === 'nis') kol[t] = c;
      }
      if (kol.nisn !== undefined && kol.nilai !== undefined) return { header: r, nisn: kol.nisn, nilai: kol.nilai, nama: kol.nama, nis: kol.nis, akhir: rg.e.r };
    }
    return null;
  }

  // Baca baris siswa dari satu lembar: [{ r, nisn, nama }]
  function barisSiswa(XLSX, ws, lay) {
    var out = [];
    for (var r = lay.header + 1; r <= lay.akhir; r++) {
      var nisn = digit(teks(ws[XLSX.utils.encode_cell({ r: r, c: lay.nisn })]));
      var nama = lay.nama !== undefined ? teks(ws[XLSX.utils.encode_cell({ r: r, c: lay.nama })]) : '';
      if (!nisn && !nama) continue;
      out.push({ r: r, nisn: nisn, nama: nama });
    }
    return out;
  }

  // Pilih lembar untuk LM ke-i (1..15): nama "i" atau "SUM i"; cadangan: lembar urutan ke-i.
  function lembarLm(wb, i) {
    var rx = new RegExp('^(sum\\s*)?0*' + i + '$', 'i');
    for (var k = 0; k < wb.SheetNames.length; k++) if (rx.test(String(wb.SheetNames[k]).trim())) return wb.SheetNames[k];
    return wb.SheetNames[i - 1] || null;
  }
  function lembarSas(wb) {
    for (var k = 0; k < wb.SheetNames.length; k++) if (/^(pas|sas)$/i.test(String(wb.SheetNames[k]).trim())) return wb.SheetNames[k];
    return wb.SheetNames.length === 1 ? wb.SheetNames[0] : null;
  }

  // Cocokkan baris template dengan siswa SI MAMBA. siswa: [{ key, name, nisn }]
  function cocokkan(baris, siswa) {
    var perNisn = {}, perNama = {}, dipakai = {};
    siswa.forEach(function (s) { var n = digit(s.nisn); if (n) perNisn[n] = s; var nm = namaNorm(s.name); if (nm) (perNama[nm] = perNama[nm] || []).push(s); });
    var hasil = [], tanpaCocok = [], lewatNama = [];
    baris.forEach(function (b) {
      var s = b.nisn ? perNisn[b.nisn] : null, via = 'nisn';
      if (!s) { var kand = perNama[namaNorm(b.nama)]; if (kand && kand.length === 1) { s = kand[0]; via = 'nama'; } }
      if (!s || dipakai[s.key]) { tanpaCocok.push(b); return; }
      dipakai[s.key] = true;
      if (via === 'nama') lewatNama.push({ baris: b, siswa: s });
      hasil.push({ baris: b, siswa: s });
    });
    var tidakAdaDiTemplate = siswa.filter(function (s) { return !dipakai[s.key]; });
    return { hasil: hasil, tanpaCocok: tanpaCocok, lewatNama: lewatNama, tidakAdaDiTemplate: tidakAdaDiTemplate };
  }


  // ---------- Topik Materi dari ATP (perangkat_tp_v4: items [{k,e,t,m,sem,jp}] berurutan) ----------
  function topikItem(x) { return String((x && (x.m || x.t)) || '').replace(/\s+/g, ' ').trim().slice(0, 120); }
  function gabungTopik(arr) {   // paling banyak dua topik (pertama dan terakhir) supaya kalimat rapor tetap ringkas
    var a = (arr || []).filter(Boolean); if (!a.length) return '';
    var akhir = a[a.length - 1];
    if (a.length > 1 && !/^[A-Z0-9]{2,}(\s|$)/.test(akhir)) akhir = akhir.charAt(0).toLowerCase() + akhir.slice(1);   // huruf kecil setelah "dan" (kecuali singkatan)
    var j = a.length > 1 ? a[0] + ' dan ' + akhir : a[0];
    return j.length > 120 ? j.slice(0, 120).replace(/\s+\S*$/, '') : j;
  }
  // items: daftar TP dari ATP; semKode: 'ganjil' | 'genap'. Hasil: { h1, h2, h3, mid } (teks Materi; '' bila tak ada)
  function materiDariAtp(items, semKode) {
    var daftar = (Array.isArray(items) ? items : Object.keys(items || {}).map(function (k) { return items[k]; }))
      .filter(function (x) { return x && x.t && (x.sem === 'genap' ? 'genap' : 'ganjil') === semKode; }).map(topikItem).filter(Boolean);
    var n = daftar.length, out = { h1: '', h2: '', h3: '', mid: '' };
    if (!n) return out;
    ['h1', 'h2', 'h3'].forEach(function (kode, k) {
      var bagian = n >= 3 ? daftar.slice(Math.round(k * n / 3), Math.round((k + 1) * n / 3)) : (daftar[k] ? [daftar[k]] : []);
      out[kode] = gabungTopik(bagian);
    });
    out.mid = gabungTopik(daftar.slice(0, Math.ceil(n / 2)));   // MID: materi paruh pertama semester
    return out;
  }

  function tulisAngka(XLSX, ws, r, c, n) { ws[XLSX.utils.encode_cell({ r: r, c: c })] = { t: 'n', v: n }; }

  // Isi template Sumatif. lm: [{ materi, nilaiPerSiswa:{siswaKey:angka|null} }]; hasil: { buffer, laporan }
  function isiSumatif(XLSX, buffer, lm, siswa) {
    var wb = XLSX.read(buffer, { type: 'array' });
    var lap = { lm: [], peringatan: [] };
    for (var i = 0; i < lm.length; i++) {
      var no = i + 1;
      var nm = lembarLm(wb, no); var ws = nm ? wb.Sheets[nm] : null;
      if (!ws) throw new Error('Template tidak punya lembar untuk LM ' + no + '. Unduh template terbaru dari RDM.');
      var lay = cariLayout(XLSX, ws);
      if (!lay) throw new Error('Lembar "' + nm + '" tidak dikenali (kolom Nisn dan Nilai tidak ditemukan). Pastikan berkas adalah template dari RDM.');
      var cm = cocokkan(barisSiswa(XLSX, ws, lay), siswa);
      var terisi = 0, kosong = 0;
      cm.hasil.forEach(function (h) {
        var n = bulat(lm[i].nilaiPerSiswa[h.siswa.key]);
        if (n === null) { kosong++; return; }
        tulisAngka(XLSX, ws, h.baris.r, lay.nilai, n); terisi++;
      });
      if (!teks(ws['B2'])) ws['B2'] = { t: 's', v: String(nm) };   // sel pilihan LM (daftar "SUM 1, SUM 2, …") = nama lembarnya sendiri
      if (lm[i].materi) ws['B3'] = { t: 's', v: String(lm[i].materi) };
      lap.lm.push({ no: no, lembar: nm, terisi: terisi, kosong: kosong, tanpaCocok: cm.tanpaCocok, lewatNama: cm.lewatNama, tidakAdaDiTemplate: cm.tidakAdaDiTemplate });
    }
    return { buffer: XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), laporan: lap };
  }

  // Isi template SAS (lembar "PAS"): nilaiPerSiswa = { siswaKey: angka|null }
  function isiSas(XLSX, buffer, nilaiPerSiswa, siswa) {
    var wb = XLSX.read(buffer, { type: 'array' });
    var nm = lembarSas(wb); var ws = nm ? wb.Sheets[nm] : null;
    if (!ws) throw new Error('Lembar "PAS" tidak ditemukan. Pastikan berkas adalah template SAS dari RDM.');
    var lay = cariLayout(XLSX, ws);
    if (!lay) throw new Error('Kolom Nisn dan Nilai tidak ditemukan di lembar "' + nm + '".');
    var cm = cocokkan(barisSiswa(XLSX, ws, lay), siswa), terisi = 0, kosong = 0;
    cm.hasil.forEach(function (h) {
      var n = bulat(nilaiPerSiswa[h.siswa.key]);
      if (n === null) { kosong++; return; }
      tulisAngka(XLSX, ws, h.baris.r, lay.nilai, n); terisi++;
    });
    return { buffer: XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), laporan: { lembar: nm, terisi: terisi, kosong: kosong, tanpaCocok: cm.tanpaCocok, lewatNama: cm.lewatNama, tidakAdaDiTemplate: cm.tidakAdaDiTemplate } };
  }

  ROOT.rdmEkspor = { angka: angka, bulat: bulat, cariLayout: cariLayout, barisSiswa: barisSiswa, lembarLm: lembarLm, lembarSas: lembarSas, cocokkan: cocokkan, isiSumatif: isiSumatif, isiSas: isiSas, materiDariAtp: materiDariAtp, KOMPONEN: KOMPONEN, MAKS_LM: MAKS_LM };

  if (typeof document === 'undefined') return;   // pengujian di Node: hanya fungsi murni

  // ---------- tampilan & pengambilan data ----------
  var panel = null;   // { c, lm:[{kode,label,materi,pakai,ada,terisi,rata}], siswa, nilai:{kode:{key:angka}}, pas:{key:angka} }

  function el(id) { return document.getElementById(id); }
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aman(s) { var t = String(s == null ? '' : s).replace(/\//g, '-').replace(/[.#$\[\]]/g, '_').trim(); return t || '_'; }
  function toastX(m, err, ms) { try { toast(m, !!err, ms); } catch (e) { alert(m); } }
  function konteks() {
    var kelas = el('gradesClassFilter') && el('gradesClassFilter').value;
    var mapel = el('gradeSubject') && el('gradeSubject').value;
    var sem = el('gradeSemester') && el('gradeSemester').value;
    if (!kelas || !mapel || !sem) return null;
    return { ta: currentTahunAjaran, kelas: kelas, mapel: mapel, sem: sem };
  }
  function bolehPakai(c) {
    try { return canEdit() && !isKepsek() && kelasDiizinkanNilai(c.kelas) && mapelDiizinkanNilai(c.kelas, c.mapel); } catch (e) { return false; }
  }
  function perluLib() {
    if (typeof XLSX !== 'undefined') return Promise.resolve();
    if (typeof ensureLib === 'function') return ensureLib('xlsx');
    return Promise.reject(new Error('Pustaka Excel belum termuat.'));
  }
  function muatNilai(c) {
    return new Promise(function (resolve) {
      var selesai = false;
      function baca() {
        if (selesai) return; selesai = true;
        var siswa = (typeof allSiswa !== 'undefined' ? allSiswa : []).filter(function (s) { return s.kelas === c.kelas; })
          .sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); })
          .map(function (s) { return { key: s.key, name: s.name || '', nisn: s.nisn || '' }; });
        var ada = {}; siswa.forEach(function (s) { ada[s.key] = true; });
        var mp = aman(c.mapel), sm = aman(c.sem), nilai = { h1: {}, h2: {}, h3: {}, mid: {} }, pas = {};
        (typeof allGrades !== 'undefined' ? allGrades : []).forEach(function (g) {
          if (!g || !g.data || !ada[g.siswaKey] || aman(g.subject) !== mp || aman(g.semester) !== sm) return;
          if (g.kelas && aman(g.kelas) !== aman(c.kelas)) return;
          try { if (typeof sesuaiTahunAjaranTermasukDataLama === 'function' && !sesuaiTahunAjaranTermasukDataLama(g)) return; } catch (e) {}
          KOMPONEN.forEach(function (k) { var v = angka(g.data[k[0]]); if (v !== null) nilai[k[0]][g.siswaKey] = v; });
          var p = angka(g.data.pas); if (p !== null) pas[g.siswaKey] = p;
        });
        resolve({ siswa: siswa, nilai: nilai, pas: pas });
      }
      // Ambil nilai terbaru TANPA merender ulang tabel. reloadDataset() merender ulang, sehingga panel ini ikut disembunyikan.
      try {
        if (typeof DATASET_LOADERS !== 'undefined' && navigator.onLine !== false) { DATASET_LOADERS.grades().then(baca, baca); setTimeout(baca, 8000); }
        else baca();
      } catch (e) { baca(); }
    });
  }
  // Materi awal per NH = judul kolom pertama di Catatan Nilai Harian (bila sudah diganti dari judul bawaan "Penilaian N")
  function judulAwal(c, kode) {
    if (kode === 'mid') return Promise.resolve('Penilaian Tengah Semester');
    var jalur = 'grades_harian/' + aman(c.ta) + '/' + aman(c.kelas) + '/' + aman(c.mapel) + '/' + aman(c.sem) + '/' + kode;
    return db.ref(jalur).once('value').then(function (sn) {
      var v = sn.val() || {}, kol = Array.isArray(v.kolom) ? v.kolom : Object.keys(v.kolom || {}).map(function (x) { return v.kolom[x]; });
      for (var i = 0; i < kol.length; i++) { var j = kol[i] && String(kol[i].judul || '').trim(); if (j && !/^penilaian\s*\d+$/i.test(j)) return j; }
      return '';
    }).catch(function () { return ''; });
  }


  // ATP milik guru yang sedang masuk (disusun di menu Perangkat Pembelajaran); null bila tidak ada
  function atpTopik(c) {
    try {
      var R = window.rpeUtil; if (!R || typeof R.slug !== 'function' || typeof db === 'undefined' || !db || !currentUser) return Promise.resolve(null);
      var id = [R.slug(c.ta), R.slug(currentUser.key || currentUser.name || ''), R.slug(c.mapel), R.slug(c.kelas)].join('_');
      return db.ref('perangkat_tp_v4/' + id).once('value').then(function (sn) {
        var v = sn.val(); if (!v || !v.items) return null;
        var m = materiDariAtp(v.items, /genap/i.test(String(c.sem)) ? 'genap' : 'ganjil');
        return (m.h1 || m.h2 || m.h3 || m.mid) ? m : null;
      }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  function rataKomponen(kode) {
    var v = Object.keys(panel.nilai[kode]).map(function (k) { return panel.nilai[kode][k]; });
    return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null;
  }
  function gambar() {
    var w = el('rdmPanel'); if (!w || !panel) return;
    var baris = panel.lm.map(function (l, i) {
      return '<tr><td><input type="checkbox" data-pakai="' + l.kode + '"' + (l.pakai ? ' checked' : '') + (l.ada ? '' : ' disabled') + '></td>' +
        '<td><b>' + l.label + '</b><div class="text-muted" style="font-size:11px;">' + (l.ada ? l.terisi + ' / ' + panel.siswa.length + ' siswa, rata-rata ' + String(rataKomponen(l.kode)).replace('.', ',') : 'belum ada nilai') + '</div></td>' +
        '<td style="min-width:220px;"><input class="field" data-materi="' + l.kode + '" maxlength="300" value="' + esc(l.materi) + '" placeholder="Topik materi, mis. Gerak lokomotor"' + (l.ada ? '' : ' disabled') + '>' + (l.sumber ? '<div class="text-muted" style="font-size:11px;">Isi awal dari ' + l.sumber + '</div>' : '') + '</td></tr>';
    }).join('');
    w.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><b>📤 Ekspor ke RDM — ' + esc(panel.c.kelas) + ' · ' + esc(panel.c.mapel) + ' · ' + esc(panel.c.sem) + '</b><button type="button" class="btn btn-soft" id="rdmTutup">Tutup</button></div>' +
      '<p class="text-muted" style="font-size:12px;margin:8px 0;">Langkah: (1) di RDM buka halaman Nilai Sumatif / SAS kelas ini, klik <b>Upload &gt; Template</b> dan simpan berkasnya; (2) unggah template itu di bawah; (3) unduh berkas hasilnya, lalu upload ke RDM. Pakai template <b>kosong</b>. Di RDM menu Bobot harus <b>Sumatif 7 : SAS 3</b>.</p>' +
      '<div class="nh-scroll" style="max-height:none;"><table class="nh-tbl"><thead><tr><th style="width:36px;"></th><th>Komponen → LM</th><th>Materi (topik; tampil setelah “dalam” di rapor)</th></tr></thead><tbody>' + baris + '</tbody></table></div>' +
      '<p class="text-muted" style="font-size:11px;margin:6px 0;">Komponen yang dicentang menjadi LM 1, 2, 3, … berurutan. KKTP (nilai batas) diatur di RDM, tidak lewat berkas.</p>' +
      '<div class="nh-bar"><label class="btn btn-success" style="cursor:pointer;margin:0;">📂 Template Sumatif dari RDM<input type="file" id="rdmFileSum" accept=".xlsx" style="display:none;"></label>' +
      '<label class="btn btn-success" style="cursor:pointer;margin:0;">📂 Template SAS dari RDM<input type="file" id="rdmFileSas" accept=".xlsx" style="display:none;"></label></div>' +
      '<div id="rdmHasil" style="font-size:13px;margin-top:8px;"></div>';
  }

  function peringatanSiswa() {
    var tanpa = panel.siswa.filter(function (s) { return !digit(s.nisn); });
    return tanpa.length ? '<p style="color:#b45309;">⚠ ' + tanpa.length + ' siswa belum punya NISN (dicocokkan lewat nama bila persis sama): ' + tanpa.map(function (s) { return esc(s.name); }).join(', ') + '.</p>' : '';
  }
  function ringkasLaporan(lap, judul) {
    var h = '<p style="color:#059669;font-weight:600;">✅ ' + esc(judul) + '</p>';
    var daftar = Array.isArray(lap) ? lap : [lap];
    daftar.forEach(function (x) {
      h += '<div style="margin:4px 0;">' + (x.no ? 'LM ' + x.no + ' (lembar ' + esc(x.lembar) + ')' : 'Lembar ' + esc(x.lembar)) + ': ' + x.terisi + ' nilai terisi, ' + x.kosong + ' dibiarkan kosong.';
      if (x.lewatNama && x.lewatNama.length) h += '<br><span style="color:#b45309;">Dicocokkan lewat nama (tanpa NISN): ' + x.lewatNama.map(function (y) { return esc(y.siswa.name); }).join(', ') + '.</span>';
      if (x.tanpaCocok && x.tanpaCocok.length) h += '<br><span style="color:#b91c1c;">Ada di template tetapi tidak ditemukan di SI MAMBA (dilewati): ' + x.tanpaCocok.map(function (y) { return esc(y.nama || y.nisn); }).join(', ') + '.</span>';
      if (x.tidakAdaDiTemplate && x.tidakAdaDiTemplate.length) h += '<br><span style="color:#b91c1c;">Ada di SI MAMBA tetapi tidak ada di template: ' + x.tidakAdaDiTemplate.map(function (y) { return esc(y.name); }).join(', ') + '.</span>';
      h += '</div>';
    });
    return h;
  }
  function unduh(buffer, nama) {
    var blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function bacaFile(f) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('Gagal membaca berkas.')); }; r.readAsArrayBuffer(f); });
  }
  function lmTerpilih() {
    return panel.lm.filter(function (l) { return l.pakai && l.ada; }).map(function (l) { return { materi: l.materi.trim(), nilaiPerSiswa: panel.nilai[l.kode] }; });
  }
  function proses(jenis, file) {
    var out = el('rdmHasil'); if (!file) return;
    out.innerHTML = '<p class="text-muted">⏳ Memproses…</p>';
    Promise.all([perluLib(), bacaFile(file)]).then(function (r) {
      var buf = r[1], nama, hasil, judul;
      var c = panel.c, dasar = bersihFile(c.kelas + ' - ' + c.mapel);
      if (jenis === 'sum') {
        var lm = lmTerpilih();
        if (!lm.length) throw new Error('Centang minimal satu komponen yang punya nilai.');
        if (lm.length > MAKS_LM) throw new Error('Maksimal ' + MAKS_LM + ' LM.');
        hasil = isiSumatif(XLSX, buf, lm, panel.siswa); nama = 'Nilai Sumatif - ' + dasar + '.xlsx'; judul = 'Berkas Sumatif siap diunggah ke RDM (' + nama + ').';
        out.innerHTML = peringatanSiswa() + ringkasLaporan(hasil.laporan.lm, judul);
      } else {
        if (!Object.keys(panel.pas).length) throw new Error('Belum ada nilai PAS untuk kelas ini.');
        hasil = isiSas(XLSX, buf, panel.pas, panel.siswa); nama = 'Nilai SAS - ' + dasar + '.xlsx'; judul = 'Berkas SAS siap diunggah ke RDM (' + nama + ').';
        out.innerHTML = peringatanSiswa() + ringkasLaporan(hasil.laporan, judul);
      }
      unduh(hasil.buffer, nama);
      try { if (typeof addLog === 'function') addLog('ekspor_rdm', jenis + ' ' + c.kelas + ' - ' + c.mapel); } catch (e) {}
    }).catch(function (e) { out.innerHTML = '<p style="color:#b91c1c;">❌ ' + esc(e.message || e) + '</p>'; });
  }

  function buka() {
    var c = konteks(); if (!c || !bolehPakai(c)) return toastX('Pilih kelas, mapel, dan semester dulu.', true);
    var cont = el('gradesContainer'), w = el('rdmPanel');
    if (!w) { w = document.createElement('div'); w.id = 'rdmPanel'; w.className = 'nh-wrap'; cont.insertAdjacentElement('afterend', w); }
    w.style.display = ''; w.innerHTML = '<p class="text-muted">⏳ Memuat nilai…</p>';
    muatNilai(c).then(function (d) {
      return Promise.all([atpTopik(c), Promise.all(KOMPONEN.map(function (k) { return judulAwal(c, k[0]); }))]).then(function (r) {
        var atp = r[0] || {}, judul = r[1];
        panel = { c: c, siswa: d.siswa, nilai: d.nilai, pas: d.pas, lm: KOMPONEN.map(function (k, i) {
          var n = Object.keys(d.nilai[k[0]]).length, dariAtp = atp[k[0]] || '';
          return { kode: k[0], label: k[1], materi: dariAtp || judul[i] || '', sumber: dariAtp ? 'ATP' : (judul[i] ? 'catatan nilai harian' : ''), ada: n > 0, terisi: n, pakai: n > 0 };
        }) };
        gambar();
      });
    }).catch(function (e) { w.innerHTML = '<p style="color:#b91c1c;">Gagal memuat: ' + esc(e.message || e) + '</p>'; });
  }

  function pasangTombol() {
    var cont = el('gradesContainer'); if (!cont) return;
    if (cont.querySelector('#rdmBtn')) return;
    var lama = el('rdmPanel'); if (lama) { lama.style.display = 'none'; lama.innerHTML = ''; }
    if (!cont.querySelector('.grade-input') || !cont.querySelector('#btnSaveGrades')) return;
    var c = konteks(); if (!c || !bolehPakai(c)) return;
    var b = document.createElement('button');
    b.id = 'rdmBtn'; b.type = 'button'; b.className = 'btn btn-soft'; b.style.cssText = 'margin-top:12px;margin-left:8px;'; b.textContent = '📤 Ekspor ke RDM';
    b.addEventListener('click', buka);
    cont.appendChild(b);
  }
  function mulai() {
    var cont = el('gradesContainer'); if (!cont) return;
    new MutationObserver(function () { pasangTombol(); }).observe(cont, { childList: true });
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !panel || !t.closest || !t.closest('#rdmPanel')) return;
      if (t.dataset && t.dataset.pakai) { panel.lm.forEach(function (l) { if (l.kode === t.dataset.pakai) l.pakai = t.checked; }); }
      else if (t.id === 'rdmFileSum') { proses('sum', t.files && t.files[0]); t.value = ''; }
      else if (t.id === 'rdmFileSas') { proses('sas', t.files && t.files[0]); t.value = ''; }
    });
    document.addEventListener('input', function (e) {
      var t = e.target; if (!t || !panel || !t.dataset || !t.dataset.materi || !t.closest || !t.closest('#rdmPanel')) return;
      panel.lm.forEach(function (l) { if (l.kode === t.dataset.materi) l.materi = t.value; });
    });
    document.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'rdmTutup') { var w = el('rdmPanel'); if (w) { w.style.display = 'none'; w.innerHTML = ''; } panel = null; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
