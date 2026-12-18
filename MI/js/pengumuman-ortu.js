/* ============================================================
   PENGUMUMAN untuk orang tua di DASHBOARD Portal (v8.750).
   Slot #pengumumanOrtuSlot (js/portal-ortu.js), tampil di tab Beranda (js/portal-tab.js).
   Sumber (dua-duanya hanya DIBACA, tidak ada Rules baru):
     1) pengumuman_publik  : node yang memang terbuka untuk umum (".read": true), jadi aman untuk orang tua.
     2) pengumuman         : HANYA entri yang target-nya eksplisit 'ortu' atau 'semua' (entri tanpa target / target 'guru' TIDAK ditampilkan).
   Entri dengan aktif === false disembunyikan. Pengumuman yang sama di kedua node ditampilkan sekali. Maksimal 5, 'penting' di atas, lalu terbaru.
   Tanpa pengumuman: slot kosong (kartu tidak tampil).
============================================================ */
(function () {
  'use strict';
  var MAKS = 5, BACA = 15;
  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function baca(path) {
    return db.ref(path).orderByChild('tanggal').limitToLast(BACA).once('value').then(function (s) { var a = []; s.forEach(function (c) { a.push(c.val() || {}); }); return a; }, function () { return []; });
  }
  function tglLabel(t) {
    var d = new Date(t); if (isNaN(d.getTime())) return String(t || '').slice(0, 10);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  var MARKA = { penting: ['🔴', 'Penting', '#fee2e2', '#b91c1c'], info: ['ℹ️', 'Informasi', '#dbeafe', '#1d4ed8'], umum: ['📌', 'Umum', '#f1f5f9', '#475569'] };

  window.pengumumanOrtuRender = function () {
    var slot = document.getElementById('pengumumanOrtuSlot'); if (!slot || typeof db === 'undefined') return;
    Promise.all([baca('pengumuman_publik'), baca('pengumuman')]).then(function (r) {
      var semua = r[0].concat(r[1].filter(function (x) { return x.target === 'ortu' || x.target === 'semua'; }));
      var lihat = {}, daftar = semua.filter(function (x) {
        var t = String(x.teks || '').trim(); if (!t || x.aktif === false) return false;
        var k = t.toLowerCase(); if (lihat[k]) return false; lihat[k] = 1; return true;
      });
      daftar.sort(function (a, b) {
        var pa = a.prioritas === 'penting' ? 1 : 0, pb = b.prioritas === 'penting' ? 1 : 0;
        return (pb - pa) || String(b.tanggal || '').localeCompare(String(a.tanggal || ''));
      });
      daftar = daftar.slice(0, MAKS);
      if (!daftar.length) { slot.innerHTML = ''; return; }
      slot.innerHTML = '<div class="card" style="margin-bottom:8px;border-left:4px solid #0b6b4f;">' +
        '<b style="font-size:15px;display:block;margin-bottom:4px;">📢 Pengumuman</b>' +
        daftar.map(function (x, i) {
          var m = MARKA[x.prioritas] || MARKA.umum;
          return '<div style="padding:8px 0;' + (i ? 'border-top:1px solid var(--po-line,#d3e4da);' : '') + '">' +
            '<div style="display:flex;align-items:center;gap:8px;margin-bottom:3px;"><span style="font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;background:' + m[2] + ';color:' + m[3] + ';">' + m[0] + ' ' + m[1] + '</span>' +
            '<span class="text-muted" style="font-size:12px;">' + esc(tglLabel(x.tanggal)) + '</span></div>' +
            '<div style="font-size:14px;line-height:1.5;white-space:pre-wrap;word-break:break-word;">' + esc(x.teks) + '</div></div>';
        }).join('') + '</div>';
    }).catch(function () { slot.innerHTML = ''; });
  };
})();
