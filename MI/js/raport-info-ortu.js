/* ============================================================
   INFO PEMBAGIAN RAPORT + KONFIRMASI HADIR di Portal Orang Tua (v8.751).
   Kartu muncul di dashboard (slot #raportInfoOrtuSlot, tab Beranda) bila Admin/Kepala sudah mengisi jadwal di halaman Daftar Hadir Raport.
   Data jadwal : raport_info/<tahunAjaran>_<semester>                      (Rules: rules-raport-info_v8.747.txt)
   Konfirmasi  : raport_konfirmasi/<periode>/<siswaKey> = {kelas,siswaNama,s:'hadir'|'tidak',alasan?,via:'portal',waktu}   (Rules: rules-raport-konfirmasi_v8.751.txt)
   Konfirmasi hanyalah NIAT hadir; kehadiran sebenarnya tetap dicatat wali kelas. Kartu hilang sesudah tanggal pelaksanaan lewat.
   Dimuat SESUDAH js/survei-raport.js (memakai surveiRaportKonfig().periodeKey).
============================================================ */
(function () {
  'use strict';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  var K = { kunci: '', siswa: null, konf: null, mode: 'tampil', pesan: '', sibuk: false };

  function jamLabel(ms) { var d = new Date(ms); return isNaN(d.getTime()) ? '' : d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function tombol(aksi, teks, gaya) { return '<button type="button" data-k="' + aksi + '" class="btn ' + (gaya || 'btn-soft') + '" style="min-height:44px;font-size:14px;flex:1 1 140px;">' + teks + '</button>'; }

  function gambarKonf() {
    var c = document.getElementById('rkKonf'); if (!c) return;
    var h = '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--po-line,#d3e4da);">';
    if (K.pesan) h += '<p style="font-size:13px;margin:0 0 8px;color:#b91c1c;">' + esc(K.pesan) + '</p>';
    if (K.konf && K.mode === 'tampil') {
      var ok = K.konf.s === 'hadir';
      h += '<p style="font-size:14px;font-weight:700;margin:0 0 4px;color:' + (ok ? '#047857' : '#b45309') + ';">' + (ok ? '✓ Konfirmasi Anda: Insya Allah hadir' : '✗ Konfirmasi Anda: berhalangan hadir') + '</p>' +
        (K.konf.alasan ? '<p class="text-muted" style="font-size:13px;margin:0 0 4px;">Alasan: ' + esc(K.konf.alasan) + '</p>' : '') +
        '<p class="text-muted" style="font-size:12px;margin:0 0 8px;">Terima kasih, wali kelas sudah diberi tahu' + (K.konf.waktu ? ' · ' + esc(jamLabel(K.konf.waktu)) : '') + '.</p>' +
        '<div style="display:flex;">' + tombol('ubah', 'Ubah konfirmasi') + '</div>';
    } else if (K.mode === 'alasan') {
      h += '<p style="font-size:14px;font-weight:700;margin:0 0 6px;">Mohon tulis alasan berhalangan (boleh dikosongkan):</p>' +
        '<input id="rkAlasan" class="field" maxlength="200" placeholder="Contoh: sedang bekerja di luar kota" style="margin-bottom:8px;min-height:44px;font-size:15px;">' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + tombol('kirim-tidak', 'Kirim', 'btn-primary') + tombol('batal', 'Kembali') + '</div>';
    } else {
      h += '<p style="font-size:14px;font-weight:700;margin:0 0 8px;">Apakah Bapak/Ibu akan hadir?</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + tombol('hadir', '✓ Insya Allah hadir', 'btn-primary') + tombol('tidak', '✗ Berhalangan') + '</div>';
    }
    c.innerHTML = h + '</div>';
  }

  function simpan(s, alasan) {
    if (K.sibuk || !K.siswa) return;
    K.sibuk = true; K.pesan = '';
    var d = { kelas: K.siswa.kelas, siswaNama: String(K.siswa.name || '').slice(0, 100), s: s, via: 'portal', waktu: firebase.database.ServerValue.TIMESTAMP };
    if (s === 'tidak' && alasan) d.alasan = alasan;
    db.ref('raport_konfirmasi/' + K.kunci + '/' + K.siswa.key).set(d).then(function () {
      K.konf = { s: s, alasan: d.alasan || '', waktu: Date.now() }; K.mode = 'tampil';
    }).catch(function (e) {
      K.pesan = 'Konfirmasi belum bisa dikirim. Periksa koneksi lalu coba lagi.';
      console.warn('[SI MAMBA] Konfirmasi hadir raport gagal:', e);
    }).then(function () { K.sibuk = false; gambarKonf(); });
  }

  function klik(e) {
    var b = e.target.closest('[data-k]'); if (!b) return;
    var a = b.getAttribute('data-k'); K.pesan = '';
    if (a === 'hadir') return simpan('hadir', '');
    if (a === 'tidak') { K.mode = 'alasan'; return gambarKonf(); }
    if (a === 'ubah') { K.mode = 'pilih'; return gambarKonf(); }
    if (a === 'batal') { K.mode = K.konf ? 'tampil' : 'pilih'; return gambarKonf(); }
    if (a === 'kirim-tidak') { var i = document.getElementById('rkAlasan'); return simpan('tidak', i ? String(i.value || '').trim().slice(0, 200) : ''); }
  }

  window.raportInfoOrtuRender = function (siswa) {
    var slot = document.getElementById('raportInfoOrtuSlot'); if (!slot) return;
    var kunci = (typeof window.surveiRaportKonfig === 'function') ? window.surveiRaportKonfig().periodeKey : '';
    if (!kunci || typeof db === 'undefined') { slot.innerHTML = ''; return; }
    var adaSiswa = !!(siswa && siswa.key);
    Promise.all([
      db.ref('raport_info/' + kunci).once('value').then(function (s) { return s.val(); }),
      adaSiswa ? db.ref('raport_konfirmasi/' + kunci + '/' + siswa.key).once('value').then(function (s) { return s.val(); }, function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      var d = r[0], m = d && /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.tanggal || '');
      if (!m) { slot.innerHTML = ''; return; }
      var tgl = new Date(+m[1], +m[2] - 1, +m[3]), now = new Date(), hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var selisih = Math.round((tgl - hariIni) / 86400000);
      if (selisih < 0) { slot.innerHTML = ''; return; }   // sudah lewat: kartu disembunyikan
      K.kunci = kunci; K.siswa = adaSiswa ? siswa : null; K.konf = r[1]; K.mode = r[1] ? 'tampil' : 'pilih'; K.pesan = ''; K.sibuk = false;
      var penanda = selisih === 0 ? 'Hari ini' : (selisih === 1 ? 'Besok' : selisih + ' hari lagi');
      var baris = function (ikon, label, isi) { return isi ? '<p style="font-size:13px;margin:4px 0;"><span aria-hidden="true">' + ikon + '</span> <b>' + label + ':</b> ' + esc(isi) + '</p>' : ''; };
      slot.innerHTML = '<div class="card" style="margin-bottom:8px;border-left:4px solid #059669;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;"><b style="font-size:15px;">📅 Pembagian Raport</b>' +
        '<span style="font-size:11px;font-weight:700;padding:2px 10px;border-radius:999px;background:' + (selisih <= 1 ? '#fef3c7;color:#b45309;' : '#d1fae5;color:#047857;') + '">' + penanda + '</span></div>' +
        '<p style="font-size:14px;font-weight:700;margin:2px 0 6px;">' + HARI[tgl.getDay()] + ', ' + (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] + '</p>' +
        baris('🕗', 'Jam', d.jam) + baris('📍', 'Tempat', d.tempat) + baris('📝', 'Catatan', d.catatan) +
        '<p class="text-muted" style="font-size:12px;margin-top:8px;">Mohon Bapak/Ibu berkenan hadir. Jika berhalangan, mohon menghubungi wali kelas.</p>' +
        (adaSiswa ? '<div id="rkKonf"></div>' : '') + '</div>';
      slot.onclick = klik;
      if (adaSiswa) gambarKonf();
    }).catch(function () { slot.innerHTML = ''; });   // Rules belum dipasang / jaringan: kartu tidak tampil, dashboard tetap normal
  };
})();
