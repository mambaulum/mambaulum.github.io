// ============================================================
// jadwal.js -- JADWAL PELAJARAN (dipecah dari app.js)
// ============================================================
// Isi: tampilan jadwal harian/mingguan/per mapel, tambah/edit/hapus jadwal, ekspor PDF jadwal.
// Dimuat SESUDAH js/app.js (index.html). Tidak ada kode yang jalan saat dimuat selain pembungkus
// pemuat PDF malas di bagian paling bawah berkas ini.
// TETAP di app.js: renderJadwalHariIni() (dashboard), getHariIni(), populateKoreksiAbsenGuruDropdown().
// ============================================================

    // ============================================================
    // JADWAL PELAJARAN
    // ============================================================
    // ===== OPSI "SEMUA KELAS" di filter kelas =====
    var JADWAL_SEMUA = '__semua';
    function jadwalAdaSemua() { return document.getElementById('jadwalKelasFilter') && document.getElementById('jadwalKelasFilter').value === JADWAL_SEMUA; }
    function jadwalPastikanOpsiSemua() {
      const sel = document.getElementById('jadwalKelasFilter'); if (!sel) return;
      if (!Array.prototype.some.call(sel.options, o => o.value === JADWAL_SEMUA)) {
        const o = document.createElement('option'); o.value = JADWAL_SEMUA; o.textContent = '📋 Semua Kelas';
        sel.insertBefore(o, sel.firstChild);
      }
    }
    function jadwalDaftarKelas() { return (typeof KELAS_LIST !== 'undefined' && KELAS_LIST.length) ? KELAS_LIST.slice() : [...new Set(allJadwal.map(j => j.kelas))].sort(COLLATOR_ID.compare); }
    // Nilai filter guru untuk satu baris jadwal. Baris lama tanpa guruKey dipetakan ke key guru
    // yang namanya sama (kalau cuma ada SATU guru bernama itu), supaya tidak muncul dobel di dropdown.
    function jadwalGuruVal(j) {
      if (j.guruKey) return j.guruKey;
      const m = (typeof allGuru !== 'undefined' ? allGuru : []).filter(g => g.key && samaNamaGuru(g.name, j.guru));
      return m.length === 1 ? m[0].key : (j.guru || '');
    }
    function populateJadwalGuruFilter() {
      const select = document.getElementById('jadwalGuruFilter');
      const pilihanSebelumnya = select.value;
      select.innerHTML = '<option value="">Semua Guru</option>';
      const seen = new Map(); // value (guruKey/nama) -> nama tampilan
      allJadwal.forEach(j => { if (!j.guru) return; const val = jadwalGuruVal(j); if (!seen.has(val)) seen.set(val, j.guru); });
      const entries = [...seen.entries()].sort((a, b) => COLLATOR_ID.compare(a[1], b[1]));
      // Kalau masih ada nama kembar (benar-benar 2 akun guru), beri penanda supaya bisa dibedakan.
      const hitung = {}; entries.forEach(([v, n]) => { hitung[n] = (hitung[n] || 0) + 1; });
      entries.forEach(([val, nama]) => {
        const label = hitung[nama] > 1 ? `${nama} (ID …${String(val).slice(-4)})` : nama;
        select.innerHTML += `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`;
      });
      if (pilihanSebelumnya && Array.prototype.some.call(select.options, o => o.value === pilihanSebelumnya)) select.value = pilihanSebelumnya;
      jadwalDefaultAkun();
    }
    // Tampilan lama (Harian / Mingguan / Per Mapel) sudah tidak dipakai: semua pemanggil (app.js memanggil setJadwalView('harian')
    // tiap halaman Jadwal dibuka) diarahkan ke tampilan Kalender. Fungsi render lama masih ada di berkas ini tetapi tidak terjangkau.
    var _jadwalPerluDefault = false;
    function setJadwalView(view) {
      jadwalView = 'kalender';
      _jadwalPerluDefault = true;   // default filter mengikuti akun diterapkan begitu data jadwal selesai dimuat (lihat populateJadwalGuruFilter)
      renderJadwal();
      // Libur/agenda diambil dari Kalender Akademik (dimuat malas) -> gambar ulang sesudah termuat.
      if (typeof ensureLazyDatasets === 'function') ensureLazyDatasets(['kalenderAkademik'], function () { renderJadwal(); });
    }
    if (typeof jadwalView !== 'undefined') jadwalView = 'kalender';
    // Default filter menurut akun: Admin & Kepala Madrasah = kelas pertama (tetap, agar ➕ bisa dipakai); Wali Kelas = kelas walinya;
    // guru biasa = "Jadwal Saya" (Semua Kelas + dirinya); guru tanpa jadwal = kelas pertamanya.
    function jadwalDefaultAkun() {
      if (!_jadwalPerluDefault) return;
      _jadwalPerluDefault = false;
      try {
        if (typeof currentUser === 'undefined' || !currentUser || isAdmin() || isKepsek()) return;
        const kelasSel = document.getElementById('jadwalKelasFilter'), guruSel = document.getElementById('jadwalGuruFilter');
        if (!kelasSel || !guruSel) return;
        jadwalPastikanOpsiSemua();
        const adaKelas = v => Array.prototype.some.call(kelasSel.options, o => o.value === v);
        if (currentUser.waliKelasOf && adaKelas(currentUser.waliKelasOf)) { kelasSel.value = currentUser.waliKelasOf; guruSel.value = ''; return; }
        const opsi = Array.prototype.slice.call(guruSel.options).filter(o => o.value);
        const saya = opsi.find(o => currentUser.key && o.value === currentUser.key) || opsi.find(o => typeof samaNamaGuru === 'function' && samaNamaGuru(o.textContent.replace(/ \(ID …[^)]*\)$/, ''), currentUser.name));
        if (saya) { kelasSel.value = JADWAL_SEMUA; guruSel.value = saya.value; return; }
        const k = (currentUser.kelas || []).find(adaKelas); if (k) kelasSel.value = k;
      } catch (e) { console.warn('[SI MAMBA] default jadwal per akun gagal:', e); }
    }
    // Warna penanda per mata pelajaran (pastel + teks gelap, jadi terbaca di mode terang & gelap).
    // Mapel yang sama SELALU berwarna sama di semua tampilan Jadwal.
    const JADWAL_WARNA_MAPEL = [
      ['#dbeafe','#1e3a8a'], ['#dcfce7','#14532d'], ['#fef3c7','#78350f'], ['#fce7f3','#831843'],
      ['#ede9fe','#4c1d95'], ['#ffedd5','#7c2d12'], ['#cffafe','#164e63'], ['#fee2e2','#7f1d1d'],
      ['#ecfccb','#365314'], ['#e0e7ff','#312e81']
    ];
    function warnaMapel(mapel) {
      const s = String(mapel || '');
      let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
      return JADWAL_WARNA_MAPEL[h % JADWAL_WARNA_MAPEL.length];
    }
    // Tampilan "Per Mapel": semua mata pelajaran satu kelas sekaligus (hari & jam-nya), tidak
    // terpengaruh filter Hari maupun filter Guru -- jadi tidak perlu ganti-ganti filter untuk membaca daftarnya.
    function renderJadwalPerMapel(daftar, kelas) {
      const container = document.getElementById('jadwalTableWrapper');
      document.getElementById('jadwalPagination').innerHTML = '';
      if (!daftar.length) { container.innerHTML = `<p class="text-muted" style="text-align:center;padding:20px;">Belum ada jadwal untuk kelas ${escapeHtml(kelas)}.</p>`; return; }
      const urutHari = ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
      const perMapel = new Map();
      daftar.forEach(j => {
        const m = j.mapel || '-';
        if (!perMapel.has(m)) perMapel.set(m, []);
        perMapel.get(m).push(j);
      });
      const baris = [...perMapel.entries()].sort((a, b) => COLLATOR_ID.compare(a[0], b[0]));
      let html = `<p class="text-muted" style="font-size:12px;margin-bottom:8px;">📚 Semua mata pelajaran kelas <strong>${escapeHtml(kelas)}</strong> (filter Hari &amp; Guru tidak berlaku di tampilan ini).</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead><tr style="background:#f3f4f6;"><th style="padding:10px 12px;text-align:left;">Mata Pelajaran</th><th style="padding:10px 12px;text-align:left;">Guru</th><th style="padding:10px 12px;text-align:left;">Hari &amp; Jam</th><th style="padding:10px 12px;text-align:center;">Jam/minggu</th></tr></thead><tbody>`;
      baris.forEach(([mapel, items]) => {
        const [bg, fg] = warnaMapel(mapel);
        const guruUnik = [...new Set(items.map(j => j.guru || '-'))];
        const perHari = urutHari.map(h => {
          const jam = items.filter(j => j.hari === h).map(j => j.jam).filter(Boolean).sort((a, b) => a - b);
          return jam.length ? `<span style="display:inline-block;margin:2px 6px 2px 0;white-space:nowrap;"><strong>${h}</strong> jam ${jam.join(', ')}</span>` : '';
        }).join('');
        html += `<tr style="border-top:1px solid #e5e7eb;">
          <td style="padding:8px 12px;"><span style="display:inline-block;padding:3px 10px;border-radius:8px;font-weight:600;background:${bg};color:${fg};">${escapeHtml(mapel)}</span></td>
          <td style="padding:8px 12px;">${guruUnik.map(g => escapeHtml(g)).join('<br>')}</td>
          <td style="padding:8px 12px;">${perHari || '-'}</td>
          <td style="padding:8px 12px;text-align:center;font-weight:600;">${items.length}</td></tr>`;
      });
      html += `</tbody></table>`;
      container.innerHTML = html;
    }
    function renderJadwal() {
      const kelas = document.getElementById('jadwalKelasFilter').value;
      const hari = document.getElementById('jadwalHariFilter').value;
      const filterGuru = document.getElementById('jadwalGuruFilter').value;
      const container = document.getElementById('jadwalTableWrapper');
      const isAdminUser = isAdmin();
      jadwalPastikanOpsiSemua();

      document.getElementById('btnTambahJadwal').style.display = isAdminUser ? 'inline-flex' : 'none';
      { const bs = document.getElementById('btnSalinJadwal'); if (bs) bs.style.display = isAdminUser ? 'inline-flex' : 'none'; }

      if (jadwalView === 'kalender') { renderJadwalKalender(kelas, filterGuru); return; }
      if (kelas === JADWAL_SEMUA) { renderJadwalSemuaKelas(hari, filterGuru); return; }
      let filtered = allJadwal.filter(j => j.kelas === kelas);
      if (jadwalView === 'permapel') { renderJadwalPerMapel(filtered, kelas); return; }
      if (filterGuru) {
        filtered = filtered.filter(j => jadwalGuruVal(j) === filterGuru);
      }

      if (jadwalView === 'mingguan') {
        // Label tampilan pakai NAMA guru (dari teks opsi terpilih), sedangkan filterGuru sendiri
        // (guruKey) tetap dipakai untuk pencocokan data -- supaya tidak menampilkan guruKey mentah
        // ("-Nabc123...") ke Admin di pesan "Menampilkan jadwal untuk guru: ...".
        const guruSelect = document.getElementById('jadwalGuruFilter');
        const filterGuruNama = guruSelect && guruSelect.selectedIndex > 0 ? guruSelect.options[guruSelect.selectedIndex].textContent : '';
        renderJadwalMingguan(filtered, kelas, filterGuruNama);
        return;
      }

      filtered = filtered.filter(j => j.hari === hari);
      filtered.sort((a, b) => (a.jam || 0) - (b.jam || 0));

      if (filtered.length === 0) {
        container.innerHTML = `<p class="text-muted" style="text-align:center;padding:20px;">Tidak ada jadwal untuk filter ini.</p>`;
        document.getElementById('jadwalPagination').innerHTML = '';
        return;
      }

      const totalItems = filtered.length;
      const ps = pagerSize('jadwal') || totalItems || 1, totalPages = Math.max(1, Math.ceil(totalItems / ps));
      if (jadwalPage > totalPages) jadwalPage = totalPages;
      if (jadwalPage < 1) jadwalPage = 1;
      const start = (jadwalPage - 1) * ps;
      const end = Math.min(start + ps, totalItems);
      const pageItems = filtered.slice(start, end);

      let html = `<table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#f3f4f6;">
            <th style="padding:10px 12px;text-align:left;">Jam ke-</th>
            <th style="padding:10px 12px;text-align:left;">Waktu</th>
            <th style="padding:10px 12px;text-align:left;">Mata Pelajaran</th>
            <th style="padding:10px 12px;text-align:left;">Guru</th>
            ${isAdminUser ? `<th style="padding:10px 12px;text-align:center;width:100px;">Aksi</th>` : ''}
          </tr>
        </thead>
        <tbody>`;

      pageItems.forEach(j => {
        const jamKe = j.jam || '-';
        const waktu = jamSettings[jamKe] ? `${jamSettings[jamKe].mulai} - ${jamSettings[jamKe].selesai}` : '-';
        const mapel = j.mapel || '-';
        const guru = j.guru || '-';
        const btnEdit = isAdminUser ? `<button class="btn btn-edit" style="padding:2px 10px;font-size:11px;" onclick="editJadwal('${j.key}')">✏️</button>` : '';
        const btnDel = isAdminUser ? `<button class="btn btn-danger" style="padding:2px 10px;font-size:11px;" onclick="hapusJadwal('${j.key}')">🗑️</button>` : '';
        html += `<tr class="jadwal-item">
          <td style="padding:8px 12px;font-weight:600;">${jamKe}</td>
          <td class="text-medium" style="padding:8px 12px;">${waktu}</td>
          <td style="padding:8px 12px;">${escapeHtml(mapel)}</td>
          <td style="padding:8px 12px;">${escapeHtml(guru)}</td>
          ${isAdminUser ? `<td style="padding:8px 12px;text-align:center;" class="jadwal-actions">${btnEdit} ${btnDel}</td>` : ''}
        </tr>`;
      });

      html += `</tbody></table>`;
      container.innerHTML = html;

      const paginationEl = document.getElementById('jadwalPagination');
      paginationEl.innerHTML = pagerHtml('jadwal', totalItems, totalPages, start, end, 'jadwal');
    }
    // Tampilan SEMUA KELAS. Harian = satu tabel (kolom Kelas) untuk hari terpilih; Mingguan & Per Mapel = blok per kelas.
    function renderJadwalSemuaKelas(hari, filterGuru) {
      const container = document.getElementById('jadwalTableWrapper'), pag = document.getElementById('jadwalPagination');
      const isAdminUser = isAdmin(), kelasList = jadwalDaftarKelas();
      const guruSelect = document.getElementById('jadwalGuruFilter');
      const filterGuruNama = guruSelect && guruSelect.selectedIndex > 0 ? guruSelect.options[guruSelect.selectedIndex].textContent : '';
      const pakaiGuru = j => !filterGuru || jadwalGuruVal(j) === filterGuru;
      if (jadwalView === 'harian') {
        const urutKelas = k => { const i = kelasList.indexOf(k); return i < 0 ? 999 : i; };
        const filtered = allJadwal.filter(j => j.hari === hari && pakaiGuru(j)).sort((a, b) => urutKelas(a.kelas) - urutKelas(b.kelas) || (a.jam || 0) - (b.jam || 0));
        if (!filtered.length) { container.innerHTML = '<p class="text-muted" style="text-align:center;padding:20px;">Tidak ada jadwal untuk filter ini.</p>'; pag.innerHTML = ''; return; }
        const ps = pagerSize('jadwal') || filtered.length || 1, totalPages = Math.max(1, Math.ceil(filtered.length / ps));
        if (jadwalPage > totalPages) jadwalPage = totalPages; if (jadwalPage < 1) jadwalPage = 1;
        const start = (jadwalPage - 1) * ps, end = Math.min(start + ps, filtered.length);
        let html = `<p class="text-muted" style="font-size:12px;margin-bottom:8px;">📋 Semua kelas &bull; hari <strong>${escapeHtml(hari)}</strong></p><div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:14px;"><thead><tr style="background:#f3f4f6;"><th style="padding:10px 12px;text-align:left;">Kelas</th><th style="padding:10px 12px;text-align:left;">Jam ke-</th><th style="padding:10px 12px;text-align:left;">Waktu</th><th style="padding:10px 12px;text-align:left;">Mata Pelajaran</th><th style="padding:10px 12px;text-align:left;">Guru</th>${isAdminUser ? '<th style="padding:10px 12px;text-align:center;width:100px;">Aksi</th>' : ''}</tr></thead><tbody>`;
        filtered.slice(start, end).forEach(j => {
          const waktu = jamSettings[j.jam] ? `${jamSettings[j.jam].mulai} - ${jamSettings[j.jam].selesai}` : '-';
          const aksi = isAdminUser ? `<td style="padding:8px 12px;text-align:center;" class="jadwal-actions"><button class="btn btn-edit" style="padding:2px 10px;font-size:11px;" onclick="editJadwal('${j.key}')">✏️</button> <button class="btn btn-danger" style="padding:2px 10px;font-size:11px;" onclick="hapusJadwal('${j.key}')">🗑️</button></td>` : '';
          html += `<tr class="jadwal-item"><td style="padding:8px 12px;font-weight:600;">${escapeHtml(j.kelas || '-')}</td><td style="padding:8px 12px;font-weight:600;">${j.jam || '-'}</td><td class="text-medium" style="padding:8px 12px;">${waktu}</td><td style="padding:8px 12px;">${escapeHtml(j.mapel || '-')}</td><td style="padding:8px 12px;">${escapeHtml(j.guru || '-')}</td>${aksi}</tr>`;
        });
        container.innerHTML = html + '</tbody></table></div>';
        pag.innerHTML = pagerHtml('jadwal', filtered.length, totalPages, start, end, 'jadwal');
        return;
      }
      // Mingguan / Per Mapel: gambar tiap kelas dengan fungsi tampilan satu-kelas yang sama, lalu gabungkan.
      let gabung = '';
      kelasList.forEach(k => {
        const dk = allJadwal.filter(j => j.kelas === k);
        if (jadwalView === 'permapel') renderJadwalPerMapel(dk, k);
        else renderJadwalMingguan(dk.filter(pakaiGuru), k, filterGuruNama);
        gabung += `<h4 style="margin:18px 0 8px;">${escapeHtml(k)}</h4>` + container.innerHTML;
      });
      container.innerHTML = gabung; pag.innerHTML = '';
    }
    function renderJadwalMingguan(filtered, kelas, filterGuru) {
      const container = document.getElementById('jadwalTableWrapper');
      const isAdminUser = isAdmin();

      const hariOrder = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      // Admin (tanpa filter guru) melihat SEMUA hari & SEMUA jam dari pengaturan jam, supaya ➕ bisa dipakai juga
      // untuk hari/jam yang belum punya jadwal sama sekali (mis. Sabtu, atau jam ke-6). Pengguna lain &
      // tampilan terfilter guru tetap ringkas: hanya hari/jam yang terisi.
      const tampilGridPenuh = isAdminUser && !filterGuru;
      const hariList = tampilGridPenuh ? hariOrder : hariOrder.filter(h => filtered.some(j => j.hari === h));

      if (hariList.length === 0) {
        container.innerHTML = `<p class="text-muted" style="text-align:center;padding:20px;">Tidak ada jadwal untuk kelas ${escapeHtml(kelas)}${filterGuru ? ' dengan guru '+escapeHtml(filterGuru) : ''}.</p>`;
        document.getElementById('jadwalPagination').innerHTML = '';
        return;
      }

      const jamSet = new Set();
      filtered.forEach(j => { if (j.jam) jamSet.add(j.jam); });
      if (tampilGridPenuh) Object.keys(jamSettings || {}).forEach(k => { const n = parseInt(k, 10); if (n > 0) jamSet.add(n); });
      const jamList = [...jamSet].sort((a,b) => a-b);

      if (jamList.length === 0) {
        container.innerHTML = `<p class="text-muted" style="text-align:center;padding:20px;">Tidak ada data jam.</p>`;
        return;
      }

      let html = `<div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#f3f4f6;">
              <th style="padding:8px 10px;text-align:center;min-width:70px;">Jam ke-</th>
              ${hariList.map(h => `<th style="padding:8px 10px;text-align:center;min-width:100px;">${h}</th>`).join('')}
            </tr>
          </thead>
          <tbody>`;

      jamList.forEach(jam => {
        html += `<tr>`;
        const waktu = jamSettings[jam] ? `${jamSettings[jam].mulai} - ${jamSettings[jam].selesai}` : `Jam ${jam}`;
        html += `<td style="padding:8px 10px;font-weight:600;text-align:center;">${jam}<br><span class="text-muted" style="font-size:10px;">${waktu}</span></td>`;

        hariList.forEach(hari => {
          const jadwal = filtered.find(j => j.jam === jam && j.hari === hari);
          if (jadwal) {
            const [wBg, wFg] = warnaMapel(jadwal.mapel);
            html += `<td style="padding:8px 10px;text-align:center;border:1px solid #e5e7eb;background:${wBg};color:${wFg};min-width:120px;">
              <div style="font-weight:700;font-size:13px;line-height:1.3;">${escapeHtml(jadwal.mapel || '-')}</div>
              <div style="font-size:12px;margin-top:2px;opacity:.9;">${escapeHtml(jadwal.guru || '-')}</div>
            </td>`;
          } else {
            // Slot kosong: tombol ➕ per SEL (hari & jam sel itu sendiri). `filtered` bisa sudah disaring
            // per guru, jadi sel "kosong" belum tentu kosong di kelas -- cek ke allJadwal (semua guru).
            const slotTerisi = allJadwal.some(j => j.kelas === kelas && j.hari === hari && j.jam === jam);
            if (isAdminUser && !slotTerisi) {
              html += `<td style="padding:8px 10px;text-align:center;border:1px solid #e5e7eb;"><button class="btn btn-edit" style="padding:2px 8px;font-size:10px;" title="Tambah jadwal ${hari} jam ke-${jam}" onclick="tambahJadwalCepat('${escapeJs(kelas)}', '${escapeJs(hari)}', ${jam})">➕</button></td>`;
            } else {
              html += `<td class="text-muted" style="padding:8px 10px;text-align:center;border:1px solid #e5e7eb;">-</td>`;
            }
          }
        });
        html += `</tr>`;
      });

      html += `</tbody></table></div>`;

      if (filterGuru) {
        html += `<p class="text-muted" style="font-size:12px;margin-top:8px;">📌 Menampilkan jadwal untuk guru: <strong>${escapeHtml(filterGuru)}</strong></p>`;
      }

      container.innerHTML = html;
      document.getElementById('jadwalPagination').innerHTML = '';
    }
    // ============================================================
    // TAMPILAN KALENDER (v8.727) -- jadwal sepekan dengan rupa seperti Kalender Akademik:
    // header ← judul → + 📍 Minggu Ini, legenda, grid kolom per hari. Jadwal pelajaran berulang tiap minggu,
    // jadi yang digeser adalah MINGGU (bukan bulan). Tanggal nyata dipakai agar libur / Non-KBM / ujian
    // dari Kalender Akademik muncul di kolom harinya. Hanya tampilan: tidak menulis data apa pun.
    // ============================================================
    var jadwalKalMinggu = 0;     // selisih minggu dari minggu ini
    var jadwalKalHari = null;    // 0=Senin..5=Sabtu; dipakai di HP (satu hari tampil penuh). null = hari ini / Senin
    const JK_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const JK_HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const JK_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const JK_WARNA_JENIS = { libur: '#dc2626', ujian: '#7c3aed', acara: '#f59e0b', akademik: '#059669', nonkbm: '#0284c7' };
    function jadwalKalGeser(n) { jadwalKalMinggu += n; jadwalKalHari = null; renderJadwal(); }
    function jadwalKalIni() { jadwalKalMinggu = 0; jadwalKalHari = null; renderJadwal(); }
    function jadwalKalPilih(i) { jadwalKalHari = i; renderJadwal(); }
    function renderJadwalKalender(kelas, filterGuru) {
      const container = document.getElementById('jadwalTableWrapper');
      document.getElementById('jadwalPagination').innerHTML = '';
      const isAdminUser = isAdmin(), semua = kelas === JADWAL_SEMUA, kelasList = jadwalDaftarKelas();
      const urutKelas = k => { const i = kelasList.indexOf(k); return i < 0 ? 999 : i; };
      // Senin pada minggu yang dilihat (tanggal UTC murni, sama seperti Kalender Akademik).
      const t = tglLokal().split('-').map(Number), hariIni = tglLokal();
      const senin = new Date(Date.UTC(t[0], t[1] - 1, t[2]));
      senin.setUTCDate(senin.getUTCDate() - ((senin.getUTCDay() + 6) % 7) + jadwalKalMinggu * 7);
      const tanggal = JK_HARI.map((_, i) => { const d = new Date(senin.getTime()); d.setUTCDate(d.getUTCDate() + i); return d; });
      const a = tanggal[0], b = tanggal[5];
      const label = a.getUTCMonth() === b.getUTCMonth()
        ? `${a.getUTCDate()}–${b.getUTCDate()} ${JK_BULAN[b.getUTCMonth()]} ${b.getUTCFullYear()}`
        : `${a.getUTCDate()} ${JK_BULAN[a.getUTCMonth()]}${a.getUTCFullYear() !== b.getUTCFullYear() ? ' ' + a.getUTCFullYear() : ''} – ${b.getUTCDate()} ${JK_BULAN[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
      const idxHariIni = tanggal.findIndex(d => d.toISOString().slice(0, 10) === hariIni);
      let pilih = jadwalKalHari;
      if (pilih === null || pilih < 0 || pilih > 5) pilih = idxHariIni >= 0 ? idxHariIni : 0;

      let kepala = '', badan = '', totalJam = 0;
      tanggal.forEach((d, i) => {
        const iso = d.toISOString().slice(0, 10), nama = JK_HARI[i];
        const agenda = typeof agendaPadaTanggal === 'function' ? agendaPadaTanggal(iso) : [];
        const libur = typeof hariLiburSinkron === 'function' && hariLiburSinkron(iso);
        const nonKbm = !libur && typeof hariNonKbmSinkron === 'function' && hariNonKbmSinkron(iso);
        const jenis = [...new Set(agenda.map(x => x.jenis))];
        const judulJenis = js => agenda.filter(x => x.jenis === js).map(x => x.judul).filter(Boolean);
        const kini = iso === hariIni ? ' jk-kini' : '', merah = libur ? ' jk-merah' : '', jumat = i === 4 && !libur ? ' jk-jumat' : '', sel = i === pilih ? ' jk-pilih' : '';
        const titik = jenis.map(x => `<i style="background:${JK_WARNA_JENIS[x] || '#9ca3af'}"></i>`).join('');
        kepala += `<button type="button" class="jk-hh${kini}${merah}${jumat}${sel}" onclick="jadwalKalPilih(${i})" title="${escapeHtml(agenda.map(x => x.judul).filter(Boolean).join(' • '))}"><span>${JK_HARI_PENDEK[i]}</span><b>${d.getUTCDate()}</b><span class="jk-titik">${titik}</span></button>`;

        const daftar = allJadwal.filter(j => j.hari === nama && (semua || j.kelas === kelas) && (!filterGuru || jadwalGuruVal(j) === filterGuru))
          .sort((x, y) => (x.jam || 0) - (y.jam || 0) || urutKelas(x.kelas) - urutKelas(y.kelas));
        totalJam += (libur || nonKbm) ? 0 : daftar.length;
        let isi = '';
        if (libur) { const jd = judulJenis('libur'); isi += `<div class="jk-catatan jk-c-libur">🔴 ${jd.length ? escapeHtml(jd.join(', ')) : (d.getUTCDay() === 0 ? 'Hari Ahad' : 'Libur')}</div>`; }
        else if (nonKbm) { const jd = judulJenis('nonkbm'); isi += `<div class="jk-catatan jk-c-nonkbm">🔵 Non-KBM${jd.length ? ': ' + escapeHtml(jd.join(', ')) : ''} — tanpa pelajaran</div>`; }
        const ujian = judulJenis('ujian'); if (ujian.length) isi += `<div class="jk-catatan jk-c-ujian">🟣 ${escapeHtml(ujian.join(', '))}</div>`;
        const redup = (libur || nonKbm) ? ' jk-redup' : '';
        if (!daftar.length) isi += `<div class="jk-kosong">${filterGuru ? 'Guru ini tidak mengajar' : 'Belum ada jadwal'}</div>`;
        daftar.forEach(j => {
          const [bg, fg] = warnaMapel(j.mapel);
          const wkt = jamSettings && jamSettings[j.jam] ? `${jamSettings[j.jam].mulai}` : '';
          const klik = isAdminUser ? ` jk-klik" onclick="editJadwal('${j.key}')" title="Ketuk untuk ubah` : '';
          isi += `<div class="jk-item${redup}${klik}" style="background:${bg};color:${fg};">
            <div class="jk-jam"><b>${j.jam || '-'}</b><small>${escapeHtml(wkt)}</small></div>
            <div class="jk-isi"><strong>${escapeHtml(j.mapel || '-')}</strong><span>${escapeHtml(j.guru || '-')}</span>${semua ? `<em>${escapeHtml(j.kelas || '-')}</em>` : ''}</div></div>`;
        });
        if (isAdminUser && !semua) {
          let jamKosong = 0; for (let n = 1; n <= 8; n++) { if (!allJadwal.some(j => j.kelas === kelas && j.hari === nama && j.jam === n)) { jamKosong = n; break; } }
          if (jamKosong) isi += `<button type="button" class="btn btn-edit jk-tambah" onclick="tambahJadwalCepat('${escapeJs(kelas)}','${nama}',${jamKosong})">➕ Jam ${jamKosong}</button>`;
        }
        badan += `<div class="jk-col${kini}${merah}${sel}"><div class="jk-hnama">${nama}, ${d.getUTCDate()} ${JK_BULAN[d.getUTCMonth()]}</div>${isi}</div>`;
      });

      const namaGuru = (() => { const g = document.getElementById('jadwalGuruFilter'); return filterGuru && g && g.selectedIndex > 0 ? g.options[g.selectedIndex].textContent : ''; })();
      container.innerHTML = `<div class="jk">
        <div class="jk-nav">
          <div class="jk-nav-tengah">
            <button type="button" class="btn btn-soft" style="padding:6px 12px;" onclick="jadwalKalGeser(-1)" aria-label="Minggu sebelumnya">←</button>
            <h4>${label}</h4>
            <button type="button" class="btn btn-soft" style="padding:6px 12px;" onclick="jadwalKalGeser(1)" aria-label="Minggu berikutnya">→</button>
          </div>
          <button type="button" class="btn btn-soft" style="padding:6px 12px;font-size:12px;" onclick="jadwalKalIni()">📍 Minggu Ini</button>
        </div>
        <div class="jk-legenda"><span>🔴 Libur</span><span>🟣 Ujian</span><span>🟠 Acara</span><span>🟢 Agenda Akademik</span><span>🔵 Non-KBM</span></div>
        <div class="jk-kotak">
          <div class="jk-kop"><div><b>${semua ? 'Semua Kelas' : escapeHtml(kelas)}</b><span>${namaGuru ? escapeHtml(namaGuru) : 'Semua guru'}</span></div><div style="text-align:right;"><b>${totalJam}</b><span>pelajaran sepekan</span></div></div>
          <div class="jk-head">${kepala}</div>
          <div class="jk-body">${badan}</div>
        </div>
      </div>${jadwalRingkasanHtml(kelas, filterGuru, semua)}`;
    }

    // ============================================================
    // v8.730 -- PENYUSUNAN JADWAL: pop-up, tandai guru sibuk, Simpan & lanjut, Salin jadwal, ringkasan jam per mapel
    // ============================================================
    // Jam kosong berikutnya (1..8) pada kelas+hari, setelah jam `sesudah` ikut dianggap terisi (data baru belum termuat ulang).
    function jadwalJamKosongBerikut(kelas, hari, sesudah) {
      for (let n = 1; n <= 8; n++) { if (n !== sesudah && !allJadwal.some(j => j.kelas === kelas && j.hari === hari && j.jam === n)) return n; }
      return 0;
    }
    // Pasangan guru kembar dihitung sama seperti pemeriksaan bentrok di simpanJadwal (guruKey; fallback nama untuk data lama).
    function jadwalGuruSama(c, j) {
      return c.guruKey ? (j.guruKey === c.guruKey || (!j.guruKey && samaNamaGuru(j.guru, c.guru))) : (!j.guruKey && samaNamaGuru(j.guru, c.guru));
    }
    // Di dropdown Guru form: guru yang SUDAH mengajar di kelas lain pada hari & jam yang sama dinonaktifkan dan diberi keterangan,
    // sehingga bentrok terlihat sebelum Simpan (simpanJadwal tetap menolak bentrok sebagai pagar terakhir).
    function jadwalTandaiGuruSibuk() {
      const sel = document.getElementById('jadwalFormGuru'); if (!sel) return;
      const v = id => { const e = document.getElementById(id); return e ? e.value : ''; };
      const kelas = v('jadwalFormKelas'), hari = v('jadwalFormHari'), jam = parseInt(v('jadwalFormJam'), 10), key = v('editJadwalKey');
      Array.prototype.forEach.call(sel.options, o => {
        if (!o.value) return;
        const nama = o.dataset.nama || o.value;
        const sibuk = allJadwal.find(j => j.hari === hari && j.jam === jam && j.key !== key && j.kelas !== kelas && (j.guruKey === o.value || (!j.guruKey && samaNamaGuru(j.guru, nama))));
        o.disabled = !!sibuk;
        o.textContent = sibuk ? `🔒 ${nama} — mengajar ${sibuk.kelas}` : nama;
      });
      if (sel.selectedIndex > 0 && sel.options[sel.selectedIndex].disabled) sel.value = '';
    }

    // ----- SALIN JADWAL -----
    var _jadwalSalinTerakhir = null;   // { keys: [...] } -- hanya di memori, untuk tombol Urungkan selama halaman belum ditutup
    function bukaSalinJadwal() {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      const kl = jadwalDaftarKelas(), kf = document.getElementById('jadwalKelasFilter').value;
      const tujuan = kf === JADWAL_SEMUA ? (kl[0] || '') : kf;
      const hariAwal = JK_HARI.indexOf(document.getElementById('jadwalHariFilter').value) >= 0 ? document.getElementById('jadwalHariFilter').value : 'Senin';
      const optKelas = (pilih) => kl.map(k => `<option value="${escapeHtml(k)}"${k === pilih ? ' selected' : ''}>${escapeHtml(k)}</option>`).join('');
      const optHari = (pilih) => JK_HARI.map(x => `<option value="${x}"${x === pilih ? ' selected' : ''}>${x}</option>`).join('');
      const sumberAwal = kl.find(k => k !== tujuan) || '';
      document.getElementById('jadwalSalinIsi').innerHTML = `
        <div style="margin-bottom:12px;"><label class="label">Jenis salinan</label><select id="jadwalSalinJenis" class="field" onchange="jadwalSalinGanti()"><option value="hari">Salin satu hari ke hari lain (dalam satu kelas)</option><option value="kelas">Salin jadwal dari kelas lain</option></select></div>
        <div style="margin-bottom:12px;"><label class="label" id="jadwalSalinLblTujuan">Kelas</label><select id="jadwalSalinTujuan" class="field" onchange="jadwalSalinHitung()">${optKelas(tujuan)}</select></div>
        <div id="jadwalSalinBlokHari">
          <div style="margin-bottom:12px;"><label class="label">Salin dari hari</label><select id="jadwalSalinDari" class="field" onchange="jadwalSalinHitung()">${optHari(hariAwal)}</select></div>
          <div style="margin-bottom:12px;"><label class="label">Ke hari (boleh lebih dari satu)</label><div>${JK_HARI.map(x => `<label style="display:inline-flex;align-items:center;gap:4px;margin:0 12px 6px 0;font-size:13px;"><input type="checkbox" class="jadwalSalinKe" value="${x}" onchange="jadwalSalinHitung()"> ${x}</label>`).join('')}</div></div>
        </div>
        <div id="jadwalSalinBlokKelas" style="display:none;">
          <div style="margin-bottom:12px;"><label class="label">Salin dari kelas</label><select id="jadwalSalinDariKelas" class="field" onchange="jadwalSalinHitung()">${optKelas(sumberAwal)}</select></div>
          <div style="margin-bottom:12px;"><label class="label">Hari yang disalin</label><select id="jadwalSalinHariKelas" class="field" onchange="jadwalSalinHitung()"><option value="*">Semua hari</option>${optHari('')}</select></div>
        </div>
        <div id="jadwalSalinHasil" style="font-size:13px;line-height:1.5;"></div>`;
      document.getElementById('jadwalSalinContainer').classList.add('show');
      jadwalSalinGanti();
    }
    function tutupSalinJadwal() { document.getElementById('jadwalSalinContainer').classList.remove('show'); }
    function jadwalSalinGanti() {
      const jenis = document.getElementById('jadwalSalinJenis').value;
      document.getElementById('jadwalSalinBlokHari').style.display = jenis === 'hari' ? '' : 'none';
      document.getElementById('jadwalSalinBlokKelas').style.display = jenis === 'kelas' ? '' : 'none';
      document.getElementById('jadwalSalinLblTujuan').textContent = jenis === 'hari' ? 'Kelas' : 'Salin KE kelas';
      jadwalSalinHitung();
    }
    // Rencana salinan: hanya slot kosong yang diisi; slot yang gurunya sudah mengajar di kelas lain pada jam itu dilewati.
    function jadwalSalinRencana() {
      const v = id => { const e = document.getElementById(id); return e ? e.value : ''; };
      const jenis = v('jadwalSalinJenis'), T = v('jadwalSalinTujuan');
      let sumber = [];
      if (jenis === 'hari') {
        const dari = v('jadwalSalinDari');
        const ke = Array.prototype.map.call(document.querySelectorAll('.jadwalSalinKe:checked'), x => x.value).filter(x => x !== dari);
        allJadwal.filter(j => j.kelas === T && j.hari === dari).forEach(j => ke.forEach(x => sumber.push({ kelas: T, hari: x, jam: j.jam, mapel: j.mapel, guru: j.guru, guruKey: j.guruKey || null })));
      } else {
        const S = v('jadwalSalinDariKelas'), hs = v('jadwalSalinHariKelas');
        if (S && S !== T) allJadwal.filter(j => j.kelas === S && (hs === '*' || j.hari === hs)).forEach(j => sumber.push({ kelas: T, hari: j.hari, jam: j.jam, mapel: j.mapel, guru: j.guru, guruKey: j.guruKey || null }));
      }
      const tambah = [], terisi = [], bentrok = [];
      sumber.forEach(c => {
        if (allJadwal.some(j => j.kelas === c.kelas && j.hari === c.hari && j.jam === c.jam)) { terisi.push(c); return; }
        const b = allJadwal.find(j => j.hari === c.hari && j.jam === c.jam && j.kelas !== c.kelas && jadwalGuruSama(c, j));
        if (b) { bentrok.push({ c: c, b: b }); return; }
        tambah.push(c);
      });
      return { tambah: tambah, terisi: terisi, bentrok: bentrok, jumlahSumber: sumber.length };
    }
    function jadwalSalinHitung() {
      const box = document.getElementById('jadwalSalinHasil'), btn = document.getElementById('btnSalinJalankan'), und = document.getElementById('btnSalinUrungkan');
      if (!box) return;
      const r = jadwalSalinRencana();
      let html;
      if (!r.jumlahSumber) html = '<span class="text-muted">Belum ada jadwal sumber. Pilih hari tujuan / kelas sumber yang sudah punya jadwal.</span>';
      else {
        html = `<div>✅ <b>${r.tambah.length}</b> jadwal akan ditambahkan.</div>`;
        if (r.terisi.length) html += `<div>⏭️ ${r.terisi.length} dilewati karena slot sudah terisi (tidak ditimpa).</div>`;
        if (r.bentrok.length) {
          html += `<div>⚠️ ${r.bentrok.length} dilewati karena gurunya sudah mengajar di kelas lain pada jam yang sama:</div><ul style="margin:4px 0 0 18px;padding:0;font-size:12px;">` +
            r.bentrok.slice(0, 6).map(x => `<li>${escapeHtml(x.c.hari)} jam ${x.c.jam} ${escapeHtml(x.c.mapel || '')} — ${escapeHtml(x.c.guru || '')} sedang di ${escapeHtml(x.b.kelas)}</li>`).join('') +
            (r.bentrok.length > 6 ? `<li>… dan ${r.bentrok.length - 6} lainnya</li>` : '') + '</ul>';
        }
      }
      box.innerHTML = html;
      if (btn) { btn.disabled = !r.tambah.length; btn.textContent = r.tambah.length ? `📋 Salin ${r.tambah.length} jadwal` : '📋 Salin'; }
      if (und) { und.style.display = _jadwalSalinTerakhir ? '' : 'none'; if (_jadwalSalinTerakhir) und.textContent = `↩️ Urungkan salinan terakhir (${_jadwalSalinTerakhir.keys.length})`; }
    }
    function jadwalSalinJalankan() {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      if (isBusy('salinJadwal')) return toast('Sedang menyalin...', false, 1500);
      const r = jadwalSalinRencana();
      if (!r.tambah.length) return toast('Tidak ada jadwal yang bisa disalin.', true);
      const btn = document.getElementById('btnSalinJalankan'), up = {}, keys = [], now = new Date().toISOString();
      r.tambah.forEach(c => { const k = db.ref('jadwal').push().key; keys.push(k); up[k] = { kelas: c.kelas, hari: c.hari, jam: c.jam, mapel: c.mapel, guru: c.guru, guruKey: c.guruKey || null, updatedAt: now }; });
      setBusy('salinJadwal', btn);
      db.ref('jadwal').update(up, err => {
        clearBusy('salinJadwal', btn);
        if (err) return toast('Gagal: ' + err.message, true);
        _jadwalSalinTerakhir = { keys: keys };
        toast(`✅ ${keys.length} jadwal disalin.`);
        addLog('salin_jadwal', `${keys.length} jadwal disalin ke ${r.tambah[0].kelas}`);
        tutupSalinJadwal(); loadJadwal();
      });
    }
    function jadwalSalinUrungkan() {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      if (!_jadwalSalinTerakhir || !_jadwalSalinTerakhir.keys.length) return toast('Tidak ada salinan yang bisa diurungkan.', true);
      if (isBusy('salinJadwal')) return toast('Sedang diproses...', false, 1500);
      if (!doubleConfirm(`Hapus ${_jadwalSalinTerakhir.keys.length} jadwal hasil salinan terakhir?`)) return;
      const up = {}; _jadwalSalinTerakhir.keys.forEach(k => { up[k] = null; });
      const btn = document.getElementById('btnSalinUrungkan');
      setBusy('salinJadwal', btn);
      db.ref('jadwal').update(up, err => {
        clearBusy('salinJadwal', btn);
        if (err) return toast('Gagal: ' + err.message, true);
        addLog('urungkan_salin_jadwal', `${_jadwalSalinTerakhir.keys.length} jadwal dihapus`);
        toast(`↩️ ${_jadwalSalinTerakhir.keys.length} jadwal salinan dihapus.`);
        _jadwalSalinTerakhir = null; tutupSalinJadwal(); loadJadwal();
      });
    }
    // Tutup pop-up lewat klik latar atau tombol Esc.
    document.addEventListener('click', function (e) {
      const id = e.target && e.target.id;
      if (id === 'jadwalFormContainer') batalJadwal();
      else if (id === 'jadwalSalinContainer') tutupSalinJadwal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const f = document.getElementById('jadwalFormContainer'), sl = document.getElementById('jadwalSalinContainer');
      if (f && f.classList.contains('show')) batalJadwal();
      if (sl && sl.classList.contains('show')) tutupSalinJadwal();
    });

    // ----- RINGKASAN JAM PER MAPEL (di bawah Kalender; pengganti tampilan "Per Mapel") -----
    // Satu kelas: jam/minggu tiap mapel. Semua Kelas + satu guru: beban mengajar guru itu per kelas & mapel. Semua Kelas tanpa guru: tidak ditampilkan.
    function jadwalRingkasanHtml(kelas, filterGuru, semua) {
      if (semua && !filterGuru) return '';
      const daftar = allJadwal.filter(j => (semua || j.kelas === kelas) && (!filterGuru || jadwalGuruVal(j) === filterGuru));
      if (!daftar.length) return '';
      const kl = jadwalDaftarKelas(), urutK = k => { const i = kl.indexOf(k); return i < 0 ? 999 : i; };
      const grup = new Map();
      daftar.forEach(j => { const gk = (semua ? j.kelas || '-' : '') + '\u0001' + (j.mapel || '-'); if (!grup.has(gk)) grup.set(gk, { kelas: j.kelas || '-', mapel: j.mapel || '-', items: [] }); grup.get(gk).items.push(j); });
      const baris = [...grup.values()].sort((a, b) => (semua ? urutK(a.kelas) - urutK(b.kelas) : 0) || COLLATOR_ID.compare(a.mapel, b.mapel));
      let rows = '';
      baris.forEach(g => {
        const [bg, fg] = warnaMapel(g.mapel);
        const guruUnik = [...new Set(g.items.map(j => j.guru || '-'))];
        const hari = JK_HARI.map((hn, i) => { const jm = g.items.filter(j => j.hari === hn).map(j => j.jam).filter(Boolean).sort((x, y) => x - y); return jm.length ? `<span class="jr-hari"><b>${JK_HARI_PENDEK[i]}</b> ${jm.join(', ')}</span>` : ''; }).join('');
        rows += `<tr>${semua ? `<td>${escapeHtml(g.kelas)}</td>` : ''}<td><span class="jr-mapel" style="background:${bg};color:${fg};">${escapeHtml(g.mapel)}</span></td>${filterGuru ? '' : `<td>${guruUnik.map(x => escapeHtml(x)).join('<br>')}</td>`}<td class="jr-jam">${g.items.length}</td><td>${hari}</td></tr>`;
      });
      const judul = semua ? '📊 Beban mengajar sepekan' : '📊 Jam per mata pelajaran';
      return `<details class="jr" open><summary>${judul} — <b>${daftar.length}</b> jam/minggu</summary><div class="jr-scroll"><table class="jr-tbl"><thead><tr>${semua ? '<th>Kelas</th>' : ''}<th>Mata Pelajaran</th>${filterGuru ? '' : '<th>Guru</th>'}<th class="jr-jam">Jam/minggu</th><th>Hari &amp; jam ke-</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
    }
    function tambahJadwalCepat(kelas, hari, jam) {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      document.getElementById('jadwalFormContainer').classList.add('show');
      jadwalTombolHapus(false);
      document.getElementById('jadwalFormTitle').textContent = '➕ Tambah Jadwal';
      document.getElementById('editJadwalKey').value = '';
      document.getElementById('jadwalFormKelas').value = kelas;
      document.getElementById('jadwalFormHari').value = hari;
      document.getElementById('jadwalFormJam').value = jam;
      document.getElementById('jadwalFormMapel').value = '';
      document.getElementById('jadwalFormGuru').value = '';
      jadwalTandaiGuruSibuk();
    }
    function loadJadwal() {
      db.ref('jadwal').once('value', snap => {
        allJadwal = [];
        snap.forEach(child => {
          const j = child.val();
          j.key = child.key;
          allJadwal.push(j);
        });
        populateJadwalGuruFilter();
        renderJadwal();
        populateGuruDropdown();
        renderJadwalHariIni();
      });
    }
    function populateGuruDropdown() {
      // FIX: value dulu = nama guru -> kalau ada 2 guru dengan nama sama persis (kembar/senama),
      // sistem jadwal (bentrok-cek, "Jadwal Hari Ini" di dashboard) tidak bisa membedakan
      // keduanya sama sekali, sehingga jadwal salah satunya bisa "ketimpa" tampil punya yang lain.
      // Sekarang value = KEY unik guru (g.key), nama cuma jadi label tampilan. Guru tanpa key
      // (data lama) tetap fallback ke nama supaya tidak hilang dari daftar.
      const select = document.getElementById('jadwalFormGuru');
      const pilihanLama = select.value;
      select.innerHTML = '<option value="">-- Pilih Guru --</option>';
      allGuru.sort((a,b) => COLLATOR_ID.compare(a.name, b.name));
      allGuru.forEach(g => { const val = g.key || g.name; select.innerHTML += `<option value="${escapeHtml(val)}" data-nama="${escapeHtml(g.name)}">${escapeHtml(g.name)}</option>`; });
      if (pilihanLama && Array.prototype.some.call(select.options, o => o.value === pilihanLama)) select.value = pilihanLama;
      jadwalTandaiGuruSibuk();
    }
    function showTambahJadwal() {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      document.getElementById('jadwalFormContainer').classList.add('show');
      jadwalTombolHapus(false);
      document.getElementById('jadwalFormTitle').textContent = '➕ Tambah Jadwal';
      document.getElementById('editJadwalKey').value = '';
      { const kf = document.getElementById('jadwalKelasFilter').value; document.getElementById('jadwalFormKelas').value = kf === JADWAL_SEMUA ? (jadwalDaftarKelas()[0] || '') : kf; }
      document.getElementById('jadwalFormHari').value = document.getElementById('jadwalHariFilter').value;
      document.getElementById('jadwalFormJam').value = '1';
      document.getElementById('jadwalFormMapel').value = '';
      document.getElementById('jadwalFormGuru').value = '';
      jadwalTandaiGuruSibuk();
    }
    function simpanJadwal(lanjut) {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      if (isBusy('simpanJadwal')) return toast('Sedang menyimpan...', false, 1500);
      const key = document.getElementById('editJadwalKey').value, kelas = document.getElementById('jadwalFormKelas').value, hari = document.getElementById('jadwalFormHari').value, jam = parseInt(document.getElementById('jadwalFormJam').value), mapel = document.getElementById('jadwalFormMapel').value;
      const guruSelect = document.getElementById('jadwalFormGuru');
      const guruOpt = guruSelect.options[guruSelect.selectedIndex];
      const guruValue = guruSelect.value; // key guru (atau nama, fallback utk guru tanpa key)
      const guru = guruOpt && guruOpt.dataset.nama ? guruOpt.dataset.nama : guruValue; // nama utk tampilan
      const guruDipilih = (allGuru || []).find(g => (g.key || g.name) === guruValue);
      const guruKey = guruDipilih ? (guruDipilih.key || null) : null;
      if (!kelas || !hari || !jam || !mapel || !guruValue) return toast('Semua field wajib diisi!', true);
      const existing = allJadwal.find(j => j.kelas === kelas && j.hari === hari && j.jam === jam && j.key !== key);
      if (existing) return toast(`⚠️ Jadwal ${kelas} - ${hari} jam ke-${jam} sudah terisi!`, true);
      // ===== VALIDASI TAMBAHAN: guru yang sama tidak boleh dijadwalkan di KELAS LAIN pada
      // hari & jam yang sama -- sebelumnya hanya slot (kelas+hari+jam) yang dicek, jadi Admin
      // bisa tanpa sadar menjadwalkan satu guru mengajar 2 kelas sekaligus di jam yang sama
      // (yang secara fisik tidak mungkin dilakukan guru tersebut).
      // FIX: dulu dicocokkan lewat NAMA (j.guru === guru) -- kalau ada 2 guru bernama sama,
      // jadwal guru A dianggap "bentrok" dengan jadwal guru B yang sebenarnya orang lain, dan
      // "Jadwal Hari Ini" di dashboard ikut mencampur jadwal keduanya. Sekarang dicocokkan lewat
      // guruKey (unik per guru); fallback ke nama hanya kalau guru itu memang tidak punya key.
      const cocokGuruSama = j => guruKey ? (j.guruKey === guruKey || (!j.guruKey && samaNamaGuru(j.guru, guru))) : (!j.guruKey && samaNamaGuru(j.guru, guru));
      const bentrokGuru = allJadwal.find(j => cocokGuruSama(j) && j.hari === hari && j.jam === jam && j.key !== key && j.kelas !== kelas);
      if (bentrokGuru) return toast(`⚠️ ${guru} sudah dijadwalkan mengajar ${bentrokGuru.kelas} pada ${hari} jam ke-${jam}! Satu guru tidak bisa mengajar 2 kelas di jam yang sama.`, true);
      const data = { kelas, hari, jam, mapel, guru, guruKey: guruKey || null, updatedAt: new Date().toISOString() };
      const ref = key ? db.ref('jadwal/' + key) : db.ref('jadwal').push();
      const btnSimpanJadwal = document.getElementById(lanjut === true ? 'btnSimpanLanjutJadwal' : 'btnSimpanJadwal');
      setBusy('simpanJadwal', btnSimpanJadwal);
      ref.set(data, err => {
        clearBusy('simpanJadwal', btnSimpanJadwal);
        if (err) toast('Gagal: '+err.message, true);
        else { toast('✅ Jadwal tersimpan!'); addLog('simpan_jadwal', `${kelas} - ${hari} - Jam ${jam} - ${mapel}`); const jamLanjut = (lanjut === true && !key) ? jadwalJamKosongBerikut(kelas, hari, jam) : 0; batalJadwal(); loadJadwal(); if (jamLanjut) tambahJadwalCepat(kelas, hari, jamLanjut); }
      });
    }
    function editJadwal(key) {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      const j = allJadwal.find(item => item.key === key);
      if (!j) return toast('Jadwal tidak ditemukan!', true);
      document.getElementById('editJadwalKey').value = key;
      document.getElementById('jadwalFormContainer').classList.add('show');
      document.getElementById('jadwalFormTitle').textContent = '✏️ Edit Jadwal';
      jadwalTombolHapus(true);
      document.getElementById('jadwalFormKelas').value = j.kelas;
      document.getElementById('jadwalFormHari').value = j.hari;
      document.getElementById('jadwalFormJam').value = j.jam || 1;
      document.getElementById('jadwalFormMapel').value = j.mapel || '';
      document.getElementById('jadwalFormGuru').value = j.guruKey || j.guru || '';
      jadwalTandaiGuruSibuk();
    }
    function batalJadwal() { document.getElementById('jadwalFormContainer').classList.remove('show'); document.getElementById('editJadwalKey').value = ''; jadwalTombolHapus(false); }
    function jadwalTombolHapus(tampil) { const b = document.getElementById('btnHapusJadwalForm'); if (b) b.style.display = tampil ? '' : 'none'; const l = document.getElementById('btnSimpanLanjutJadwal'); if (l) l.style.display = tampil ? 'none' : ''; }
    // Hapus dari form Edit (tampilan tabel yang punya tombol 🗑️ sudah dihapus). Konfirmasi ganda & log tetap lewat hapusJadwal().
    function hapusJadwalDariForm() { const k = document.getElementById('editJadwalKey').value; if (k) hapusJadwal(k); }
    function hapusJadwal(key) {
      if (!isAdmin()) return toast('Hanya Admin!', true);
      if (!doubleConfirm('Hapus jadwal ini?')) return;
      db.ref('jadwal/' + key).remove(err => {
        if (err) toast('Gagal: '+err.message, true);
        else { toast('✅ Jadwal dihapus.'); addLog('hapus_jadwal', 'Jadwal dihapus'); batalJadwal(); loadJadwal(); }
      });
    }
    function exportJadwalPDF() {
      const kelas = document.getElementById('jadwalKelasFilter').value, hariPilih = document.getElementById('jadwalHariFilter').value;
      const HARI = ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
      // Tampilan Mingguan / Per Mapel (atau filter hari tidak valid) -> PDF memuat SEMUA hari; Harian -> hanya hari terpilih.
      let semuaHari = jadwalView !== 'harian' || HARI.indexOf(hariPilih) < 0;
      if (!semuaHari && !confirm('Unduh jadwal SEMUA HARI (Senin–Sabtu)?\n\nOK = semua hari\nBatal = hanya hari ' + hariPilih)) semuaHari = false; else if (!semuaHari) semuaHari = true;
      const semua = kelas === JADWAL_SEMUA, kl = jadwalDaftarKelas(), urutK = k => { const i = kl.indexOf(k); return i < 0 ? 999 : i; };
      const gSel = document.getElementById('jadwalGuruFilter'), guruVal = gSel ? gSel.value : '';
      const guruNama = gSel && gSel.selectedIndex > 0 ? gSel.options[gSel.selectedIndex].textContent : '';
      const filtered = allJadwal.filter(j => (semua || j.kelas === kelas) && (semuaHari || j.hari === hariPilih) && (!guruVal || jadwalGuruVal(j) === guruVal));
      filtered.sort((a, b) => (semuaHari ? HARI.indexOf(a.hari) - HARI.indexOf(b.hari) : 0) || (semua ? urutK(a.kelas) - urutK(b.kelas) : 0) || (a.jam || 0) - (b.jam || 0));
      const labelHari = semuaHari ? 'Semua Hari' : hariPilih, labelKelas = (semua ? 'Semua Kelas' : 'Kelas ' + kelas) + (guruNama ? ' - ' + guruNama : '');
      if (filtered.length === 0) return toast(`Tidak ada jadwal untuk ${semua ? 'semua kelas' : kelas} - ${labelHari.toLowerCase()}${guruNama ? ' (guru ' + guruNama + ')' : ''}`, true);
      const { jsPDF } = window.jspdf; const doc = new jsPDF(semuaHari && semua ? 'l' : 'p', 'mm', 'a4'); const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFontSize(18); doc.text('JADWAL PELAJARAN', pageWidth/2, 20, { align: 'center' });
      doc.setFontSize(14); doc.text(`${labelKelas} - ${labelHari}`, pageWidth/2, 30, { align: 'center' });
      doc.setFontSize(10); doc.text(`Dicetak: ${new Date().toLocaleString()}`, pageWidth - 20, 38, { align: 'right' });
      doc.line(20, 42, pageWidth - 20, 42);
      const head = [].concat(semuaHari ? ['Hari'] : [], semua ? ['Kelas'] : [], ['Jam ke-', 'Waktu', 'Mata Pelajaran', 'Guru']);
      const rows = filtered.map(j => {
        const waktu = jamSettings[j.jam] ? `${jamSettings[j.jam].mulai} - ${jamSettings[j.jam].selesai}` : '-';
        return [].concat(semuaHari ? [j.hari || '-'] : [], semua ? [j.kelas || '-'] : [], [`Jam ke-${j.jam}`, waktu, j.mapel || '-', j.guru || '-']);
      });
      doc.autoTable({ startY: 48, head: [head], body: rows, theme: 'striped', styles: { fontSize: 10 }, headStyles: { fillColor: [37,99,235], textColor: [255,255,255], fontSize: 11, fontStyle: 'bold' }, margin: { left: 15, right: 15 } });
      doc.save(`Jadwal_${semua ? 'Semua_Kelas' : kelas}_${semuaHari ? 'Semua_Hari' : hariPilih}.pdf`); toast('📥 Jadwal berhasil diunduh!');
    }

