// ============================================================
// EKSPOR KE RDM -- js/ekspor-rdm.js   (v8.686)
// Dimuat SESUDAH js/app.js dan js/nilai-harian.js. Tidak menulis apa pun ke Firebase (hanya membaca),
// jadi Rules Firebase TIDAK berubah.
//
// Alur: di halaman Nilai (kelas + mapel + semester terpilih), tombol "Ekspor ke RDM" membuka panel.
//   1. Pilih komponen yang dikirim sebagai Lingkup Materi (LM): NH1, NH2, NH3, MID (urutan LM 1, 2, 3, 4).
//      Isi Materi tiap LM boleh diedit (topik/ringkasan TP; di rapor RDM tampil sebagai "Menunjukkan penguasaan yang ... dalam [Materi]").
//   2. Unggah TEMPLATE Nilai Sumatif yang diunduh dari RDM (dialog Upload > Template) -> unduh berkas terisi.
//   3. Unggah TEMPLATE SAS dari RDM -> nilai PAS diisi -> unduh berkas terisi.
// Siswa dicocokkan lewat NISN (cadangan: nama persis, ditandai). Nilai dibulatkan ke bilangan bulat (syarat RDM).
// Sel yang diisi: pilihan LM (B2, bila kosong), Materi (B3), dan kolom Nilai. ID Siswa tidak disentuh. KKTP (B5) diisi dari kolom KKTP di panel.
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
  // v8.692: kunci pembanding NIS (angka tanpa nol di depan; bila bukan angka, teks apa adanya). Dipakai Cek Kesiapan dan peringatan panel Ekspor.
  function kunciNis(s) { var m = String(s && s.nis != null ? s.nis : '').trim(); return m ? (digit(m) || m.toLowerCase()) : ''; }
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
      var nis = lay.nis !== undefined ? digit(teks(ws[XLSX.utils.encode_cell({ r: r, c: lay.nis })])) : '';
      out.push({ r: r, nisn: nisn, nis: nis, nama: nama });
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
  // Urutan pencocokan: NISN, lalu NIS (RDM memuat NIS pendek, mis. 240001, yang biasanya akhiran NIS panjang di SI MAMBA), lalu nama persis.
  // NIS dan nama hanya dipakai bila kandidatnya tunggal, supaya tidak salah menempelkan nilai ke siswa lain.
  function cocokkan(baris, siswa) {
    var perNisn = {}, perNama = {}, dipakai = {};
    siswa.forEach(function (s) { var n = digit(s.nisn); if (n) perNisn[n] = s; var nm = namaNorm(s.name); if (nm) (perNama[nm] = perNama[nm] || []).push(s); });
    var cocokNis = function (nt, ns) { return nt.length >= 5 && ns.length >= 5 && (nt === ns || ns.slice(-nt.length) === nt || nt.slice(-ns.length) === ns); };
    var hasil = [], tanpaCocok = [], lewatNama = [];
    baris.forEach(function (b) {
      var s = b.nisn ? perNisn[b.nisn] : null, via = 'nisn';
      if (!s && b.nis) {
        var kn = siswa.filter(function (x) { return !dipakai[x.key] && !digit(x.nisn) && cocokNis(b.nis, digit(x.nis)); });
        if (kn.length === 1) { s = kn[0]; via = 'NIS'; }
      }
      if (!s) { var kand = perNama[namaNorm(b.nama)]; if (kand && kand.length === 1) { s = kand[0]; via = 'nama'; } }
      if (!s || dipakai[s.key]) { tanpaCocok.push(b); return; }
      dipakai[s.key] = true;
      if (via !== 'nisn') lewatNama.push({ baris: b, siswa: s, via: via });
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

  // Label template, mis. "III.1/Sejarah Kebudayaan Islam": sel di kanan tulisan "Kelas/Mapel:" (baris atas lembar)
  function labelTemplate(XLSX, ws) {
    if (!ws || !ws['!ref']) return '';
    var rg = XLSX.utils.decode_range(ws['!ref']), batas = Math.min(rg.e.r, 6);
    for (var r = rg.s.r; r <= batas; r++) for (var c = rg.s.c; c <= rg.e.c; c++) {
      if (/kelas\s*\/\s*mapel/i.test(teks(ws[XLSX.utils.encode_cell({ r: r, c: c })]))) {
        for (var k = c + 1; k <= rg.e.c; k++) { var t = teks(ws[XLSX.utils.encode_cell({ r: r, c: k })]); if (t) return t; }
      }
    }
    return '';
  }
  // Template yang bukan milik kelas/mapel terpilih: tak ada satu pun siswa cocok, atau kurang dari separuh baris template.
  function templateTidakCocok(l) { return !l || l.cocok === 0 || l.cocok * 2 < l.totalBaris; }

  // Tulis nilai langsung ke XML template asli, supaya format, kolom tersembunyi, dan bagian lain tidak ditulis ulang.
  function nomorKolom(ref) { return ref.replace(/\d+/g, '').split('').reduce(function (n, h) { return n * 26 + h.charCodeAt(0) - 64; }, 0); }
  function isiSel(xml, ref, nilai) {
    var lama = xml.match(new RegExp('<c r="' + ref + '"(?=[ />])[^>]*?(?:/>|>[\\s\\S]*?</c>)'));
    var gaya = lama && lama[0].match(/^<c[^>]*? s="(\d+)"/);
    var awal = '<c r="' + ref + '"' + (gaya ? ' s="' + gaya[1] + '"' : '');
    var sel = typeof nilai === 'number' ? awal + '><v>' + nilai + '</v></c>'
      : awal + ' t="inlineStr"><is><t>' + String(nilai).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</t></is></c>';
    if (lama) return xml.replace(lama[0], function () { return sel; });
    var no = ref.replace(/\D/g, ''), baris = xml.match(new RegExp('<row r="' + no + '"(?=[ />])[^>]*?(?:/>|>[\\s\\S]*?</row>)'));
    if (!baris) throw new Error('Baris ' + no + ' tidak ada di template.');
    var isi = baris[0].replace(/\/>$/, '></row>'), sesudah = null, re = /<c r="([A-Z]+\d+)"/g, m;
    while ((m = re.exec(isi))) { if (nomorKolom(m[1]) > nomorKolom(ref)) { sesudah = m.index; break; } }
    if (sesudah === null) sesudah = isi.lastIndexOf('</row>');
    var baru = isi.slice(0, sesudah) + sel + isi.slice(sesudah);
    return xml.replace(baris[0], function () { return baru; });
  }
  function tulisAsli(XLSX, buffer, ubah) {
    var zip = XLSX.CFB.read(new Uint8Array(buffer), { type: 'array' });
    var ambil = function (jalur) { var f = XLSX.CFB.find(zip, '/' + jalur); if (!f) throw new Error('Bagian ' + jalur + ' tidak ada di template.'); return f; };
    var baca = function (f) { return new TextDecoder().decode(new Uint8Array(f.content)); };
    var wbXml = baca(ambil('xl/workbook.xml')), rels = baca(ambil('xl/_rels/workbook.xml.rels'));
    var atr = function (tag, n) { var m = tag.match(new RegExp('\\s' + n + '="([^"]*)"')); return m ? m[1] : ''; };
    var ganti = {};
    Object.keys(ubah).forEach(function (nama) {
      var sh = (wbXml.match(/<sheet\s[^>]*>/g) || []).filter(function (t) { return atr(t, 'name') === nama; })[0];
      var rel = sh && (rels.match(/<Relationship\s[^>]*>/g) || []).filter(function (t) { return atr(t, 'Id') === atr(sh, 'r:id'); })[0];
      if (!rel) throw new Error('Lembar ' + nama + ' tidak ditemukan.');
      var target = atr(rel, 'Target'), f = ambil(target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target), xml = baca(f);
      Object.keys(ubah[nama]).forEach(function (ref) { xml = isiSel(xml, ref, ubah[nama][ref]); });
      ganti[target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target] = new TextEncoder().encode(xml);
    });
    return susunZip(new Uint8Array(buffer), ganti);
  }
  // Salin zip asli apa adanya (urutan entri tetap, [Content_Types].xml pertama agar dikenali sebagai Excel oleh server);
  // hanya entri yang diganti yang ditulis baru (tanpa kompresi).
  function crc32(d) {
    var c = -1;
    for (var i = 0; i < d.length; i++) { c ^= d[i]; for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
    return (c ^ -1) >>> 0;
  }
  function susunZip(asal, ganti) {
    var v = new DataView(asal.buffer, asal.byteOffset, asal.byteLength), akhir = asal.length - 22;
    while (akhir >= 0 && v.getUint32(akhir, true) !== 0x06054b50) akhir--;
    if (akhir < 0) throw new Error('Berkas template rusak.');
    var jumlah = v.getUint16(akhir + 10, true), p = v.getUint32(akhir + 16, true), isi = [], pusat = [], posisi = 0;
    for (var i = 0; i < jumlah; i++) {
      var pn = v.getUint16(p + 28, true), panjang = 46 + pn + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      var kepala = asal.slice(p, p + panjang), h = new DataView(kepala.buffer), nama = new TextDecoder().decode(kepala.subarray(46, 46 + pn));
      var lokal = v.getUint32(p + 42, true), mulai = lokal + 30 + v.getUint16(lokal + 26, true) + v.getUint16(lokal + 28, true);
      var data = asal.subarray(mulai, mulai + v.getUint32(p + 20, true));
      if (ganti[nama]) {
        data = ganti[nama];
        h.setUint16(10, 0, true); h.setUint32(16, crc32(data), true); h.setUint32(20, data.length, true); h.setUint32(24, data.length, true);
      }
      h.setUint16(8, h.getUint16(8, true) & ~8, true);
      var lh = new Uint8Array(30 + pn), l = new DataView(lh.buffer);
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, h.getUint16(6, true), true);
      lh.set(kepala.subarray(8, 28), 6); l.setUint16(26, pn, true); lh.set(kepala.subarray(46, 46 + pn), 30);
      h.setUint32(42, posisi, true);
      isi.push(lh, data); pusat.push(kepala); posisi += lh.length + data.length; p += panjang;
    }
    var ukuran = pusat.reduce(function (n, x) { return n + x.length; }, 0), tutup = new Uint8Array(22), t = new DataView(tutup.buffer);
    t.setUint32(0, 0x06054b50, true); t.setUint16(8, jumlah, true); t.setUint16(10, jumlah, true); t.setUint32(12, ukuran, true); t.setUint32(16, posisi, true);
    var semua = isi.concat(pusat, [tutup]), hasil = new Uint8Array(posisi + ukuran + 22), o = 0;
    semua.forEach(function (x) { hasil.set(x, o); o += x.length; });
    return hasil;
  }
  function tulisAngka(XLSX, ubah, r, c, n) { ubah[XLSX.utils.encode_cell({ r: r, c: c })] = n; }

  // Isi template Sumatif. lm: [{ materi, nilaiPerSiswa:{siswaKey:angka|null} }]; hasil: { buffer, laporan }
  function isiSumatif(XLSX, buffer, lm, siswa, kktp) {
    var wb = XLSX.read(buffer, { type: 'array' });
    var lap = { lm: [], peringatan: [] }, ubah = {};
    for (var i = 0; i < lm.length; i++) {
      var no = i + 1;
      var nm = lembarLm(wb, no); var ws = nm ? wb.Sheets[nm] : null;
      if (!ws) throw new Error('Template tidak punya lembar untuk LM ' + no + '. Unduh template terbaru dari RDM.');
      var lay = cariLayout(XLSX, ws);
      if (!lay) throw new Error('Lembar "' + nm + '" tidak dikenali (kolom Nisn dan Nilai tidak ditemukan). Pastikan berkas adalah template dari RDM.');
      var cm = cocokkan(barisSiswa(XLSX, ws, lay), siswa);
      var terisi = 0, kosong = 0, u = ubah[nm] = {};
      cm.hasil.forEach(function (h) {
        var n = bulat(lm[i].nilaiPerSiswa[h.siswa.key]);
        if (n === null) { kosong++; return; }
        tulisAngka(XLSX, u, h.baris.r, lay.nilai, n); terisi++;
      });
      if (!teks(ws['B2'])) u.B2 = 'NH ' + String(nm).replace(/\D+/g, '');   // sel Nama = "NH 1", "NH 2", …
      if (kktp > 0 && kktp <= 100) { u.C5 = Number(kktp); u.B5 = Number(kktp); }   // C5 = sel KKTP yang terlihat & tidak terkunci di template; B5 (tersembunyi) ikut diisi seperti di berkas Export   // KKTP (nilai batas ketercapaian); kosong membuat RDM menolak berkas
      if (lm[i].materi) u.B3 = String(lm[i].materi);
      lap.lm.push({ no: no, lembar: nm, label: labelTemplate(XLSX, ws), cocok: cm.hasil.length, totalBaris: cm.hasil.length + cm.tanpaCocok.length, terisi: terisi, kosong: kosong, tanpaCocok: cm.tanpaCocok, lewatNama: cm.lewatNama, tidakAdaDiTemplate: cm.tidakAdaDiTemplate });
    }
    return { buffer: tulisAsli(XLSX, buffer, ubah), laporan: lap };
  }

  // Isi template SAS (lembar "PAS"): nilaiPerSiswa = { siswaKey: angka|null }
  function isiSas(XLSX, buffer, nilaiPerSiswa, siswa) {
    var wb = XLSX.read(buffer, { type: 'array' });
    var nm = lembarSas(wb); var ws = nm ? wb.Sheets[nm] : null;
    if (!ws) throw new Error('Lembar "PAS" tidak ditemukan. Pastikan berkas adalah template SAS dari RDM.');
    var lay = cariLayout(XLSX, ws);
    if (!lay) throw new Error('Kolom Nisn dan Nilai tidak ditemukan di lembar "' + nm + '".');
    var cm = cocokkan(barisSiswa(XLSX, ws, lay), siswa), terisi = 0, kosong = 0, u = {}, ubah = {};
    ubah[nm] = u;
    cm.hasil.forEach(function (h) {
      var n = bulat(nilaiPerSiswa[h.siswa.key]);
      if (n === null) { kosong++; return; }
      tulisAngka(XLSX, u, h.baris.r, lay.nilai, n); terisi++;
    });
    return { buffer: tulisAsli(XLSX, buffer, ubah), laporan: { lembar: nm, label: labelTemplate(XLSX, ws), cocok: cm.hasil.length, totalBaris: cm.hasil.length + cm.tanpaCocok.length, terisi: terisi, kosong: kosong, tanpaCocok: cm.tanpaCocok, lewatNama: cm.lewatNama, tidakAdaDiTemplate: cm.tidakAdaDiTemplate } };
  }

  ROOT.rdmEkspor = { angka: angka, bulat: bulat, cariLayout: cariLayout, barisSiswa: barisSiswa, lembarLm: lembarLm, lembarSas: lembarSas, cocokkan: cocokkan, isiSumatif: isiSumatif, isiSas: isiSas, templateTidakCocok: templateTidakCocok, labelTemplate: labelTemplate, materiDariAtp: materiDariAtp, KOMPONEN: KOMPONEN, MAKS_LM: MAKS_LM };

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
          .map(function (s) { return { key: s.key, name: s.name || '', nisn: s.nisn || '', nis: s.nis || '' }; });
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

  // v8.685: simpanan di perangkat ini (Materi yang diketik + tanda sudah diekspor). Tidak menulis ke Firebase.
  function baca(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function tulis(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function kunci(c) { return [c.ta, c.kelas, c.mapel, c.sem].join('|'); }
  // Topik dari Format Raport: "A ; B ; C" -> NH1, NH2, NH3; tanpa titik koma dipakai untuk semua komponen.
  function topikRapor(c) {
    try {
      var t = String((MADRASAH.capaianTopik || {})[v4RaporTopikKey(c.kelas, c.sem, c.mapel)] || '').trim(); if (!t) return {};
      if (t.indexOf(';') < 0) return { h1: t, h2: t, h3: t, mid: t };
      var a = t.split(';').map(function (x) { return x.trim(); });
      return { h1: a[0] || '', h2: a[1] || '', h3: a[2] || '', mid: a.filter(Boolean).join(', ') };
    } catch (e) { return {}; }
  }
  function status() {
    var c = konteks(); if (!c) return;
    var w = el('rdmPanel');
    if (!w) { w = document.createElement('div'); w.id = 'rdmPanel'; w.className = 'nh-wrap'; el('gradesContainer').insertAdjacentElement('afterend', w); }
    panel = null; w.style.display = '';
    var norm = typeof normMapel === 'function' ? normMapel : namaNorm, sudah = baca('rdm_ekspor'), kelas = {};
    (allSiswa || []).forEach(function (s) { if (s.kelas && kelasDiizinkanNilai(s.kelas)) (kelas[s.kelas] = kelas[s.kelas] || []).push(s); });
    var h = '';
    Object.keys(kelas).sort().forEach(function (k) {
      var ada = {}, mapel = {}; kelas[k].forEach(function (s) { ada[s.key] = true; });
      (allGrades || []).forEach(function (x) {
        if (!x || !x.data || !ada[x.siswaKey] || x.semester !== c.sem || !x.subject) return;
        try { if (!sesuaiTahunAjaranTermasukDataLama(x)) return; } catch (e) {}
        var m = mapel[norm(x.subject)] = mapel[norm(x.subject)] || { nama: x.subject, siswa: {} };
        var d = x.data;
        if ([d.h1, d.h2, d.h3].some(function (v) { return angka(v) !== null; }) && angka(d.mid) !== null && angka(d.pas) !== null) m.siswa[x.siswaKey] = true;
      });
      (typeof allJadwal !== 'undefined' && allJadwal || []).forEach(function (j) { if (j && j.kelas === k && j.mapel && !mapel[norm(j.mapel)]) mapel[norm(j.mapel)] = { nama: j.mapel, siswa: {} }; });
      var baris = Object.keys(mapel).map(function (n) { return mapel[n]; }).filter(function (m) { return mapelDiizinkanNilai(k, m.nama); })
        .sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); })
        .map(function (m) {
          var n = Object.keys(m.siswa).length, total = kelas[k].length, e = {};
          Object.keys(sudah).forEach(function (kk) { var p = kk.split('|'); if (p[0] === c.ta && p[1] === k && p[3] === c.sem && norm(p[2]) === norm(m.nama)) e = sudah[kk]; });
          return '<div style="padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2);"><b>' + esc(m.nama) + '</b><br><small>' + (n >= total ? '✅ Nilai lengkap' : '⏳ Lengkap ' + n + ' dari ' + total + ' siswa') +
            ' · Sumatif: ' + (e.sum ? 'diekspor ' + esc(e.sum) : 'belum') + ' · SAS: ' + (e.sas ? 'diekspor ' + esc(e.sas) : 'belum') + '</small></div>';
        }).join('');
      if (baris) h += '<h4 style="margin:12px 0 2px;">' + esc(k) + '</h4>' + baris;
    });
    w.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;"><b>📋 Status RDM · ' + esc(c.sem) + '</b><button type="button" class="btn btn-soft" id="rdmTutup">Tutup</button></div>' +
      '<p class="text-muted" style="font-size:12px;">Tanda “diekspor” hanya tercatat di perangkat dan browser ini, dan belum berarti sudah diupload ke RDM.</p>' + (h || '<p>Belum ada data.</p>');
  }

  // v8.689 (+NIS kosong/ganda v8.691): CEK KESIAPAN DATA UNTUK RDM (seluruh kelas yang boleh dilihat): NISN dan NIS siswa, kelengkapan nilai, dan topik Format Raport.
  function kesiapan() {
    var c = konteks(); if (!c) return;
    var w = el('rdmPanel');
    if (!w) { w = document.createElement('div'); w.id = 'rdmPanel'; w.className = 'nh-wrap'; el('gradesContainer').insertAdjacentElement('afterend', w); }
    panel = null; w.style.display = '';
    var norm = typeof normMapel === 'function' ? normMapel : namaNorm, semua = (typeof allSiswa !== 'undefined' && allSiswa) || [], kelas = {}, perNisn = {}, perNis = {};
    semua.forEach(function (s) { var n = String(s.nisn == null ? '' : s.nisn).replace(/\D/g, ''); if (n) (perNisn[n] = perNisn[n] || []).push(s); });
    // v8.691: NIS dibandingkan antarsiswa se-madrasah (angka tanpa nol di depan; bila bukan angka, teks apa adanya)
    semua.forEach(function (s) { var k = kunciNis(s); if (k) (perNis[k] = perNis[k] || []).push(s); });
    semua.forEach(function (s) { if (s.kelas && kelasDiizinkanNilai(s.kelas)) (kelas[s.kelas] = kelas[s.kelas] || []).push(s); });
    var topik = (typeof MADRASAH !== 'undefined' && MADRASAH && MADRASAH.capaianTopik) || {};
    var daftarTopik = Object.keys(topik).filter(function (k) { return String(topik[k] || '').trim(); }).map(function (k) { return k.split('|'); });
    var ada = function (kl, nama) { return daftarTopik.some(function (p) { return p[0] === kl && p[1] === c.sem && norm(p[2]) === norm(nama); }); };
    var nama = function (a, maks) { return a.slice(0, maks || 6).map(esc).join(', ') + (a.length > (maks || 6) ? ', … (+' + (a.length - (maks || 6)) + ')' : ''); };
    var teks = ['Kesiapan data RDM · ' + c.sem + ' ' + c.ta], h = '', kelasBermasalah = 0, totalCatatan = 0;
    Object.keys(kelas).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); }).forEach(function (k) {
      var sis = kelas[k], dipetakan = {}, catatan = [], plain = [];
      sis.forEach(function (s) { dipetakan[s.key] = true; });
      var tanpa = [], salah = [], ganda = [], nisKosong = [], nisGanda = [];
      sis.forEach(function (s) {
        var mentah = String(s.nisn == null ? '' : s.nisn).trim(), n = mentah.replace(/\D/g, '');
        if (!n) tanpa.push(s.name || '(tanpa nama)');
        else {
          if (n.length !== 10) salah.push((s.name || '') + ' [' + mentah + ']');
          if (perNisn[n] && perNisn[n].length > 1) ganda.push((s.name || '') + ' [' + n + ']');
        }
        var kn = kunciNis(s);
        if (!kn) nisKosong.push(s.name || '(tanpa nama)');
        else if (perNis[kn] && perNis[kn].length > 1) nisGanda.push((s.name || '') + ' [' + String(s.nis).trim() + ']' + (perNis[kn].some(function (x) { return x !== s && x.kelas !== s.kelas; }) ? ' sama dengan kelas ' + perNis[kn].filter(function (x) { return x !== s && x.kelas !== s.kelas; }).map(function (x) { return x.kelas; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('/') : ''));
      });
      if (tanpa.length) { catatan.push('<span style="color:#b91c1c;">NISN kosong (' + tanpa.length + '): ' + nama(tanpa) + '</span>'); plain.push('NISN kosong: ' + tanpa.slice(0, 6).join(', ')); }
      if (salah.length) { catatan.push('<span style="color:#b45309;">NISN bukan 10 angka (' + salah.length + '): ' + nama(salah) + '</span>'); plain.push('NISN bukan 10 angka: ' + salah.slice(0, 6).join(', ')); }
      if (ganda.length) { catatan.push('<span style="color:#b91c1c;">NISN ganda (' + ganda.length + '): ' + nama(ganda) + '</span>'); plain.push('NISN ganda: ' + ganda.slice(0, 6).join(', ')); }
      if (nisKosong.length) { catatan.push('<span style="color:#b45309;">NIS kosong (' + nisKosong.length + '): ' + nama(nisKosong) + '</span>'); plain.push('NIS kosong: ' + nisKosong.slice(0, 6).join(', ')); }
      if (nisGanda.length) { catatan.push('<span style="color:#b91c1c;">NIS sama dengan siswa lain (' + nisGanda.length + '): ' + nama(nisGanda) + '</span>'); plain.push('NIS sama dengan siswa lain: ' + nisGanda.slice(0, 6).join(', ')); }
      var mapel = {};
      (typeof allGrades !== 'undefined' && allGrades || []).forEach(function (x) {
        if (!x || !x.data || !dipetakan[x.siswaKey] || x.semester !== c.sem || !x.subject) return;
        try { if (!sesuaiTahunAjaranTermasukDataLama(x)) return; } catch (e) {}
        var m = mapel[norm(x.subject)] = mapel[norm(x.subject)] || { nama: x.subject, lengkap: {} }, d = x.data;
        if ([d.h1, d.h2, d.h3].some(function (v) { return angka(v) !== null; }) && angka(d.mid) !== null && angka(d.pas) !== null) m.lengkap[x.siswaKey] = true;
      });
      (typeof allJadwal !== 'undefined' && allJadwal || []).forEach(function (j) { if (j && j.kelas === k && j.mapel && !mapel[norm(j.mapel)]) mapel[norm(j.mapel)] = { nama: j.mapel, lengkap: {} }; });
      var daftarMapel = Object.keys(mapel).map(function (n) { return mapel[n]; }).filter(function (m) { return mapelDiizinkanNilai(k, m.nama); })
        .sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
      var nilaiKurang = [], topikKosong = [];
      daftarMapel.forEach(function (m) {
        var belum = sis.filter(function (s) { return !m.lengkap[s.key]; });
        if (belum.length) nilaiKurang.push('<b>' + esc(m.nama) + '</b> (' + belum.length + '/' + sis.length + ' belum lengkap: ' + nama(belum.map(function (s) { return s.name || ''; }), 3) + ')');
        if (!ada(k, m.nama)) topikKosong.push(m.nama);
      });
      if (nilaiKurang.length) { catatan.push('<span style="color:#b45309;">Nilai belum lengkap: ' + nilaiKurang.join('; ') + '</span>'); plain.push('Nilai belum lengkap: ' + daftarMapel.filter(function (m) { return sis.some(function (s) { return !m.lengkap[s.key]; }); }).map(function (m) { return m.nama + ' (' + sis.filter(function (s) { return !m.lengkap[s.key]; }).length + ')'; }).join(', ')); }
      if (topikKosong.length) { catatan.push('<span style="color:#b45309;">Topik Format Raport kosong: ' + nama(topikKosong, 8) + '</span>'); plain.push('Topik Format Raport kosong: ' + topikKosong.join(', ')); }
      totalCatatan += catatan.length;
      if (catatan.length) kelasBermasalah++;
      h += '<details' + (catatan.length ? ' open' : '') + ' style="padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2);"><summary><b>' + esc(k) + '</b> · ' + sis.length + ' siswa · ' +
        (catatan.length ? '⚠️ ' + catatan.length + ' catatan' : '✅ siap') + '</summary>' + (catatan.length ? '<div style="font-size:13px;line-height:1.5;margin-top:4px;">' + catatan.map(function (x) { return '• ' + x; }).join('<br>') + '</div>' : '') + '</details>';
      teks.push(k + ': ' + (plain.length ? plain.join(' | ') : 'siap'));
    });
    window._rdmKesiapanTeks = teks.join('\n');
    w.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;"><b>🔎 Cek Kesiapan RDM · ' + esc(c.sem) + ' ' + esc(c.ta) + '</b><button type="button" class="btn btn-soft" id="rdmTutup">Tutup</button></div>' +
      '<p class="text-muted" style="font-size:12px;">Memeriksa NISN dan NIS siswa (kosong atau kembar), kelengkapan nilai (NH, MID, dan PAS), dan topik Format Raport untuk kelas yang boleh Anda lihat. Perbaiki dulu di SI MAMBA, lalu ekspor ke RDM.</p>' +
      '<p style="margin:6px 0;"><b>' + (kelasBermasalah ? '⚠️ ' + kelasBermasalah + ' dari ' + Object.keys(kelas).length + ' kelas masih punya catatan' : '✅ Semua kelas siap') + '</b> ' +
      '<button type="button" class="btn btn-soft" id="rdmSalin" style="margin-left:6px;">📋 Salin ringkasan</button></p>' + (h || '<p>Belum ada data kelas.</p>');
  }

  function rataKomponen(kode) {
    var v = Object.keys(panel.nilai[kode]).map(function (k) { return panel.nilai[kode][k]; });
    return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null;
  }
  function gambar() {
    var w = el('rdmPanel'); if (!w || !panel) return;
    var baris = panel.lm.map(function (l) {
      return '<div style="padding:8px 0;border-bottom:1px solid rgba(128,128,128,.2);"><label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" data-pakai="' + l.kode + '"' + (l.pakai ? ' checked' : '') + (l.ada ? '' : ' disabled') + '><b>' + l.label + '</b>' +
        '<small class="text-muted">' + (l.ada ? l.terisi + '/' + panel.siswa.length + ' siswa, rata-rata ' + String(rataKomponen(l.kode)).replace('.', ',') : 'belum ada nilai') + '</small></label>' +
        '<textarea class="field" rows="2" style="width:100%;margin-top:4px;" data-materi="' + l.kode + '" maxlength="300" placeholder="Ketik materi, diawali kata kerja"' + (l.ada ? '' : ' disabled') + '>' + esc(l.materi) + '</textarea>' +
        (l.sumber ? '<small class="text-muted">Isi awal dari ' + l.sumber + '</small>' : '') + '</div>';
    }).join('');
    w.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><b>📤 Ekspor ke RDM — ' + esc(panel.c.kelas) + ' · ' + esc(panel.c.mapel) + ' · ' + esc(panel.c.sem) + '</b><button type="button" class="btn btn-soft" id="rdmTutup">Tutup</button></div>' +
      '<p class="text-muted" style="font-size:12px;margin:8px 0;">Langkah: (1) di RDM buka halaman Nilai Sumatif / SAS kelas ini, klik <b>Upload &gt; Template</b> dan simpan berkasnya; (2) unggah template itu di bawah; (3) unduh berkas hasilnya, lalu upload ke RDM. Pakai template <b>kosong</b>. Di RDM menu Bobot harus <b>Sumatif 7 : SAS 3</b>.</p>' +
      baris +
      '<p class="text-muted" style="font-size:11px;margin:6px 0;">Komponen yang dicentang menjadi LM 1, 2, 3, … berurutan. </p>' +
      '<div style="margin:6px 0;"><label class="label">KKTP / Nilai Batas Ketercapaian (Sumatif)</label><input type="number" id="rdmKktp" class="field" min="1" max="100" style="max-width:140px;" value="' + (function () { try { return localStorage.getItem('rdmKktp') || 70; } catch (e) { return 70; } })() + '"></div>' +
      '<div class="nh-bar"><label class="btn btn-success" style="cursor:pointer;margin:0;">📂 Template Sumatif dari RDM<input type="file" id="rdmFileSum" accept=".xlsx" style="display:none;"></label>' +
      '<label class="btn btn-success" style="cursor:pointer;margin:0;">📂 Template SAS dari RDM<input type="file" id="rdmFileSas" accept=".xlsx" style="display:none;"></label></div>' +
      '<div id="rdmHasil" style="font-size:13px;margin-top:8px;"></div>';
  }

  function peringatanSiswa() {
    var tanpa = panel.siswa.filter(function (s) { return !digit(s.nisn); });
    var h = tanpa.length ? '<p style="color:#b45309;">⚠ ' + tanpa.length + ' siswa belum punya NISN (dicocokkan lewat NIS atau nama bila cocok tunggal): ' + tanpa.map(function (s) { return esc(s.name); }).join(', ') + '.</p>' : '';
    // v8.692: NIS kosong / sama dengan siswa lain (dibandingkan ke seluruh siswa madrasah), agar tidak ada kejutan saat dua raport dicetak
    var semua = (typeof allSiswa !== 'undefined' && allSiswa) || [], perNis = {};
    semua.forEach(function (x) { var k = kunciNis(x); if (k) (perNis[k] = perNis[k] || []).push(x); });
    var nisKosong = panel.siswa.filter(function (s) { return !kunciNis(s); });
    var nisGanda = panel.siswa.filter(function (s) { var k = kunciNis(s); return k && perNis[k] && perNis[k].length > 1; });
    if (nisKosong.length) h += '<p style="color:#b45309;">⚠ ' + nisKosong.length + ' siswa belum punya NIS: ' + nisKosong.map(function (s) { return esc(s.name); }).join(', ') + '.</p>';
    if (nisGanda.length) h += '<p style="color:#b91c1c;">⚠ ' + nisGanda.length + ' siswa punya NIS yang sama dengan siswa lain: ' + nisGanda.map(function (s) { return esc(s.name) + ' [' + esc(String(s.nis).trim()) + ']'; }).join(', ') + '.</p>';
    return h;
  }
  function ringkasLaporan(lap, judul) {
    var h = '<p style="color:#059669;font-weight:600;">✅ ' + esc(judul) + '</p>';
    var daftar = Array.isArray(lap) ? lap : [lap];
    daftar.forEach(function (x) {
      h += '<div style="margin:4px 0;">' + (x.no ? 'LM ' + x.no + ' (lembar ' + esc(x.lembar) + ')' : 'Lembar ' + esc(x.lembar)) + ': ' + x.terisi + ' nilai terisi, ' + x.kosong + ' dibiarkan kosong.';
      if (x.lewatNama && x.lewatNama.length) h += '<br><span style="color:#b45309;">Dicocokkan tanpa NISN, mohon dicek: ' + x.lewatNama.map(function (y) { return esc(y.siswa.name) + ' (lewat ' + esc(y.via || 'nama') + ')'; }).join(', ') + '.</span>';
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
  function pesanTemplateSalah(l, c, jenis) {
    return 'Template ' + jenis + ' ini tidak cocok dengan kelas yang dipilih, jadi tidak ada berkas yang diunduh. ' +
      'Template untuk: ' + (l.label || '(label tidak terbaca)') + '. Yang dipilih di SI MAMBA: ' + c.kelas + ' / ' + c.mapel + '. ' +
      'Hanya ' + l.cocok + ' dari ' + l.totalBaris + ' siswa di template ditemukan di kelas ini. ' +
      'Unduh template dari RDM untuk kelas dan mapel yang sama (pilih mapel dan kelasnya di menu kiri RDM, klik Upload lalu Template Excel).';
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
        var kk = parseFloat((document.getElementById('rdmKktp') || {}).value);
        if (!(kk > 0 && kk <= 100)) throw new Error('Isi KKTP (nilai batas ketercapaian) antara 1 dan 100.');
        try { localStorage.setItem('rdmKktp', String(kk)); } catch (e) {}
        hasil = isiSumatif(XLSX, buf, lm, panel.siswa, kk);
        if (templateTidakCocok(hasil.laporan.lm[0])) throw new Error(pesanTemplateSalah(hasil.laporan.lm[0], c, 'Sumatif'));
        nama = file.name;   // nama asli template RDM dipertahankan
        judul = 'Berkas Sumatif siap diunggah ke RDM (' + nama + ').';
        out.innerHTML = peringatanSiswa() + ringkasLaporan(hasil.laporan.lm, judul);
      } else {
        if (!Object.keys(panel.pas).length) throw new Error('Belum ada nilai PAS untuk kelas ini.');
        hasil = isiSas(XLSX, buf, panel.pas, panel.siswa);
        if (templateTidakCocok(hasil.laporan)) throw new Error(pesanTemplateSalah(hasil.laporan, c, 'SAS'));
        nama = file.name;   // nama asli template RDM dipertahankan
        judul = 'Berkas SAS siap diunggah ke RDM (' + nama + ').';
        out.innerHTML = peringatanSiswa() + ringkasLaporan(hasil.laporan, judul);
      }
      unduh(hasil.buffer, nama);
      var ek = baca('rdm_ekspor'), kk = kunci(c); ek[kk] = ek[kk] || {}; ek[kk][jenis] = new Date().toLocaleDateString('id-ID'); tulis('rdm_ekspor', ek);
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
        var atp = r[0] || {}, judul = r[1], simpan = baca('rdm_materi')[kunci(c)] || {}, rapor = topikRapor(c);
        panel = { c: c, siswa: d.siswa, nilai: d.nilai, pas: d.pas, lm: KOMPONEN.map(function (k, i) {
          var n = Object.keys(d.nilai[k[0]]).length, dariAtp = atp[k[0]] || '';
          var cat = k[0] === 'mid' ? '' : judul[i];
          var pilih = [[simpan[k[0]], 'ketikan tersimpan'], [rapor[k[0]], 'Format Raport'], [dariAtp, 'ATP'], [cat, 'catatan nilai harian']].filter(function (x) { return x[0]; })[0] || ['', ''];
          return { kode: k[0], label: k[1], materi: pilih[0], sumber: pilih[1], ada: n > 0, terisi: n, pakai: n > 0 };
        }) };
        gambar();
      });
    }).catch(function (e) { w.innerHTML = '<p style="color:#b91c1c;">Gagal memuat: ' + esc(e.message || e) + '</p>'; });
  }

  function pasangTombol() {
    var cont = el('gradesContainer'); if (!cont) return;
    if (cont.querySelector('#rdmBtn') || cont.querySelector('#rdmCek')) return;
    var lama = el('rdmPanel'); if (lama) { lama.style.display = 'none'; lama.innerHTML = ''; }
    if (!cont.querySelector('.grade-input') || !cont.querySelector('#btnSaveGrades')) return;
    var c = konteks(); if (!c) return;
    var s3 = document.createElement('button');   // Cek Kesiapan boleh dipakai juga oleh Kepala Madrasah (hanya membaca)
    s3.id = 'rdmCek'; s3.type = 'button'; s3.className = 'btn btn-soft'; s3.style.cssText = 'margin-top:12px;margin-left:8px;'; s3.textContent = '🔎 Cek Kesiapan';
    s3.addEventListener('click', kesiapan);
    if (!bolehPakai(c)) { try { if (isKepsek() || canEdit()) cont.appendChild(s3); } catch (e) {} return; }
    var b = document.createElement('button');
    b.id = 'rdmBtn'; b.type = 'button'; b.className = 'btn btn-soft'; b.style.cssText = 'margin-top:12px;margin-left:8px;'; b.textContent = '📤 Ekspor ke RDM';
    b.addEventListener('click', buka);
    cont.appendChild(b);
    var s2 = document.createElement('button');
    s2.type = 'button'; s2.className = 'btn btn-soft'; s2.style.cssText = b.style.cssText; s2.textContent = '📋 Status RDM';
    s2.addEventListener('click', status);
    cont.appendChild(s2);
    cont.appendChild(s3);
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
      var semua = baca('rdm_materi'), k = kunci(panel.c); semua[k] = semua[k] || {}; semua[k][t.dataset.materi] = t.value; tulis('rdm_materi', semua);
    });
    document.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'rdmSalin') {
        var t = window._rdmKesiapanTeks || '';
        try { navigator.clipboard.writeText(t).then(function () { toastX('✅ Ringkasan disalin.'); }, function () { throw 0; }); }
        catch (x) { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toastX('✅ Ringkasan disalin.'); } catch (y) { toastX('Gagal menyalin.', true); } ta.remove(); }
      }
      if (e.target && e.target.id === 'rdmTutup') { var w = el('rdmPanel'); if (w) { w.style.display = 'none'; w.innerHTML = ''; } panel = null; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
