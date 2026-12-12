/* SI MAMBA - Rekap Absensi Semester per kelas (Sakit/Izin/Alpha) untuk input rapor. Halaman sendiri, tab sejajar Rekap Nilai (Wali Kelas, Admin, Kepsek). */
(function () {
  let hasil = null;
  const esc = v => (typeof escapeHtml === 'function' ? escapeHtml(String(v)) : String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  function rentang(semester) {
    const awal = parseInt(currentTahunAjaran, 10);
    return semester === 'Ganjil' ? [awal + '-07-01', awal + '-12-31'] : [(awal + 1) + '-01-01', (awal + 1) + '-06-30'];
  }
  function hitung(kelas, semester) {
    const [dari, sampai] = rentang(semester);
    const data = (allAttendance || []).filter(a => a && a.kelas === kelas && a.tanggal >= dari && a.tanggal <= sampai && a.data &&
      sesuaiTahunAjaranTermasukDataLama(a) && (typeof absensiDihitung !== 'function' || absensiDihitung(a)));
    const hari = new Set(data.map(a => a.tanggal)).size;
    const baris = (allSiswa || []).filter(s => s.kelas === kelas).sort((a, b) => String(a.name).localeCompare(String(b.name))).map(s => {
      const r = { nama: s.name, nisn: s.nisn || s.nis || '', H: 0, S: 0, I: 0, A: 0 };
      data.forEach(a => { const st = a.data[s.key]; if (r[st] !== undefined) r[st]++; });
      r.total = r.H + r.S + r.I + r.A; r.persen = r.total ? Math.round(r.H * 100 / r.total) : 0;
      return r;
    });
    return { kelas: kelas, semester: semester, hari: hari, baris: baris };
  }
  function gambar() {
    const kartu = document.getElementById('rekapAbsensiKelasCard');
    if (!kartu) return;
    const kelas = kartu.querySelector('.ra-kelas').value, sem = kartu.querySelector('.ra-sem').value, tabel = kartu.querySelector('.ra-tabel');
    if (!kelas) { tabel.innerHTML = ''; return; }
    hasil = hitung(kelas, sem);
    tabel.innerHTML = '<p class="text-muted" style="font-size:12px;">Hari absensi terisi: <b>' + hasil.hari + '</b> (hari Libur/Non-KBM tidak dihitung). Alpha = "A" di absensi.</p>' +
      '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13px;text-align:center;"><thead><tr style="background:#f3f4f6;"><th>No</th><th style="text-align:left;">Nama</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Alpha</th><th>% Hadir</th></tr></thead><tbody>' +
      hasil.baris.map((r, i) => '<tr style="border-top:1px solid #e5e7eb;"><td>' + (i + 1) + '</td><td style="text-align:left;">' + esc(r.nama) + '</td><td>' + r.H + '</td><td>' + r.S + '</td><td>' + r.I + '</td><td>' + r.A + '</td><td>' + r.persen + '%</td></tr>').join('') +
      '</tbody></table></div>';
  }
  function muatLalu() {
    const kartu = document.getElementById('rekapAbsensiKelasCard');
    if (!kartu || !currentUser) return;
    const kelas = (typeof siswaScopeKelas === 'function' ? siswaScopeKelas() : []).slice().sort(), pilih = kartu.querySelector('.ra-kelas'), lama = pilih.value;
    pilih.innerHTML = kelas.map(k => '<option>' + esc(k) + '</option>').join('');
    if (lama && kelas.indexOf(lama) > -1) pilih.value = lama;
    const sem = kartu.querySelector('.ra-sem');
    if (!sem.dataset.set) { sem.value = new Date().getMonth() >= 6 ? 'Ganjil' : 'Genap'; sem.dataset.set = 1; }
    Promise.all([DATASET_LOADERS.attendance(), DATASET_LOADERS.siswa(), (typeof ensureLazyDatasets === 'function' ? new Promise(r => ensureLazyDatasets(['kalenderAkademik'], r)) : null)])
      .catch(() => {}).then(gambar);
  }
  function unduhExcel() {
    if (!hasil || !hasil.baris.length) return toast('Belum ada data untuk diunduh.', true);
    ensureLib('xlsx').then(() => {
      const rows = [['No', 'NISN/NIS', 'Nama', 'Hadir', 'Sakit', 'Izin', 'Alpha', '% Hadir']].concat(hasil.baris.map((r, i) => [i + 1, r.nisn, r.nama, r.H, r.S, r.I, r.A, r.persen]));
      const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 32 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 9 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Absensi');
      XLSX.writeFile(wb, 'Rekap Absensi ' + hasil.kelas + ' ' + hasil.semester + ' ' + String(currentTahunAjaran).replace('/', '-') + '.xlsx');
    }).catch(e => toast('Gagal membuat Excel: ' + (e && e.message ? e.message : e), true));
  }
  function salin() {
    if (!hasil || !hasil.baris.length) return toast('Belum ada data.', true);
    const teks = hasil.baris.map(r => [r.nama, r.S, r.I, r.A].join('\t')).join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(teks) : Promise.reject()).then(() => toast('Tersalin: Nama, Sakit, Izin, Alpha (tempel ke Excel).'), () => toast('Salin otomatis tidak didukung browser ini.', true));
  }
  function pasang() {
    const halaman = document.getElementById('page-rekap-absensi');
    if (!halaman || document.getElementById('rekapAbsensiKelasCard')) return;
    const kartu = document.createElement('div');
    kartu.id = 'rekapAbsensiKelasCard'; kartu.className = 'card';
    kartu.innerHTML = '<h3>Rekap Absensi Semester (untuk Rapor)</h3><div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px;align-items:end;">' +
      '<div style="flex:1;min-width:140px;"><label class="label">Kelas</label><select class="field ra-kelas"></select></div>' +
      '<div style="flex:1;min-width:140px;"><label class="label">Semester</label><select class="field ra-sem"><option>Ganjil</option><option>Genap</option></select></div>' +
      '<button type="button" class="btn btn-soft ra-excel">📊 Unduh Excel</button><button type="button" class="btn btn-soft ra-salin">📋 Salin Sakit/Izin/Alpha</button></div><div class="ra-tabel"></div>';
    halaman.appendChild(kartu);
    kartu.querySelector('.ra-kelas').onchange = kartu.querySelector('.ra-sem').onchange = muatLalu;
    kartu.querySelector('.ra-excel').onclick = unduhExcel;
    kartu.querySelector('.ra-salin').onclick = salin;
    new MutationObserver(() => { if (!halaman.classList.contains('hidden')) muatLalu(); }).observe(halaman, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