var _exportJadwalPDFMilik = exportJadwalPDF;   // simpan SEKARANG (sebelum skrip lain sempat menimpa nama fungsinya)

// Pembungkus pemuat PDF malas (fungsi pembungkusnya didefinisikan di app.js, bagian "EXPORT PDF/EXCEL").
if (typeof simambaBungkusExportLazy === 'function') simambaBungkusExportLazy([['exportJadwalPDF', 'pdf', 'PDF']]);

// Opsi "Semua Kelas" ikut dipasang kembali setiap kali app.js membangun ulang dropdown kelas.
if (typeof refreshAllKelasDropdowns === 'function') {
  const _refreshAsli = refreshAllKelasDropdowns;
  refreshAllKelasDropdowns = function () { const r = _refreshAsli.apply(this, arguments); try { jadwalPastikanOpsiSemua(); } catch (e) {} return r; };
}

// Pastikan versi exportJadwalPDF di berkas ini yang dipakai tombol "Export PDF", walau ada skrip lain yang lebih dulu menimpanya.
// Dipasang sesudah SEMUA skrip termuat (event load), lalu dibungkus pemuat PDF malas lagi.
window.addEventListener('load', function () {
  try {
    window.exportJadwalPDF = _exportJadwalPDFMilik;
    if (typeof simambaBungkusExportLazy === 'function') simambaBungkusExportLazy([['exportJadwalPDF', 'pdf', 'PDF']]);
  } catch (e) { console.warn('[SI MAMBA] pasang exportJadwalPDF gagal:', e); }
});

