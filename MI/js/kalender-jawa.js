/* SI MAMBA - pasaran & tanggal Jawa di Kalender Akademik (menghias #kalenderGrid). */
(function () {
  const PASARAN = ['Legi','Pahing','Pon','Wage','Kliwon'];
  const BULAN_JAWA = ['Sura','Sapar','Mulud','Bakdamulud','Jumadilawal','Jumadilakir','Rejeb','Ruwah','Pasa','Sawal','Dulkangidah','Besar'];
  const BULAN = ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
  const PANJANG_TAHUN = [354,354,355,354,355,354,354];   // 1960-1966; di luar rentang ini hanya pasaran
  const hari = (y, m, d) => Date.UTC(y, m, d) / 86400000;
  function jawa(y, m, d) {
    const n = hari(y, m, d);
    const out = { pasaran: PASARAN[(((n - hari(1945, 7, 17)) % 5) + 5) % 5] };   // 17-8-1945 = Jumat Legi
    let sisa = n - hari(2026, 5, 17);                                            // 17-6-2026 = 1 Sura 1960
    if (sisa < 0) return out;
    for (let t = 0; t < PANJANG_TAHUN.length; t++) {
      if (sisa >= PANJANG_TAHUN[t]) { sisa -= PANJANG_TAHUN[t]; continue; }
      for (let b = 0; b < 12; b++) {
        const lama = b === 11 ? PANJANG_TAHUN[t] - 325 : (b % 2 ? 29 : 30);
        if (sisa < lama) return Object.assign(out, { tgl: sisa + 1, bulan: BULAN_JAWA[b], tahun: 1960 + t });
        sisa -= lama;
      }
    }
    return out;
  }
  window.tanggalJawa = jawa;
  function hias() {
    const grid = document.getElementById('kalenderGrid'), label = document.getElementById('kalenderBulanLabel');
    if (!grid || !label) return;
    const cocok = label.textContent.toLowerCase().match(/([a-z]+)\s+(\d{4})/);
    const m = cocok ? BULAN.indexOf(cocok[1]) : -1;
    if (m < 0) return;
    const y = +cocok[2], bulanTampil = [];
    const kini = new Date();
    Array.from(grid.children).forEach(sel => {
      if (/^(min|ahad|sen|sel|rab|kam|jum|sab)/i.test(sel.textContent.trim())) { sel.classList.add('kal-nama'); return; }
      if (!sel.textContent.trim()) sel.classList.add('kal-kosong');
      const angka = sel.textContent.trim().match(/^(\d{1,2})(?!\d)/);
      if (!angka || sel.querySelector('.kal-jawa')) return;
      const d = +angka[1], j = jawa(y, m, d), el = document.createElement('div');
      el.className = 'kal-jawa';
      el.innerHTML = (j.tgl ? '<b>' + j.tgl + '</b> ' : '') + j.pasaran;
      if (j.tgl) el.title = j.pasaran + ', ' + j.tgl + ' ' + j.bulan + ' ' + j.tahun;
      sel.classList.add('kal-hari');
      const jalan = document.createTreeWalker(sel, NodeFilter.SHOW_TEXT);   // bungkus angka tanggal agar bisa diperbesar
      for (let t = jalan.nextNode(); t; t = jalan.nextNode()) {
        if (t.textContent.trim() !== String(d)) continue;
        const besar = document.createElement('span');
        besar.className = 'kal-angka';
        t.parentNode.insertBefore(besar, t); besar.appendChild(t);
        break;
      }
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const minggu = new Date(Date.UTC(y, m, d)).getUTCDay();
      if (typeof hariLiburSinkron === 'function' && hariLiburSinkron(iso)) sel.classList.add('kal-minggu');
      if (minggu === 5) sel.classList.add('kal-jumat');
      if (d === kini.getDate() && m === kini.getMonth() && y === kini.getFullYear()) sel.classList.add('kal-kini');
      if (minggu === 0) sel.classList.add('kal-minggu');
      sel.appendChild(el);
    });
    const akhir = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    for (let d = 1; d <= akhir; d++) {
      const j = jawa(y, m, d), nama = j.bulan && j.bulan + ' ' + j.tahun;
      if (nama && !bulanTampil.includes(nama)) bulanTampil.push(nama);
    }
    let sub = document.getElementById('kalJawaSub');
    if (!sub) { sub = document.createElement('div'); sub.id = 'kalJawaSub'; grid.parentNode.insertBefore(sub, grid); }
    sub.textContent = bulanTampil.length ? 'Kalender Jawa: ' + bulanTampil.join(' – ') : '';
  }
  function pasang() {
    const grid = document.getElementById('kalenderGrid');
    if (!grid) return;
    new MutationObserver(hias).observe(grid, { childList: true });
    hias();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
