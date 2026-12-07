/* ============================================================
   SI MAMBA - js/surat-guru.js  (v9)
   Surat resmi untuk GURU, disatukan dengan halaman "Surat & Ijin" (siswa) yang sudah ada,
   tetapi kodenya terpisah dari app.js.

   Cara kerja:
   - Tidak mengubah app.js. Saat halaman Surat & Ijin dibuka, modul ini menyisipkan tab
     "Surat Siswa | Surat Guru" (tab hanya untuk Admin & Kepala Madrasah). Mode Siswa = tampilan lama.
   - Mode Guru memakai KOP, kolom Preview, dan Riwayat Surat yang SAMA dengan surat siswa.
   - Jenis surat: SK Pengangkatan Guru, Surat Keterangan Keaslian TMT, SK Pembagian Jadwal
     Mengajar (otomatis dari data Jadwal), Surat Keterangan Aktif Mengajar, Surat Tugas, SKMT (Surat Keterangan Melaksanakan Tugas).
   - Satu sumber isi (susun()) dipakai untuk preview HTML DAN PDF, jadi keduanya selalu sama.
   - Tersimpan di node Firebase 'surat' yang sudah ada (field sama persis dengan surat siswa;
     jenis diawali "guru-", kelas = "GURU"), sehingga tampil di Riwayat Surat yang sama dan
     tidak tampil bagi Wali Kelas. Bila Firebase Rules menolak, toast "Gagal simpan" muncul.

   - [v2] Modul ini juga menyediakan kerangka tab: modul lain (mis. js/agenda-surat.js) dapat
     menambah tab sendiri lewat window.SIMambaSuratTab.daftar({id,label,boleh,buat,buka}).
     Mode tambahan menyembunyikan preview/riwayat surat dan menampilkan panelnya sendiri.

   - [v3] Data kepegawaian guru (NIP/NIY, PegID, TTL, pendidikan, jabatan, status, TMT, nomor &
     tanggal SK) bisa DISIMPAN SEKALI lewat tombol "Simpan Data Guru" dan otomatis terisi saat guru
     dipilih lagi. Disimpan di node Firebase BARU 'data_pegawai/{guruKey}', sengaja BUKAN di node
     'guru' karena daftar guru dibaca sebelum login (anonim) dan tidak boleh memuat data pribadi.
     Tambahkan 'data_pegawai' ke Firebase Rules bila Rules membatasi node. Catatan: Rules
     (auth != null) tidak bisa membatasi baca hanya untuk Admin; simpan hanya data yang memang
     perlu (jangan NIK/alamat rumah).

   CATATAN PENTING:
   - Hasilnya DRAF yang harus ditandatangani & dicap pejabat berwenang. Semua data (terutama
     TMT dan nomor SK) diisi manual oleh Admin sesuai dokumen asli; modul ini tidak menebak
     atau mengisi otomatis tanggal TMT.
   - Nomor surat otomatis (counter Firebase 'nomor_surat'); boleh diketik manual (surat guru). Bila penomoran
     gagal, nomor jatuh ke titik-titik / proses dibatalkan dengan pesan. Tidak ada nomor acak.
   - Surat SISWA (preview/PDF/simpan) kini juga dikerjakan di file ini dan memakai counter yang sama
     (lihat bagian "SURAT SISWA" di bawah); fungsi lamanya sudah dihapus dari app.js (v92).

   - [v8] Perbaikan hasil audit: (1) nomor lama tidak lagi terbawa saat ganti guru/jenis (Simpan/Download menunggu hitungan nomor);
     (2) guard klik ganda Download PDF; (3) counter punya cek offline + batas waktu 15 dtk (naikkanCounter); (4) pembuatan PDF
     dibungkus try/catch + pesan galat; (5) Simpan surat siswa merender ulang preview & wajib tanggal ijin/sakit; (6) Simpan Data Guru
     diblok bila data belum selesai dimuat; (7) cache guru tambahan ikut diperbarui; (8) isian yang disembunyikan tidak ikut tercetak;
     (9) kop PDF tidak lagi mencetak "undefined"; (10) peringatan bila tanggal diubah setelah nomor terkunci; (11) validasi tanggal Surat Tugas.

   - [v9] SK Pembagian Tugas — SEMUA Guru: Kepala Madrasah ditambahkan sebagai baris pertama bila belum ada di daftar guru (sebelumnya
     tidak pernah tampil, sehingga tugas tambahannya hilang); pencocokan nama pada "Tugas tambahan per guru" tidak lagi peka gelar/huruf
     besar-kecil; baris yang tidak cocok dengan guru mana pun kini diberi peringatan (dulu dibuang diam-diam).

   - [v10] Tugas tambahan guru: (1) pilihan cepat (Guru BK, Operator Madrasah, Pembina Pramuka, Bendahara BOS, Koordinator Bidang
     Pendidikan, Komite, Calon Guru, Wali Kelas) di kolom tugas tambahan; (2) tugas tambahan dibaca dari data guru (field guru.tugasTambahan,
     diisi di menu Data Guru -- app.js v171) dan digabung dengan Wali Kelas & isian manual, tanpa duplikat; (3) SK semua guru: baris Kepala
     Madrasah otomatis bertugas "Kepala Madrasah". Daftar pilihan dibagi bersama app.js lewat window.SIMAMBA_TUGAS_TAMBAHAN.

   - [v11] Surat siswa jenis baru "Panggilan Orang Tua (Pembinaan)" (kode klasifikasi KS.00, seri nomor sendiri: counter
     nomor_surat/<tahun>/MI-MU_SP, tidak mengganggu urutan SKet). Ada isian Tanggal Menghadap + Pukul (bawaan: 3 hari lagi, bukan Minggu).
     Total poin & ambang dibaca dari window.SIMambaSikapRingkas (js/dashboard-sikap.js v3; tanpa query Firebase baru). Tombol
     "Surat panggilan" di daftar Perlu pembinaan memanggil window.SIMambaSuratPanggilan(siswaKey, nama).

   KETERGANTUNGAN (app.js): currentUser, allGuru, allJadwal, jamSettings, MADRASAH,
   currentTahunAjaran, currentSemesterAktif, db, toast, escapeHtml, tglLokal, addLog,
   selectedSiswaSurat, isWaliKelas, isWaliKelasAssigned, buatIsiSuratPlain, loadSuratRiwayat,
   isAdmin, isKepsek, isBusy/setBusy/clearBusy, samaNamaGuru, generateKopSuratHTML,
   ensureLib, v4LoadLogoForPdf, v4LoadTtdKepalaForPdf, v4TambahLogoKeKopPdf, ttdKepalaPdf.
   Dimuat SESUDAH app.js.
============================================================ */
(function () {
  'use strict';

  var HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var DASAR_DEFAULT = [
    'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;',
    'Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;',
    'Peraturan Pemerintah Nomor 55 Tahun 2007 tentang Pendidikan Agama dan Pendidikan Keagamaan;',
    'Peraturan Pemerintah Nomor 74 Tahun 2008 tentang Guru sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 19 Tahun 2017;',
    'Peraturan Pemerintah Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 4 Tahun 2022;',
    'Peraturan Menteri Agama Nomor 90 Tahun 2013 tentang Penyelenggaraan Pendidikan Madrasah sebagaimana telah diubah dengan Peraturan Menteri Agama Nomor 60 Tahun 2015 dan Peraturan Menteri Agama Nomor 66 Tahun 2016;',
    'Keputusan Menteri Agama Nomor 1006 Tahun 2021 tentang Pedoman Pengangkatan Guru pada Madrasah yang Diselenggarakan oleh Masyarakat;',
    'Akta Pendirian Yayasan Pendidikan Islam Sirojul Ulum Karangharjo Nomor 79 tanggal 30 Desember 2015 yang dibuat di hadapan Onny Bunga Novasari, S.H., M.Kn., Notaris di Jember, dan telah mendapat pengesahan Menteri Hukum dan Hak Asasi Manusia Nomor AHU-0034526.AH.01.04 Tahun 2015;',
    'Akta Pernyataan Keputusan Pembina Yayasan Pendidikan Islam Sirojul Ulum Karangharjo Nomor 3 tanggal 18 Juli 2025 yang dibuat di hadapan Onny Bunga Novasari, S.H., M.Kn., Notaris di Jember, tentang susunan Pembina, Pengurus, dan Pengawas Yayasan;',
    'Keputusan Menteri Agama Republik Indonesia Nomor 3607 Tahun 2016 tanggal 15 Juli 2016 tentang Pemberian Izin Pendirian/Operasional Madrasah Ibtidaiyah Mambaul Ulum Kabupaten Jember Provinsi Jawa Timur;'
  ].join('\n');
  var TITIK = '………………';

  // Rata kiri-kanan (justify) untuk satu baris PDF. Baris terakhir paragraf, baris pendek, atau baris yang
  // celah antarkatanya akan melebar >3x normal dibiarkan rata kiri supaya tidak terlihat bolong.
  function tulisRata(doc, baris, x, y, lebar, rata) {
    if (!rata) { doc.text(baris, x, y); return; }
    var kata = String(baris).trim().split(/\s+/);
    if (kata.length < 2) { doc.text(baris, x, y); return; }
    var total = 0; kata.forEach(function (k) { total += doc.getTextWidth(k); });
    var celah = (lebar - total) / (kata.length - 1), normal = doc.getTextWidth(' ');
    if (celah < normal * 0.9 || celah > normal * 4.5) { doc.text(baris, x, y); return; }
    var cx = x; kata.forEach(function (k, i) { doc.text(i < kata.length - 1 ? k + ' ' : k, cx, y); cx += doc.getTextWidth(k) + celah; });
  }
  // Penomoran otomatis mengikuti PMA 12/2026 (Tata Naskah Dinas): nomor urut/Kode Jabatan/Klasifikasi Arsip[/Kode Naskah]/bulan/tahun.
  // Ubah KODE & KLAS di sini bila madrasah memakai kode jabatan / klasifikasi arsip yang berbeda.
  var KODE = { kepala: 'MI-MU', yayasan: 'YPI-SU' };
  var KLAS = { 'sk-pengangkatan': 'KP.01', 'ket-tmt': 'KP.01', 'sk-jadwal': 'KP.01', 'sk-tugas': 'KP.01', 'sk-tugas-semua': 'KP.01', 'ket-aktif': 'KP.01', 'surat-tugas': 'KP.01', 'skmt': 'KP.01' };
  // Kode klasifikasi arsip surat SISWA — pilihan di dropdown "Kode Klasifikasi Arsip" (halaman Surat & Ijin).
  // CATATAN: daftar ini kode INTERNAL madrasah (bukan kode resmi Kemenag). Silakan ubah/tambah baris di sini;
  // dropdown otomatis mengikuti. KLAS_BAWAAN_SISWA = kode yang dipakai bila dropdown dibiarkan "Otomatis".
  var KLAS_PILIHAN_SISWA = [
    { kode: 'KS.01', label: 'Kesiswaan — keterangan siswa (aktif, pindah)' },
    { kode: 'KS.02', label: 'Kesiswaan — kehadiran (ijin, sakit)' },
    { kode: 'KS.00', label: 'Kesiswaan — umum' }
  ];
  var KLAS_BAWAAN_SISWA = { aktif: 'KS.01', pindah: 'KS.01', ijin: 'KS.02', sakit: 'KS.02', panggilan: 'KS.00' };
  Object.keys(KLAS_BAWAAN_SISWA).forEach(function (k) { KLAS[k] = KLAS_BAWAAN_SISWA[k]; });
  // Surat KELUAR umum (undangan, pemberitahuan, dll; dipakai Agenda Surat). Seri nomor sendiri (kategori 'B').
  var KLAS_UMUM = [{ kode: 'UM.01', label: 'Umum — surat dinas, undangan, pemberitahuan' }]
    .concat(KLAS_PILIHAN_SISWA, [{ kode: 'KP.01', label: 'Kepegawaian' }]);
  KLAS['surat-keluar'] = 'UM.01';
  // Data Yayasan (sumber: Akta No. 79/2015, Akta No. 3/2025, KMA 3607/2016). Ubah di sini bila ada perubahan pengurus.
  var YAYASAN = {
    nama: 'Yayasan Pendidikan Islam Sirojul Ulum Karangharjo',
    ketua: 'Achmad Syauqi',
    akta: 'Akta Pendirian Nomor 79 tanggal 30 Desember 2015',
    sah: 'Pengesahan Menkumham Nomor AHU-0034526.AH.01.04 Tahun 2015',
    alamat: 'Darungan, Desa Karangharjo, Kecamatan Silo, Kabupaten Jember, Jawa Timur',
    // Teks kop surat yayasan (mengikuti kop resmi yayasan). Ubah di sini bila ada perubahan.
    kopNama: 'YAYASAN PENDIDIKAN ISLAM SIROJUL ULUM',
    kopSK: 'SK MENTERI HUKUM DAN HAK ASASI MANUSIA No. AHU-0034526.AH.01.04.TAHUN 2015',
    kopAkte: 'Akte notaris : ONNY BUNGA NOVASARI, S.H., M.Kn. No. 79 / 30 DESEMBER 2015',
    kopLembaga: 'Lembaga Pendidikan Paud, Madin & Madrasah Ibtidaiyah (MI)',
    kopJalan: 'Alamat: Jl. Darungan, Desa Karangharjo, Kec. Silo, Kab. Jember, Jawa Timur 68184  |  Telp. 085288798494'
  };

  // Kolom isian per jenis surat
  var FIELD = {
    nomor:   { l: 'Nomor Surat (otomatis)', t: 'text', ph: 'terisi otomatis; boleh diketik manual' },
    klas:    { l: 'Kode Klasifikasi Arsip', t: 'text', ph: 'mis. KP.01' },
    tanggal: { l: 'Tanggal Surat', t: 'date' },
    ta:      { l: 'Tahun Pelajaran', t: 'sel', o: [] },      // pilihan diisi dinamis oleh isiPilihanTA() (aktif + tahun-tahun lama)
    smt:     { l: 'Semester', t: 'sel', o: [] },
    kepala:  { l: 'Nama Kepala Madrasah (penandatangan)', t: 'text' },     // kosong = Kepala saat ini; isi untuk surat tahun lama (Kepala saat itu)
    nipKepala:{ l: 'NIP Kepala Madrasah', t: 'text' },
    nip:     { l: 'NIP / NIY', t: 'text' },
    nuptk:   { l: 'PegID', t: 'text' },
    ttl:     { l: 'Tempat, Tanggal Lahir', t: 'text', ph: 'mis. Banyuwangi, 12 Mei 1990' },
    pend:    { l: 'Pendidikan Terakhir', t: 'text', ph: 'mis. S1 PGMI' },
    jabatan: { l: 'Jabatan', t: 'text', ph: 'mis. Guru Kelas / Guru Mapel PAI' },
    status:  { l: 'Status Kepegawaian', t: 'text', ph: 'mis. Guru Tetap Yayasan' },
    tmt:     { l: 'Tanggal TMT', t: 'date' },
    nosk:    { l: 'Nomor SK Pengangkatan', t: 'text' },
    tglsk:   { l: 'Tanggal SK Pengangkatan', t: 'date' },
    dasar:   { l: 'Dasar Hukum (Mengingat) — satu baris per butir', t: 'area' },
    tugas:   { l: 'Tugas / Kegiatan', t: 'text', ph: 'mis. Mengikuti Workshop Kurikulum' },
    mulai:   { l: 'Tanggal Mulai', t: 'date' },
    selesai: { l: 'Tanggal Selesai', t: 'date' },
    tempat:  { l: 'Tempat Kegiatan', t: 'text' },
    guruLain:{ l: 'Guru lain yang ikut ditugaskan (opsional) — tahan Ctrl / tekan lama untuk memilih beberapa', t: 'multi' },
    keperluan:{ l: 'Keperluan / Maksud & Tujuan Surat', t: 'text', ph: 'mis. kelengkapan administrasi tunjangan profesi guru' },
    rujukan: { l: 'Dasar Penugasan — satu baris per butir (mis. surat undangan / program kerja)', t: 'area' },
    masa:    { l: 'Masa Berlaku SK', t: 'sel', o: [['', 'Tidak dibatasi (berlaku sampai ada keputusan baru)'], ['tahun', 'Per tahun kalender (1 Januari – 31 Desember)'], ['ta', 'Per tahun ajaran (1 Juli – 30 Juni)'], ['kustom', 'Atur tanggal sendiri (isi Tanggal Mulai & Selesai)']] },
    ketuaYys:{ l: 'Nama Ketua Yayasan (penandatangan SK)', t: 'text' },
    guruKecuali:{ l: 'Guru yang TIDAK dimasukkan ke SK (opsional, mis. guru nonaktif) — tahan Ctrl / tekan lama untuk memilih beberapa', t: 'multi' },
    tugasSemua:{ l: 'Tugas tambahan per guru (opsional) — satu baris per guru, format: Nama guru = tugas 1; tugas 2  (wali kelas terisi otomatis bila tercatat di data guru)', t: 'area' },
    tugasTbh:{ l: 'Tugas tambahan — satu baris per butir (mis. Wali Kelas IV, Pembina Pramuka). Wali kelas & tugas tambahan yang sudah diisi di menu Data Guru terisi otomatis; kolom ini untuk tambahan khusus surat ini', t: 'area' },
    tembusan:{ l: 'Tembusan — satu baris per butir', t: 'area' }
  };
  var JENIS = {
    'sk-pengangkatan': { label: 'SK Pengangkatan sebagai Guru (oleh Yayasan)', file: 'SK_Pengangkatan_Guru',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'nip', 'nuptk', 'ttl', 'pend', 'jabatan', 'status', 'tmt', 'masa', 'mulai', 'selesai', 'dasar', 'ketuaYys', 'tembusan'], wajib: ['tmt'] },
    'ket-tmt': { label: 'Surat Keterangan Keaslian TMT', file: 'Keterangan_Keaslian_TMT',
      f: ['nomor', 'klas', 'tanggal', 'kepala', 'nipKepala', 'nip', 'nuptk', 'jabatan', 'status', 'tmt', 'nosk', 'tglsk', 'keperluan'], wajib: ['tmt'] },
    'sk-jadwal': { label: 'SK Pembagian Jadwal Mengajar', file: 'SK_Jadwal_Mengajar',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'smt', 'kepala', 'nipKepala', 'nip', 'jabatan', 'dasar', 'tembusan'], wajib: [] },
    'sk-tugas': { label: 'SK Pembagian Tugas Mengajar Guru dan Tugas Tambahan', file: 'SK_Pembagian_Tugas',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'smt', 'kepala', 'nipKepala', 'nip', 'jabatan', 'tugasTbh', 'dasar', 'tembusan'], wajib: [] },
    'sk-tugas-semua': { label: 'SK Pembagian Tugas Mengajar dan Tugas Tambahan — SEMUA Guru (satu SK, tabel)', file: 'SK_Pembagian_Tugas_Semua_Guru',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'smt', 'kepala', 'nipKepala', 'guruKecuali', 'tugasSemua', 'dasar', 'tembusan'], wajib: [] },
    'ket-aktif': { label: 'Surat Keterangan Aktif Mengajar', file: 'Keterangan_Aktif_Mengajar',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'smt', 'kepala', 'nipKepala', 'nip', 'nuptk', 'jabatan', 'status', 'tmt', 'keperluan'], wajib: [] },
    'surat-tugas': { label: 'Surat Tugas', file: 'Surat_Tugas',
      f: ['nomor', 'klas', 'tanggal', 'ta', 'smt', 'kepala', 'nipKepala', 'nip', 'jabatan', 'guruLain', 'tugas', 'mulai', 'selesai', 'tempat', 'rujukan'], wajib: ['tugas'] },
    'skmt': { label: 'SKMT (Surat Keterangan Melaksanakan Tugas)', file: 'SKMT',
      f: ['nomor', 'klas', 'tanggal', 'kepala', 'nipKepala', 'nip', 'nuptk', 'jabatan', 'status', 'tmt', 'nosk', 'tglsk', 'keperluan'], wajib: ['tmt'] }
  };

  var mode = 'siswa';
  var NODE_PEG = 'data_pegawai';
  var PEGAWAI = ['nip', 'nuptk', 'ttl', 'pend', 'jabatan', 'status', 'tmt', 'nosk', 'tglsk'];   // kolom yang disimpan per guru
  var cachePeg = {};
  var pegSiap = false;                                       // true bila data kepegawaian guru terpilih sudah selesai dimuat (syarat Simpan Data Guru)
  var EKSTRA = {};                                           // tab tambahan dari modul lain
  window.SIMambaSuratTab = { daftar: function (def) { if (def && def.id) EKSTRA[def.id] = def; } };

  // ---------- util ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, css) { var e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; }
  function esc(s) { return escapeHtml(String(s == null ? '' : s)); }
  function bolehGuru() { try { return !!(isAdmin() || isKepsek()); } catch (e) { return false; } }
  function fmtTgl(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function T(s) { return s ? s : TITIK; }
  var KOTA_SURAT = 'Jember';                                // kota tempat surat dikeluarkan/ditetapkan: SEMUA surat (siswa, guru, SK) memakai nilai ini
  function tempatSurat() { return KOTA_SURAT; }

  // ---------- Gambar tanda tangan Kepala (yang diunggah di Profil Sekolah) ----------
  // Gambar disimpan di Firebase (school_assets/ttdKepala) dan dimuat LAZY oleh app.js/ttd-digital.js, jadi saat pratinjau pertama dibuka
  // MADRASAH.ttdKepalaBase64 sering masih kosong (itu sebabnya TTD tidak muncul di hasil cetak). Di sini dimuat dulu lewat TTD.muat('kepala')
  // (latar putih sudah dibuat transparan), lalu pratinjau digambar ulang. Hasil KOSONG tidak di-cache, jadi dicoba lagi pada pratinjau berikutnya.
  var ttdFileCache = null, ttdMemuat = false;                // {data} bila sudah termuat
  function muatTtdFile() {
    if (ttdFileCache) return Promise.resolve(ttdFileCache);
    var p;
    try {
      if (window.TTD && TTD.muat) p = TTD.muat('kepala');
      else if (typeof v4LoadTtdKepalaForPdf === 'function') p = v4LoadTtdKepalaForPdf();
    } catch (e) { p = null; }
    return Promise.resolve(p).then(function (d) { if (d) ttdFileCache = { data: d }; return ttdFileCache; }, function () { return null; });
  }
  function ttdKepalaSrc() {                                  // sinkron, untuk HTML pratinjau; bila belum ada, memicu pemuatan lalu menggambar ulang
    var v = (ttdFileCache && ttdFileCache.data) || MADRASAH.ttdKepalaBase64 || '';
    if (!v && !ttdMemuat) {
      ttdMemuat = true;
      muatTtdFile().then(function (h) { ttdMemuat = false; if (h) segarkanSetelahTtdMuat(); }, function () { ttdMemuat = false; });
    }
    return v;
  }
  function segarkanSetelahTtdMuat() {                        // gambar file baru siap: gambar ulang pratinjau yang sedang tampil
    try {
      if (mode === 'guru') preview(true);
      else if (mode === 'siswa' && typeof selectedSiswaSurat !== 'undefined' && selectedSiswaSurat && $('suratPreview') && $('suratPreview').dataset.noKey) previewSurat();
    } catch (e) { }
  }
  function guruTerpilih() {
    if ($('sg_jenis') && $('sg_jenis').value === 'sk-tugas-semua') return { key: '__semua', name: 'Semua Guru', semuaGuru: true };   // SK untuk semua guru: tanpa memilih guru
    var k = $('sg_guru') ? $('sg_guru').value : '';
    if (!k) return null;
    return (allGuru || []).filter(function (g) { return (g.key || g.name) === k; })[0] || null;
  }
  // Tugas tambahan dari menu Data Guru (field guru.tugasTambahan: array atau teks per baris), tanpa duplikat.
  function teksWali(k) { return 'Wali Kelas ' + String(k || '').replace(/^kelas\s+/i, ''); }   // 'Kelas 3' -> 'Wali Kelas 3' (dulu tercetak 'Wali Kelas Kelas 3')
  function tugasGuru(g) {
    var v = g && g.tugasTambahan, a = (Array.isArray(v) ? v : String(v || '').split('\n')), out = [];
    a.forEach(function (x) { x = String(x == null ? '' : x).trim(); if (x && !out.some(function (y) { return y.toLowerCase() === x.toLowerCase(); })) out.push(x); });
    return out;
  }
  function jadwalGuru(g) {
    var daftar = (allJadwal || []).filter(function (j) {
      return g.key ? (j.guruKey === g.key || (!j.guruKey && samaNamaGuru(j.guru, g.name))) : (!j.guruKey && samaNamaGuru(j.guru, g.name));
    });
    daftar.sort(function (a, b) { return (HARI.indexOf(a.hari) - HARI.indexOf(b.hari)) || ((a.jam || 0) - (b.jam || 0)); });
    return daftar;
  }
  function waktuJam(n) {
    try { var s = jamSettings && jamSettings[n]; return s ? (s.mulai + '–' + s.selesai) : '-'; } catch (e) { return '-'; }
  }
  function kelasGuru(g, jadwal) {
    var set = [];
    jadwal.forEach(function (j) { if (j.kelas && set.indexOf(j.kelas) < 0) set.push(j.kelas); });
    if (set.length) return set.join(', ');
    if (g.semuaKelas) return 'semua kelas';
    return Array.isArray(g.kelas) ? g.kelas.join(', ') : (g.kelas || '');
  }

  // ---------- UI (disisipkan ke #page-surat) ----------
  function bangunUI() {
    if ($('suratGuruPanel')) return true;
    var page = $('page-surat'), sel = $('suratSiswaSelect'), prev = $('suratPreviewContainer');
    if (!page || !sel || !prev) return false;
    var baris = sel.parentElement.parentElement;            // baris kontrol surat siswa
    baris.id = baris.id || 'suratSiswaBaris';
    pasangKlasSiswa(baris);
    pasangPanggilanUI(baris);
    pasangAlamatUI(baris);

    // Tab Siswa | Guru
    var tab = el('div', null, 'display:none;gap:8px;margin-bottom:12px;flex-wrap:wrap;'); tab.id = 'suratTab';
    var daftarTab = [['siswa', '👨‍🎓 Surat Siswa'], ['guru', '👩‍🏫 Surat Guru']];
    Object.keys(EKSTRA).forEach(function (id) { daftarTab.push([id, EKSTRA[id].label || id]); });
    daftarTab.push(['riwayat', '🗂️ Riwayat Surat']);                            // tab Riwayat: sejajar dengan tab surat
    daftarTab.forEach(function (x) {
      var b = el('button', 'btn btn-soft', 'padding:6px 14px;font-size:13px;'); b.type = 'button'; b.id = 'suratTab_' + x[0];
      b.textContent = x[1]; b.addEventListener('click', function () { aturMode(x[0]); }); tab.appendChild(b);
    });
    baris.parentElement.insertBefore(tab, baris);

    // Panel Guru
    var p = el('div', null, 'display:none;margin-bottom:16px;'); p.id = 'suratGuruPanel';
    var atas = el('div', null, 'display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px;');
    var wG = el('div', null, 'flex:2;min-width:200px;'), lG = el('label', 'label'); lG.textContent = 'Pilih Guru'; lG.htmlFor = 'sg_guru';
    var sG = el('select', 'field'); sG.id = 'sg_guru'; sG.addEventListener('change', saatGuruBerganti);
    wG.appendChild(lG); wG.appendChild(sG);
    var wJ = el('div', null, 'flex:2;min-width:200px;'), lJ = el('label', 'label'); lJ.textContent = 'Jenis Surat'; lJ.htmlFor = 'sg_jenis';
    var sJ = el('select', 'field'); sJ.id = 'sg_jenis';
    Object.keys(JENIS).forEach(function (k) { var o = el('option'); o.value = k; o.textContent = '📋 ' + JENIS[k].label; sJ.appendChild(o); });
    sJ.addEventListener('change', function () { sesuaikan(); preview(true); isiNomor(true).then(function () { preview(true); }); });
    wJ.appendChild(lJ); wJ.appendChild(sJ);
    atas.appendChild(wG); atas.appendChild(wJ); p.appendChild(atas);

    var kolom = el('div', null, 'display:flex;flex-wrap:wrap;gap:12px;margin-bottom:12px;'); kolom.id = 'sg_kolom';
    Object.keys(FIELD).forEach(function (k) {
      var f = FIELD[k], w = el('div', null, (f.t === 'area' || f.t === 'multi') ? 'flex:1 1 100%;' : 'flex:1;min-width:150px;'); w.id = 'sg_w_' + k;
      var l = el('label', 'label'); l.textContent = f.l; l.htmlFor = 'sg_' + k;
      var i = f.t === 'area' ? el('textarea', 'field') : ((f.t === 'multi' || f.t === 'sel') ? el('select', 'field') : el('input', 'field'));
      i.id = 'sg_' + k;
      if (f.t === 'area') { i.rows = k === 'dasar' ? 10 : (k === 'tembusan' ? 4 : 3); if (k === 'dasar') { i.value = DASAR_DEFAULT; i.addEventListener('input', function () { i.dataset.edit = '1'; }); } if (k === 'tembusan') i.addEventListener('input', function () { i.dataset.edit = '1'; }); }
      else if (f.t === 'multi') { i.multiple = true; i.size = 6; i.addEventListener('change', function () { siapkanGuruLain(ambil()).then(function () { preview(true); }); }); }
      else if (f.t === 'sel') { f.o.forEach(function (op) { var o = el('option'); o.value = op[0]; o.textContent = op[1]; i.appendChild(o); }); i.addEventListener('change', function () { sesuaikan(); }); }
      else { i.type = f.t; if (k === 'ketuaYys') i.value = YAYASAN.ketua; }
      if (f.ph) i.placeholder = f.ph;
      i.addEventListener('change', function () { preview(true); });
      if (k === 'nomor') {
        i.addEventListener('input', function () { i.dataset.manual = i.value.trim() ? '1' : '0'; i.dataset.auto = '0'; i.dataset.final = '0'; });
        i.addEventListener('change', function () { if (!i.value.trim()) isiNomor(true).then(function () { preview(true); }); });
      }
      if (k === 'klas') {
        i.addEventListener('input', function () { i.dataset.edit = '1'; });
        i.addEventListener('change', function () { isiNomor(false).then(function () { preview(true); }); });
      }
      if (k === 'tanggal') i.addEventListener('change', function () { isiNomor(false).then(function () { cekNomorTanggal(); preview(true); }); });
      w.appendChild(l); w.appendChild(i);
      if (k === 'nomor') { var inf = el('p', null, 'font-size:11px;color:#6b7280;margin:3px 0 0;'); inf.id = 'sg_nomorInfo'; w.appendChild(inf); }
      if (k === 'kepala') i.addEventListener('change', function () { catatanTA(); });
      if (k === 'nipKepala') { var infK = el('p', null, 'font-size:11px;color:#b45309;margin:3px 0 0;display:none;'); infK.id = 'sg_kepInfo'; w.appendChild(infK); }
      if (k === 'tugasTbh' || k === 'tugasSemua') w.appendChild(buatPilihTugas(k));
      if (k === 'smt') { var infT = el('p', null, 'font-size:11px;color:#b45309;margin:3px 0 0;display:none;'); infT.id = 'sg_taInfo'; w.appendChild(infT); }
      kolom.appendChild(w);
    });
    p.appendChild(kolom);
    var stat = el('p', null, 'font-size:12px;color:#6b7280;margin:-4px 0 12px;min-height:16px;'); stat.id = 'sg_statusPeg'; p.appendChild(stat);

    var aksi = el('div', null, 'display:flex;gap:8px;flex-wrap:wrap;');
    [['👁️ Preview', 'btn btn-primary', function () { if (preview(false)) bukaPratinjau(kertasTerakhir); }],
     ['📥 Download PDF', 'btn btn-success', unduhPDF],
     ['💾 Simpan', 'btn btn-soft', simpan, 'btnSimpanSuratGuru'],
     ['🧑‍🏫 Simpan Data Guru', 'btn btn-soft', simpanDataGuru, 'btnSimpanDataGuru']].forEach(function (x) {
      var b = el('button', x[1]); b.type = 'button'; b.textContent = x[0]; if (x[3]) b.id = x[3];
      b.addEventListener('click', x[2]); aksi.appendChild(b);
    });
    p.appendChild(aksi);
    var cat = el('p', null, 'font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:8px 10px;margin-top:12px;');
    cat.textContent = 'Hasil berupa draf: wajib ditandatangani & dicap pejabat berwenang. Isi tanggal TMT, nomor surat, dan data lain sesuai dokumen asli.';
    p.appendChild(cat);
    prev.parentElement.insertBefore(p, prev);
    bangunPanelRiwayat(prev);
    Object.keys(EKSTRA).forEach(function (id) {
      var q = el('div', null, 'display:none;margin-bottom:16px;'); q.id = 'suratEkstra_' + id; prev.parentElement.insertBefore(q, prev);
    });
    return true;
  }
  // ---------- Pilihan cepat tugas tambahan ----------
  // Dropdown + tombol "Tambah": menambahkan baris ke kolom tugas tambahan (tetap bisa diedit manual).
  var TUGAS_PILIHAN = (window.SIMAMBA_TUGAS_TAMBAHAN || ['Guru BK', 'Operator Madrasah', 'Pembina Pramuka', 'Bendahara BOS', 'Calon Guru', 'Koordinator Bidang Pendidikan', 'Komite']).concat(['Wali Kelas']);   // daftar bersama dengan menu Data Guru (app.js)
  function buatPilihTugas(k) {
    var semua = k === 'tugasSemua', r = el('div', null, 'display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center;');
    var sg = null;
    if (semua) { sg = el('select', 'field', 'flex:1;min-width:160px;'); sg.id = 'sg_tugasGuru'; r.appendChild(sg); }
    var st = el('select', 'field', 'flex:1;min-width:160px;'); st.id = 'sg_tugasPilih_' + k;
    var o0 = el('option'); o0.value = ''; o0.textContent = '-- Pilih tugas tambahan --'; st.appendChild(o0);
    TUGAS_PILIHAN.forEach(function (t) { var o = el('option'); o.value = t; o.textContent = t; st.appendChild(o); });
    r.appendChild(st);
    var b = el('button', 'btn btn-soft', 'padding:6px 14px;font-size:13px;'); b.type = 'button'; b.textContent = '+ Tambah';
    b.addEventListener('click', function () { tambahTugasCepat(k, sg ? sg.value : '', st.value, st); });
    r.appendChild(b);
    return r;
  }
  function tambahTugasCepat(k, namaGuru, tugas, selTugas) {
    if (!tugas) return toast('Pilih tugas tambahan terlebih dahulu!', true);
    var semua = k === 'tugasSemua';
    if (semua && !namaGuru) return toast('Pilih guru terlebih dahulu!', true);
    if (tugas === 'Wali Kelas') {
      var kls = window.prompt('Wali Kelas berapa? (mis. IV atau 4). Kosongkan bila tidak perlu menyebut kelas.', '');
      if (kls === null) return;
      tugas = 'Wali Kelas' + (kls.trim() ? ' ' + kls.trim().replace(/^kelas\s+/i, '') : '');
    }
    var ta = $('sg_' + k); if (!ta) return;
    var baris = ta.value.split('\n').map(function (x) { return x.replace(/\s+$/, ''); }).filter(function (x) { return x.trim(); });
    if (!semua) {
      if (baris.some(function (x) { return x.trim().toLowerCase() === tugas.toLowerCase(); })) return toast('Tugas itu sudah ada di daftar.', true);
      baris.push(tugas);
    } else {
      var ada = -1;
      baris.forEach(function (x, i) { var q = x.indexOf('='); if (q >= 0 && kunciNama(x.slice(0, q)) === kunciNama(namaGuru)) ada = i; });
      if (ada < 0) baris.push(namaGuru + ' = ' + tugas);
      else {
        var q2 = baris[ada].indexOf('='), nm = baris[ada].slice(0, q2).trim(), ts = baris[ada].slice(q2 + 1).split(';').map(function (x) { return x.trim(); }).filter(Boolean);
        if (ts.some(function (x) { return x.toLowerCase() === tugas.toLowerCase(); })) return toast('Tugas itu sudah ada untuk guru tersebut.', true);
        ts.push(tugas); baris[ada] = nm + ' = ' + ts.join('; ');
      }
    }
    ta.value = baris.join('\n'); ta.dataset.edit = '1';
    if (selTugas) selTugas.value = '';
    preview(true);
  }
  function isiPilihGuruTugas() {                              // daftar guru untuk "Tugas tambahan per guru": Kepala Madrasah + semua guru
    var s = $('sg_tugasGuru'); if (!s) return;
    var lama = s.value; s.innerHTML = '';
    var o0 = el('option'); o0.value = ''; o0.textContent = '-- Pilih guru --'; s.appendChild(o0);
    var kep = String(MADRASAH.kepala_sekolah || '').trim(), nama = [];
    if (kep) nama.push(kep);
    (allGuru || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); })
      .forEach(function (g) { if (g.name && kunciNama(g.name) !== kunciNama(kep)) nama.push(g.name); });
    nama.forEach(function (n, i) { var o = el('option'); o.value = n; o.textContent = (i === 0 && kep ? n + ' (Kepala Madrasah)' : n); s.appendChild(o); });
    if (lama) s.value = lama;
  }
  function isiDropdownGuru() {
    var s = $('sg_guru'); if (!s) return;
    var lama = s.value;
    s.innerHTML = '';
    var o0 = el('option'); o0.value = ''; o0.textContent = '-- Pilih Guru --'; s.appendChild(o0);
    (allGuru || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); })
      .forEach(function (g) { var o = el('option'); o.value = g.key || g.name; o.textContent = g.name; s.appendChild(o); });
    if (lama) s.value = lama;
    isiGuruLain();
  }
  // ---------- Surat Tugas untuk beberapa guru ----------
  var cachePegLain = {};                                      // data kepegawaian guru tambahan (terpisah dari cachePeg)
  function isiGuruLain() {                                    // daftar guru tambahan = semua guru kecuali yang dipilih utama
    isiPilihGuruTugas();
    var s = $('sg_guruLain'); if (!s) return;
    var utama = $('sg_guru') ? $('sg_guru').value : '', pilih = {};
    Array.prototype.forEach.call(s.options || [], function (o) { if (o.selected) pilih[o.value] = true; });
    s.innerHTML = '';
    (allGuru || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); })
      .forEach(function (g) { var k = g.key || g.name; if (k === utama) return; var o = el('option'); o.value = k; o.textContent = g.name; o.selected = !!pilih[k]; s.appendChild(o); });
    var kc = $('sg_guruKecuali');                             // daftar "guru yang tidak dimasukkan" (SK semua guru): semua guru, pilihan lama dipertahankan
    if (kc) {
      var pk = {}; Array.prototype.forEach.call(kc.options || [], function (o) { if (o.selected) pk[o.value] = true; });
      kc.innerHTML = '';
      (allGuru || []).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); })
        .forEach(function (g) { var k = g.key || g.name; var o = el('option'); o.value = k; o.textContent = g.name; o.selected = !!pk[k]; kc.appendChild(o); });
    }
  }
  function daftarGuruLain(d) {                                // [{name, nip, jab}] dari pilihan "Guru lain"
    return String(d.guruLain || '').split('\n').filter(Boolean).map(function (k) {
      var g = (allGuru || []).filter(function (x) { return (x.key || x.name) === k; })[0]; if (!g) return null;
      var p = cachePegLain[k] || {};
      return { name: g.name, nip: p.nip || '', jab: p.jabatan || 'Guru' };
    }).filter(Boolean);
  }
  function siapkanGuruLain(d) {                               // muat NIP/jabatan guru tambahan (sekali per guru)
    var ks = String(d.guruLain || '').split('\n').filter(function (k) { return k && !cachePegLain[k]; });
    return Promise.all(ks.map(function (k) {
      return db.ref(NODE_PEG + '/' + k).once('value').then(function (s) { cachePegLain[k] = s.val() || {}; }).catch(function () {});
    }));
  }
  // ---------- Data kepegawaian guru (disimpan sekali, terisi otomatis) ----------
  function setStatusPeg(teks, warna) { var e = $('sg_statusPeg'); if (e) { e.textContent = teks || ''; e.style.color = warna || '#6b7280'; } }
  function kosongkanPeg() { PEGAWAI.forEach(function (k) { var e = $('sg_' + k); if (e) e.value = ''; }); }
  function isiPeg(v) { PEGAWAI.forEach(function (k) { var e = $('sg_' + k); if (e) e.value = (v && v[k]) || ''; }); }
  function infoPeg(v) {
    var t = ''; try { t = v.updatedAt ? new Date(v.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; } catch (e) {}
    return '✅ Data guru dimuat' + (t ? ' (disimpan ' + t + (v.updatedBy ? ' oleh ' + v.updatedBy : '') + ')' : '') + '. Ubah lalu klik "Simpan Data Guru" bila ada perubahan.';
  }
  function saatGuruBerganti() {
    isiGuruLain();
    isiNomor(true).then(function () { preview(true); });
    pegSiap = false; kosongkanPeg(); setStatusPeg(''); sesuaikan();           // kosongkan dulu supaya data guru sebelumnya tidak terbawa
    var g = guruTerpilih();
    if (!g || g.semuaGuru) { preview(true); return; }
    if (!g.key) { setStatusPeg('Guru ini tidak punya key; data kepegawaian tidak bisa disimpan permanen.', '#b45309'); preview(true); return; }
    var k = g.key, masihGuruIni = function () { var e = $('sg_guru'); return !!e && e.value === (g.key || g.name); };
    if (cachePeg[k]) { pegSiap = true; isiPeg(cachePeg[k]); setStatusPeg(infoPeg(cachePeg[k])); preview(true); return; }
    setStatusPeg('Memuat data guru…');
    db.ref(NODE_PEG + '/' + k).once('value').then(function (snap) {
      if (!masihGuruIni()) return;                           // pengguna sudah memilih guru lain
      var v = snap.val(); pegSiap = true;
      if (v) { cachePeg[k] = v; isiPeg(v); setStatusPeg(infoPeg(v)); }
      else setStatusPeg('Belum ada data tersimpan untuk guru ini. Isi lalu klik "Simpan Data Guru" agar tidak perlu mengetik ulang.');
      preview(true);
    }).catch(function (err) {
      if (!masihGuruIni()) return;
      setStatusPeg('Gagal memuat data guru: ' + (err && err.message ? err.message : err), '#b91c1c'); preview(true);
    });
  }
  function simpanDataGuru() {
    if (!bolehGuru()) return toast('Hanya Admin & Kepala Madrasah!', true);
    var g = guruTerpilih(); if (!g) return toast('Pilih guru terlebih dahulu!', true);
    if (g.semuaGuru) return toast('Pilih jenis surat lain dan satu guru untuk menyimpan data kepegawaian.', true);
    if (!g.key) return toast('Guru ini tidak punya key; data tidak bisa disimpan.', true);
    if (!pegSiap) return toast('Data guru belum selesai dimuat (atau gagal dimuat). Pilih ulang guru dulu agar data tersimpan tidak tertimpa kosong.', true);
    if (isBusy('simpanDataGuru')) return toast('Sedang menyimpan...', false, 1500);
    var d = ambil(true), data = { updatedAt: new Date().toISOString(), updatedBy: currentUser.name }, btn = $('btnSimpanDataGuru');   // ambil(true): nilai mentah, termasuk kolom yang sedang disembunyikan
    PEGAWAI.forEach(function (k) { data[k] = d[k] || ''; });
    setBusy('simpanDataGuru', btn);
    db.ref(NODE_PEG + '/' + g.key).set(data, function (err) {
      clearBusy('simpanDataGuru', btn);
      if (err) return toast('Gagal simpan: ' + err.message, true);
      cachePeg[g.key] = data; delete cachePegLain[g.key]; setStatusPeg(infoPeg(data)); toast('✅ Data guru tersimpan!'); addLog('simpan_data_guru', g.name);
    });
  }

  // Tahun Pelajaran & Semester: default = yang aktif; tahun-tahun lama bisa dipilih untuk surat arsip/susulan.
  // Pilihan dibangun ulang HANYA bila tahun ajaran aktif berubah (pilihan Admin tidak tertimpa saat ganti jenis surat).
  function isiPilihanTA() {
    var sTa = $('sg_ta'), sSm = $('sg_smt'); if (!sTa || !sSm) return;
    var aktif = String(currentTahunAjaran || ''), m = aktif.match(/(\d{4})/), y0 = m ? parseInt(m[1], 10) : new Date().getFullYear();
    if (sTa.dataset.base !== aktif) {
      sTa.innerHTML = '';
      for (var y = y0 + 1; y >= y0 - 6; y--) {
        var v = y + '/' + (y + 1), o = el('option'); o.value = v; o.textContent = v + (v === aktif ? ' (aktif)' : (y > y0 ? ' (mendatang)' : '')); sTa.appendChild(o);
      }
      sTa.value = y0 + '/' + (y0 + 1);
      sTa.dataset.base = aktif;
    }
    var smAktif = String(currentSemesterAktif || '');
    if (sSm.dataset.base !== smAktif) {
      sSm.innerHTML = '';
      ['Ganjil', 'Genap'].forEach(function (v) { var o = el('option'); o.value = v; o.textContent = v + (v === smAktif ? ' (aktif)' : ''); sSm.appendChild(o); });
      sSm.value = smAktif === 'Genap' ? 'Genap' : 'Ganjil'; sSm.dataset.base = smAktif;
    }
  }
  // Jadwal/kelas guru di aplikasi hanya menyimpan data TERKINI (tanpa arsip per tahun ajaran): beri peringatan bila TA/semester dipilih lama.
  function catatanTA() {
    var n = $('sg_taInfo'); if (!n) return;
    var jenis = $('sg_jenis') ? $('sg_jenis').value : '', pakaiJadwal = ['sk-jadwal', 'sk-tugas', 'sk-tugas-semua', 'ket-aktif'].indexOf(jenis) >= 0;
    var lama = ($('sg_ta') && $('sg_ta').value && $('sg_ta').value !== String(currentTahunAjaran || '')) || ($('sg_smt') && $('sg_smt').value && $('sg_smt').value !== String(currentSemesterAktif || ''));
    if (pakaiJadwal && lama) { n.style.display = ''; n.textContent = '⚠ Daftar jadwal/kelas pada surat ini diambil dari jadwal TERKINI di aplikasi (belum ada arsip jadwal per tahun ajaran). Periksa isinya untuk tahun pelajaran/semester yang bukan aktif.'; }
    else { n.style.display = 'none'; n.textContent = ''; }
    var nk = $('sg_kepInfo'); if (nk) {
      var dk = { kepala: $('sg_kepala') ? $('sg_kepala').value : '', nipKepala: $('sg_nipKepala') ? $('sg_nipKepala').value : '' };
      if (kepalaInfo(dk).lain) { nk.style.display = ''; nk.textContent = 'ℹ Nama berbeda dari Kepala saat ini: tanda tangan digital Kepala TIDAK ditempel (ruang dikosongkan untuk tanda tangan basah). Isi NIP bila ada.'; }
      else { nk.style.display = 'none'; nk.textContent = ''; }
    }
  }

  function sesuaikan() {                                     // tampilkan hanya kolom yang relevan
    var j = JENIS[$('sg_jenis').value]; if (!j) return;
    Object.keys(FIELD).forEach(function (k) {
      var w = $('sg_w_' + k); if (w) w.style.display = j.f.indexOf(k) >= 0 ? '' : 'none';
    });
    if ($('sg_jenis').value === 'sk-pengangkatan') { var kus = $('sg_masa') && $('sg_masa').value === 'kustom'; ['mulai', 'selesai'].forEach(function (k) { var w2 = $('sg_w_' + k); if (w2) w2.style.display = kus ? '' : 'none'; }); var wTa = $('sg_w_ta'); if (wTa) wTa.style.display = ($('sg_masa') && $('sg_masa').value === 'ta') ? '' : 'none'; }
    isiPilihanTA(); catatanTA();
    { var kp = $('sg_kepala'), nk = $('sg_nipKepala'); if (kp) kp.placeholder = 'kosongkan = Kepala saat ini: ' + (MADRASAH.kepala_sekolah || '-'); if (nk) nk.placeholder = 'kosongkan = NIP Kepala saat ini'; }
    { var semuaG = $('sg_jenis').value === 'sk-tugas-semua', sg = $('sg_guru'); if (sg && sg.parentElement) sg.parentElement.style.display = semuaG ? 'none' : ''; }
    var t = $('sg_tanggal'); if (t && !t.value) t.value = tglLokal();
    var tb = $('sg_tembusan'); if (tb && tb.dataset.edit !== '1') tb.value = tembusanDefault($('sg_jenis').value);
    var ds = $('sg_dasar'); if (ds && ds.dataset.edit !== '1') ds.value = dasarDefault($('sg_jenis').value);
    var kl = $('sg_klas'); if (kl && kl.dataset.edit !== '1') kl.value = KLAS[$('sg_jenis').value] || 'KP.01';
  }
  // SK Pembagian Jadwal Mengajar: dasar hukum diringkas (tanpa akta yayasan, PP 55/2007, PP 74/2008, KMA 1006/2021 yang khusus pengangkatan).
  var DASAR_JADWAL = [0, 1, 4, 5, 9].map(function (i) { return DASAR_DEFAULT.split('\n')[i]; }).join('\n');
  function dasarDefault(jenis) { return (jenis === 'sk-jadwal' || jenis === 'sk-tugas' || jenis === 'sk-tugas-semua') ? DASAR_JADWAL : DASAR_DEFAULT; }
  function tembusanDefault(jenis) {
    var kemenag = 'Kepala Kantor Kementerian Agama Kabupaten Jember';
    if (jenis === 'sk-pengangkatan') return [kemenag, 'Kepala ' + titleCase(MADRASAH.nama), 'Yang bersangkutan', 'Arsip'].join('\n');
    return [YAYASAN.nama, kemenag, 'Yang bersangkutan', 'Arsip'].join('\n');
  }
  function placeholder(teks) {
    $('suratPreview').innerHTML = kopMadrasahHTML() + '<p class="text-muted" style="text-align:center;padding:40px 0;">' + esc(teks) + '</p>';
  }
  function modeBoleh(m) {
    if (m === 'siswa' || m === 'riwayat') return true;
    if (m === 'guru') return bolehGuru();
    var ek = EKSTRA[m]; try { return !!(ek && (!ek.boleh || ek.boleh())); } catch (e) { return false; }
  }
  function aturMode(m) {
    if (!modeBoleh(m)) m = 'siswa';
    mode = m;
    var ek = EKSTRA[m], rw = m === 'riwayat', baris = $('suratSiswaBaris'), panel = $('suratGuruPanel'), panelRw = $('suratRiwayatPanel');
    if (baris) baris.style.display = m === 'siswa' ? '' : 'none';
    if (panel) panel.style.display = m === 'guru' ? 'block' : 'none';
    Object.keys(EKSTRA).forEach(function (id) { var q = $('suratEkstra_' + id); if (q) q.style.display = id === m ? 'block' : 'none'; });
    // Preview dipakai bersama mode Siswa/Guru; mode tambahan punya tampilan sendiri; Riwayat Surat kini tab tersendiri.
    var pvc = $('suratPreviewContainer'); if (pvc) pvc.style.display = (ek || rw) ? 'none' : '';
    if (panelRw) panelRw.style.display = rw ? '' : 'none';
    ['siswa', 'guru'].concat(Object.keys(EKSTRA), ['riwayat']).forEach(function (x) {
      var b = $('suratTab_' + x); if (!b) return;
      b.style.background = x === m ? '#2563eb' : ''; b.style.color = x === m ? '#fff' : '';
    });
    if (rw) {
      try { if (typeof suratPage !== 'undefined') suratPage = 1; } catch (e) {}
      window.renderSuratRiwayat();
      try { if (typeof loadSuratRiwayat === 'function') loadSuratRiwayat(); } catch (e) {}       // segarkan daftar dari Firebase
      muatAgendaRiwayat().then(function () { if (mode === 'riwayat') window.renderSuratRiwayat(); });   // + Undangan Rapat & Surat Edaran Wali (Agenda)
      return;
    }
    if (ek) {
      var q2 = $('suratEkstra_' + m);
      try { if (q2 && !q2.dataset.siap) { q2.dataset.siap = '1'; if (ek.buat) ek.buat(q2); } if (ek.buka) ek.buka(q2); }
      catch (e) { console.error('[SI MAMBA] Tab ' + m + ' gagal dibuka:', e); }
      return;
    }
    if (m === 'guru') { isiDropdownGuru(); sesuaikan(); isiNomor(false); placeholder('Pilih guru dan jenis surat untuk melihat preview.'); }
    else {
      try { if (typeof selectedSiswaSurat !== 'undefined' && selectedSiswaSurat && typeof previewSurat === 'function') { previewSurat(); return; } } catch (e) {}
      placeholder('Pilih siswa dan jenis surat untuk melihat preview.');
    }
  }
  function saatHalamanDibuka() {
    if (!bangunUI()) return;
    var tab = $('suratTab'), ada = false;
    if (tab) {
      ['guru'].concat(Object.keys(EKSTRA)).forEach(function (id) {
        var b = $('suratTab_' + id), ok = modeBoleh(id); if (b) b.style.display = ok ? '' : 'none'; if (ok) ada = true;
      });
      tab.style.display = 'flex';                              // selalu tampil: tab Riwayat Surat ada untuk semua pengguna
    }
    alamatCache = {}; alamatMuat = {}; var cbA = $('suratAlamatBI'); if (cbA) cbA.checked = false; aturAlamatBox();   // data pribadi tidak dibawa antar kunjungan halaman
    aturMode('siswa');                                       // app.js sudah mereset preview; mulai dari mode siswa
  }

  // ---------- Isi surat (satu sumber untuk HTML & PDF) ----------
  function ambil(mentah) {
    var d = {};
    Object.keys(FIELD).forEach(function (k) {
      var e = $('sg_' + k);
      if (e && FIELD[k].t === 'multi') { d[k] = Array.prototype.filter.call(e.options || [], function (o) { return o.selected; }).map(function (o) { return o.value; }).join('\n'); return; }
      d[k] = e ? String(e.value || '').trim() : '';
    });
    // ta/smt hanya berlaku untuk jenis surat yang memuatnya (pilihan tersembunyi tidak boleh terbawa); SK Pengangkatan: hanya bila masa = per tahun ajaran
    if (mentah) return d;
    var jn = JENIS[$('sg_jenis') ? $('sg_jenis').value : '']; if (jn) {
      ['ta', 'smt', 'kepala', 'nipKepala'].forEach(function (k) { if (jn.f.indexOf(k) < 0) d[k] = ''; });
      if ($('sg_jenis').value === 'sk-pengangkatan' && d.masa !== 'ta') d.ta = '';
      PEGAWAI.forEach(function (k) { if (jn.f.indexOf(k) < 0) d[k] = ''; });   // kolom kepegawaian yang disembunyikan untuk jenis ini tidak ikut tercetak (mis. PegID/Status di SK Jadwal)
    }
    return d;
  }
  function kvGuru(g, d, lengkap) {
    var r = [['Nama', g.name]];
    if (d.nip) r.push(['NIP / NIY', d.nip]);
    if (d.nuptk) r.push(['PegID', d.nuptk]);
    if (lengkap && d.ttl) r.push(['Tempat, Tgl Lahir', d.ttl]);
    if (lengkap && d.pend) r.push(['Pendidikan', d.pend]);
    r.push(['Jabatan', d.jabatan || 'Guru']);
    if (d.status) r.push(['Status', d.status]);
    return r;
  }
  // Logo Yayasan: berkas TERSENDIRI (bukan logo madrasah). Letakkan di logo/logo-yayasan.png.
  // Bila berkas belum ada, kop yayasan tampil tanpa logo (tidak pernah memakai logo madrasah).
  var LOGO_YAYASAN = 'logo/logo-yayasan.png';
  var LOGO_MAKS_PX = 320;                                     // sisi terpanjang logo di PDF (27 mm @ ~300 dpi)
  var logoYysCache;
  function muatLogoYayasan() {
    if (logoYysCache !== undefined) return Promise.resolve(logoYysCache);
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        try {
          var sk = Math.min(1, LOGO_MAKS_PX / Math.max(im.naturalWidth, im.naturalHeight));   // perkecil: logo hanya tampil 27 mm di PDF
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * sk)); c.height = Math.max(1, Math.round(im.naturalHeight * sk));
          var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height);   // kertas putih: JPEG jauh lebih kecil dari PNG
          logoYysCache = { data: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height };
        } catch (e) { logoYysCache = null; }
        res(logoYysCache);
      };
      im.onerror = function () { logoYysCache = null; res(null); };
      im.src = LOGO_YAYASAN;
    });
  }
  function kopYayasanHTML() {
    var img = '<img src="' + LOGO_YAYASAN + '" alt="Logo Yayasan" style="width:92px;height:92px;object-fit:contain;" onerror="this.style.visibility=\'hidden\'">';
    var serif = 'font-family:\'Times New Roman\',Times,serif;', sans = 'font-family:Arial,Helvetica,sans-serif;';
    return '<div style="margin-bottom:14px;">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<div style="flex:0 0 92px;">' + img + '</div>' +
      '<div style="flex:1;text-align:center;line-height:1.25;">' +
      '<div style="' + serif + 'font-size:23px;font-weight:700;white-space:nowrap;">' + esc(YAYASAN.kopNama) + '</div>' +
      '<div style="' + serif + 'font-size:12.5px;">' + esc(YAYASAN.kopSK) + '</div>' +
      '<div style="' + serif + 'font-size:12.5px;">' + esc(YAYASAN.kopAkte) + '</div>' +
      '<div style="' + sans + 'font-size:13px;font-weight:700;">' + esc(YAYASAN.kopLembaga) + '</div></div></div>' +
      '<div style="' + sans + 'border:1px solid #000;border-radius:3px;padding:5px 10px;margin-top:6px;font-size:11px;text-align:center;">' + esc(YAYASAN.kopJalan) + '</div></div>';
  }
  // Menggambar kop yayasan di PDF; mengembalikan koordinat y bagian bawah kop.
  function kopYayasanPdf(doc, pw, logo) {
    var ukuran = 27, x0 = 20, y0 = 11, xr = pw - 20, xt = x0 + ukuran + 3, tengah = (xt + xr) / 2, lebarTeks = xr - xt, y = 17;
    if (logo && logo.data) {
      try { var r = logo.w / logo.h, lw = r >= 1 ? ukuran : ukuran * r, lh = r >= 1 ? ukuran / r : ukuran; doc.addImage(logo.data, 'JPEG', x0 + (ukuran - lw) / 2, y0 + (ukuran - lh) / 2, lw, lh, undefined, 'FAST'); }
      catch (e) { console.error('[SI MAMBA] Gagal menambah logo yayasan:', e); }
    }
    function baris(teks, font, gaya, ukur, lebarMaks, dy) {            // perkecil huruf bila melebihi lebar
      doc.setFont(font, gaya); doc.setFontSize(ukur);
      while (doc.getTextWidth(teks) > lebarMaks && ukur > 6) { ukur -= 0.25; doc.setFontSize(ukur); }
      doc.text(teks, tengah, y, { align: 'center' }); y += dy;
    }
    baris(YAYASAN.kopNama, 'times', 'bold', 15, lebarTeks, 5.6);
    baris(YAYASAN.kopSK, 'times', 'normal', 9.5, lebarTeks, 4.6);
    baris(YAYASAN.kopAkte, 'times', 'normal', 9.5, lebarTeks, 4.8);
    baris(YAYASAN.kopLembaga, 'helvetica', 'bold', 10, lebarTeks, 0);
    var bt = Math.max(y + 3, y0 + ukuran + 3), bh = 8;
    doc.setDrawColor(0); doc.setLineWidth(0.3); doc.roundedRect(20, bt, pw - 40, bh, 1, 1);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    while (doc.getTextWidth(YAYASAN.kopJalan) > pw - 44 && doc.getFontSize() > 6) doc.setFontSize(doc.getFontSize() - 0.25);
    doc.text(YAYASAN.kopJalan, pw / 2, bt + 5.3, { align: 'center' });
    doc.setFont(undefined, 'normal'); doc.setFontSize(10);
    return bt + bh;
  }
  // ---- KOP MADRASAH (logo lembaga) -- anti tumpang tindih ----
  // Sebelumnya teks kop dipusatkan di tengah HALAMAN, sehingga baris alamat / telp yang panjang
  // melebar sampai ke area logo di kiri. Kini teks dipusatkan di kolom di KANAN logo, dan baris
  // yang terlalu panjang diperkecil / dipecah agar tidak pernah masuk ke kotak logo.
  var LOGO_MADRASAH = 'logo/logo-lembaga.png';
  function muatGambarInfo(src) {                                  // -> {data,w,h,fmt} atau null
    return new Promise(function (res) {
      if (!src) return res(null);
      var im = new Image();
      im.onload = function () {
        var sk = Math.min(1, LOGO_MAKS_PX / Math.max(im.naturalWidth, im.naturalHeight)), data;
        try {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * sk)); c.height = Math.max(1, Math.round(im.naturalHeight * sk));
          var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height); data = c.toDataURL('image/jpeg', 0.88);
          res({ data: data, w: c.width, h: c.height, fmt: 'JPEG' });
        } catch (e) { res(null); }
      };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  function muatLogoMadrasah(l) {                                  // l = hasil v4LoadLogoForPdf() (bentuk apa pun) -> info logo
    var src = typeof l === 'string' ? l : (l && (l.data || l.dataUrl || l.base64 || l.src)) || '';
    return muatGambarInfo(src).then(function (r) { return r || muatGambarInfo(LOGO_MADRASAH); });
  }
  function kopMadrasahPdf(doc, pw, logo) {                        // mengembalikan y garis bawah kop (>= 40)
    var ukuran = 26, x0 = 20, y0 = 10, xr = pw - 20, xt = x0 + ukuran + 4, tengah = (xt + xr) / 2, lebarTeks = xr - xt, y = 16;
    if (logo && logo.data) {
      try { var r = logo.w / logo.h, lw = r >= 1 ? ukuran : ukuran * r, lh = r >= 1 ? ukuran / r : ukuran; doc.addImage(logo.data, logo.fmt || 'PNG', x0 + (ukuran - lw) / 2, y0 + (ukuran - lh) / 2, lw, lh, undefined, 'FAST'); }
      catch (e) { console.error('[SI MAMBA] Gagal menambah logo madrasah:', e); }
    }
    function baris(teks, gaya, ukur, dy, boleh2) {                // perkecil dulu (min 8pt); bila masih panjang, pecah ke beberapa baris
      if (!teks) return;
      doc.setFont('helvetica', gaya); doc.setFontSize(ukur);
      while (doc.getTextWidth(teks) > lebarTeks && ukur > (boleh2 ? 8 : 6)) { ukur -= 0.25; doc.setFontSize(ukur); }
      var rs = doc.getTextWidth(teks) > lebarTeks ? doc.splitTextToSize(teks, lebarTeks) : [teks];
      rs.forEach(function (t) { doc.text(t, tengah, y, { align: 'center' }); y += dy; });
    }
    baris(String(MADRASAH.nama || '').toUpperCase(), 'bold', 16, 5.5, false);
    if (MADRASAH.nsm) baris('NSM: ' + MADRASAH.nsm, 'bold', 10, 4.6, false);
    baris(MADRASAH.alamat, 'normal', 10, 4.4, true);
    var kontak = [];
    if (MADRASAH.telp) kontak.push('Telp: ' + MADRASAH.telp);
    if (MADRASAH.email) kontak.push('Email: ' + MADRASAH.email);
    if (MADRASAH.website) kontak.push('Web: ' + MADRASAH.website);
    baris(kontak.join('  |  '), 'normal', 10, 4.4, true);
    var yb = Math.max(y + 0.5, y0 + ukuran + 2, 38);
    doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(20, yb, pw - 20, yb); doc.line(20, yb + 2, pw - 20, yb + 2);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    return yb + 2;
  }
  function kopMadrasahHTML() { return generateKopSuratHTML(); }   // satu sumber: app.js
  // ---- PRATINJAU CETAK (tampilan seperti print preview) ----
  // Dibuka dari tombol Preview: kertas A4/F4 di atas latar abu-abu, zoom, Cetak (dialog print browser), Download PDF.
  var kertasTerakhir = 'A4';
  // TANDA PENCETAK: setiap cetakan (PDF & cetak dari pratinjau) memuat baris kecil "Dicetak oleh: nama (peran) · waktu".
  function teksPencetak() {
    var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null, peran = 'Guru';
    try {
      if (isAdmin()) peran = 'Admin'; else if (isKepsek()) peran = 'Kepala Madrasah';
      else if (isWaliKelasAssigned()) peran = 'Wali Kelas ' + u.waliKelasOf; else if (isWaliKelas()) peran = 'Wali Kelas';
    } catch (e) { }
    var wkt = new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, '.');
    return 'Dicetak oleh: ' + ((u && u.name) || '-') + ' (' + peran + ') · ' + wkt + ' WIB';
  }
  function tandaiPencetakPdf(doc, xKiri) {
    var ph = doc.internal.pageSize.getHeight(), t = teksPencetak();
    for (var i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(110);
      doc.text(t, xKiri, ph - 11);
    }
    doc.setTextColor(0);
  }
  window.SGCetakOleh = { teks: teksPencetak, pdf: tandaiPencetakPdf };
  // FONT NASKAH PENETAPAN (PMA 12/2026: Bookman Old Style 12): SK Pengangkatan & SK Jadwal. File di fonts/ (subset Latin ~21 KB per gaya),
  // dimuat sekali per sesi. Gagal dimuat -> PDF tetap jadi memakai Arial.
  var JENIS_BOOKMAN = ['sk-pengangkatan', 'sk-jadwal', 'sk-tugas', 'sk-tugas-semua'], bookmanB64 = null;
  function bufKeB64(buf) {
    var b = new Uint8Array(buf), s = '', n = 0x8000;
    for (var i = 0; i < b.length; i += n) s += String.fromCharCode.apply(null, b.subarray(i, i + n));
    return btoa(s);
  }
  function pasangBookman(doc) {
    if (!bookmanB64) bookmanB64 = Promise.all(['regular', 'bold'].map(function (g) {
      return fetch('fonts/bookman-old-style-' + g + '.ttf').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(bufKeB64);
    })).catch(function (e) { console.warn('[SI MAMBA] Font Bookman Old Style gagal dimuat, memakai Arial:', e); try { toast('Font Bookman tidak termuat (' + (e && e.message || e) + '), PDF memakai Arial. Pastikan folder fonts/ ikut diunggah.', true); } catch (_) {} bookmanB64 = null; return null; });
    return bookmanB64.then(function (b) {
      if (!b) return false;
      try {
        doc.addFileToVFS('BookmanOldStyle-Regular.ttf', b[0]); doc.addFont('BookmanOldStyle-Regular.ttf', 'BookmanOldStyle', 'normal');
        doc.addFileToVFS('BookmanOldStyle-Bold.ttf', b[1]); doc.addFont('BookmanOldStyle-Bold.ttf', 'BookmanOldStyle', 'bold');
        doc.setFont('BookmanOldStyle', 'normal'); return doc.getFont().fontName === 'BookmanOldStyle';
      } catch (e) { console.warn('[SI MAMBA] Font Bookman gagal dipasang ke PDF:', e); try { toast('Font Bookman gagal dipasang ke PDF (' + (e && e.message || e) + '), memakai Arial.', true); } catch (_) {} return false; }
    });
  }
  // Gaya kertas pratinjau = gaya PDF (Arial 12 pt, jarak baris ~6,3 mm, judul tebal 13 pt, kop selebar margin 2 cm).
  var SG_CSS = '.sgKertas{font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:6.3mm;color:#000;}' +
    '.sgKertas .judul-surat{text-align:center;font-weight:700;font-size:13pt;line-height:5.5mm;margin:0;}' +
    '.sgKertas .nomor-surat{text-align:center;font-weight:400;font-size:12pt;margin:0 0 3mm;}' +
    '.sgKertas .body p{margin:0 0 2mm;}.sgKertas .kop-surat{margin-left:-10mm;}' +
    "@font-face{font-family:'Bookman Old Style';src:url('fonts/bookman-old-style-regular.ttf');font-weight:400;}" +
    "@font-face{font-family:'Bookman Old Style';src:url('fonts/bookman-old-style-bold.ttf');font-weight:700;}" +
    ".sgBookman,.sgBookman .judul-surat,.sgBookman .body,.sgBookman .footer{font-family:'Bookman Old Style',Bookman,'URW Bookman',serif;}";
  function bukaPratinjau(kertas, jenisRiwayat, langsungCetak) {                // jenisRiwayat (string) diisi bila dibuka dari Riwayat Surat
    var isi = $('suratPreview'); if (!isi) return;
    tutupPratinjau();
    var f4 = kertas === 'F4', tinggi = f4 ? 330 : 297, guru = mode !== 'siswa', dariRiwayat = jenisRiwayat !== undefined;
    var pad = '20mm 20mm 25mm 30mm', margin = '20mm 20mm 25mm 30mm';   // PMA 12/2026: atas 2, kanan 2, bawah 2,5, kiri 3 cm
    var o = el('div', null, 'position:fixed;inset:0;z-index:99999;background:#525659;display:flex;flex-direction:column;font-family:Arial,Helvetica,sans-serif;');
    o.id = 'sgPrevOverlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Pratinjau cetak');
    var bar = el('div', null, 'flex:0 0 auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px;background:#323639;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.4);');
    var jdl = el('div', null, 'font-size:14px;font-weight:700;flex:1;min-width:140px;'); jdl.textContent = 'Pratinjau Cetak · ' + (f4 ? 'F4' : 'A4');
    bar.appendChild(jdl);
    function tb(label, fn, kelas) { var b = el('button', kelas || 'btn btn-soft'); b.type = 'button'; b.innerHTML = label; b.addEventListener('click', fn); bar.appendChild(b); return b; }   // kelas tombol yang sama dengan tombol di menu
    var zl = el('span', null, 'font-size:13px;min-width:44px;text-align:center;');
    var zoom = 1;
    function setZoom(z) { zoom = Math.max(0.3, Math.min(2, z)); kertasEl.style.zoom = zoom; zl.textContent = Math.round(zoom * 100) + '%'; }
    function fit() { setZoom(Math.min(1, (window.innerWidth - 24) / (210 * 96 / 25.4))); }
    tb('−', function () { setZoom(zoom - 0.1); }); bar.appendChild(zl); tb('+', function () { setZoom(zoom + 0.1); }); tb('Pas', fit);
    var sibukKunci = false;
    tb('🖨️ Cetak', function () {                                // Surat baru (bukan dari Riwayat): kunci nomor dulu (counter +1) agar nomor di kertas = nomor tercatat
      if (dariRiwayat || (mode !== 'siswa' && mode !== 'guru')) return cetakPratinjau(kertasEl, f4, margin);
      if (sibukKunci) return toast('Sedang mengunci nomor surat…', false, 1500);
      sibukKunci = true;
      var kunci;
      try {
        if (mode === 'siswa') {
          var sw = (typeof selectedSiswaSurat !== 'undefined') ? selectedSiswaSurat : null, jn = $('suratJenisSelect').value;
          if (!sw) { sibukKunci = false; return cetakPratinjau(kertasEl, f4, margin); }
          var iso = tglSuratSiswa(jn);
          kunci = kunciNomorSiswa(jn, iso, kunciSiswa(sw, jn, iso)).then(function () { return window.simpanSurat ? simpanSuratOtomatis() : null; });   // setNomorPreview ikut memperbarui nomor di jendela ini
        } else {
          var jg = $('sg_jenis').value, dg = ambil();
          kunci = pastikanNomor(jg, dg).then(function (nomor) {
            var en = kertasEl.querySelector('.nomor-surat'); if (en && nomor) en.textContent = 'NOMOR: ' + nomor;
            return simpan(true);                                         // masuk Riwayat Surat otomatis
          });
        }
      } catch (e) { kunci = Promise.reject(e); }
      Promise.resolve(kunci).then(function () { sibukKunci = false; cetakPratinjau(kertasEl, f4, margin); }, function (e) {
        sibukKunci = false;
        toast('❌ Nomor otomatis gagal: ' + (e && e.message ? e.message : e) + '. Cek koneksi internet atau Firebase Rules node nomor_surat. Surat belum dicetak.', true);
      });
    }, 'btn btn-primary');
    if (!dariRiwayat && (mode === 'siswa' || mode === 'guru')) tb('📥 Download PDF', function () { if (mode === 'siswa') window.downloadSuratPDF(); else unduhPDF(); }, 'btn btn-success');
    tb('✕ Tutup', tutupPratinjau, 'btn btn-danger');
    o.appendChild(bar);
    var area = el('div', null, 'flex:1 1 auto;overflow:auto;padding:16px 12px 40px;text-align:center;-webkit-overflow-scrolling:touch;');
    var kertasEl = el('div', null, 'display:block;width:210mm;min-height:' + tinggi + 'mm;margin:0 auto;box-sizing:border-box;background:#fff;color:#000;text-align:left;padding:' + pad + ';' +
      "box-shadow:0 2px 12px rgba(0,0,0,.5);" +
      'background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(' + tinggi + 'mm - 1px),#cbd5e1 calc(' + tinggi + 'mm - 1px),#cbd5e1 ' + tinggi + 'mm);');
    var jenisBk = dariRiwayat ? String(jenisRiwayat || '').replace(/^guru-/, '') : (guru ? ($('sg_jenis') || {}).value : '');   // font Bookman mengikuti jenis surat yang tersimpan
    kertasEl.className = 'sgKertas' + (JENIS_BOOKMAN.indexOf(jenisBk) >= 0 ? ' sgBookman' : '');
    kertasEl.innerHTML = isi.innerHTML;
    kertasEl.style.position = 'relative';
    var co = document.createElement('div'); co.className = 'sgCetakOleh'; co.textContent = teksPencetak();
    co.style.cssText = 'position:absolute;left:30mm;bottom:8mm;font-size:7pt;line-height:1;color:#6b7280;';
    kertasEl.appendChild(co);
    var gy = document.createElement('style'); gy.textContent = SG_CSS; o.appendChild(gy);
    area.appendChild(kertasEl); o.appendChild(area);
    document.body.appendChild(o);
    pratinjauState = { overflow: document.body.style.overflow };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', escPratinjau);
    fit();
    if (langsungCetak && dariRiwayat) setTimeout(function () { cetakPratinjau(kertasEl, f4, margin); }, 150);   // tombol 🖨️ di Riwayat: langsung ke dialog cetak
  }
  var pratinjauState = null;
  function escPratinjau(e) { if (e.key === 'Escape') tutupPratinjau(); }
  function tutupPratinjau() {
    var o = $('sgPrevOverlay'); if (o) o.remove();
    if (pratinjauState) { document.body.style.overflow = pratinjauState.overflow; pratinjauState = null; }
    document.removeEventListener('keydown', escPratinjau);
  }
  // PERBAIKAN kop terpotong: kop memakai margin-left:-10mm (agar selebar margin 2 cm seperti PDF). Chrome memotong apa pun yang keluar dari area
  // @page, jadi 10 mm kiri kop (logo & garis) hilang. Solusi: @page kiri 20 mm + padding-left 10 mm pada body; isi tetap mulai di 30 mm,
  // kop mulai di 20 mm DI DALAM area cetak (tidak terpotong).
  function cetakPratinjau(kertasEl, f4, margin) {
    var klon = kertasEl.cloneNode(true), lama = klon.querySelector('.sgCetakOleh'); if (lama) lama.remove();   // di kertas cetak, tanda pencetak diulang di tiap halaman lewat @page margin box (@bottom-left; Chrome 131+)
    var isiCetak = klon.innerHTML;
    var fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(fr);
    var d = fr.contentWindow.document;
    var css = Array.prototype.map.call(document.querySelectorAll('link[rel="stylesheet"],style'), function (n) { return n.outerHTML; }).join('');
    d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><base href="' + document.baseURI + '"><title>Surat</title>' + css +
      '<style>@page{size:210mm ' + (f4 ? 330 : 297) + 'mm;margin:20mm 20mm 25mm 20mm}html,body{margin:0;padding:0;background:#fff;}body{padding-left:10mm;box-sizing:border-box;}p,li,tr,img,.judul-surat,.nomor-surat,.footer{break-inside:avoid;page-break-inside:avoid;}p,li{orphans:2;widows:2;}' +
      SG_CSS + '@page{@bottom-left{content:"' + teksPencetak().replace(/[\\"]/g, '\\$&') + '";font:7pt Arial,sans-serif;color:#6b7280;padding-left:10mm;vertical-align:top;padding-top:3mm;}}</style></head><body class="' + kertasEl.className + '">' + isiCetak + '</body></html>');
    d.close();
    var imgs = Array.prototype.slice.call(d.images || []);
    var tunggu = Promise.all(imgs.map(function (im) { return im.complete ? 1 : new Promise(function (r) { im.onload = im.onerror = r; }); }));
    Promise.race([tunggu, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('❌ Gagal membuka dialog cetak.', true); }
      setTimeout(function () { if (fr.parentNode) fr.parentNode.removeChild(fr); }, 60000);
    });
  }
  function pushMengingat(B, d) {
    B.push({ t: 'p', s: 'Mengingat :', b: true });
    (d.dasar || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x, i) { B.push({ t: 'ol', k: (i + 1) + '.', s: x }); });
  }
  function titleCase(x) { return String(x || '').toLowerCase().replace(/(^|[\s(\/-])([a-z])/g, function (m0, a0, b0) { return a0 + b0.toUpperCase(); }); }
  function tanpaGelar(n) {                                   // PMA 12/2026: nama penandatangan/penerima tugas ditulis tanpa gelar
    var x = String(n || '').split(',')[0].trim();
    x = x.replace(/^((prof|dr|drs|dra|ir)\.?\s+)+/i, '');
    var t = x.split(/\s+/);
    while (t.length > 1 && /^(s|m|d)\.[a-z.]+$/i.test(t[t.length - 1])) t.pop();
    return titleCase(t.join(' '));
  }
  function kunciNama(n) { return tanpaGelar(n).toLowerCase().replace(/\s+/g, ' '); }   // pencocokan nama: tanpa gelar, huruf kecil, spasi tunggal
  function peringatTugasTakCocok(S) {
    if (S && S.tugasTakCocok && S.tugasTakCocok.length)
      toast('⚠ Baris "Tugas tambahan per guru" tidak cocok dengan nama guru mana pun dan TIDAK tercetak: ' + S.tugasTakCocok.join(', ') + '. Samakan penulisan nama dengan daftar guru.', true, 7000);
  }
  function tembusanBlok(arr) {                               // 1 penerima: tanpa nomor; >1: bernomor, ';' dan 'dan'
    var a = (arr || []).map(function (x) { return String(x).trim().replace(/[;.\s]+$/, ''); }).filter(Boolean);
    if (!a.length) return null;
    if (a.length === 1) return { judul: 'Tembusan', nomor: false, baris: [a[0]] };
    return { judul: 'Tembusan:', nomor: true, baris: a.map(function (x, k) { return x + (k === a.length - 1 ? '.' : (k === a.length - 2 ? '; dan' : ';')); }) };
  }
  // ---------- Penomoran otomatis ----------
  var simpanSuratOtomatis = function () { return Promise.resolve(false); };   // diisi di blok surat siswa (simpanSurat(true))
  var nomorToken = 0;
  function kodeJabatan(jenis) { return jenis === 'sk-pengangkatan' ? KODE.yayasan : KODE.kepala; }
  function kategoriNomor(jenis) { if (jenis === 'surat-keluar') return 'B'; if (jenis === 'panggilan') return 'SP'; return (jenis === 'sk-pengangkatan' || jenis === 'sk-jadwal' || jenis === 'sk-tugas' || jenis === 'sk-tugas-semua') ? 'SK' : (jenis === 'surat-tugas' ? 'ST' : 'SKET'); }
  function bagianTanggal(d) { var iso = d.tanggal || tglLokal(); return { yy: iso.slice(0, 4), mm: iso.slice(5, 7) }; }
  function kunciCounter(jenis, yy) { return 'nomor_surat/' + yy + '/' + (kodeJabatan(jenis) + '_' + kategoriNomor(jenis)).replace(/[^A-Za-z0-9_-]/g, '_'); }
  function susunNomor(jenis, n, d) {
    var t = bagianTanggal(d), p = [(n < 10 ? '00' : n < 100 ? '0' : '') + n, kodeJabatan(jenis), d.klas || KLAS[jenis] || 'KP.01'];
    if (jenis === 'surat-keluar' && !d.internal) p.unshift('B');                // PMA 12/2026 Lampiran Tata Penomoran huruf e: korespondensi eksternal diawali kategori keamanan (B = biasa)
    if (kategoriNomor(jenis) === 'SKET') p.push('SKet');
    p.push(t.mm, t.yy);
    return p.join('/');
  }
  function setInfoNomor(teks, warna) { var e = $('sg_nomorInfo'); if (e) { e.textContent = teks || ''; e.style.color = warna || '#6b7280'; } }
  var nomorTunggu = null;                                    // promise isiNomor terakhir: Simpan/Download menunggu hitungan nomor selesai
  function batasWaktu(p, ms, pesan) {                        // gagal bila p tak selesai dalam ms (koneksi putus / transaction menggantung)
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error(pesan || 'waktu habis')); }, ms);
      p.then(function (v) { clearTimeout(t); res(v); }, function (er) { clearTimeout(t); rej(er); });
    });
  }
  // Naikkan counter (+1, atomik): dipakai surat guru, surat siswa, dan SIMambaNomor.kunci. Offline / lebih dari 15 dtk -> ditolak dengan pesan.
  // Catatan: bila batas waktu habis lalu koneksi pulih, transaction yang tertunda tetap bisa tercatat (nomor itu terlewat, tidak terpakai).
  function naikkanCounter(jenis, yy) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.reject(new Error('perangkat sedang offline'));
    return batasWaktu(new Promise(function (res, rej) {
      db.ref(kunciCounter(jenis, yy)).transaction(function (cur) { return (parseInt(cur, 10) || 0) + 1; }, function (err, committed, snap) {
        if (err || !committed) return rej(err || new Error('penomoran dibatalkan'));
        res(snap.val());
      });
    }), 15000, 'koneksi lambat/terputus (waktu habis 15 detik)');
  }
  function isiNomor(force) {                                 // tampilkan nomor berikutnya (belum dikunci)
    var e = $('sg_nomor'), j = $('sg_jenis'); if (!e || !j) return Promise.resolve();
    if (!force && (e.dataset.manual === '1' || e.dataset.final === '1')) return Promise.resolve();
    var jenis = j.value, d = ambil(), t = bagianTanggal(d), tok = ++nomorToken;
    e.dataset.manual = '0'; e.dataset.final = '0'; e.dataset.auto = '0';
    e.value = '';                                            // nomor surat sebelumnya tidak boleh terbaca sebagai nomor manual selama menghitung
    setInfoNomor('Menghitung nomor otomatis…');
    nomorTunggu = batasWaktu(db.ref(kunciCounter(jenis, t.yy)).once('value'), 10000, 'waktu habis membaca counter').then(function (snap) {
      if (tok !== nomorToken) return;
      var n = (parseInt(snap.val(), 10) || 0) + 1;
      e.value = susunNomor(jenis, n, d); e.dataset.auto = '1';
      setInfoNomor('🔢 Nomor otomatis (urutan ke-' + n + ' tahun ' + t.yy + '). Dikunci saat Simpan / Download PDF. Ketik manual bila ingin mengganti.');
    }).catch(function (err) {
      if (tok !== nomorToken) return;
      e.value = '';
      setInfoNomor('Gagal membaca penomoran (' + (err && err.message ? err.message : err) + '). Isi nomor manual, atau izinkan node "nomor_surat" di Firebase Rules.', '#b91c1c');
    });
    return nomorTunggu;
  }
  function pastikanNomor(jenis, d) {                         // kunci nomor (counter +1) hanya sekali per surat
    return Promise.resolve(nomorTunggu).then(function () {   // tunggu hitungan nomor terakhir selesai dulu
      var e = $('sg_nomor');
      if (!e || e.dataset.auto !== '1') return e ? e.value.trim() : '';
      var t = bagianTanggal(d);
      return naikkanCounter(jenis, t.yy).then(function (n) {
        var nomor = susunNomor(jenis, n, d);
        e.value = nomor; e.dataset.auto = '0'; e.dataset.final = '1';
        setInfoNomor('✅ Nomor ' + nomor + ' sudah dikunci untuk surat ini.', '#047857');
        return nomor;
      });
    });
  }
  // Tanggal surat diubah SESUDAH nomor terkunci: bulan/tahun di nomor tidak ikut berubah -> beri peringatan.
  function cekNomorTanggal() {
    var e = $('sg_nomor'); if (!e || e.dataset.final !== '1') return;
    var t = bagianTanggal(ambil()), p = e.value.trim().split('/');
    if (p.length >= 2 && (p[p.length - 2] !== t.mm || p[p.length - 1] !== t.yy))
      setInfoNomor('⚠ Nomor ini sudah terkunci untuk bulan/tahun ' + p[p.length - 2] + '/' + p[p.length - 1] + ', tidak sama dengan tanggal surat. Kosongkan kolom Nomor untuk meminta nomor baru (nomor lama tidak terpakai).', '#b45309');
  }
  function kvTugas(g, d) {
    var r = [['Nama', tanpaGelar(g.name)]];
    if (d.nip) r.push(['NIP / NIY', d.nip]);
    r.push(['Jabatan', d.jabatan || 'Guru']);
    return r;
  }
  // Kepala Madrasah penandatangan: kosong = Kepala saat ini (data MADRASAH). Bila Admin mengisi nama yang BERBEDA (surat tahun lama), NIP tidak
  // boleh jatuh ke NIP Kepala sekarang (jadi '-' bila tidak diisi) dan tanda tangan digital Kepala sekarang tidak ditempel (lain = true).
  function kepalaInfo(d) {
    var cur = String(MADRASAH.kepala_sekolah || '').trim(), nm = String((d && d.kepala) || '').trim(), np = String((d && d.nipKepala) || '').trim();
    var lain = !!nm && nm.toLowerCase() !== cur.toLowerCase();
    return { nama: nm || cur, nip: lain ? (np || '-') : (np || MADRASAH.nip_kepala_sekolah), lain: lain };
  }
  function kvKepala(d) {
    var k = kepalaInfo(d);
    return [['Nama', k.nama], ['NIP', k.nip], ['Jabatan', 'Kepala ' + MADRASAH.nama]];
  }
  // Masa berlaku SK pengangkatan: kembalikan {a, b} (ISO) atau null bila tidak dibatasi.
  function masaSK(d) {
    var iso = d.tanggal || tglLokal(), y = parseInt(String(iso).slice(0, 4), 10);
    if (d.masa === 'tahun') return { a: y + '-01-01', b: y + '-12-31' };
    if (d.masa === 'ta') {
      var m0 = String(d.ta || currentTahunAjaran || '').match(/(\d{4})/), y0 = m0 ? parseInt(m0[1], 10) : y;
      return { a: y0 + '-07-01', b: (y0 + 1) + '-06-30' };
    }
    if (d.masa === 'kustom' && d.mulai && d.selesai) return { a: d.mulai, b: d.selesai };
    return null;
  }
  function susun(jenis, d, g) {
    var m = MADRASAH.nama, mU = m.toUpperCase(), ta = (d.ta || currentTahunAjaran) + ' Semester ' + (d.smt || currentSemesterAktif);
    var tgl = fmtTgl(d.tanggal) || fmtTgl(tglLokal());
    var S = { judul: [], tentang: [], nomor: d.nomor || TITIK, blok: [], tempat: tempatSurat(), tanggal: tgl,
              ttd: 'Kepala ' + titleCase(m), penanda: tanpaGelar(kepalaInfo(d).nama), kepalaLain: kepalaInfo(d).lain, sk: false, yys: false, tembusan: [] };
    var B = S.blok, tmt = fmtTgl(d.tmt), jab = d.jabatan || 'Guru', jadwal = [], kep = d.keperluan || 'kelengkapan administrasi';
    function pembukaSK(jabatanPembentuk) {
      B.push({ t: 'p', s: 'DENGAN RAHMAT TUHAN YANG MAHA ESA', b: true, c: true });
      B.push({ t: 'p', s: jabatanPembentuk + ',', b: true, c: true });
    }
    switch (jenis) {
      case 'sk-pengangkatan':
        var jabYys = 'KETUA ' + YAYASAN.nama.toUpperCase();
        S.yys = true; S.ttd = 'Ketua ' + YAYASAN.nama; S.penanda = tanpaGelar(d.ketuaYys || YAYASAN.ketua);
        S.judul = ['KEPUTUSAN KETUA YAYASAN PENDIDIKAN ISLAM SIROJUL ULUM']; S.garis = true; S.tentang = ['PENGANGKATAN GURU PADA', mU];
        pembukaSK(jabYys);
        B.push({ t: 'p', s: 'Menimbang :', b: true });
        B.push({ t: 'ol', k: 'a.', s: 'bahwa untuk kelancaran penyelenggaraan kegiatan belajar mengajar di ' + m + ' perlu mengangkat guru;' });
        B.push({ t: 'ol', k: 'b.', s: 'bahwa nama yang tercantum dalam keputusan ini dinilai memenuhi syarat dan layak diangkat sebagai guru;' });
        pushMengingat(B, d);
        B.push({ t: 'p', s: 'MEMUTUSKAN', b: true, c: true });
        B.push({ t: 'p', s: 'Menetapkan : KEPUTUSAN ' + jabYys + ' TENTANG PENGANGKATAN GURU PADA ' + mU + '.', b: true });
        B.push({ t: 'p', s: 'KESATU : Mengangkat saudara/i:' });
        B.push({ t: 'kv', r: kvGuru(g, d, true) });
        B.push({ t: 'p', s: 'sebagai ' + jab + ' di ' + m + ' terhitung mulai tanggal ' + T(tmt) + '.' });
        B.push({ t: 'p', s: 'KEDUA : Yang bersangkutan bertugas melaksanakan kegiatan pembelajaran dan tugas lain yang diberikan Kepala Madrasah sesuai ketentuan yang berlaku.' });
        var masa = masaSK(d);
        if (masa) {
          B.push({ t: 'p', s: 'KETIGA : Masa berlaku keputusan ini adalah tanggal ' + fmtTgl(masa.a) + ' sampai dengan tanggal ' + fmtTgl(masa.b) + ', dan dapat diperpanjang berdasarkan hasil evaluasi kinerja serta kebutuhan madrasah.' });
          B.push({ t: 'p', s: 'KEEMPAT : Keputusan ini mulai berlaku pada tanggal ditetapkan, dengan ketentuan apabila terdapat kekeliruan akan diperbaiki sebagaimana mestinya.' });
        } else B.push({ t: 'p', s: 'KETIGA : Keputusan ini mulai berlaku pada tanggal ditetapkan, dengan ketentuan apabila terdapat kekeliruan akan diperbaiki sebagaimana mestinya.' });
        break;
      case 'ket-tmt':
        S.judul = ['SURAT KETERANGAN', 'KEASLIAN TANGGAL MULAI TUGAS (TMT)'];
        B.push({ t: 'p', s: 'Yang bertanda tangan di bawah ini:' });
        B.push({ t: 'kv', r: kvKepala(d) });
        B.push({ t: 'p', s: 'Menerangkan dengan sebenarnya bahwa:' });
        B.push({ t: 'kv', r: kvGuru(g, d, false) });
        B.push({ t: 'p', s: 'adalah benar telah melaksanakan tugas sebagai ' + jab + ' di ' + m + ' terhitung mulai tanggal ' + T(tmt) +
          (d.nosk ? ', berdasarkan SK Pengangkatan Nomor ' + d.nosk + (d.tglsk ? ' tanggal ' + fmtTgl(d.tglsk) : '') : '') + '.' });
        B.push({ t: 'p', s: 'Tanggal Mulai Tugas (TMT) tersebut adalah benar dan sesuai dengan dokumen yang ada di madrasah. Apabila di kemudian hari terdapat ketidakbenaran, kami bersedia bertanggung jawab sesuai ketentuan yang berlaku.' });
        B.push({ t: 'p', s: 'Surat keterangan ini diberikan untuk keperluan ' + kep + '.' });
        B.push({ t: 'p', s: 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.' });
        break;
      case 'sk-jadwal':
        jadwal = jadwalGuru(g);
        var jabKep = 'KEPALA ' + mU;
        S.sk = true; S.judul = ['KEPUTUSAN', jabKep]; S.tentang = ['PEMBAGIAN JADWAL MENGAJAR GURU', 'TAHUN AJARAN ' + ta.toUpperCase()];
        pembukaSK(jabKep);
        B.push({ t: 'p', s: 'Menimbang :', b: true });
        B.push({ t: 'ol', k: 'a.', s: 'bahwa untuk kelancaran kegiatan pembelajaran di ' + m + ' pada tahun ajaran ' + ta + ' perlu menetapkan pembagian jadwal mengajar guru;' });
        B.push({ t: 'ol', k: 'b.', s: 'bahwa guru yang namanya tercantum dalam keputusan ini dinilai memenuhi syarat untuk ditugaskan sesuai jadwal tersebut;' });
        pushMengingat(B, d);
        B.push({ t: 'p', s: 'MEMUTUSKAN', b: true, c: true });
        B.push({ t: 'p', s: 'Menetapkan : KEPUTUSAN ' + jabKep + ' TENTANG PEMBAGIAN JADWAL MENGAJAR GURU TAHUN AJARAN ' + ta.toUpperCase() + '.', b: true });
        B.push({ t: 'p', s: 'KESATU : Menetapkan pembagian jadwal mengajar kepada:' });
        B.push({ t: 'kv', r: kvGuru(g, d, false) });
        B.push({ t: 'p', s: 'dengan rincian jadwal mengajar sebagai berikut:' });
        B.push({ t: 'tabel', head: ['No', 'Hari', 'Jam Ke-', 'Waktu', 'Kelas', 'Mata Pelajaran'],
          rows: jadwal.length ? jadwal.map(function (j, i) { return [String(i + 1), j.hari || '-', String(j.jam || '-'), waktuJam(j.jam), j.kelas || '-', j.mapel || '-']; })
                              : [['-', 'Belum ada jadwal untuk guru ini pada menu Jadwal Pelajaran', '', '', '', '']] });
        B.push({ t: 'p', s: 'KEDUA : Total beban mengajar: ' + jadwal.length + ' jam pelajaran per minggu.' });
        B.push({ t: 'p', s: 'KETIGA : Keputusan ini mulai berlaku pada tanggal ditetapkan sampai dengan berakhirnya tahun ajaran tersebut.' });
        S.jadwalKosong = !jadwal.length;
        break;
      case 'sk-tugas':
        jadwal = jadwalGuru(g);
        var jabKepT = 'KEPALA ' + mU, mapelT = [], tbh = tugasGuru(g);
        (d.tugasTbh || '').split('\n').forEach(function (x) { x = x.trim(); if (x && !tbh.some(function (y) { return y.toLowerCase() === x.toLowerCase(); })) tbh.push(x); });
        jadwal.forEach(function (j) { if (j.mapel && mapelT.indexOf(j.mapel) < 0) mapelT.push(j.mapel); });
        if (g.waliKelasOf && !tbh.some(function (x) { return /wali\s*kelas/i.test(x); })) tbh.unshift(teksWali(g.waliKelasOf));
        S.sk = true; S.judul = ['KEPUTUSAN', jabKepT]; S.tentang = ['PEMBAGIAN TUGAS MENGAJAR GURU DAN TUGAS TAMBAHAN', 'TAHUN AJARAN ' + ta.toUpperCase()];
        pembukaSK(jabKepT);
        B.push({ t: 'p', s: 'Menimbang :', b: true });
        B.push({ t: 'ol', k: 'a.', s: 'bahwa untuk kelancaran penyelenggaraan pendidikan di ' + m + ' pada tahun ajaran ' + ta + ' perlu menetapkan pembagian tugas mengajar dan tugas tambahan guru;' });
        B.push({ t: 'ol', k: 'b.', s: 'bahwa guru yang namanya tercantum dalam keputusan ini dinilai memenuhi syarat untuk melaksanakan tugas tersebut;' });
        pushMengingat(B, d);
        B.push({ t: 'p', s: 'MEMUTUSKAN', b: true, c: true });
        B.push({ t: 'p', s: 'Menetapkan : KEPUTUSAN ' + jabKepT + ' TENTANG PEMBAGIAN TUGAS MENGAJAR GURU DAN TUGAS TAMBAHAN TAHUN AJARAN ' + ta.toUpperCase() + '.', b: true });
        B.push({ t: 'p', s: 'KESATU : Menetapkan pembagian tugas kepada:' });
        B.push({ t: 'kv', r: kvGuru(g, d, false) });
        B.push({ t: 'p', s: 'KEDUA : Tugas pokok: ' + (d.jabatan || 'Guru') + (mapelT.length ? ' yang mengajar ' + mapelT.join(', ') : ' yang mengajar') + (kelasGuru(g, jadwal) ? ' di kelas ' + kelasGuru(g, jadwal) : '') +
          (jadwal.length ? ' dengan beban mengajar ' + jadwal.length + ' jam pelajaran per minggu sesuai jadwal pelajaran' : '') + '.' });
        if (tbh.length) {
          B.push({ t: 'p', s: 'KETIGA : Tugas tambahan:' });
          tbh.forEach(function (x, i) { B.push({ t: 'ol', k: (i + 1) + '.', s: x + (i === tbh.length - 1 ? '.' : ';') }); });
        }
        B.push({ t: 'p', s: (tbh.length ? 'KEEMPAT' : 'KETIGA') + ' : Guru yang bersangkutan wajib melaksanakan tugas dengan penuh tanggung jawab dan melaporkan pelaksanaannya kepada Kepala Madrasah.' });
        B.push({ t: 'p', s: (tbh.length ? 'KELIMA' : 'KEEMPAT') + ' : Keputusan ini mulai berlaku pada tanggal ditetapkan sampai dengan berakhirnya tahun ajaran tersebut.' });
        S.jadwalKosong = !jadwal.length;
        break;
      case 'sk-tugas-semua':
        var jabKepS = 'KEPALA ' + mU, tambahan = {}, namaTambahan = {}, terpakai = {};
        (d.tugasSemua || '').split('\n').forEach(function (ln) {
          var i = ln.indexOf('='); if (i < 0) return;
          var nm = ln.slice(0, i).trim(), ts = ln.slice(i + 1).split(';').map(function (x) { return x.trim(); }).filter(Boolean);
          if (nm && ts.length) { tambahan[kunciNama(nm)] = ts; namaTambahan[kunciNama(nm)] = nm; }
        });
        var kecualiS = String(d.guruKecuali || '').split('\n').filter(Boolean);
        var daftarS = (allGuru || []).filter(function (gg) { return kecualiS.indexOf(gg.key || gg.name) < 0; }).sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'id'); });
        var namaKepS = String(MADRASAH.kepala_sekolah || '').trim();
        // Kepala Madrasah umumnya tidak ada di daftar guru -> tambahkan sebagai baris pertama (kecuali sudah ada di daftar guru, termasuk yang sengaja dikecualikan)
        if (namaKepS && !(allGuru || []).some(function (gg) { return kunciNama(gg.name) === kunciNama(namaKepS); })) daftarS.unshift({ name: namaKepS, tugasDefault: ['Kepala Madrasah'] });
        var barisS = daftarS.map(function (gg, i) {
          var jd = jadwalGuru(gg), peta = {}, urut = [];
          jd.forEach(function (j) { var m0 = j.mapel || '-'; if (!peta[m0]) { peta[m0] = []; urut.push(m0); } if (j.kelas && peta[m0].indexOf(j.kelas) < 0) peta[m0].push(j.kelas); });
          var ringkasKelas = function (arr) {                      // ['Kelas 4','Kelas 3'] -> 'Kelas 3, 4'
            var a2 = arr.slice().sort(function (x, y2) { return (parseInt(String(x).replace(/\D+/g, ''), 10) || 0) - (parseInt(String(y2).replace(/\D+/g, ''), 10) || 0) || String(x).localeCompare(String(y2), 'id'); });
            return a2.every(function (x) { return /^Kelas\s+\S+$/i.test(x); }) ? 'Kelas ' + a2.map(function (x) { return String(x).replace(/^Kelas\s+/i, ''); }).join(', ') : a2.join(', ');
          };
          var mengajar = urut.length ? urut.map(function (m0) { return m0 + (peta[m0].length ? ' (' + ringkasKelas(peta[m0]) + ')' : ''); }).join('; ') : '-';
          var tb = (gg.tugasDefault || []).concat(tugasGuru(gg)).filter(function (x, i2, ar) { return ar.findIndex(function (y) { return y.toLowerCase() === x.toLowerCase(); }) === i2; });
          (tambahan[kunciNama(gg.name)] || []).forEach(function (x) { if (!tb.some(function (y) { return y.toLowerCase() === x.toLowerCase(); })) tb.push(x); });
          terpakai[kunciNama(gg.name)] = true;
          if (gg.waliKelasOf && !tb.some(function (x) { return /wali\s*kelas/i.test(x); })) tb.unshift(teksWali(gg.waliKelasOf));
          return [String(i + 1), gg.name || '-', mengajar, jd.length ? String(jd.length) : '-', tb.length ? tb.join('; ') : '-'];
        });
        S.tugasTakCocok = Object.keys(namaTambahan).filter(function (k) { return !terpakai[k]; }).map(function (k) { return namaTambahan[k]; });   // baris tugas tambahan yang namanya tak cocok dengan siapa pun
        S.padat = true;                                           // tata letak rapat: judul lebih rapat, tabel lebih kecil -> muat 2 lembar
        S.sk = true; S.judul = ['KEPUTUSAN', jabKepS]; S.tentang = ['PEMBAGIAN TUGAS MENGAJAR GURU DAN TUGAS TAMBAHAN', 'TAHUN AJARAN ' + ta.toUpperCase()];
        pembukaSK(jabKepS);
        B.push({ t: 'p', s: 'Menimbang :', b: true });
        B.push({ t: 'ol', k: 'a.', s: 'bahwa untuk kelancaran penyelenggaraan pendidikan di ' + m + ' pada tahun ajaran ' + ta + ' perlu menetapkan pembagian tugas mengajar dan tugas tambahan guru;' });
        B.push({ t: 'ol', k: 'b.', s: 'bahwa guru yang namanya tercantum dalam keputusan ini dinilai memenuhi syarat untuk melaksanakan tugas tersebut;' });
        pushMengingat(B, d);
        B.push({ t: 'p', s: 'MEMUTUSKAN', b: true, c: true });
        B.push({ t: 'p', s: 'Menetapkan : KEPUTUSAN ' + jabKepS + ' TENTANG PEMBAGIAN TUGAS MENGAJAR GURU DAN TUGAS TAMBAHAN TAHUN AJARAN ' + ta.toUpperCase() + '.', b: true });
        B.push({ t: 'p', s: 'KESATU : Menetapkan pembagian tugas mengajar dan tugas tambahan guru di ' + m + ' tahun ajaran ' + ta + ' sebagaimana tercantum pada tabel berikut:' });
        B.push({ t: 'tabel', head: ['No', 'Nama Guru', 'Tugas Mengajar (Mata Pelajaran & Kelas)', 'Jam/ Minggu', 'Tugas Tambahan'],
          rows: barisS.length ? barisS : [['-', 'Belum ada data guru', '', '', '']] });
        B.push({ t: 'p', s: 'KEDUA : Guru yang bersangkutan wajib melaksanakan tugas dengan penuh tanggung jawab dan melaporkan pelaksanaannya kepada Kepala Madrasah.' });
        B.push({ t: 'p', s: 'KETIGA : Keputusan ini mulai berlaku pada tanggal ditetapkan sampai dengan berakhirnya tahun ajaran tersebut.' });
        break;
      case 'ket-aktif':
        jadwal = jadwalGuru(g);
        S.judul = ['SURAT KETERANGAN', 'AKTIF MENGAJAR'];
        B.push({ t: 'p', s: 'Yang bertanda tangan di bawah ini:' });
        B.push({ t: 'kv', r: kvKepala(d) });
        B.push({ t: 'p', s: 'Menerangkan bahwa:' });
        B.push({ t: 'kv', r: kvGuru(g, d, false) });
        B.push({ t: 'p', s: 'adalah benar guru aktif di ' + m + ' pada tahun ajaran ' + ta + (kelasGuru(g, jadwal) ? ', yang mengajar di kelas ' + kelasGuru(g, jadwal) : '') +
          (tmt ? ', terhitung mulai tanggal ' + tmt : '') + '.' });
        B.push({ t: 'p', s: 'Surat keterangan ini diberikan untuk keperluan ' + kep + '.' });
        B.push({ t: 'p', s: 'Demikian surat keterangan ini dibuat dengan sebenarnya.' });
        break;
      case 'surat-tugas':
        S.judul = ['SURAT TUGAS'];
        B.push({ t: 'p', s: 'Menimbang :', b: true });
        B.push({ t: 'ol', k: 'a.', s: 'bahwa untuk pelaksanaan kegiatan ' + T(d.tugas) + ' perlu menugaskan guru yang namanya tercantum dalam surat tugas ini;' });
        B.push({ t: 'p', s: 'Dasar :', b: true });
        var dasarT = (d.rujukan || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        if (!dasarT.length) dasarT = ['Program kerja ' + m + ' tahun ajaran ' + ta + ';'];
        dasarT.forEach(function (x, i) { B.push({ t: 'ol', k: (i + 1) + '.', s: x }); });
        B.push({ t: 'p', s: 'Memberi Tugas', b: true, c: true });
        B.push({ t: 'p', s: 'Kepada :' });
        var lainT = daftarGuruLain(d);
        if (!lainT.length) B.push({ t: 'kv', r: kvTugas(g, d) });
        else {                                                // beberapa guru: daftar bernomor
          var semuaT = [{ name: g.name, nip: d.nip, jab: d.jabatan || 'Guru' }].concat(lainT);
          semuaT.forEach(function (x, i) {
            B.push({ t: 'ol', k: (i + 1) + '.', s: tanpaGelar(x.name) + (x.nip ? ', NIP/NIY ' + x.nip : '') + ', ' + (x.jab || 'Guru') + (i === semuaT.length - 1 ? '.' : ';') });
          });
        }
        B.push({ t: 'p', s: 'Untuk :' });
        var kv = [['Tugas', T(d.tugas)]];
        if (d.mulai) kv.push(['Waktu', fmtTgl(d.mulai) + (d.selesai && d.selesai !== d.mulai ? ' s.d. ' + fmtTgl(d.selesai) : '')]);
        if (d.tempat) kv.push(['Tempat', d.tempat]);
        B.push({ t: 'kv', r: kv });
        B.push({ t: 'p', s: 'Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.' });
        break;
      case 'skmt':
        S.judul = ['SURAT KETERANGAN', 'MELAKSANAKAN TUGAS'];
        B.push({ t: 'p', s: 'Yang bertanda tangan di bawah ini:' });
        B.push({ t: 'kv', r: kvKepala(d) });
        B.push({ t: 'p', s: 'Menerangkan bahwa:' });
        B.push({ t: 'kv', r: kvGuru(g, d, false) });
        B.push({ t: 'p', s: 'telah nyata melaksanakan tugas sebagai ' + jab + ' di ' + m + ' terhitung mulai tanggal ' + T(tmt) +
          (d.nosk ? ', berdasarkan SK Nomor ' + d.nosk + (d.tglsk ? ' tanggal ' + fmtTgl(d.tglsk) : '') : '') + '.' });
        B.push({ t: 'p', s: 'Surat keterangan ini diberikan untuk keperluan ' + kep + '.' });
        B.push({ t: 'p', s: 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.' });
        break;
    }
    S.sk = S.sk || jenis === 'sk-pengangkatan';
    S.tembusan = JENIS[jenis].f.indexOf('tembusan') >= 0
      ? (d.tembusan || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean) : [];
    return S;
  }
  // Gambar TTD (tanpa QR): Kepala Madrasah, atau Ketua Yayasan untuk SK Yayasan. '' bila belum diunggah.
  // Hemat Firebase: gambar TTD (base64, puluhan KB) TIDAK disimpan di riwayat surat; diganti penanda data-ttd dan dipulihkan saat surat dibuka (lihatSurat di app.js).
  function hematHtmlSurat(html, role) {
    return String(html || '').replace(/src="data:image\/[a-z+]+;base64,[^"]*"/gi, 'data-ttd="' + (role || 'kepala') + '"');
  }
  var yysTtdMuat = null;
  function siapTtdYys() {
    if (!(window.TTD && TTD.muat)) return Promise.resolve();
    if (!yysTtdMuat) yysTtdMuat = TTD.muat('yayasan').catch(function () { });
    return yysTtdMuat;
  }
  function gambarTtdHtml(S) {
    var gaya = 'max-height:22mm;max-width:45mm;display:block;margin:2mm auto;';
    if (!S.yys) return (ttdKepalaSrc() && !S.kepalaLain) ? '<img src="' + ttdKepalaSrc() + '" alt="Tanda tangan" style="' + gaya + '">' : '';
    var g = (window.TTD && TTD.img) ? TTD.img('yayasan', gaya) : '';
    if (!g && !yysTtdMuat) siapTtdYys().then(function () { if (window.TTD && TTD.img && TTD.img('yayasan')) preview(true); });   // muat sekali, lalu gambar preview
    return g;
  }
  function htmlSurat(S) {
    var h = S.yys ? kopYayasanHTML() : kopMadrasahHTML();
    h += '<div class="judul-surat"' + (S.garis ? ' style="text-decoration:underline;"' : (S.padat ? ' style="line-height:1.2;"' : '')) + '>' + S.judul.map(esc).join('<br>') + '</div>';
    h += '<div class="nomor-surat"' + (S.padat ? ' style="margin:0;"' : '') + '>NOMOR: ' + esc(S.nomor) + '</div>';
    if (S.tentang && S.tentang.length) h += '<div class="judul-surat" style="margin-top:' + (S.padat ? '0' : '2px') + ';line-height:' + (S.padat ? '1.2' : '1.3') + ';">TENTANG<br>' + S.tentang.map(esc).join('<br>') + '</div>';
    h += '<div class="body"' + (S.padat ? ' style="line-height:1.3;"' : '') + '>';
    S.blok.forEach(function (b) {
      if (b.t === 'p') h += '<p style="' + (b.c ? 'text-align:center;' : 'text-align:justify;') + (b.b ? 'font-weight:700;' : '') + '">' + esc(b.s) + '</p>';
      else if (b.t === 'ol') h += '<p style="margin:0 0 4px 24px;text-indent:-20px;text-align:justify;"><span style="display:inline-block;width:20px;">' + esc(b.k) + '</span>' + esc(b.s) + '</p>';
      else if (b.t === 'kv') {
        h += '<table style="border:0;margin:4px 0 8px 16px;border-collapse:collapse;">';
        b.r.forEach(function (r) { h += '<tr><td style="padding:1px 8px 1px 0;white-space:nowrap;vertical-align:top;">' + esc(r[0]) + '</td><td style="vertical-align:top;">:</td><td style="padding-left:8px;vertical-align:top;"><strong>' + esc(r[1]) + '</strong></td></tr>'; });
        h += '</table>';
      } else if (b.t === 'tabel') {
        var pd = S.padat ? '2px 4px' : '4px', fz = S.padat ? '11.5px' : '13px';     // SK semua guru: tabel rapat agar pratinjau sebanding dengan PDF 2 lembar
        h += '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:' + fz + ';margin:6px 0 ' + (S.padat ? '6px' : '10px') + ';' + (S.padat ? 'table-layout:fixed;' : '') + '">' +
          (S.padat ? '<colgroup><col style="width:6%"><col style="width:20%"><col style="width:44%"><col style="width:8%"><col style="width:22%"></colgroup>' : '') + '<tr>' +
          b.head.map(function (x) { return '<th style="border:1px solid #000;padding:' + pd + ';background:#eee;">' + esc(x) + '</th>'; }).join('') + '</tr>' +
          b.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td style="border:1px solid #000;padding:' + pd + ';' + (S.padat ? 'vertical-align:top;word-wrap:break-word;' : '') + '">' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
      }
    });
    var tb = tembusanBlok(S.tembusan);
    h += '</div><div class="footer"><div style="width:100%;display:flex;justify-content:flex-end;margin-top:30px;padding-right:8%;">' +
      '<div style="text-align:center;min-width:45%;max-width:60%;">' +
      (S.sk ? '<p style="text-align:left;margin:0;">Ditetapkan di : ' + esc(S.tempat) + '</p><p style="text-align:left;margin:0 0 8px;">pada tanggal : ' + esc(S.tanggal) + '</p>'
            : '<p style="margin:0 0 8px;">' + esc(S.tempat) + ', ' + esc(S.tanggal) + '</p>') +
      '<p style="margin:0;">' + esc(S.ttd) + ',</p>' +
      (gambarTtdHtml(S) || '<br><br><br><br>') +
      '<p style="margin:0;"><strong>' + esc(S.penanda) + '</strong></p></div></div>';
    if (tb) {
      h += '<div style="margin-top:18px;font-size:12px;"><p style="margin:0 0 2px;">' + esc(tb.judul) + '</p>' +
        tb.baris.map(function (x, i) { return tb.nomor ? '<p style="margin:0 0 1px 18px;text-indent:-18px;"><span style="display:inline-block;width:18px;">' + (i + 1) + '.</span>' + esc(x) + '</p>'
                                                         : '<p style="margin:0;">' + esc(x) + '</p>'; }).join('') + '</div>';
    }
    h += '</div>';
    return h;
  }

  // ---------- Aksi ----------
  function cekWajib(jenis, d, g) {
    if (!g) return 'Pilih guru terlebih dahulu!';
    var j = JENIS[jenis], salah = (j.wajib || []).filter(function (k) { return !d[k]; });
    if (jenis === 'sk-pengangkatan' && d.masa === 'kustom') { if (!d.mulai || !d.selesai) return 'Masa berlaku "Atur tanggal sendiri": isi Tanggal Mulai dan Tanggal Selesai.'; if (d.selesai < d.mulai) return 'Tanggal Selesai tidak boleh sebelum Tanggal Mulai.'; }
    if (jenis === 'surat-tugas' && d.mulai && d.selesai && d.selesai < d.mulai) return 'Tanggal Selesai tidak boleh sebelum Tanggal Mulai.';
    if (salah.length) return 'Lengkapi dulu: ' + salah.map(function (k) { return FIELD[k].l; }).join(', ') + '.';
    return '';
  }
  function preview(otomatis) {
    if (mode !== 'guru') return;
    var g = guruTerpilih(), jenis = $('sg_jenis').value;
    if (!g) { if (!otomatis) toast('Pilih guru terlebih dahulu!', true); else placeholder('Pilih guru dan jenis surat untuk melihat preview.'); return; }
    var d, S;
    try { d = ambil(); S = susun(jenis, d, g); kertasTerakhir = 'A4'; $('suratPreview').innerHTML = htmlSurat(S); }
    catch (e) { console.error('[SI MAMBA] Preview surat gagal:', e); if (!otomatis) toast('❌ Preview gagal: ' + (e && e.message ? e.message : e), true); return; }
    if (!otomatis) {
      var w = cekWajib(jenis, d, g);
      var pc = $('suratPreviewContainer');
      if (pc && pc.scrollIntoView) { try { pc.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e2) { pc.scrollIntoView(); } }
      var pv = $('suratPreview'); if (pv) { pv.style.transition = 'opacity .15s'; pv.style.opacity = '.35'; setTimeout(function () { pv.style.opacity = '1'; }, 160); }
      if (w) toast(w, true); else toast('👁️ Preview diperbarui', false, 1200);
    }
    if (S.jadwalKosong && !otomatis) toast('Guru ini belum punya jadwal di menu Jadwal Pelajaran.', true);
    if (!otomatis) peringatTugasTakCocok(S);
    return true;
  }
  var gTersimpan = {};                                       // surat guru yang sudah masuk Riwayat: kunci -> isi HTML terakhir (cegah dobel)
  function simpan(auto) {                                    // auto === true: dipanggil otomatis dari Cetak / Download PDF (tanpa toast galat validasi)
    auto = auto === true;
    var gagal = function (pesan) { if (!auto) toast(pesan, true); return Promise.resolve(false); };
    if (!bolehGuru()) return gagal('Hanya Admin & Kepala Madrasah!');
    var g = guruTerpilih(), jenis = $('sg_jenis').value, d = ambil(), w = cekWajib(jenis, d, g);
    if (w) return gagal(w);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return gagal('Perangkat sedang offline; surat belum bisa disimpan.');
    if (isBusy('simpanSuratGuru')) { if (!auto) toast('Sedang menyimpan...', false, 1500); return Promise.resolve(false); }
    var btn = $('btnSimpanSuratGuru'), label = JENIS[jenis].label;
    setBusy('simpanSuratGuru', btn);
    return siapkanGuruLain(d).then(function () { return siapTtdYys(); }).then(function () { return pastikanNomor(jenis, d); }).then(function () {
      d = ambil(); var S = susun(jenis, d, g);
      $('suratPreview').innerHTML = htmlSurat(S);
      var html = hematHtmlSurat($('suratPreview').innerHTML, S.yys ? 'yayasan' : 'kepala'), kk = jenis + '|' + (g.key || g.name);
      if (gTersimpan[kk] === html) { clearBusy('simpanSuratGuru', btn); if (!auto) toast('ℹ️ Surat ini sudah tersimpan di Riwayat Surat.'); return true; }
      return new Promise(function (res) {
        db.ref('surat').push().set({
          siswaKey: 'guru:' + (g.key || g.name), siswaName: g.name + (daftarGuruLain(d).length ? ' +' + daftarGuruLain(d).length + ' guru' : ''), kelas: 'GURU', jenis: 'guru-' + jenis, jenisLabel: label,
          tanggal: new Date().toISOString(), tahunAjaran: d.ta || currentTahunAjaran, dibuatOleh: currentUser.name, guruKey: currentUser.key || null,
          htmlContent: html, createdAt: new Date().toISOString()
        }, function (err) {
          clearBusy('simpanSuratGuru', btn);
          if (err) { toast('Gagal simpan: ' + err.message, true); return res(false); }
          gTersimpan[kk] = html;
          toast(auto ? '✅ Surat otomatis tersimpan di Riwayat Surat.' : '✅ Surat berhasil disimpan!'); addLog('simpan_surat_guru', label + ' - ' + g.name); if (typeof loadSuratRiwayat === 'function') loadSuratRiwayat();
          res(true);
        });
      });
    }).catch(function (err) {
      clearBusy('simpanSuratGuru', btn);
      toast('❌ Nomor otomatis gagal: ' + (err && err.message ? err.message : err) + '. Isi nomor manual atau cek Firebase Rules node nomor_surat.', true);
      return false;
    });
  }
  var sibukPdfGuru = false;
  async function unduhPDF() {                                // pembungkus: cegah klik ganda & tampilkan galat apa pun
    if (sibukPdfGuru) return toast('PDF sedang dibuat, mohon tunggu…', false, 1500);
    sibukPdfGuru = true;
    try { await unduhPDFInti(); }
    catch (e) { console.error('[SI MAMBA] PDF surat guru gagal:', e); toast('❌ Gagal membuat PDF: ' + (e && e.message ? e.message : e), true); }
    finally { sibukPdfGuru = false; }
  }
  async function unduhPDFInti() {
    if (!bolehGuru()) return toast('Hanya Admin & Kepala Madrasah!', true);
    var g = guruTerpilih(), jenis = $('sg_jenis').value, d = ambil(), w = cekWajib(jenis, d, g);
    if (w) return toast(w, true);
    try { toast('⏳ Menyiapkan PDF...', false, 2000); await ensureLib('pdf'); }
    catch (e) { return toast('❌ Modul PDF belum bisa dimuat. Cek koneksi internet lalu coba lagi.', true); }
    await siapkanGuruLain(d);
    try { await pastikanNomor(jenis, d); }
    catch (e) { return toast('❌ Nomor otomatis gagal: ' + (e && e.message ? e.message : e) + '. Isi nomor manual atau cek Firebase Rules node nomor_surat.', true); }
    try { await simpan(true); } catch (e) { console.warn('[SI MAMBA] Simpan otomatis ke Riwayat gagal:', e); }   // masuk Riwayat Surat otomatis (tidak dobel bila sudah disimpan)
    d = ambil();
    var S = susun(jenis, d, g), jsPDF = window.jspdf.jsPDF, doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });   // semua surat: A4; compress = ukuran berkas kecil
    peringatTugasTakCocok(S);
    var pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
    var mk = 30, mr = 20, lebar = pw - mk - mr, LH = S.yys ? 6 : (S.padat ? 5.5 : 6.3), y = 0;                                                    // margin PMA 12/2026 (Lampiran, Tata Letak No. 12): kiri 3 cm, kanan 2 cm, bawah 2,5 cm, atas 2 cm
    var data = await Promise.all([S.yys ? null : Promise.resolve().then(function () { return v4LoadLogoForPdf(); }).then(muatLogoMadrasah, function () { return muatLogoMadrasah(null); }), null, S.yys ? muatLogoYayasan() : null]), logo = data[0], logoYys = data[2];

    // Kop
    var off = S.yys ? 0 : (MADRASAH.nsm ? 5 : 0);
    if (S.yys) off = Math.max(0, kopYayasanPdf(doc, pw, logoYys) - 41);
    else off = Math.max(0, kopMadrasahPdf(doc, pw, logo) - 40);

    var fontBookman = null;
    if (JENIS_BOOKMAN.indexOf(jenis) >= 0) fontBookman = await pasangBookman(doc);   // naskah penetapan: Bookman Old Style (kop sudah tergambar dgn fontnya sendiri)
    y = 50 + off;
    var perlu = function (h) { if (y + h > ph - 25) { doc.addPage(); y = 20; } };
    var tinggiHal = ph - 25 - 20;
    var jaga = function (h) { if (h <= tinggiHal) perlu(h); };                       // blok utuh: pindah ke halaman berikutnya bila tidak muat, agar kalimat/paragraf tidak terpotong di akhir halaman
    function tahanYatim(n, i) { if (n > 2 && (i === 0 || i === n - 2)) perlu(2 * LH); }  // paragraf panjang: minimal 2 baris di tiap halaman
    doc.setFontSize(13); doc.setFont(undefined, 'bold');
    S.judul.forEach(function (j) {
      if (S.garis) {                                                  // judul satu baris, bergaris bawah (gaya surat yayasan)
        var fs = 13; doc.setFontSize(fs);
        while (doc.getTextWidth(j) > lebar && fs > 8) { fs -= 0.25; doc.setFontSize(fs); }
        var tw = doc.getTextWidth(j); doc.text(j, pw / 2, y, { align: 'center' });
        doc.setLineWidth(0.3); doc.line(pw / 2 - tw / 2, y + 1, pw / 2 + tw / 2, y + 1); doc.setFontSize(13);
      } else doc.text(j, pw / 2, y, { align: 'center' });
      y += S.padat ? 4.8 : 5.5;
    });
    doc.setFont(undefined, 'normal'); doc.setFontSize(12);
    doc.text('NOMOR: ' + S.nomor, pw / 2, y, { align: 'center' }); y += S.padat ? 5 : 6;
    if (S.tentang && S.tentang.length) {
      doc.setFont(undefined, 'bold'); doc.setFontSize(13);
      doc.text('TENTANG', pw / 2, y, { align: 'center' }); y += S.padat ? 4.8 : 5.5;
      S.tentang.forEach(function (j) { doc.splitTextToSize(j, lebar).forEach(function (r) { doc.text(r, pw / 2, y, { align: 'center' }); y += S.padat ? 4.8 : 5.5; }); });
      doc.setFont(undefined, 'normal'); y += S.padat ? 0 : 1;
    }
    y += S.padat ? 0.5 : 1; doc.setFontSize(12);

    S.blok.forEach(function (b, bi) {
      if (b.t === 'p') {
        doc.setFont(undefined, b.b ? 'bold' : 'normal');
        var rp = doc.splitTextToSize(b.s, lebar);
        jaga(rp.length * LH + (b.b && S.blok[bi + 1] ? (b.s === 'MEMUTUSKAN' ? 5 : 2) * LH : 0));                  // judul bagian (mis. "Mengingat :") ikut butir pertamanya
        rp.forEach(function (r, i) { tahanYatim(rp.length, i); perlu(7); if (b.c) doc.text(r, pw / 2, y, { align: 'center' }); else tulisRata(doc, r, mk, y, lebar, i < rp.length - 1); y += LH; });
        doc.setFont(undefined, 'normal'); y += S.padat ? 1 : 2;
      } else if (b.t === 'ol') {
        var rs = doc.splitTextToSize(b.s, lebar - 12);
        jaga(rs.length * LH);
        rs.forEach(function (r, i) { tahanYatim(rs.length, i); perlu(7); if (i === 0) doc.text(b.k, mk + 4, y); tulisRata(doc, r, mk + 12, y, lebar - 12, i < rs.length - 1); y += LH; });
        y += 1;
      } else if (b.t === 'kv') {
        b.r.forEach(function (r) {
          var rs = doc.splitTextToSize(String(r[1] == null ? '' : r[1]), lebar - 56);
          perlu(rs.length * LH);
          doc.text(r[0], mk + 6, y); doc.text(':', mk + 46, y);
          doc.setFont(undefined, 'bold'); rs.forEach(function (x) { doc.text(x, mk + 50, y); y += LH; }); doc.setFont(undefined, 'normal');
        });
        y += 3;
      } else if (b.t === 'tabel') {
        if (S.padat) {
          // Tabel SK semua guru: mulai di halaman ini bila judul kolom + baris pertama muat (tingginya diukur dari isi). Dulu patokan tetap 30 mm:
          // sisa < 30 mm membuat seluruh tabel lompat ke halaman berikutnya dan ruang di bawah halaman sebelumnya terbuang.
          var fzT = 9, padT = 1.2, lhT = fzT * 0.3527778 * 1.15, cwT = [8, 32, lebar - 87, 17, 30];
          var tinggiBarisT = function (row, tebal) {
            doc.setFont(undefined, tebal ? 'bold' : 'normal'); doc.setFontSize(fzT);
            var n = 1; row.forEach(function (c, ci) { n = Math.max(n, doc.splitTextToSize(String(c == null ? '' : c), Math.max(4, cwT[ci] - 2 * padT)).length); });
            return n * lhT + 2 * padT;
          };
          var butuhT = tinggiBarisT(b.head, true) + (b.rows && b.rows[0] ? tinggiBarisT(b.rows[0], false) : 0) + 1.5;
          doc.setFont(undefined, 'normal'); doc.setFontSize(12);
          perlu(butuhT);
        } else perlu(30);
        doc.autoTable({ startY: y, head: [b.head], body: b.rows, margin: { left: mk, right: mr, bottom: 25, top: 20 }, theme: 'grid',
          styles: { font: doc.getFont().fontName, fontSize: S.padat ? 9 : 10, cellPadding: S.padat ? 1.2 : 1.8, textColor: 0, lineColor: 0, lineWidth: 0.2 },
          columnStyles: S.padat ? { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 32 }, 3: { cellWidth: 17, halign: 'center' }, 4: { cellWidth: 30 } } : {},
          headStyles: { fillColor: [235, 235, 235], textColor: 0, fontStyle: 'bold' } });
        y = doc.lastAutoTable.finalY + (S.padat ? 4 : 6);
      }
    });

    // Kaki: kanan bawah (tempat/tanggal, jabatan + koma, tanda tangan, nama tanpa gelar)
    var cx = pw - 30 - 40;
    // Tinggi blok tanda tangan DIHITUNG dari isinya (dulu dipatok 75 mm: sisa halaman < 75 mm membuat seluruh blok pindah ke halaman berikutnya
    // dan meninggalkan ruang kosong besar di bawah halaman sebelumnya). Termasuk: jarak, tempat/tanggal, jabatan, ruang TTD, nama.
    var tlHitung = doc.splitTextToSize(S.ttd + ',', 80);
    perlu(6 + (S.sk ? LH : 0) + LH + 2 + (tlHitung.length - 1) * LH + (S.yys ? 26 : 24) + 3); y += 6;
    if (S.sk) { doc.text('Ditetapkan di : ' + S.tempat, cx - 38, y); y += LH; doc.text('pada tanggal : ' + S.tanggal, cx - 38, y); }
    else doc.text(S.tempat + ', ' + S.tanggal, cx, y, { align: 'center' });
    y += LH + 2;
    var tl = doc.splitTextToSize(S.ttd + ',', 80);
    tl.forEach(function (r, i) { doc.text(r, cx, y + i * LH, { align: 'center' }); });
    y += (tl.length - 1) * LH;
    {                                                           // gambar TTD saja (tanpa QR): Kepala Madrasah, atau Ketua Yayasan untuk SK Yayasan
      try {
        var ttdG = (S.kepalaLain && !S.yys) ? null : ((window.TTD && TTD.muat) ? await TTD.muat(S.yys ? 'yayasan' : 'kepala') : (S.yys ? null : await v4LoadTtdKepalaForPdf()));
        if (!ttdG && !S.yys && !S.kepalaLain) { var tf = await muatTtdFile(); if (tf) ttdG = tf.data; }   // cadangan: gambar tanda tangan Kepala dari Profil Sekolah
        if (ttdG) {
          var pT = doc.getImageProperties(ttdG), wT = 40, hT = wT * (pT.height / pT.width);
          if (hT > 20) { hT = 20; wT = hT * (pT.width / pT.height); }
          doc.addImage(ttdG, 'PNG', cx - wT / 2, y + 1.5, wT, hT);
        }
      } catch (e) { console.error('[SI MAMBA] Gagal menempel gambar tanda tangan Kepala:', e); }
    }
    y += S.yys ? 26 : 24;                                       // ruang tanda tangan (gambar / basah)
    doc.setFont(undefined, 'bold'); doc.text(S.penanda, cx, y, { align: 'center' }); doc.setFont(undefined, 'normal');

    // Tembusan: kiri bawah
    var tb = tembusanBlok(S.tembusan);
    if (tb) {
      y += S.padat ? 8 : 12; perlu(5 + tb.baris.length * 5 + 4);   // jarak dari tanda tangan & syarat muat dihitung dari isi (dulu 14 mm + 10 + n x 5,5: tembusan sering sendirian di halaman baru)
      doc.setFontSize(10); doc.text(tb.judul, mk, y); y += 5;
      tb.baris.forEach(function (x, i) {
        doc.splitTextToSize(x, lebar - 10).forEach(function (r, k) { perlu(6); if (tb.nomor) { if (k === 0) doc.text((i + 1) + '.', mk + 2, y); doc.text(r, mk + 9, y); } else doc.text(r, mk, y); y += 5; });
      });
    }

    // Nomor halaman: "- 2 -" di tengah atas, mulai halaman kedua
    for (var pg = 2; pg <= doc.getNumberOfPages(); pg++) { doc.setPage(pg); doc.setFontSize(10); doc.text('- ' + pg + ' -', pw / 2, 12, { align: 'center' }); }

    tandaiPencetakPdf(doc, mk);
    doc.save(JENIS[jenis].file + '_' + String(g.name).replace(/[^\w]+/g, '_') + '_' + tglLokal() + '.pdf');
    toast('📥 Surat berhasil diunduh!' + (fontBookman === true ? ' (font: Bookman Old Style)' : (fontBookman === false ? ' (font: Arial — Bookman tidak terpasang, lihat pesan merah / console)' : '')), fontBookman === false, 4500); addLog('download_surat_guru', JENIS[jenis].label + ' - ' + g.name);
  }


  // ============================================================
  // SURAT SISWA — penomoran otomatis (dipindah dari app.js; app.js TIDAK diubah)
  // ------------------------------------------------------------
  // Dulu nomor surat siswa = Math.random() (beda antara preview, PDF, dan yang tersimpan).
  // Sekarang memakai counter Firebase yang SAMA dengan surat guru (nomor_surat/<tahun>/MI-MU_SKET),
  // jadi Surat Keterangan guru & siswa satu urutan: 001/MI-MU/<klas>/SKet/<bulan>/<tahun>.
  // - Preview menampilkan nomor BERIKUTNYA (belum mengunci / menaikkan counter).
  // - Counter baru naik (transaction) saat Simpan atau Download PDF; nomor yang sudah terkunci
  //   dipakai ulang untuk surat yang sama (siswa + jenis + tanggal) selama halaman belum dimuat ulang.
  // - Tiga fungsi di bawah (previewSurat/downloadSuratPDF/simpanSurat) kini satu-satunya versi; di app.js sudah dihapus
  //   (isinya disalin apa adanya; hanya bagian nomor yang berubah). app.js memanggilnya lewat window.
  // ============================================================
  var sKunci = {};                                           // kunci surat -> nomor yang sudah terkunci
  var sPrev = { key: '', nomor: '' }, sNoToken = 0;          // nomor berikutnya untuk preview
  function tglSuratSiswa(jenis) {                            // tanggal yang tercetak di surat (sama dengan app.js)
    var raw = $('suratTanggalIjin') ? $('suratTanggalIjin').value : '';
    return (jenis === 'ijin' || jenis === 'sakit') && raw ? raw : tglLokal();
  }
  function klasSiswa(jenis) { var e = $('suratKlasSiswa'); return (e && e.value) || KLAS_BAWAAN_SISWA[jenis] || KLAS_PILIHAN_SISWA[0].kode; }
  function kunciSiswa(siswa, jenis, iso) { return [siswa.key, jenis, iso, klasSiswa(jenis)].join('|'); }
  function pasangKlasSiswa(baris) {                          // dropdown kode klasifikasi di baris kontrol surat siswa
    if ($('suratKlasSiswa')) return;
    var w = el('div', null, 'flex:1;min-width:150px;'), l = el('label', 'label'), s = el('select', 'field');
    l.textContent = 'Kode Klasifikasi Arsip'; l.htmlFor = 'suratKlasSiswa'; s.id = 'suratKlasSiswa';
    var o0 = el('option'); o0.value = ''; o0.textContent = 'Otomatis (sesuai jenis surat)'; s.appendChild(o0);
    KLAS_PILIHAN_SISWA.forEach(function (x) { var o = el('option'); o.value = x.kode; o.textContent = x.kode + ' — ' + x.label; s.appendChild(o); });
    s.addEventListener('change', function () { try { if (typeof selectedSiswaSurat !== 'undefined' && selectedSiswaSurat) window.previewSurat(); } catch (e) {} });
    w.appendChild(l); w.appendChild(s);
    baris.insertBefore(w, baris.lastElementChild);           // sebelum tombol Preview/Download/Simpan
  }
  function nomorSiswaTampil(k) { return sKunci[k] || (sPrev.key === k ? sPrev.nomor : '') || TITIK; }
  function setNomorPreview(nomor, k) {
    var p = $('suratPreview'); if (!p || p.dataset.noKey !== k) return;
    var e = p.querySelector('.nomor-surat'); if (e) e.textContent = 'Nomor: ' + nomor;
    // Jendela Pratinjau Cetak menyalin isi preview saat dibuka (nomor masih titik-titik karena counter dibaca async) -> ikut diperbarui
    var ov = document.querySelector('#sgPrevOverlay .sgKertas .nomor-surat'); if (ov) ov.textContent = 'Nomor: ' + nomor;
  }
  function segarkanNomorSiswa(jenis, iso, k) {               // baca counter, tampilkan nomor berikutnya
    if (sKunci[k]) return;
    var tok = ++sNoToken, t = bagianTanggal({ tanggal: iso });
    db.ref(kunciCounter(jenis, t.yy)).once('value').then(function (snap) {
      if (tok !== sNoToken || sKunci[k]) return;
      sPrev = { key: k, nomor: susunNomor(jenis, (parseInt(snap.val(), 10) || 0) + 1, { tanggal: iso, klas: klasSiswa(jenis) }) };
      setNomorPreview(sPrev.nomor, k);
    }).catch(function (err) { console.error('[SI MAMBA] Gagal membaca penomoran surat siswa:', err); try { toast('⚠️ Nomor surat belum bisa dibaca (' + (err && err.message ? err.message : err) + '). Cek Firebase Rules node nomor_surat.', true); } catch (e) {} });
  }
  var sProses = {};                                          // kunci surat -> promise penguncian yang sedang berjalan (cegah counter naik dua kali)
  function kunciNomorSiswa(jenis, iso, k) {                  // kunci nomor (counter +1) sekali per surat
    if (sKunci[k]) return Promise.resolve(sKunci[k]);
    if (sProses[k]) return sProses[k];
    var t = bagianTanggal({ tanggal: iso });
    sProses[k] = naikkanCounter(jenis, t.yy).then(function (n) {
      delete sProses[k];
      sKunci[k] = susunNomor(jenis, n, { tanggal: iso, klas: klasSiswa(jenis) });
      setNomorPreview(sKunci[k], k);
      return sKunci[k];
    }, function (e) { delete sProses[k]; throw e; });
    return sProses[k];
  }

  // ---- Surat Panggilan Orang Tua (pembinaan) ----
  function tglIsoTambah(n) {                                 // hari ini + n hari, lewati hari Minggu (madrasah libur)
    var p = tglLokal().split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function aturPanggilanBox() {
    var box = $('suratPanggilanBox'), js = $('suratJenisSelect');
    if (box) box.style.display = (js && js.value === 'panggilan') ? 'flex' : 'none';
  }
  function siapkanPanggilan() {                              // tampilkan isian & isi nilai bawaan bila masih kosong
    aturPanggilanBox();
    var t = $('suratPanggilanTgl'), j = $('suratPanggilanJam');
    if (t && !t.value) t.value = tglIsoTambah(3);
    if (j && !j.value) j.value = '08:00';
  }
  function cekPanggilan() {                                  // dipakai Download PDF & Simpan (Preview boleh tanggal apa pun)
    siapkanPanggilan();
    var t = $('suratPanggilanTgl');
    if (!(t && t.value)) { toast('Isi tanggal menghadap terlebih dahulu!', true); return false; }
    if (t.value < tglLokal()) { toast('Tanggal menghadap sudah lewat. Pilih tanggal hari ini atau sesudahnya.', true); return false; }
    return true;
  }
  function pasangPanggilanUI(baris) {
    var js = $('suratJenisSelect');
    if (!js) return;
    if (!js.querySelector('option[value="panggilan"]')) {
      var o = el('option'); o.value = 'panggilan'; o.textContent = '📋 Panggilan Orang Tua (Pembinaan)'; js.appendChild(o);
    }
    if ($('suratPanggilanBox')) return;
    var box = el('div', null, 'flex:2;min-width:220px;display:none;gap:8px;flex-wrap:wrap;'); box.id = 'suratPanggilanBox';
    box.innerHTML = '<div style="flex:1;min-width:130px;"><label class="label" for="suratPanggilanTgl">Tanggal Menghadap</label><input id="suratPanggilanTgl" type="date" class="field"></div>' +
      '<div style="flex:1;min-width:90px;"><label class="label" for="suratPanggilanJam">Pukul (WIB)</label><input id="suratPanggilanJam" type="time" class="field" value="08:00"></div>';
    baris.insertBefore(box, baris.lastElementChild);         // sebelum tombol Preview/Download/Simpan
    js.addEventListener('change', siapkanPanggilan);
    var segarkan = function () { try { if (js.value === 'panggilan' && typeof selectedSiswaSurat !== 'undefined' && selectedSiswaSurat) window.previewSurat(); } catch (e) {} };
    $('suratPanggilanTgl').addEventListener('change', segarkan);
    $('suratPanggilanJam').addEventListener('change', segarkan);
  }
  function panggilanTeks(siswa) {                            // satu sumber isi untuk preview HTML dan PDF
    var t = $('suratPanggilanTgl') ? $('suratPanggilanTgl').value : '', jam = ($('suratPanggilanJam') && $('suratPanggilanJam').value) || '08:00';
    var hari = t ? new Date(t + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : TITIK;
    var ring = null;
    try { ring = (typeof window.SIMambaSikapRingkas === 'function') ? window.SIMambaSikapRingkas(siswa.key) : null; } catch (e) { ring = null; }
    var info = '';
    if (ring && ring.poin > 0) {
      info = ' Pada tahun ajaran ' + currentTahunAjaran + ', ananda tercatat memiliki ' + ring.poin + ' poin pelanggaran tata tertib' +
        (ring.ambang > 0 && ring.poin >= ring.ambang ? ', yang telah mencapai batas pembinaan madrasah (' + ring.ambang + ' poin)' : '') + '.';
    }
    return {
      pembuka: 'Yth. Bapak/Ibu Orang Tua/Wali Murid,\n\nDengan hormat, berdasarkan catatan sikap dan kedisiplinan di ' + MADRASAH.nama + ', putra/putri Bapak/Ibu:',
      identitas: ['Nama : ' + siswa.name, 'Kelas : ' + siswa.kelas],
      isi: 'Ananda tersebut memerlukan pembinaan bersama antara madrasah dan orang tua/wali.' + info +
        ' Untuk itu, kami mengundang Bapak/Ibu hadir di madrasah pada ' + hari + ', pukul ' + jam.replace(':', '.') +
        ' WIB, untuk berdiskusi dengan Wali Kelas dan/atau Kepala Madrasah mengenai langkah pembinaan terbaik bagi ananda.',
      penutup: 'Mengingat pentingnya pembinaan ini, kami mohon Bapak/Ibu dapat hadir tepat waktu. Apabila berhalangan, mohon menghubungi Wali Kelas. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.'
    };
  }

  // ---- Identitas tambahan surat siswa: NISN & Nama Orang Tua/Wali (jenis aktif & pindah) ----
  // Nama field data siswa belum diketahui dari file ini: daftar kandidat di bawah dicoba berurutan. Sesuaikan bila field di Firebase berbeda.
  var FIELD_NISN = ['nisn'];                                 // terverifikasi: js/lengkapi-siswa.js menulis nisn, namaOrtu, tempatLahir, tglLahir (YYYY-MM-DD) di node siswa
  var FIELD_ORTU = ['namaOrtu', 'namaAyah', 'namaIbu', 'namaWali'];
  var FIELD_TTL = [];
  var FIELD_TEMPAT = ['tempatLahir'];
  var FIELD_TGL = ['tglLahir'];
  var FIELD_ALAMAT = ['alamat'];                             // alamat ada di Buku Induk, bukan node siswa: barisnya hanya tampil bila datanya ada
  function isiPertama(o, kunci) { for (var i = 0; i < kunci.length; i++) { var v = o && o[kunci[i]]; if (v != null && String(v).trim()) return String(v).trim(); } return ''; }
  function ttlSiswa(siswa) {
    var g = isiPertama(siswa, FIELD_TTL); if (g) return g;
    var tp = isiPertama(siswa, FIELD_TEMPAT), tg = isiPertama(siswa, FIELD_TGL);
    if (/^\d{4}-\d{2}-\d{2}$/.test(tg)) tg = fmtTgl(tg) || tg;                                 // 2019-05-12 -> 12 Mei 2019
    return [tp, tg].filter(Boolean).join(', ');
  }
  // Baris 0-1 disisipkan setelah Nama (NISN, TTL); baris 2-3 di akhir (Orang Tua/Wali, Alamat). Kosong -> titik-titik.
  // ---- Alamat dari Buku Induk (OPT-IN) ----
  // Buku Induk memuat data pribadi anak: node dikunci Rules untuk Admin (baca+tulis) & Kepala (baca), tiap akses dicatat di buku_induk_log, tidak disimpan offline.
  // Karena itu alamat HANYA dibaca bila Admin/Kepala mencentang "Sertakan alamat", hanya untuk surat aktif/pindah, hanya di memori (hilang saat halaman ditutup),
  // dan TIDAK ikut tersimpan di Riwayat Surat (node 'surat' dapat dibaca peran lain). Wali Kelas tidak melihat opsi ini.
  // alamatCache[key]: undefined = belum dibaca | null = gagal dibaca | '' = Buku Induk tanpa alamat | teks alamat.
  var alamatCache = {}, alamatMuat = {}, sembunyiAlamat = false;
  function alamatDiminta(jenis) { var cb = $('suratAlamatBI'); return (jenis === 'aktif' || jenis === 'pindah') && bolehGuru() && !!(cb && cb.checked); }
  function muatAlamatBI(siswa) {
    var k = siswa && siswa.key; if (!k || alamatCache[k] !== undefined || !bolehGuru()) return Promise.resolve();
    if (alamatMuat[k]) return alamatMuat[k];
    var gagal = function (e) { alamatCache[k] = null; toast('⚠ Alamat dari Buku Induk tidak bisa dibaca: ' + ((e && e.message) || e) + '. Surat dibuat tanpa alamat.', true, 6000); };
    if (typeof isReallyOnline === 'function' && !isReallyOnline()) { gagal(new Error('perangkat offline')); return Promise.resolve(); }
    var siap = isAdmin() ? (typeof window.kredAdminSiap === 'function' ? window.kredAdminSiap() : true) : (typeof window.kredKepsekSiap === 'function' ? window.kredKepsekSiap() : true);
    alamatMuat[k] = Promise.resolve(siap).then(function () { return db.ref('buku_induk/' + k).once('value'); }).then(function (snap) {
      var d = snap.val() || {};
      alamatCache[k] = [d.alamat, d.rtrw && 'RT/RW ' + d.rtrw, d.desa, d.kec && 'Kec. ' + d.kec, d.kab, d.prov, d.pos].filter(Boolean).join(', ');   // urutan sama dengan cetak Buku Induk
      try { db.ref('buku_induk_log').push({ sk: String(k).slice(0, 100), aksi: 'lihat', oleh: String((currentUser && (currentUser.name || currentUser.key)) || '-').slice(0, 100), ts: firebase.database.ServerValue.TIMESTAMP }).catch(function () { }); } catch (e) { }
    }).catch(gagal).then(function () { delete alamatMuat[k]; });
    return alamatMuat[k];
  }
  function aturAlamatBox() {                                 // kotak centang hanya untuk Admin/Kepala dan surat aktif/pindah
    var box = $('suratAlamatBox'), js = $('suratJenisSelect'); if (!box) return;
    var ok = bolehGuru() && js && (js.value === 'aktif' || js.value === 'pindah');
    box.style.display = ok ? 'flex' : 'none';
    if (!ok) { var cb = $('suratAlamatBI'); if (cb) cb.checked = false; }
  }
  function pasangAlamatUI(baris) {
    var js = $('suratJenisSelect'); if (!js || $('suratAlamatBox')) return;
    var box = el('div', null, 'flex:1;min-width:190px;display:none;align-items:flex-end;');
    box.id = 'suratAlamatBox';
    box.innerHTML = '<label style="display:flex;gap:6px;align-items:center;font-size:13px;padding-bottom:8px;" title="Alamat dibaca dari Buku Induk (data pribadi). Tidak ikut disimpan di Riwayat Surat."><input type="checkbox" id="suratAlamatBI"> Sertakan alamat (Buku Induk)</label>';
    baris.insertBefore(box, baris.lastElementChild);
    js.addEventListener('change', aturAlamatBox);
    $('suratAlamatBI').addEventListener('change', function () { try { if (typeof selectedSiswaSurat !== 'undefined' && selectedSiswaSurat) window.previewSurat(); } catch (e) { } });
  }
  function identitasTambahan(jenis, siswa) {
    if (jenis !== 'aktif' && jenis !== 'pindah') return [];
    var r = [['NISN', isiPertama(siswa, FIELD_NISN) || TITIK], ['Tempat, Tanggal Lahir', ttlSiswa(siswa) || TITIK],
             ['Nama Orang Tua/Wali', isiPertama(siswa, FIELD_ORTU) || TITIK]];
    var al = isiPertama(siswa, FIELD_ALAMAT);
    if (!al && alamatDiminta(jenis) && !sembunyiAlamat) { var c = alamatCache[siswa.key]; if (c !== undefined && c !== null) al = c || TITIK; }   // '' = Buku Induk belum berisi alamat -> titik-titik
    if (al) r.push(['Alamat', al]);
    return r;
  }
  function identitasHtml(siswa, jenis, namaAman, kelasAman) { // urutan: Nama, NISN, TTL, Kelas, Nama Orang Tua/Wali, Alamat (titik dua sejajar)
    var e = identitasTambahan(jenis, siswa).map(function (r) { return [r[0], escapeHtml(r[1])]; });
    var baris = [['Nama', '<strong>' + namaAman + '</strong>']].concat(e.slice(0, 2), [['Kelas', kelasAman]], e.slice(2));
    return baris.map(function (r) { return '<span style="display:inline-block;min-width:50mm;">' + r[0] + '</span>: ' + r[1]; }).join('<br>');
  }
  function gabungIdentitas(ident, eks) {                     // ident = baris 'Label : nilai' dari buatIsiSuratPlain (baris pertama = Nama)
    var f = function (r) { return r[0] + ' : ' + r[1]; };
    return ident.slice(0, 1).concat(eks.slice(0, 2).map(f), ident.slice(1), eks.slice(2).map(f));
  }
  function isiSuratPlain(jenis, siswa, tanggal) { return jenis === 'panggilan' ? panggilanTeks(siswa) : buatIsiSuratPlain(jenis, siswa, tanggal); }
  // Dari tombol "Surat panggilan" di daftar Perlu pembinaan (Dashboard): buka Surat & Ijin dengan siswa & jenis terpilih.
  window.SIMambaSuratPanggilan = function (siswaKey, nama) {
    if (typeof navigateTo !== 'function') return;
    navigateTo('surat');
    var coba = 0;
    (function tunggu() {
      var page = $('page-surat'), sel = $('suratSiswaSelect'), js = $('suratJenisSelect');
      var siap = page && !page.classList.contains('hidden') && sel && sel.options.length > 1 && js && $('suratPanggilanBox');
      if (!siap) { if (++coba < 16) return setTimeout(tunggu, 250); toast('Halaman Surat & Ijin belum siap. Buka manual: pilih siswa, jenis "Panggilan Orang Tua".', true, 4500); return; }
      var opt = null, kecil = String(nama || '').toLowerCase().trim();
      Array.prototype.forEach.call(sel.options, function (o) { if (!opt && o.value && o.value === String(siswaKey)) opt = o; });
      if (!opt && kecil) Array.prototype.forEach.call(sel.options, function (o) { if (!opt && o.value && o.textContent.toLowerCase().indexOf(kecil) >= 0) opt = o; });
      if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      js.value = 'panggilan'; js.dispatchEvent(new Event('change', { bubbles: true }));
      toast(opt ? 'Surat panggilan untuk ' + (nama || 'siswa') + ' siap. Periksa tanggal menghadap, lalu Download/Simpan.' : 'Siswa belum terpilih otomatis. Pilih siswa di kolom "Pilih Siswa".', !opt, 4500);
    })();
  };

  // ---- Disalin dari js/app.js (previewSurat / downloadSuratPDF / simpanSurat); perubahan hanya di bagian nomor ----
    function previewSurat() {
      const siswa = selectedSiswaSurat;
      if (!siswa) { toast('Pilih siswa terlebih dahulu!', true); return; }
      const jenis = document.getElementById('suratJenisSelect').value;
      const perluTanggalIjin = (jenis === 'ijin' || jenis === 'sakit');
      const tanggalIjinRaw = document.getElementById('suratTanggalIjin') ? document.getElementById('suratTanggalIjin').value : '';
      if (perluTanggalIjin && !tanggalIjinRaw) { toast('Pilih tanggal ijin/sakit terlebih dahulu!', true); return; }
      if (jenis === 'panggilan') siapkanPanggilan();
      if (alamatDiminta(jenis) && alamatCache[siswa.key] === undefined) muatAlamatBI(siswa).then(() => { try { if (selectedSiswaSurat === siswa) previewSurat(); } catch (e) {} });
      const tanggal = perluTanggalIjin
        ? new Date(tanggalIjinRaw + 'T00:00:00').toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })
        : new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' });
      const isoSurat = tglSuratSiswa(jenis), kSurat = kunciSiswa(siswa, jenis, isoSurat);
      let judul = '', isi = '', penutup = '';
      const namaAman = escapeHtml(siswa.name), kelasAman = escapeHtml(siswa.kelas);
      switch(jenis) {
        case 'aktif': judul = 'SURAT KETERANGAN AKTIF';
          isi = `Yang bertanda tangan di bawah ini, Kepala ${MADRASAH.nama}, menerangkan bahwa:<br><br>${identitasHtml(siswa, jenis, namaAman, kelasAman)}<br><br>Bahwa siswa tersebut adalah benar-benar siswa aktif di ${MADRASAH.nama} pada tahun ajaran ${currentTahunAjaran}.<br><br>Surat keterangan ini diberikan untuk keperluan administrasi dan digunakan sebagaimana mestinya.`;
          penutup = `Demikian surat keterangan ini dibuat dengan sebenarnya.`; break;
        case 'pindah': judul = 'SURAT KETERANGAN PINDAH';
          isi = `Yang bertanda tangan di bawah ini, Kepala ${MADRASAH.nama}, menerangkan bahwa:<br><br>${identitasHtml(siswa, jenis, namaAman, kelasAman)}<br><br>Bahwa siswa tersebut adalah benar-benar siswa aktif di ${MADRASAH.nama} dan telah menyelesaikan proses administrasi kepindahan.<br><br>Surat keterangan ini diberikan sebagai bukti kepindahan siswa untuk keperluan pendaftaran di sekolah baru.`;
          penutup = `Demikian surat keterangan ini dibuat dengan sebenarnya.`; break;
        case 'ijin': judul = 'SURAT IJIN TIDAK MASUK SEKOLAH';
          isi = `Yang bertanda tangan di bawah ini, orang tua/wali dari:<br><br>Nama : <strong>${namaAman}</strong><br>Kelas : ${kelasAman}<br><br>Dengan ini mengijinkan anak kami untuk tidak masuk sekolah pada tanggal ${tanggal} dikarenakan keperluan keluarga / kesehatan.<br><br>Demikian surat ijin ini kami buat untuk digunakan sebagaimana mestinya.`;
          penutup = `Mengetahui,<br>Orang Tua/Wali`; break;
        case 'panggilan': {
          const k = panggilanTeks(siswa), h = x => esc(x).replace(/\n\n/g, '<br><br>');
          judul = 'SURAT PANGGILAN ORANG TUA/WALI';
          isi = h(k.pembuka) + '<br><br>Nama : <strong>' + namaAman + '</strong><br>Kelas : ' + kelasAman + '<br><br>' + h(k.isi);
          penutup = h(k.penutup); break;
        }
        case 'sakit': judul = 'SURAT KETERANGAN SAKIT';
          isi = `Yang bertanda tangan di bawah ini, orang tua/wali dari:<br><br>Nama : <strong>${namaAman}</strong><br>Kelas : ${kelasAman}<br><br>Menerangkan bahwa anak kami tidak dapat mengikuti kegiatan belajar mengajar pada tanggal ${tanggal} karena sedang sakit.<br><br>Demikian surat keterangan ini dibuat dengan sebenarnya.`;
          penutup = `Mengetahui,<br>Orang Tua/Wali`; break;
      }
      const html = `
        ${kopMadrasahHTML()}
        <div class="judul-surat">${judul}</div>
        <div class="nomor-surat">Nomor: ${nomorSiswaTampil(kSurat)}</div>
        <div class="body">
          <p style="text-align:justify;">${isi}</p>
          <br>
          <p>${penutup}</p>
        </div>
        <div class="footer">
          <div style="width:100%;display:flex;justify-content:space-between;margin-top:30px;">
            <div>
              <p>Dikeluarkan di : ${tempatSurat()}</p>
              <p>Tanggal : ${tanggal}</p>
            </div>
            <div style="text-align:center;width:80mm;">
              <p>Kepala ${MADRASAH.nama}</p>
              ${ttdKepalaSrc()
                ? `<img src="${ttdKepalaSrc()}" alt="Tanda tangan" style="max-height:45px;display:block;margin:6px auto;">`
                : '<br><br><br>'}
              <p><b>${MADRASAH.kepala_sekolah}</b></p>
              <p>NIP. ${MADRASAH.nip_kepala_sekolah || '-'}</p>
            </div>
          </div>
        </div>
      `;
      document.getElementById('suratPreview').innerHTML = html;
      document.getElementById('suratPreview').dataset.noKey = kSurat;
      segarkanNomorSiswa(jenis, isoSurat, kSurat);
      kertasTerakhir = 'A4';
      return true;
    }
    async function downloadSuratPDFInti() {
      const siswa = selectedSiswaSurat;
      if (!siswa) { toast('Pilih siswa terlebih dahulu!', true); return; }
      const jenis = document.getElementById('suratJenisSelect').value;
      const namaJenis = { 'aktif':'Keterangan_Aktif','pindah':'Keterangan_Pindah','ijin':'Surat_Ijin','sakit':'Surat_Sakit','panggilan':'Panggilan_Orang_Tua' }[jenis] || 'Surat';
      const perluTanggalIjin = (jenis === 'ijin' || jenis === 'sakit');
      const tanggalIjinRaw = document.getElementById('suratTanggalIjin') ? document.getElementById('suratTanggalIjin').value : '';
      if (perluTanggalIjin && !tanggalIjinRaw) { toast('Pilih tanggal ijin/sakit terlebih dahulu!', true); return; }
      if (jenis === 'panggilan' && !cekPanggilan()) return;
      const tanggal = perluTanggalIjin && tanggalIjinRaw
        ? new Date(tanggalIjinRaw + 'T00:00:00').toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })
        : new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' });
      try { await ensureLib('pdf'); }
      catch (e) { return toast('❌ Modul PDF belum bisa dimuat. Cek koneksi internet lalu coba lagi.', true); }
      const isoSurat = tglSuratSiswa(jenis), kSurat = kunciSiswa(siswa, jenis, isoSurat);
      let nomorSurat;
      try { nomorSurat = await kunciNomorSiswa(jenis, isoSurat, kSurat); }
      catch (e) { return toast('❌ Nomor otomatis gagal: ' + (e && e.message ? e.message : e) + '. Cek koneksi internet atau Firebase Rules node nomor_surat.', true); }
      const { jsPDF } = window.jspdf; 
      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true }); 
      const pageWidth = doc.internal.pageSize.getWidth();
      const marginKiri = 30, marginKanan = 20, lebarIsi = pageWidth - marginKiri - marginKanan;
      const [logoRaw, ttdKepalaData] = await Promise.all([Promise.resolve().then(() => v4LoadLogoForPdf()).catch(() => null), v4LoadTtdKepalaForPdf()]);
      const logoData = await muatLogoMadrasah(logoRaw);
      const ttdFile = ttdKepalaData ? null : await muatTtdFile(), ttdKepalaAkhir = ttdKepalaData || (ttdFile && ttdFile.data) || null;   // cadangan: gambar tanda tangan Kepala dari Profil Sekolah

      // Kop surat di PDF (teks di kolom kanan logo; tidak tumpang tindih)
      const offsetY1 = Math.max(0, kopMadrasahPdf(doc, pageWidth, logoData) - 40);

      // Judul surat
      const judulMap = {
        'aktif': 'SURAT KETERANGAN AKTIF',
        'pindah': 'SURAT KETERANGAN PINDAH',
        'ijin': 'SURAT IJIN TIDAK MASUK SEKOLAH',
        'sakit': 'SURAT KETERANGAN SAKIT',
        'panggilan': 'SURAT PANGGILAN ORANG TUA/WALI'
      };
      doc.setFont(undefined, 'bold'); doc.setFontSize(13);
      doc.text(judulMap[jenis] || 'SURAT KETERANGAN', pageWidth/2, 52 + offsetY1, { align: 'center' });
      doc.setFont(undefined, 'normal'); doc.setFontSize(12);
      doc.text('Nomor: ' + nomorSurat, pageWidth/2, 59 + offsetY1, { align: 'center' });
      
      // Isi surat -- dibangun dari teks terstruktur (buatIsiSuratPlain), bukan dibaca ulang
      // dari innerHTML preview, dan setiap paragraf di-word-wrap pakai splitTextToSize supaya
      // tidak ada baris yang keluar dari tepi halaman.
      doc.setFontSize(12);
      let y = 72 + offsetY1;
      const cetakParagraf = (teks, opts) => {
        opts = opts || {};
        const paragraf = teks.split('\n\n');
        paragraf.forEach((p, idx) => {
          if (!p.trim()) return;
          const wrapped = doc.splitTextToSize(p.trim(), lebarIsi);
          if ((wrapped.length - 1) * 6.5 <= 255 && y + (wrapped.length - 1) * 6.5 > 272) { doc.addPage(); y = 20; }   // paragraf tidak terpotong di akhir halaman
          wrapped.forEach((baris, bi) => {
            if (y > 272) { doc.addPage(); y = 20; }
            if (opts.tengah) doc.text(baris, pageWidth/2, y, { align: 'center' });
            else tulisRata(doc, baris, marginKiri, y, lebarIsi, bi < wrapped.length - 1);
            y += 6.5;
          });
          if (idx < paragraf.length - 1) y += 3; // jarak antar paragraf
        });
      };
      if (alamatDiminta(jenis)) await muatAlamatBI(siswa);
      const konten = isiSuratPlain(jenis, siswa, tanggal);
      cetakParagraf(konten.pembuka);
      y += 3;
      const ekstraIdent = identitasTambahan(jenis, siswa);
      if (ekstraIdent.length) {                                 // aktif/pindah: Nama, NISN, Kelas, Nama Orang Tua/Wali dengan titik dua sejajar
        gabungIdentitas(konten.identitas, ekstraIdent).forEach(baris => {
          const m = /^([^:]+?)\s*:\s*(.*)$/.exec(baris), label = m ? m[1] : baris, nilai = m ? m[2] : '';
          const rn = doc.splitTextToSize(nilai || ' ', lebarIsi - 4 - 54);
          if (y + (rn.length - 1) * 6.5 > 272) { doc.addPage(); y = 20; }
          doc.text(label, marginKiri + 4, y); doc.text(':', marginKiri + 4 + 50, y);
          rn.forEach(r => { doc.text(r, marginKiri + 4 + 54, y); y += 6.5; });
        });
      } else konten.identitas.forEach(baris => { if (y > 272) { doc.addPage(); y = 20; } doc.text(baris, marginKiri + 4, y); y += 6.5; });
      y += 3;
      cetakParagraf(konten.isi);
      y += 6;
      cetakParagraf(konten.penutup);
      
      // Kaki surat: kiri = tempat & tanggal, kanan = Kepala Madrasah (sama dengan tampilan preview)
      const cx = pageWidth - marginKanan - 40;                  // pusat blok tanda tangan (lebar 80 mm, rata kanan)
      const barisJab = doc.splitTextToSize('Kepala ' + MADRASAH.nama, 80);
      if (y > 215 - (barisJab.length - 1) * 6.5) { doc.addPage(); y = 20; }   // kaki + tanda tangan selalu satu halaman
      y += 8;
      const yKaki = y;
      doc.text('Dikeluarkan di : ' + tempatSurat(), marginKiri, yKaki);
      doc.text('Tanggal : ' + tanggal, marginKiri, yKaki + 6.5);
      barisJab.forEach((r, i) => doc.text(r, cx, yKaki + i * 6.5, { align: 'center' }));
      y = yKaki + (barisJab.length - 1) * 6.5;
      // Surat boleh dicetak Admin & Wali Kelas, jadi TANPA hanyaPimpinan; pencetak tercatat di halaman verifikasi QR.
      const ttdSurat = await ttdKepalaPdf(doc, cx, y + 3, { lebar: 35, tinggiMaks: 20, meta: { jenis: 'Surat ' + String(namaJenis).replace(/_/g, ' '), ket: [siswa.name, siswa.kelas, tanggal].filter(Boolean).join(' | ') } });
      if (ttdSurat.dipakai) {
        y += Math.max(32, ttdSurat.tinggi + 10);                // ruang untuk QR + kode di bawahnya, tidak menimpa nama
      } else if (ttdKepalaAkhir) {
        try {
          const ttdW = 35;
          const propsTtd = doc.getImageProperties(ttdKepalaAkhir);
          const ttdH = Math.min(18, ttdW * (propsTtd.height / propsTtd.width));
          doc.addImage(ttdKepalaAkhir, 'PNG', cx - ttdW/2, y + 3, ttdW, ttdH);
        } catch (e) { console.error('[SI MAMBA] Gagal menambahkan tanda tangan digital ke PDF:', e); }
        y += 26;
      } else {
        y += 24;
      }
      doc.setFont(undefined, 'bold');
      doc.text(MADRASAH.kepala_sekolah || '', cx, y, { align: 'center' });
      doc.setFont(undefined, 'normal');
      y += 6;
      doc.text('NIP. ' + (MADRASAH.nip_kepala_sekolah || '-'), cx, y, { align: 'center' });

      tandaiPencetakPdf(doc, marginKiri);
      doc.save(`Surat_${namaJenis}_${siswa.name}_${tglLokal()}.pdf`);
      toast('📥 Surat berhasil diunduh!'); 
      addLog('download_surat', `${jenis} - ${siswa.name}`);
      try { await simpanSurat(true); } catch (e) { console.warn('[SI MAMBA] Simpan otomatis ke Riwayat gagal:', e); }   // masuk Riwayat Surat otomatis (tidak dobel bila sudah disimpan)
    }
    const sTersimpanSiswa = {};                                        // surat siswa yang sudah masuk Riwayat: kunci -> isi HTML terakhir (cegah dobel)
    function simpanSurat(auto) {                                       // auto === true: dari Cetak / Download PDF (diam bila tidak berhak / data belum lengkap)
      auto = auto === true;
      const gagal = (pesan) => { if (!auto) toast(pesan, true); return Promise.resolve(false); };
      if (!isAdmin() && !isKepsek() && !isWaliKelas() && !isWaliKelasAssigned()) return gagal('Hanya Admin, Kepala Madrasah & Wali Kelas!');
      const siswa = selectedSiswaSurat;
      if (!siswa) return gagal('Pilih siswa terlebih dahulu!');
      const jenis = document.getElementById('suratJenisSelect').value;
      const namaJenis = { 'aktif':'Keterangan Aktif','pindah':'Keterangan Pindah','ijin':'Surat Ijin','sakit':'Surat Sakit','panggilan':'Panggilan Orang Tua' }[jenis] || 'Surat';
      if (jenis === 'panggilan' && !cekPanggilan()) return Promise.resolve(false);
      if (jenis === 'ijin' || jenis === 'sakit') { const te = document.getElementById('suratTanggalIjin'); if (!(te && te.value)) return gagal('Pilih tanggal ijin/sakit terlebih dahulu!'); }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return gagal('Perangkat sedang offline; surat belum bisa disimpan.');
      if (isBusy('simpanSurat')) { if (!auto) toast('Sedang menyimpan...', false, 1500); return Promise.resolve(false); }
      const btnSimpanSurat = document.getElementById('btnSimpanSurat');
      setBusy('simpanSurat', btnSimpanSurat);
      const isoSurat = tglSuratSiswa(jenis), kSurat = kunciSiswa(siswa, jenis, isoSurat);
      return kunciNomorSiswa(jenis, isoSurat, kSurat).then(() => {
        let okPrev; sembunyiAlamat = true; try { okPrev = previewSurat(); } finally { sembunyiAlamat = false; }   // alamat (data Buku Induk) TIDAK disalin ke Riwayat Surat
        if (!okPrev) { clearBusy('simpanSurat', btnSimpanSurat); return false; }   // render ulang dari siswa & jenis yang dipilih (nomor sudah terkunci), bukan isi preview lama
        const html = document.getElementById('suratPreview').innerHTML;      // dibaca SESUDAH nomor terkunci
        previewSurat();                                                      // tampilkan kembali versi lengkap (dengan alamat bila dicentang)
        if (sTersimpanSiswa[kSurat] === html) { clearBusy('simpanSurat', btnSimpanSurat); if (!auto) toast('ℹ️ Surat ini sudah tersimpan di Riwayat Surat.'); return true; }
        return new Promise(res => {
          const ref = db.ref('surat').push();
          ref.set({ siswaKey: siswa.key, siswaName: siswa.name, kelas: siswa.kelas, jenis, jenisLabel: namaJenis, tanggal: new Date().toISOString(), tahunAjaran: currentTahunAjaran, dibuatOleh: currentUser.name, guruKey: currentUser.key || null, htmlContent: hematHtmlSurat(html, 'kepala'), createdAt: new Date().toISOString() }, err => {
            clearBusy('simpanSurat', btnSimpanSurat);
            if (err) { toast('Gagal simpan: ' + err.message, true); return res(false); }
            sTersimpanSiswa[kSurat] = html;
            toast(auto ? '✅ Surat otomatis tersimpan di Riwayat Surat.' : '✅ Surat berhasil disimpan!'); addLog('simpan_surat', `${namaJenis} - ${siswa.name}`); loadSuratRiwayat();
            res(true);
          });
        });
      }).catch(e => {
        clearBusy('simpanSurat', btnSimpanSurat);
        toast('❌ Nomor otomatis gagal: ' + (e && e.message ? e.message : e) + '. Cek koneksi internet atau Firebase Rules node nomor_surat.', true);
        return false;
      });
    }
  var sibukPdfSiswa = false;
  async function downloadSuratPDF() {                        // pembungkus: cegah klik ganda & tampilkan galat apa pun
    if (sibukPdfSiswa) return toast('PDF sedang dibuat, mohon tunggu…', false, 1500);
    sibukPdfSiswa = true;
    try { await downloadSuratPDFInti(); }
    catch (e) { console.error('[SI MAMBA] PDF surat siswa gagal:', e); toast('❌ Gagal membuat PDF: ' + (e && e.message ? e.message : e), true); }
    finally { sibukPdfSiswa = false; }
  }
  window.previewSurat = previewSurat;
  window.previewSuratCetak = function () { if (previewSurat()) bukaPratinjau('A4'); };   // tombol Preview surat siswa
  window.downloadSuratPDF = downloadSuratPDF;
  window.simpanSurat = function () { return simpanSurat(false); };
  simpanSuratOtomatis = function () { return simpanSurat(true); };

  // ---------- API penomoran untuk modul lain (dipakai js/agenda-surat.js) ----------
  // intip(jenis, iso, klas) -> Promise<nomor berikutnya> (TIDAK menaikkan counter)
  // kunci(jenis, iso, klas) -> Promise<nomor>           (counter +1, atomik)
  window.SIMambaNomor = {
    klasPilihan: function () { return KLAS_UMUM.slice(); },
    // opsi.internal = true: korespondensi INTERNAL (mis. undangan ke guru) -> tanpa awalan kategori keamanan "B/" (PMA 12/2026, Lampiran Tata Penomoran huruf d)
    intip: function (jenis, iso, klas, opsi) {
      var t = bagianTanggal({ tanggal: iso });
      return db.ref(kunciCounter(jenis, t.yy)).once('value').then(function (snap) {
        return susunNomor(jenis, (parseInt(snap.val(), 10) || 0) + 1, { tanggal: iso, klas: klas, internal: !!(opsi && opsi.internal) });
      });
    },
    kunci: function (jenis, iso, klas, opsi) {
      var t = bagianTanggal({ tanggal: iso });
      return naikkanCounter(jenis, t.yy).then(function (n) {
        return susunNomor(jenis, n, { tanggal: iso, klas: klas, internal: !!(opsi && opsi.internal) });
      });
    }
  };


  // ============================================================
  // RIWAYAT SURAT (menggantikan lihatSurat & renderSuratRiwayat milik app.js; tombol di daftar memanggil window.lihatSurat)
  // - Gambar tanda tangan (disimpan sebagai penanda data-ttd, bukan gambar) dipulihkan dari TTD.muat() lebih dulu -> latar transparan, sama dengan
  //   surat baru -- dan DITUNGGU sebelum Cetak dibuka.
  // - Warna & lencana: surat guru (jenis "guru-...") dan panggilan kini punya warna sendiri (dulu abu-abu polos).
  // - Tombol 🖨️ membuka pratinjau cetak surat tersimpan (font Bookman mengikuti jenisnya; tanpa tombol Download PDF yang menyesatkan).
  // ============================================================
  var WARNA_JENIS = { aktif: '#059669', pindah: '#d97706', ijin: '#2563eb', sakit: '#dc2626', panggilan: '#7c3aed' };
  function warnaJenisSurat(j) { j = String(j || ''); return WARNA_JENIS[j] || (j.indexOf('guru-') === 0 ? '#0f766e' : (j.indexOf('agenda-') === 0 ? '#ea580c' : '#6b7280')); }
  function pulihkanTtdRiwayat(root) {
    var daftar = Array.prototype.slice.call(root.querySelectorAll('img[data-ttd]'));
    return Promise.all(daftar.map(function (im) {
      var role = im.getAttribute('data-ttd') === 'yayasan' ? 'yayasan' : 'kepala';
      var p = (window.TTD && TTD.muat) ? Promise.resolve(TTD.muat(role)).catch(function () { return null; }) : Promise.resolve(null);
      return p.then(function (d) {
        if (!d && role === 'kepala') d = (ttdFileCache && ttdFileCache.data) || MADRASAH.ttdKepalaBase64 || '';
        if (d) im.src = d;
      });
    }));
  }
  function tampilkanSuratRiwayat(key) {                      // -> Promise<surat|null>; surat tampil di kolom Preview, tanda tangan sudah dipulihkan
    var surat = (typeof allSurat !== 'undefined' ? allSurat : []).filter(function (x) { return x.key === key; })[0];
    if (!surat) { toast('Surat tidak ditemukan!', true); return Promise.resolve(null); }
    var pv = $('suratPreview'); if (!pv) return Promise.resolve(null);
    pv.innerHTML = surat.htmlContent ? bersihkanHtmlSurat(surat.htmlContent) : '<p>Konten tidak tersedia</p>';
    pv.dataset.noKey = '';                                   // ini surat tersimpan, bukan hasil preview: jangan ditimpa penyegar nomor/TTD
    kertasTerakhir = 'A4';
    return pulihkanTtdRiwayat(pv).then(function () { return surat; });
  }
  window.lihatSurat = function (key) {                       // 👁️ buka surat tersimpan di jendela Pratinjau Cetak (tanpa menimpa preview surat yang sedang disusun)
    tampilkanSuratRiwayat(key).then(function (surat) { if (surat) bukaPratinjau('A4', surat.jenis || ''); });
  };
  window.cetakSuratRiwayat = function (key) {                // 🖨️ langsung buka dialog cetak
    tampilkanSuratRiwayat(key).then(function (surat) { if (surat) bukaPratinjau('A4', surat.jenis || '', true); });
  };

  // ---- Nomor surat di daftar Riwayat: dibaca dari isi surat tersimpan (tidak menambah field baru di Firebase) ----
  // ---- Surat dari modul lain (Undangan Rapat, Surat Edaran Wali): tercatat di Agenda Surat Keluar (node agenda_surat) saat diterbitkan ----
  var LABEL_AGENDA = { 'undangan-rapat': 'Undangan Rapat', 'edaran-wali': 'Surat Edaran Wali' }, agendaRw = [];
  function muatAgendaRiwayat() {                             // hanya Admin & Kepala Madrasah (sama dengan hak tab Agenda); gagal/ditolak -> diabaikan
    if (!bolehGuru() || typeof db === 'undefined') { agendaRw = []; return Promise.resolve(); }
    return batasWaktu(db.ref('agenda_surat').orderByChild('createdAt').limitToLast(300).once('value'), 12000, 'waktu habis').then(function (snap) {
      var arr = [];
      snap.forEach(function (c) {
        var v = c.val() || {}; if (v.jenis !== 'keluar' || !v.jenisSurat || !v.isi) return;
        arr.push({ key: 'ag:' + c.key, agenda: true, nomor: v.nomor || '', jenis: 'agenda-' + v.jenisSurat, jenisSurat: v.jenisSurat, jenisLabel: LABEL_AGENDA[v.jenisSurat] || 'Surat Keluar',
          siswaName: String(v.perihal || '-') + (v.pihak ? ' — kepada ' + v.pihak : ''), kelas: '', tanggal: v.createdAt || v.tanggal || '', dibuatOleh: v.dibuatOleh || '', rec: v });
      });
      agendaRw = arr;
    }).catch(function (e) { console.warn('[SI MAMBA] Riwayat: agenda_surat tidak terbaca (' + (e && e.message ? e.message : e) + ')'); agendaRw = []; });
  }
  function semuaRiwayat() {                                  // surat siswa/guru (allSurat) + surat dari modul lain, terbaru di atas
    var a = (typeof allSurat !== 'undefined' && allSurat) ? allSurat.slice() : [];
    if (agendaRw.length) a = a.concat(agendaRw).sort(function (p, q) { return String(q.tanggal || q.createdAt || '').localeCompare(String(p.tanggal || p.createdAt || '')); });
    return a;
  }
  window.cetakRiwayatAgenda = function (key) {               // 🖨️ cetak ulang PDF dari isi yang dibekukan di Agenda
    var x = agendaRw.filter(function (r) { return r.key === key; })[0];
    var h = x && window.SIMambaSuratCetak && window.SIMambaSuratCetak[x.jenisSurat];
    if (!x) return toast('Surat tidak ditemukan!', true);
    if (!h) return toast('Modul ' + x.jenisLabel + ' belum dimuat. Muat ulang halaman.', true);
    toast('⏳ Menyiapkan PDF…', false, 2000);
    Promise.resolve().then(function () { return h(x.rec); }).then(function () { toast('📥 PDF ' + x.jenisLabel + ' diunduh. Cetak dari berkas PDF.'); })
      .catch(function (er) { toast('❌ Gagal membuat PDF: ' + (er && er.message ? er.message : er), true); });
  };
  var cacheNoRiwayat = {};
  function nomorDariSurat(x) {
    if (!x) return '';
    if (x.agenda) return x.nomor || '';
    var k = x.key || '';
    if (k && cacheNoRiwayat[k] !== undefined) return cacheNoRiwayat[k];
    var m = /class="nomor-surat"[^>]*>\s*nomor\s*:\s*([^<]*)/i.exec(String(x.htmlContent || '')), n = '';
    if (m) { var ta = document.createElement('textarea'); ta.innerHTML = m[1]; n = ta.value.replace(/\s+/g, ' ').trim(); }
    if (!n || /^[….\s]+$/.test(n) || n === TITIK) n = '';
    if (k) cacheNoRiwayat[k] = n;
    return n;
  }
  function tglIsoRiwayat(x) { return x && x.tanggal ? String(x.tanggal).slice(0, 10) : ''; }
  function riwayatTersaring() {                              // daftar sesudah pencarian + filter jenis + rentang tanggal
    var daftar = semuaRiwayat();
    var q = ($('suratRwCari') ? $('suratRwCari').value : '').trim().toLowerCase(), jn = $('suratRwJenis') ? $('suratRwJenis').value : '';
    var dr = $('suratRwDari') ? $('suratRwDari').value : '', sp = $('suratRwSampai') ? $('suratRwSampai').value : '';
    return daftar.filter(function (x) {
      if (jn && String(x.jenisLabel || '') !== jn) return false;
      var t = tglIsoRiwayat(x); if (dr && (!t || t < dr)) return false; if (sp && (!t || t > sp)) return false;
      if (q && [x.siswaName, x.kelas, x.jenisLabel, x.dibuatOleh, nomorDariSurat(x)].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function segarkanPilihanJenis() {
    var sel = $('suratRwJenis'); if (!sel) return;
    var daftar = semuaRiwayat(), ada = {}, pilih = sel.value;
    daftar.forEach(function (x) { if (x.jenisLabel) ada[x.jenisLabel] = 1; });
    var label = Object.keys(ada).sort(), kini = Array.prototype.map.call(sel.options, function (o) { return o.value; }).slice(1).join('|');
    if (kini === label.join('|')) return;
    sel.innerHTML = '<option value="">Semua jenis surat</option>' + label.map(function (l) { return '<option value="' + esc(l) + '">' + esc(l) + '</option>'; }).join('');
    sel.value = ada[pilih] ? pilih : '';
  }
  function bangunPanelRiwayat(prev) {                        // dipanggil dari bangunUI: bungkus h4 + daftar + pagination, tambah bilah cari/filter/cetak
    if ($('suratRiwayatPanel')) return;
    var list = $('suratRiwayatList'), pag = $('suratPagination'); if (!list || !pag || !prev) return;
    var h4 = list.previousElementSibling;
    var w = el('div', null, 'display:none;'); w.id = 'suratRiwayatPanel';
    prev.parentElement.insertBefore(w, prev);
    var bar = el('div', null, 'display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-bottom:10px;');
    function f(label, node, css) { var d = el('div', null, css || 'flex:1;min-width:130px;'), l = el('label', 'label'); l.textContent = label; d.appendChild(l); d.appendChild(node); bar.appendChild(d); return d; }
    var cari = el('input', 'field'); cari.id = 'suratRwCari'; cari.type = 'search'; cari.placeholder = 'Nomor, nama, kelas, jenis…';
    var jn = el('select', 'field'); jn.id = 'suratRwJenis'; jn.innerHTML = '<option value="">Semua jenis surat</option>';
    var dr = el('input', 'field'); dr.id = 'suratRwDari'; dr.type = 'date';
    var sp = el('input', 'field'); sp.id = 'suratRwSampai'; sp.type = 'date';
    f('Cari', cari, 'flex:2;min-width:180px;'); f('Jenis Surat', jn, 'flex:1.4;min-width:160px;'); f('Dari tanggal', dr); f('Sampai tanggal', sp);
    var bt = el('div', null, 'display:flex;gap:6px;');
    var br = el('button', 'btn btn-soft'); br.type = 'button'; br.textContent = '↺ Reset';
    br.addEventListener('click', function () { cari.value = ''; jn.value = ''; dr.value = ''; sp.value = ''; ulang(); });
    var bc = el('button', 'btn btn-primary'); bc.type = 'button'; bc.textContent = '🖨️ Cetak Daftar'; bc.addEventListener('click', cetakDaftarRiwayat);
    bt.appendChild(br); bt.appendChild(bc); bar.appendChild(bt);
    function ulang() { try { if (typeof suratPage !== 'undefined') suratPage = 1; } catch (e) {} window.renderSuratRiwayat(); }
    ['input', 'change'].forEach(function (ev) { cari.addEventListener(ev, ulang); });
    jn.addEventListener('change', ulang); dr.addEventListener('change', ulang); sp.addEventListener('change', ulang);
    var info = el('p', null, 'font-size:12px;color:#6b7280;margin:0 0 8px;'); info.id = 'suratRwInfo';
    w.appendChild(bar); w.appendChild(info);
    if (h4) w.appendChild(h4); w.appendChild(list); w.appendChild(pag);
    list.style.maxHeight = 'none';                           // di tab sendiri: tidak perlu kotak gulir 300 px
  }
  function cetakDaftarRiwayat() {                            // cetak REKAP daftar surat (semua hasil saringan, bukan hanya halaman ini)
    var data = riwayatTersaring();
    if (!data.length) return toast('Tidak ada surat untuk dicetak.', true);
    var dr = $('suratRwDari') ? $('suratRwDari').value : '', sp = $('suratRwSampai') ? $('suratRwSampai').value : '', jn = $('suratRwJenis') ? $('suratRwJenis').value : '', q = $('suratRwCari') ? $('suratRwCari').value.trim() : '';
    var sar = []; if (dr || sp) sar.push('Periode: ' + (fmtTgl(dr) || 'awal') + ' s.d. ' + (fmtTgl(sp) || 'sekarang')); if (jn) sar.push('Jenis: ' + jn); if (q) sar.push('Pencarian: “' + q + '”');
    var baris = data.map(function (x, i) {
      var t = x.tanggal ? new Date(x.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-', no = nomorDariSurat(x);
      var guru = String(x.jenis || '').indexOf('guru-') === 0;
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + (no ? esc(no) : '<i>(tanpa nomor)</i>') + '</td><td>' + t + '</td><td>' + esc(x.siswaName) + '</td><td class="c">' + (x.agenda ? '—' : (guru ? 'GURU' : esc(x.kelas))) + '</td><td>' + esc(x.jenisLabel) + '</td><td>' + esc(x.dibuatOleh) + '</td></tr>';
    }).join('');
    var fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(fr);
    var d = fr.contentWindow.document; d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><title>Daftar Surat</title><style>' +
      '@page{size:A4 landscape;margin:15mm 12mm 18mm 12mm}body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000;margin:0}' +
      'h1{font-size:13pt;margin:0 0 2px;text-align:center}p.s{margin:0 0 3px;text-align:center;font-size:10pt}' +
      'table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1px solid #000;padding:3px 5px;vertical-align:top;font-size:9pt}th{background:#e5e7eb}' +
      'td.c{text-align:center}tr{page-break-inside:avoid}thead{display:table-header-group}.f{margin-top:8px;font-size:8pt;color:#444}' +
      '</style></head><body><h1>DAFTAR SURAT KELUAR</h1><p class="s"><b>' + esc(String(MADRASAH.nama || '').toUpperCase()) + '</b></p>' +
      (sar.length ? '<p class="s">' + esc(sar.join(' · ')) + '</p>' : '') +
      '<table><thead><tr><th style="width:4%">No</th><th style="width:24%">Nomor Surat</th><th style="width:10%">Tanggal</th><th>Nama</th><th style="width:7%">Kelas</th><th style="width:20%">Jenis Surat</th><th style="width:12%">Dibuat oleh</th></tr></thead><tbody>' + baris + '</tbody></table>' +
      '<div class="f">Jumlah: ' + data.length + ' surat · ' + esc(teksPencetak()) + '</div></body></html>');
    d.close();
    setTimeout(function () {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('❌ Gagal membuka dialog cetak.', true); }
      setTimeout(function () { if (fr.parentNode) fr.parentNode.removeChild(fr); }, 60000);
    }, 300);
  }
  window.renderSuratRiwayat = function () {
    var container = $('suratRiwayatList'), pagination = $('suratPagination'); if (!container || !pagination) return;
    var semua = semuaRiwayat();
    segarkanPilihanJenis();
    var daftar = riwayatTersaring(), info = $('suratRwInfo');
    if (info) info.textContent = semua.length ? ('Menampilkan ' + daftar.length + ' dari ' + semua.length + ' surat.') : '';
    if (!daftar.length) { container.innerHTML = '<p class="text-muted" style="font-size:13px;padding:8px;">' + (semua.length ? 'Tidak ada surat yang cocok dengan saringan.' : 'Belum ada surat yang dibuat.') + '</p>'; pagination.innerHTML = ''; return; }
    var total = daftar.length, ps = pagerSize('surat') || total, halaman = Math.max(1, Math.ceil(total / ps));
    if (suratPage > halaman) suratPage = halaman; if (suratPage < 1) suratPage = 1;
    var awal = (suratPage - 1) * ps, akhir = Math.min(awal + ps, total), html = '';
    daftar.slice(awal, akhir).forEach(function (x) {
      var tgl = x.tanggal ? new Date(x.tanggal).toLocaleDateString('id-ID') : '-', guru = String(x.jenis || '').indexOf('guru-') === 0, k = esc(x.key), no = nomorDariSurat(x);
      html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#f9fafb;border-radius:6px;margin-bottom:4px;border-left:4px solid ' + warnaJenisSurat(x.jenis) + ';flex-wrap:wrap;gap:4px;">' +
        '<div style="min-width:0;flex:1 1 260px;">' +
        '<div style="font-size:13px;font-weight:700;font-family:Consolas,Menlo,monospace;word-break:break-all;' + (no ? '' : 'color:#9ca3af;font-weight:400;') + '">' + (no ? esc(no) : '(tanpa nomor)') + '</div>' +
        '<span style="font-weight:600;">' + esc(x.siswaName) + '</span> ' +
        (x.agenda ? '<span style="font-size:10px;font-weight:700;color:#c2410c;background:#ffedd5;border-radius:4px;padding:1px 6px;">AGENDA</span> '
          : guru ? '<span style="font-size:10px;font-weight:700;color:#0f766e;background:#ccfbf1;border-radius:4px;padding:1px 6px;">GURU</span> ' : '<span class="text-muted" style="font-size:12px;">' + esc(x.kelas) + '</span> ') +
        '<span class="text-muted" style="font-size:12px;"> | ' + esc(x.jenisLabel) + '</span> <span class="text-muted" style="font-size:11px;">' + tgl + '</span></div>' +
        '<div style="display:flex;gap:4px;">' + (x.agenda
          ? '<button class="btn btn-soft" style="padding:2px 10px;font-size:11px;" title="Cetak ulang (PDF)" onclick="cetakRiwayatAgenda(\'' + k + '\')">🖨️ PDF</button>'
          : '<button class="btn btn-soft" style="padding:2px 10px;font-size:11px;" title="Lihat" onclick="lihatSurat(\'' + k + '\')">👁️</button>' +
            '<button class="btn btn-soft" style="padding:2px 10px;font-size:11px;" title="Cetak" onclick="cetakSuratRiwayat(\'' + k + '\')">🖨️</button>' +
            (isAdmin() ? '<button class="btn btn-danger" style="padding:2px 10px;font-size:11px;" title="Hapus" onclick="hapusSurat(\'' + k + '\')">🗑️</button>' : '')) + '</div></div>';
    });
    container.innerHTML = html;
    pagination.innerHTML = pagerHtml('surat', total, halaman, awal, akhir, 'surat');
  };

  // ---------- Pasang ke halaman Surat & Ijin ----------
  function pasang() {
    var page = $('page-surat'); if (!page) return;
    var tampil = !page.classList.contains('hidden');
    if (tampil) saatHalamanDibuka();
    new MutationObserver(function () {
      var sekarang = !page.classList.contains('hidden');
      if (sekarang && !tampil) saatHalamanDibuka();
      tampil = sekarang;
    }).observe(page, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