// ============================================================
// PERINGATAN JAM PELAJARAN TUMPANG TINDIH (Admin)
// Pengaturan jam pelajaran dibaca dari jamSettings (diatur di app.js). Bila dua jam saling tumpang tindih
// (mis. Jam 1 selesai 08:45 padahal Jam 2 mulai 08:30) atau jam selesai <= jam mulai, tampil kotak peringatan
// di atas tabel jadwal. Hanya dibaca: tidak mengubah data apa pun.
// ============================================================
function jadwalJamTumpang() {
  const mnt = s => { const m = /^(\d{1,2})[:.](\d{2})/.exec(String(s || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const set = (typeof jamSettings !== 'undefined' && jamSettings) || {};
  const daftar = Object.keys(set).map(k => {
    const v = set[k] || {};
    return { k: parseInt(k, 10), a: mnt(v.mulai), b: mnt(v.selesai), mulai: String(v.mulai || ''), selesai: String(v.selesai || '') };
  }).filter(x => x.k > 0 && x.a != null && x.b != null).sort((x, y) => x.k - y.k);
  const hasil = [];
  daftar.forEach(x => { if (x.b <= x.a) hasil.push('Jam ' + x.k + ' (' + x.mulai + '–' + x.selesai + '): jam selesai tidak lebih akhir dari jam mulai.'); });
  for (let i = 0; i < daftar.length; i++) {
    for (let j = i + 1; j < daftar.length; j++) {
      const p = daftar[i], q = daftar[j];
      if (p.b > p.a && q.b > q.a && p.a < q.b && q.a < p.b) hasil.push('Jam ' + p.k + ' (' + p.mulai + '–' + p.selesai + ') dan Jam ' + q.k + ' (' + q.mulai + '–' + q.selesai + ') saling tumpang tindih.');
    }
  }
  return hasil;
}
function jadwalPeringatanJam() {
  const wrap = document.getElementById('jadwalTableWrapper');
  if (!wrap || !wrap.parentNode) return;
  let box = document.getElementById('jadwalPeringatanJam');
  const h = (typeof isAdmin === 'function' && isAdmin()) ? jadwalJamTumpang() : [];
  if (!h.length) { if (box) box.style.display = 'none'; return; }
  if (!box) {
    box = document.createElement('div'); box.id = 'jadwalPeringatanJam'; box.setAttribute('role', 'alert');
    box.style.cssText = 'margin:0 0 10px;padding:10px 12px;border-radius:10px;border-left:4px solid #d97706;background:#fffbeb;color:#92400e;font-size:13px;line-height:1.45;';
    wrap.parentNode.insertBefore(box, wrap);
  }
  box.innerHTML = '<b>⚠️ Pengaturan jam pelajaran perlu diperbaiki</b><br>' + h.map(t => escapeHtml(t)).join('<br>') +
    '<br>Jadwal di Portal Orang Tua dan penanda “Berlangsung” memakai jam ini, jadi perbaiki di pengaturan jam pelajaran.';
  box.style.display = '';
}
if (typeof renderJadwal === 'function') {
  const _renderJadwalAsli = renderJadwal;
  renderJadwal = function () { const r = _renderJadwalAsli.apply(this, arguments); try { jadwalPeringatanJam(); } catch (e) { /* abaikan */ } return r; };
}
