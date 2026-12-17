/* ============================================================
   INFO PEMBAGIAN RAPORT di Portal Orang Tua (v8.747).
   Kartu muncul di dashboard orang tua (slot #raportInfoOrtuSlot di js/portal-ortu.js) bila Admin/Kepala sudah mengisi jadwal
   di halaman Daftar Hadir Raport. Data: raport_info/<tahunAjaran>_<semester> (Rules: rules-raport-info_v8.747.txt, baca: login anonim ortu).
   Kartu otomatis hilang sesudah tanggal pelaksanaan lewat. Dimuat SESUDAH js/survei-raport.js (memakai surveiRaportKonfig().periodeKey).
============================================================ */
(function () {
  'use strict';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  window.raportInfoOrtuRender = function () {
    var slot = document.getElementById('raportInfoOrtuSlot'); if (!slot) return;
    var kunci = (typeof window.surveiRaportKonfig === 'function') ? window.surveiRaportKonfig().periodeKey : '';
    if (!kunci || typeof db === 'undefined') { slot.innerHTML = ''; return; }
    db.ref('raport_info/' + kunci).once('value').then(function (s) {
      var d = s.val(), m = d && /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.tanggal || '');
      if (!m) { slot.innerHTML = ''; return; }
      var tgl = new Date(+m[1], +m[2] - 1, +m[3]), now = new Date(), hariIni = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var selisih = Math.round((tgl - hariIni) / 86400000);
      if (selisih < 0) { slot.innerHTML = ''; return; }   // sudah lewat: kartu disembunyikan
      var penanda = selisih === 0 ? 'Hari ini' : (selisih === 1 ? 'Besok' : selisih + ' hari lagi');
      var baris = function (ikon, label, isi) { return isi ? '<p style="font-size:13px;margin:4px 0;"><span aria-hidden="true">' + ikon + '</span> <b>' + label + ':</b> ' + esc(isi) + '</p>' : ''; };
      slot.innerHTML = '<div class="card" style="margin-bottom:8px;border-left:4px solid #059669;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;"><b style="font-size:15px;">📅 Pembagian Raport</b>' +
        '<span style="font-size:11px;font-weight:700;padding:2px 10px;border-radius:999px;background:' + (selisih <= 1 ? '#fef3c7;color:#b45309;' : '#d1fae5;color:#047857;') + '">' + penanda + '</span></div>' +
        '<p style="font-size:14px;font-weight:700;margin:2px 0 6px;">' + HARI[tgl.getDay()] + ', ' + (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] + '</p>' +
        baris('🕗', 'Jam', d.jam) + baris('📍', 'Tempat', d.tempat) + baris('📝', 'Catatan', d.catatan) +
        '<p class="text-muted" style="font-size:12px;margin-top:8px;">Mohon Bapak/Ibu berkenan hadir. Jika berhalangan, mohon menghubungi wali kelas.</p></div>';
    }).catch(function () { slot.innerHTML = ''; });   // Rules belum dipasang / jaringan: kartu tidak tampil, dashboard tetap normal
  };
})();
