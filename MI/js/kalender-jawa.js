/* SI MAMBA - pasaran & tanggal Jawa di Kalender Akademik (hitungan, dipakai kalender-akademik.js). */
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
})();
