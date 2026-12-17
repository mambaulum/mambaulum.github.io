/* ============================================================
   SURVEI RAPORT DI PORTAL ORANG TUA (v8.736) -- orang tua mengisi survei kepuasan SENDIRI dari rumah (kartu di dashboard ortu).
   - Pertanyaan, skala, dan periode diambil dari js/survei-raport.js (surveiRaportKonfig), jadi sama dengan sisi wali kelas.
   - Data: survei_raport/<tahunAjaran>_<semester>/<siswaKey> (satu isian per anak per semester), via = 'portal'. Isian yang
     diisi wali kelas dan isian orang tua ada di tempat yang sama, jadi tab Hasil Survei Raport otomatis menggabungkan keduanya.
   - Orang tua hanya bisa menulis/membaca isian anaknya sendiri (Rules: rules-survei-raport_v8.736.txt). Jawaban boleh diubah.
   - Kartu hanya tampil bila Admin/Kepala sudah MEMBUKA survei (tombol di halaman Survei Raport; node survei_raport_status).
   - Kartu dipanggil dari js/portal-ortu.js (surveiRaportOrtuRender) dan memakai <div id="surveiRaportOrtuSlot">. Bila Rules belum
     dipasang (baca ditolak), kartu disembunyikan.
   Dimuat SESUDAH js/survei-raport.js (lihat index.html).
============================================================ */
(function () {
  'use strict';
  var terbuka = {};   // siswaKey -> kartu sedang dibuka (supaya tidak menutup sendiri setelah menyimpan)
  var sibuk = false;

  function esc(s) { return (typeof escapeHtml === 'function') ? escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ikon(t) { return (typeof poIkonDepan === 'function') ? poIkonDepan(t) : t; }
  function lencana(teks, kelas) { return '<span class="po-badge' + (kelas ? ' ' + kelas : '') + '">' + teks + '</span>'; }
  function konfig() { return (typeof window.surveiRaportKonfig === 'function') ? window.surveiRaportKonfig() : null; }
  function jalur(c, siswa) { return 'survei_raport/' + c.periodeKey + '/' + siswa.key; }

  window.surveiRaportOrtuRender = function (siswa) {
    var slot = document.getElementById('surveiRaportOrtuSlot'), c = konfig();
    if (!slot || !c || !siswa || !siswa.key || typeof db === 'undefined') return;
    slot.innerHTML = '';
    // Kartu hanya tampil bila Admin/Kepala MEMBUKA survei (survei_raport_status/aktif = true; default tertutup).
    db.ref('survei_raport_status/aktif').once('value').then(function (st) {
      if (st.val() !== true) return;
      return db.ref(jalur(c, siswa)).once('value').then(function (snap) { gambar(siswa, c, snap.val()); });
    }).catch(function () { /* Rules belum dipasang / tidak ada izin baca: kartu tidak ditampilkan */ });
  };

  function gambar(siswa, c, rec) {
    var slot = document.getElementById('surveiRaportOrtuSlot'); if (!slot) return;
    var jaw = (rec && rec.jawaban) || {}, sudah = !!rec;
    var h = '<p class="text-muted" style="font-size:12px;margin-bottom:10px;">Survei singkat tentang layanan madrasah untuk <b>' + esc(siswa.name || '-') + '</b> (' + esc(c.periodeLabel) + '). Sekitar 3 menit, tinggal pilih jawaban. Tidak memengaruhi nilai anak, dan hasilnya dilaporkan tanpa nama.' +
      (sudah ? ' <b>Terima kasih, jawaban sudah diterima</b>; Bapak/Ibu masih bisa mengubahnya.' : '') + '</p>';
    c.pertanyaan.forEach(function (q, i) {
      h += '<div class="sr-q"><div class="sr-qt">' + (i + 1) + '. ' + esc(q.t) + '</div><div class="sr-skala" role="radiogroup">';
      c.skala.forEach(function (o) {
        h += '<label class="sr-opt sr-o' + o.v + '"><input type="radio" name="srp_' + q.id + '" value="' + o.v + '"' + (jaw[q.id] === o.v ? ' checked' : '') + '><span>' + esc(o.l) + '</span></label>';
      });
      h += '</div></div>';
    });
    h += '<label class="label" style="margin-top:12px;">Yang sudah baik (opsional)</label><textarea id="srpBaik" class="field" rows="2" maxlength="500">' + esc(rec && rec.baik || '') + '</textarea>' +
      '<label class="label" style="margin-top:8px;">Saran perbaikan (opsional)</label><textarea id="srpSaran" class="field" rows="2" maxlength="500">' + esc(rec && rec.saran || '') + '</textarea>' +
      '<button type="button" id="srpKirim" class="btn btn-primary" style="margin-top:12px;" onclick="surveiRaportOrtuKirim(\'' + (typeof escapeJs === 'function' ? escapeJs(siswa.key) : siswa.key) + '\')">' + (sudah ? 'Perbarui jawaban' : 'Kirim jawaban') + '</button>' +
      '<div id="srpStatus" style="margin-top:8px;font-size:12px;"></div>';
    slot.innerHTML = '<details class="card po-acc" id="surveiRaportOrtuAcc" style="margin-bottom:12px;"' + (terbuka[siswa.key] ? ' open' : '') + '><summary><span>' + ikon('Survei Layanan Madrasah') + '</span>' + (sudah ? lencana('Sudah diisi', 'ok') : lencana('Mohon diisi', 'warn')) + '</summary><div class="po-acc-body">' + h + '</div></details>';
    var acc = document.getElementById('surveiRaportOrtuAcc');
    if (acc) acc.addEventListener('toggle', function () { terbuka[siswa.key] = acc.open; });
    window._srpSiswa = siswa;
  }

  window.surveiRaportOrtuKirim = function (key) {
    var siswa = window._srpSiswa, c = konfig(), st = document.getElementById('srpStatus');
    if (!siswa || siswa.key !== key || !c) return;
    var jaw = {}, kosong = 0;
    c.pertanyaan.forEach(function (q) {
      var r = document.querySelector('input[name="srp_' + q.id + '"]:checked');
      if (r) jaw[q.id] = parseInt(r.value, 10); else kosong++;
    });
    if (kosong) { if (st) st.innerHTML = '<span style="color:#dc2626;">Masih ada ' + kosong + ' pertanyaan yang belum dipilih.</span>'; return; }
    if (sibuk) return;
    var data = { siswaNama: siswa.name || '', kelas: siswa.kelas || '', jawaban: jaw, via: 'portal', waktu: new Date().toISOString() };
    var baik = (document.getElementById('srpBaik').value || '').trim().slice(0, 500), saran = (document.getElementById('srpSaran').value || '').trim().slice(0, 500);
    if (baik) data.baik = baik;
    if (saran) data.saran = saran;
    var btn = document.getElementById('srpKirim'); sibuk = true; if (btn) btn.disabled = true;
    if (st) st.innerHTML = '<span class="text-muted">Mengirim…</span>';
    db.ref(jalur(c, siswa)).set(data).then(function () {
      sibuk = false; terbuka[siswa.key] = true;
      gambar(siswa, c, data);
      var s2 = document.getElementById('srpStatus'); if (s2) s2.innerHTML = '<span style="color:#059669;">Terima kasih, jawaban sudah terkirim.</span>';
    }).catch(function (e) {
      sibuk = false; if (btn) btn.disabled = false;
      var ditolak = e && (e.code === 'PERMISSION_DENIED' || /permission_denied/i.test(String(e.message || e)));
      if (st) st.innerHTML = '<span style="color:#dc2626;">' + (ditolak ? 'Belum bisa mengirim. Silakan masuk ulang ke portal, atau hubungi madrasah bila berulang.' : 'Gagal mengirim: ' + esc((e && e.message) || e)) + '</span>';
    });
  };
})();
