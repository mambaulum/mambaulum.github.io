/* SI MAMBA - impor "Nilai Sumatif" Excel RDM banyak file sekaligus (lembar 1/2/3 -> NH1/NH2/NH3). */
(function () {
  const rapi = v => String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nomor = v => rapi(v).replace(/^0+/, '');
  function baca(wb) {
    return wb.SheetNames.map(nama => {
      const r = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: '' });
      const kepala = r.findIndex(b => b.some(c => rapi(c) === 'NISN') && b.some(c => rapi(c) === 'NILAI'));
      if (kepala < 0) return null;
      const kol = n => r[kepala].findIndex(c => rapi(c) === n);
      const iNis = kol('NIS'), iNisn = kol('NISN'), iNama = kol('NAMA'), iNilai = kol('NILAI');
      return {
        ke: parseInt(r[1] && r[1][1], 10) || parseInt(nama, 10),
        kelasMapel: String((r[1] && r[1][4]) || '').replace(/Array$/, ''),
        baris: r.slice(kepala + 1).filter(b => b[iNama]).map(b => ({ nis: b[iNis], nisn: b[iNisn], nama: String(b[iNama]), nilai: b[iNilai] }))
      };
    }).filter(Boolean);
  }
  window.bacaExcelRdm = baca;
  const ROMAWI = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
  let mapelSemua = [];
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function tebakKelas(teks, daftar) {
    const t = String(teks).split('/')[0].trim().toUpperCase(), angka = ROMAWI[t.split(/[.\s-]/)[0]] || parseInt(t, 10);
    const cocok = daftar.filter(k => parseInt(String(k).replace(/\D+/, ''), 10) === angka);
    return cocok.length === 1 ? cocok[0] : '';
  }
  function tebakMapel(teks, daftar) {
    const asli = String(teks).split('/').slice(1).join('/'), n = rapi(asli);
    const inisial = rapi(asli.split(/\s+/).map(k => k[0] || '').join(''));
    return daftar.find(m => rapi(m) === n) || daftar.find(m => inisial.length > 2 && rapi(m) === inisial) || '';
  }
  window.tebakRdm = { kelas: tebakKelas, mapel: tebakMapel };
  const opsi = (daftar, pilih) => '<option value="">-- pilih --</option>' + daftar.map(v => '<option' + (v === pilih ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
  function tampilkan(berkas, panel) {
    const kelas = Array.from(new Set(allSiswa.map(s => s.kelas).filter(Boolean))).sort();
    const semester = document.getElementById('gradeSemester').value;
    panel.innerHTML = '<b>Periksa tujuan tiap file (Semester ' + esc(semester) + ', ' + esc(currentTahunAjaran) + ')</b><div style="overflow-x:auto;"><table><thead><tr><th>File</th><th>Kelas</th><th>Mapel</th><th>Isi</th></tr></thead><tbody>' +
      berkas.map(b => '<tr><td>' + esc(b.nama) + '</td><td><select class="field r-kelas">' + opsi(kelas, tebakKelas(b.lembar[0].kelasMapel, kelas)) + '</select></td><td><select class="field r-mapel">' + opsi(mapelSemua, tebakMapel(b.lembar[0].kelasMapel, mapelSemua)) + '</select></td><td>' + b.lembar.map(l => 'NH' + l.ke).join(', ') + '</td></tr>').join('') +
      '</tbody></table></div><label style="display:block;margin:8px 0;"><input type="checkbox" class="r-timpa"> Timpa nilai lama yang berbeda (kalau tidak dicentang, hanya kotak kosong yang diisi)</label>' +
      '<button type="button" class="btn btn-success r-simpan">💾 Simpan semua</button> <button type="button" class="btn btn-soft r-batal">Batal</button><div class="r-hasil" style="margin-top:8px;white-space:pre-line;"></div>';
    panel.querySelector('.r-batal').onclick = () => { panel.innerHTML = ''; };
    const tombol = panel.querySelector('.r-simpan');
    tombol.onclick = () => {
      const k = panel.querySelectorAll('.r-kelas'), m = panel.querySelectorAll('.r-mapel');
      const tujuan = berkas.map((b, i) => ({ b: b, kelas: k[i].value, mapel: m[i].value })).filter(t => t.kelas && t.mapel);
      if (!tujuan.length) return toast('Pilih kelas dan mapel tujuan dulu.', true);
      if (!isReallyOnline()) return toast('Impor perlu koneksi internet.', true);
      const lewat = berkas.length - tujuan.length;
      if (!confirm('Simpan nilai dari ' + tujuan.length + ' file?' + (lewat ? '\n' + lewat + ' file tanpa tujuan dilewati.' : ''))) return;
      tombol.disabled = true; tombol.textContent = '⏳ Menyimpan...';
      simpan(tujuan, semester, panel.querySelector('.r-timpa').checked)
        .then(pesan => { panel.querySelector('.r-hasil').textContent = pesan; tombol.textContent = 'Selesai'; })
        .catch(e => { tombol.disabled = false; tombol.textContent = '💾 Simpan semua'; panel.querySelector('.r-hasil').textContent = '❌ Gagal, tidak ada yang tersimpan: ' + (e && e.message ? e.message : e); });
    };
  }
  async function simpan(tujuan, semester, timpa) {
    const rapor = await raporTerkunciSet(true);
    const server = (await db.ref('grades').once('value')).val() || {};   // versi terbaru, mencegah data ganda
    const ubah = {}, koreksi = [], catatan = [];
    let isi = 0, beda = 0, final = 0;
    tujuan.forEach(t => {
      if (!kelasDiizinkanNilai(t.kelas) || !mapelDiizinkanNilai(t.kelas, t.mapel)) return catatan.push('⛔ ' + t.b.nama + ': tidak ada akses (sesuai Jadwal).');
      const siswa = allSiswa.filter(s => s.kelas === t.kelas), hilang = new Set();
      t.b.lembar.forEach(l => l.baris.forEach(b => {
        let s = siswa.find(x => nomor(b.nisn) && nomor(x.nisn) === nomor(b.nisn)) || siswa.find(x => nomor(b.nis) && nomor(x.nis) === nomor(b.nis));
        if (!s) { const c = siswa.filter(x => rapi(x.name) === rapi(b.nama)); if (c.length === 1) s = c[0]; }
        if (!s) return hilang.add(b.nama);
        const n = Number(String(b.nilai).replace(',', '.'));
        if (String(b.nilai).trim() === '' || !(n >= 0 && n <= 100)) return;
        if (rapor.has(raporKunciKey(s.key, currentTahunAjaran, semester))) return final++;
        const id = s.key + '|' + t.mapel;
        if (!ubah[id]) {
          const key = Object.keys(server).find(g => server[g].siswaKey === s.key && server[g].subject === t.mapel && server[g].semester === semester && (server[g].tahunAjaran || currentTahunAjaran) === currentTahunAjaran);
          ubah[id] = { s: s, mapel: t.mapel, key: key, data: Object.assign({ h1: '', h2: '', h3: '', mid: '', pas: '' }, key ? server[key].data : {}), berubah: false };
        }
        const u = ubah[id], f = 'h' + l.ke, lama = String(u.data[f] == null ? '' : u.data[f]).trim();
        if (lama !== '') {
          if (Number(lama) === n) return;
          if (!timpa || !bolehBukaKunciNilai(s.kelas, t.mapel)) return beda++;
          koreksi.push(t.mapel + ' ' + semester + ' | ' + s.name + ' ' + f.toUpperCase() + ': ' + lama + ' → ' + n);
        }
        u.data[f] = String(n); u.berubah = true; isi++;
      }));
      if (hilang.size) catatan.push('⚠️ ' + t.b.nama + ': tidak ditemukan di ' + t.kelas + ': ' + Array.from(hilang).join(', '));
    });
    const tulis = {}, waktu = new Date().toISOString();
    Object.values(ubah).filter(u => u.berubah).forEach(u => {
      if (u.key) {
        const p = 'grades/' + u.key + '/';
        tulis[p + 'data'] = u.data; tulis[p + 'guru'] = currentUser.name; tulis[p + 'updatedAt'] = waktu; tulis[p + 'version'] = (server[u.key].version || 0) + 1;
      } else {
        tulis['grades/' + db.ref('grades').push().key] = { siswaKey: u.s.key, siswaName: u.s.name, kelas: u.s.kelas, subject: u.mapel, semester: semester, guru: currentUser.name, guruKey: currentUser.key, data: u.data, tahunAjaran: currentTahunAjaran, updatedAt: waktu, version: 1 };
      }
    });
    if (Object.keys(tulis).length) {
      const siap = isAdmin() ? window.kredAdminSiap : window.kredGuruSiap;
      if (typeof siap === 'function') await siap();
      await db.ref().update(tulis);
      addLog('simpan_nilai', 'Impor RDM ' + semester + ': ' + isi + ' nilai dari ' + tujuan.length + ' file');
      koreksi.forEach(c => addLog('koreksi_nilai', c));
      reloadDataset('grades');
    }
    return ['✅ ' + isi + ' nilai disimpan.', beda ? beda + ' nilai lama berbeda tidak diubah.' : '', final ? final + ' nilai dilewati (raport sudah final).' : ''].concat(catatan).filter(Boolean).join('\n');
  }
  function pilih(ev, panel) {
    const files = Array.from(ev.target.files); ev.target.value = '';
    if (!files.length) return;
    if (!canEdit() || isKepsek()) return toast('Tidak bisa menyimpan nilai!', true);
    ensureLib('xlsx').then(() => Promise.all(files.map(f => f.arrayBuffer().then(buf => ({ nama: f.name, lembar: baca(XLSX.read(buf, { type: 'array' })).filter(l => l.ke >= 1 && l.ke <= 3) })))))
      .then(semua => {
        const sah = semua.filter(b => b.lembar.length);
        if (sah.length < semua.length) toast((semua.length - sah.length) + ' file bukan Nilai Sumatif RDM, dilewati.', true, 5000);
        if (sah.length) tampilkan(sah, panel);
      })
      .catch(e => toast('Gagal membaca file: ' + (e && e.message ? e.message : e), true, 6000));
  }
  function pasang() {
    const wadah = document.getElementById('gradesContainer'), sel = document.getElementById('gradeSubject');
    if (!wadah || !sel) return;
    mapelSemua = Array.from(sel.options).map(o => o.value).filter(Boolean);   // daftar lengkap, sebelum disaring per guru
    const blok = document.createElement('div');
    blok.style.marginBottom = '10px';
    blok.innerHTML = '<label class="btn btn-soft" style="cursor:pointer;">📥 Impor Excel RDM (bisa banyak file)<input type="file" accept=".xlsx,.xls" multiple hidden></label><div style="margin-top:8px;"></div>';
    wadah.before(blok);
    blok.querySelector('input').onchange = ev => pilih(ev, blok.lastChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
