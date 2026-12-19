/* SI MAMBA - impor LEGGER NILAI RDM (satu lembar per kelas, kolom = mapel, isi = NILAI AKHIR) -> data.akhirRdm (v8.753).
   Legger hanya memuat nilai akhir, bukan NH/MID/PAS. Nilai disimpan di grades/<id>/data/akhirRdm. statusRapor() (app.js) memakainya
   HANYA bila tidak ada komponen NH/MID/PAS yang terisi; begitu guru mengisi komponen, rumus biasa (70% sumatif + 30% PAS) yang berlaku.
   Dimuat SESUDAH js/impor-rdm.js. Memakai fungsi global app.js: allSiswa, currentTahunAjaran, toast, ensureLib, canEdit, isKepsek,
   kelasDiizinkanNilai, mapelDiizinkanNilai, bolehBukaKunciNilai, raporTerkunciSet, raporKunciKey, reloadDataset, addLog. */
(function () {
  'use strict';
  const rapi = v => String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nomor = v => rapi(v).replace(/^0+/, '');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Kode kolom legger -> nama mapel di aplikasi (isi dropdown "Mata Pelajaran" menu Nilai).
  const PETA = {
    QH: "Al-Qur'an Hadis", AA: 'Akidah Akhlak', FIK: 'Fikih', SKI: 'Sejarah Kebudayaan Islam', BA: 'Bahasa Arab',
    PP: 'Pendidikan Pancasila', BINDO: 'Bahasa Indonesia', MTK: 'Matematika', IPAS: 'Ilmu Pengetahuan Alam dan Sosial',
    PJOK: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', SBP: 'Seni dan Budaya', BING: 'Bahasa Inggris',
    KODING: 'Koding dan Kecerdasan Artifisial', TQ: 'Tahfidzul Quran', MULOK: 'Muatan Lokal'
  };
  const ABAIKAN = new Set(['NO', 'NIS', 'NISN', 'NAMA', 'JK', 'JUMLAH', 'RATA', 'RATARATA', 'RANGKING', 'PERINGKAT', 'RANK']);
  const NILAI_CURIGA = 50;   // nilai di bawah ini ditandai kuning di pratinjau (mis. 21 / 33 di contoh legger)

  // Baca satu lembar legger -> { kelasTeks, semester, tahun, kolom:[{idx,kode,mapel}], takDikenal:[], baris:[{nis,nisn,nama,nilai:{kode:angka}}] }
  function bacaLegger(wb) {
    const ws = wb.Sheets[wb.SheetNames[0]];
    const r = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    const h = r.findIndex(b => b.some(c => rapi(c) === 'NIS') && b.some(c => rapi(c) === 'NAMA'));
    if (h < 0) return null;
    const label = nama => {   // nilai di sebelah kanan sel berlabel (mis. "Kelas:" -> "I.1")
      for (let i = 0; i < h; i++) for (let j = 0; j < r[i].length; j++) {
        if (rapi(r[i][j]) === nama) { for (let k = j + 1; k < r[i].length; k++) if (String(r[i][k]).trim() !== '') return String(r[i][k]).trim(); }
      }
      return '';
    };
    const atas = r[h], sub = r[h + 1] || [];
    const kolom = [], takDikenal = [];
    const iNis = atas.findIndex(c => rapi(c) === 'NIS'), iNisn = atas.findIndex(c => rapi(c) === 'NISN'), iNama = atas.findIndex(c => rapi(c) === 'NAMA');
    atas.forEach((c, j) => {
      const kode = rapi(sub[j]) || rapi(c);
      if (!kode || ABAIKAN.has(kode)) return;
      if (PETA[kode]) kolom.push({ idx: j, kode: kode, mapel: PETA[kode] }); else takDikenal.push(String(sub[j] || c));
    });
    const baris = [];
    r.slice(h + 2).forEach(b => {
      if (!String(b[iNama] || '').trim()) return;
      const nilai = {};
      kolom.forEach(k => { const t = String(b[k.idx]).trim().replace(',', '.'); const n = t === '' ? NaN : Number(t); if (isFinite(n)) nilai[k.kode] = n; });
      baris.push({ nis: b[iNis], nisn: iNisn >= 0 ? b[iNisn] : '', nama: String(b[iNama]).trim(), nilai: nilai });
    });
    return { kelasTeks: label('KELAS'), semester: label('SEMESTER'), tahun: label('TAHUNAJARAN'), kolom: kolom, takDikenal: takDikenal, baris: baris };
  }
  window.bacaLeggerRdm = bacaLegger;

  const ROMAWI = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
  function tebakKelas(teks, daftar) {
    const t = String(teks).trim().toUpperCase(), a = ROMAWI[t.split(/[.\s-]/)[0]] || parseInt(t, 10);
    const c = daftar.filter(k => parseInt(String(k).replace(/\D+/, ''), 10) === a);
    return c.length === 1 ? c[0] : '';
  }
  function cocokSiswa(daftar, b) {
    let s = daftar.find(x => nomor(b.nisn) && nomor(x.nisn) === nomor(b.nisn)) || daftar.find(x => nomor(b.nis) && nomor(x.nis) === nomor(b.nis));
    if (!s) { const c = daftar.filter(x => rapi(x.name) === rapi(b.nama)); if (c.length === 1) s = c[0]; }
    return s || null;
  }
  const dataAda = d => ['h1', 'h2', 'h3', 'mid', 'pas'].some(f => d && d[f] != null && String(d[f]).trim() !== '');

  let terakhir = null;   // untuk tombol Urungkan (hanya selama halaman terbuka)

  function pratinjau(leg, namaFile, panel) {
    const daftarKelas = Array.from(new Set(allSiswa.map(s => s.kelas).filter(Boolean))).sort();
    const kelas = tebakKelas(leg.kelasTeks, daftarKelas);
    const semester = /^genap$/i.test(leg.semester) ? 'Genap' : (/^ganjil$/i.test(leg.semester) ? 'Ganjil' : (document.getElementById('gradeSemester') || {}).value || 'Ganjil');
    const bedaTA = leg.tahun && rapi(leg.tahun) !== rapi(currentTahunAjaran);
    panel.innerHTML = '<b>Pratinjau Legger RDM</b> <span class="text-muted" style="font-size:12px;">' + esc(namaFile) + '</span>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;"><label>Kelas tujuan <select class="field l-kelas"><option value="">-- pilih --</option>' + daftarKelas.map(k => '<option' + (k === kelas ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></label>' +
      '<label>Semester <select class="field l-sem"><option' + (semester === 'Ganjil' ? ' selected' : '') + '>Ganjil</option><option' + (semester === 'Genap' ? ' selected' : '') + '>Genap</option></select></label></div>' +
      (bedaTA ? '<p style="color:#b91c1c;font-size:13px;margin:4px 0;">⚠️ Tahun ajaran di file (' + esc(leg.tahun) + ') berbeda dengan tahun ajaran aktif (' + esc(currentTahunAjaran) + '). Nilai akan disimpan ke tahun ajaran aktif.</p>' : '') +
      (leg.takDikenal.length ? '<p style="color:#b45309;font-size:13px;margin:4px 0;">Kolom tidak dikenali, dilewati: ' + esc(leg.takDikenal.join(', ')) + '</p>' : '') +
      '<div class="l-tabel"></div>' +
      '<label style="display:block;margin:8px 0;"><input type="checkbox" class="l-timpa"> Timpa nilai impor lama yang berbeda (bila tidak dicentang, hanya yang kosong diisi)</label>' +
      '<label style="display:block;margin:8px 0;"><input type="checkbox" class="l-utama"> Utamakan nilai legger meski mapel itu sudah punya NH/MID/PAS <span class="text-muted" style="font-size:12px;">(NH/MID/PAS tetap tersimpan, tetapi raport memakai nilai legger. Hanya Admin / Wali Kelas kelas itu.)</span></label>' +
      '<button type="button" class="btn btn-success l-simpan">💾 Simpan nilai akhir</button> <button type="button" class="btn btn-soft l-batal">Batal</button><div class="l-hasil" style="margin-top:8px;white-space:pre-line;"></div>';
    const sel = panel.querySelector('.l-kelas'), tabel = panel.querySelector('.l-tabel');
    const gambar = () => {
      const k = sel.value, siswa = allSiswa.filter(s => s.kelas === k);
      let cocok = 0, hilang = 0, curiga = 0;
      const rows = leg.baris.map(b => {
        const s = k ? cocokSiswa(siswa, b) : null; if (s) cocok++; else hilang++;
        return '<tr><td>' + esc(b.nama) + '</td><td>' + (s ? '✓' : (k ? '✗ tidak ditemukan' : '-')) + '</td>' + leg.kolom.map(c => {
          const n = b.nilai[c.kode]; if (n === undefined) return '<td class="text-muted">-</td>';
          const aneh = n < NILAI_CURIGA; if (aneh) curiga++;
          return '<td' + (aneh ? ' style="background:#fef3c7;font-weight:700;" title="Nilai rendah, periksa di RDM"' : '') + '>' + n + '</td>';
        }).join('') + '</tr>';
      });
      tabel.innerHTML = '<p style="font-size:13px;margin:6px 0;">' + leg.baris.length + ' siswa di file' + (k ? ': <b>' + cocok + ' cocok</b>, <b style="color:' + (hilang ? '#b91c1c' : 'inherit') + ';">' + hilang + ' tidak ditemukan</b>' : '') +
        (curiga ? '. <span style="background:#fef3c7;padding:0 4px;">' + curiga + ' nilai di bawah ' + NILAI_CURIGA + ' (kuning) mohon dicek di RDM</span>' : '') + '.</p>' +
        '<div style="overflow-x:auto;"><table><thead><tr><th>Nama</th><th>Cocok</th>' + leg.kolom.map(c => '<th title="' + esc(c.mapel) + '">' + esc(c.kode) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
    };
    sel.onchange = gambar; gambar();
    panel.querySelector('.l-batal').onclick = () => { panel.innerHTML = ''; };
    const tombol = panel.querySelector('.l-simpan'), hasil = panel.querySelector('.l-hasil');
    tombol.onclick = () => {
      const k = sel.value, sem = panel.querySelector('.l-sem').value;
      if (!k) return toast('Pilih kelas tujuan dulu.', true);
      if (!isReallyOnline()) return toast('Impor perlu koneksi internet.', true);
      if (!confirm('Simpan nilai akhir legger ke ' + k + ' semester ' + sem + ' (' + currentTahunAjaran + ')?')) return;
      tombol.disabled = true; tombol.textContent = '⏳ Menyimpan...';
      simpan(leg, k, sem, panel.querySelector('.l-timpa').checked, panel.querySelector('.l-utama').checked)
        .then(p => { hasil.textContent = p.pesan; tombol.textContent = 'Selesai'; if (p.undo) { const u = document.createElement('button'); u.type = 'button'; u.className = 'btn btn-soft'; u.style.marginTop = '8px'; u.textContent = '↩️ Urungkan impor ini'; u.onclick = () => urungkan(u, hasil); hasil.after(u); } })
        .catch(e => { tombol.disabled = false; tombol.textContent = '💾 Simpan nilai akhir'; hasil.textContent = '❌ Gagal, tidak ada yang tersimpan: ' + (e && e.message ? e.message : e); });
    };
  }

  async function simpan(leg, kelas, semester, timpa, utama) {
    const rapor = await raporTerkunciSet(true);
    const server = (await db.ref('grades').once('value')).val() || {};
    const siswa = allSiswa.filter(s => s.kelas === kelas);
    const tulis = {}, sebelum = [], waktu = new Date().toISOString(), hilang = [], catatan = [];
    let isi = 0, lewatKomponen = 0, lewatBeda = 0, lewatFinal = 0, tanpaAkses = 0, tanpaHak = 0, diutamakan = 0;
    const catatLog = [];
    if (!kelasDiizinkanNilai(kelas)) throw new Error('Anda tidak punya akses menyimpan nilai kelas ' + kelas + '.');
    leg.baris.forEach(b => {
      const s = cocokSiswa(siswa, b);
      if (!s) { hilang.push(b.nama); return; }
      if (rapor.has(raporKunciKey(s.key, currentTahunAjaran, semester))) { if (Object.keys(b.nilai).length) lewatFinal++; return; }
      leg.kolom.forEach(c => {
        const n = b.nilai[c.kode]; if (n === undefined) return;
        if (n < 0 || n > 100) return;
        if (!mapelDiizinkanNilai(kelas, c.mapel)) { tanpaAkses++; return; }
        const gk = Object.keys(server).find(g => server[g].siswaKey === s.key && server[g].subject === c.mapel && server[g].semester === semester && (server[g].tahunAjaran || currentTahunAjaran) === currentTahunAjaran);
        if (gk) {
          const cur = server[gk], d = Object.assign({}, cur.data || {});
          const ada = dataAda(d), lama = d.akhirRdm, adaLama = lama != null && String(lama).trim() !== '';
          if (ada && !utama) { lewatKomponen++; return; }   // sudah ada NH/MID/PAS: komponen yang berlaku, legger tidak dipakai
          if (ada && !bolehBukaKunciNilai(kelas, c.mapel)) { tanpaHak++; return; }
          if (adaLama && Number(lama) === n && (!ada || d.rdmUtama === '1')) return;
          if (adaLama && Number(lama) !== n && (!timpa || !bolehBukaKunciNilai(kelas, c.mapel))) { lewatBeda++; return; }
          if (ada) {
            d.rdmUtama = '1'; diutamakan++;
            catatLog.push(c.mapel + ' ' + semester + ' | ' + s.name + ': komponen [' + ['h1', 'h2', 'h3', 'mid', 'pas'].filter(f => d[f] != null && String(d[f]).trim() !== '').map(f => f.toUpperCase() + '=' + d[f]).join(', ') + '] tidak dipakai, nilai akhir legger ' + n);
          }
          d.akhirRdm = String(n);
          const p = 'grades/' + gk + '/';
          tulis[p + 'data'] = d; tulis[p + 'guru'] = currentUser.name; tulis[p + 'updatedAt'] = waktu; tulis[p + 'version'] = (cur.version || 0) + 1;
          sebelum.push({ kunci: gk, data: cur.data || null, versi: (cur.version || 0) + 1 });
          server[gk] = Object.assign({}, cur, { data: d, version: (cur.version || 0) + 1 });   // jaga bila kolom yang sama muncul lagi
        } else {
          const baru = db.ref('grades').push().key;
          const rec = { siswaKey: s.key, siswaName: s.name, kelas: s.kelas, subject: c.mapel, semester: semester, guru: currentUser.name, guruKey: currentUser.key, data: { h1: '', h2: '', h3: '', mid: '', pas: '', akhirRdm: String(n) }, tahunAjaran: currentTahunAjaran, updatedAt: waktu, version: 1 };
          tulis['grades/' + baru] = rec; sebelum.push({ kunci: baru, data: null, baru: true });
          server[baru] = rec;
        }
        isi++;
      });
    });
    if (hilang.length) catatan.push('⚠️ Tidak ditemukan di ' + kelas + ' (dilewati): ' + hilang.join(', '));
    if (Object.keys(tulis).length) {
      const siap = isAdmin() ? window.kredAdminSiap : window.kredGuruSiap;
      if (typeof siap === 'function') await siap();
      await db.ref().update(tulis);
      addLog('simpan_nilai', 'Impor Legger RDM ' + kelas + ' ' + semester + ': ' + isi + ' nilai akhir' + (diutamakan ? ' (' + diutamakan + ' mengutamakan legger di atas NH/MID/PAS)' : ''));
      catatLog.forEach(c => addLog('koreksi_nilai', c));
      reloadDataset('grades');
    }
    terakhir = sebelum.length ? sebelum : null;
    return {
      undo: !!terakhir,
      pesan: ['✅ ' + isi + ' nilai akhir disimpan.', diutamakan ? diutamakan + ' nilai memakai legger di atas NH/MID/PAS (komponen tetap tersimpan).' : '', lewatKomponen ? lewatKomponen + ' dilewati karena sudah punya NH/MID/PAS (centang "Utamakan nilai legger" bila ingin memakai legger).' : '', tanpaHak ? tanpaHak + ' dilewati: mengutamakan legger hanya untuk Admin / Wali Kelas kelas itu.' : '', lewatBeda ? lewatBeda + ' nilai impor lama yang berbeda tidak diubah (centang Timpa bila perlu).' : '',
        lewatFinal ? lewatFinal + ' siswa dilewati (raport sudah final).' : '', tanpaAkses ? tanpaAkses + ' nilai dilewati (mapel di luar akses Anda sesuai Jadwal).' : ''].concat(catatan).filter(Boolean).join('\n')
    };
  }

  async function urungkan(tombol, hasil) {
    if (!terakhir || !confirm('Urungkan impor legger terakhir (' + terakhir.length + ' catatan nilai)?')) return;
    tombol.disabled = true;
    try {
      const up = {};
      for (const x of terakhir) {
        const p = 'grades/' + x.kunci;
        if (x.baru) { up[p] = null; continue; }
        const cur = (await db.ref(p).once('value')).val();
        if (!cur) continue;
        up[p + '/data'] = x.data; up[p + '/updatedAt'] = new Date().toISOString(); up[p + '/version'] = (cur.version || 0) + 1;
      }
      const siap = isAdmin() ? window.kredAdminSiap : window.kredGuruSiap;
      if (typeof siap === 'function') await siap();
      await db.ref().update(up);
      addLog('simpan_nilai', 'Urungkan impor Legger RDM (' + terakhir.length + ' catatan)');
      terakhir = null; reloadDataset('grades');
      hasil.textContent += '\n↩️ Impor diurungkan.'; tombol.remove();
    } catch (e) { tombol.disabled = false; toast('Gagal mengurungkan: ' + (e && e.message ? e.message : e), true, 6000); }
  }

  function pilih(ev, panel) {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    if (!canEdit() || isKepsek()) return toast('Tidak bisa menyimpan nilai!', true);
    ensureLib('xlsx').then(() => f.arrayBuffer()).then(buf => {
      const leg = bacaLegger(XLSX.read(buf, { type: 'array' }));
      if (!leg || !leg.kolom.length || !leg.baris.length) return toast('File ini bukan Legger Nilai RDM (kolom NIS/Nama/mapel tidak ditemukan).', true, 5000);
      pratinjau(leg, f.name, panel);
    }).catch(e => toast('Gagal membaca file: ' + (e && e.message ? e.message : e), true, 6000));
  }

  function pasang() {
    const wadah = document.getElementById('gradesContainer');
    if (!wadah) return;
    const blok = document.createElement('div');
    blok.style.marginBottom = '10px';
    blok.innerHTML = '<label class="btn btn-soft" style="cursor:pointer;">📥 Impor Legger RDM (nilai akhir per kelas)<input type="file" accept=".xlsx,.xls" hidden></label><div style="margin-top:8px;"></div>';
    wadah.before(blok);
    blok.querySelector('input').onchange = ev => pilih(ev, blok.lastChild);
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang(); }
})();
