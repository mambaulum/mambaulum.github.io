/* SI MAMBA - rekap hari efektif & cetak/PDF Kalender Akademik. Aturan tidak efektif = Libur, Ujian, Non-KBM (sama dengan RPE). */
(function () {
  const BLN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const UJIAN = /ujian|asas|asesmen (akhir|sumatif|madrasah)/i, KEGIATAN = /pengenalan|laporan|rapor/i;
  const WARNA = { libur: '#fecaca', ujian: '#ddd6fe', nonkbm: '#bae6fd' };
  let sem = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const iso = (y, m, d) => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const agenda = t => (allKalenderAkademik || []).filter(k => k && t >= k.tanggalMulai && t <= (k.tanggalSelesai || k.tanggalMulai));
  function status(t) {
    const a = agenda(t);
    if (a.some(k => k.jenis === 'libur')) return 'libur';
    if ((allUjian || []).some(u => u && u.tanggal === t) || a.some(k => UJIAN.test(k.judul))) return 'ujian';
    if (a.some(k => k.jenis === 'nonkbm' || KEGIATAN.test(k.judul))) return 'nonkbm';
    return '';
  }
  function bulanSemester() {
    const awal = parseInt(currentTahunAjaran, 10);
    return [0, 1, 2, 3, 4, 5].map(i => sem === 'ganjil' ? [awal, 6 + i] : [awal + 1, i]);
  }
  function hitung() {
    // Hari sebelum "Awal masuk" semester tidak dihitung sebagai hari belajar.
    const daftar = bulanSemester(), dari = iso(daftar[0][0], daftar[0][1], 1), sampai = iso(daftar[5][0], daftar[5][1], 31);
    const masuk = (allKalenderAkademik || []).filter(k => k && /awal masuk/i.test(k.judul) && k.tanggalMulai >= dari && k.tanggalMulai <= sampai).map(k => k.tanggalMulai).sort()[0] || dari;
    return daftar.map(([y, m]) => {
      const r = { nama: BLN[m] + ' ' + y, hari: 0, libur: 0, ujian: 0, nonkbm: 0, efektif: 0 };
      for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
        const t = iso(y, m, d);
        if (t < masuk || new Date(y, m, d).getDay() === 0) continue;
        r.hari++; r[status(t) || 'efektif']++;
      }
      return r;
    });
  }
  function tabelRekap() {
    const baris = hitung(), kol = ['hari', 'libur', 'ujian', 'nonkbm', 'efektif'];
    const total = kol.map(k => baris.reduce((s, r) => s + r[k], 0));
    return '<table class="krk"><thead><tr><th>Bulan</th><th>Hari kerja</th><th>Libur</th><th>Ujian</th><th>Non-KBM</th><th>Efektif</th></tr></thead><tbody>' +
      baris.map(r => '<tr><td>' + r.nama + '</td>' + kol.map(k => '<td>' + r[k] + '</td>').join('') + '</tr>').join('') +
      '<tr><th>Jumlah</th>' + total.map(v => '<th>' + v + '</th>').join('') + '</tr></tbody></table>';
  }
  function lembarBulan(y, m) {
    let sel = '<td></td>'.repeat(new Date(y, m, 1).getDay()), kol = new Date(y, m, 1).getDay(), daftar = {};
    let html = '';
    for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
      const t = iso(y, m, d), s = kol === 0 ? 'libur' : status(t), j = window.tanggalJawa ? window.tanggalJawa(y, m, d) : {};
      const h = typeof tanggalHijriah === 'function' ? tanggalHijriah(t) : null;
      agenda(t).forEach(k => { (daftar[k.judul] = daftar[k.judul] || []).push(d); });
      sel += '<td style="background:' + (WARNA[s] || '#fff') + '"><small>' + (h ? h.tgl.toLocaleString('ar-EG') : '') + '</small> <b>' + d + '</b><br><small>' + (j.pasaran || '') + '</small></td>';
      if (++kol === 7 || d === n) { html += '<tr>' + sel + '</tr>'; sel = ''; kol = 0; }
    }
    const ket = Object.keys(daftar).map(j => { const a = daftar[j]; return '<li>' + a[0] + (a.length > 1 ? '–' + a[a.length - 1] : '') + ': ' + esc(j) + '</li>'; }).join('');
    return '<section><h3>' + BLN[m] + ' ' + y + '</h3><table class="bln"><tr>' + ['Ahad','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'].map(h => '<th>' + h + '</th>').join('') + '</tr>' + html + '</table><ul>' + ket + '</ul></section>';
  }
  function cetak(semester) {
    const daftar = semester ? bulanSemester() : [[kalenderTahunAktif, kalenderBulanAktif]];
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;';
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
    f.srcdoc = '<meta charset="utf-8"><title>Kalender Akademik ' + esc(currentTahunAjaran) + '</title><style>@page{size:A4;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11px Arial;margin:0}h1,h2{text-align:center;margin:2px;font-size:15px}h2{font-size:13px;border-bottom:2px solid #000;padding-bottom:6px}h3{margin:10px 0 4px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #555;text-align:center;padding:3px}.bln{table-layout:fixed}ul{columns:2;margin:4px 0;padding-left:16px}section{break-inside:avoid}' +
      (semester ? '.bulanan{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}.bulanan ul{columns:1;font-size:9px}' : '.bln td{height:52px}.bln b{font-size:18px}') + '.ttd{margin:20px 0 0 60%;break-inside:avoid}</style>' +
      '<h1>' + esc(MADRASAH.nama) + '</h1><h2>KALENDER AKADEMIK ' + esc(currentTahunAjaran) + (semester ? ' · SEMESTER ' + sem.toUpperCase() : '') + '</h2>' +
      '<div class="bulanan">' + daftar.map(([y, m]) => lembarBulan(y, m)).join('') + '</div><p>Warna: merah = libur, ungu = ujian, biru = Non-KBM.</p>' +
      (semester ? '<section><h3>Rekap Hari Efektif</h3>' + tabelRekap() + '</section>' : '') +
      '<div class="ttd">Kepala Madrasah,<br><br><br><br><b><u>' + esc(MADRASAH.kepala_sekolah || '........................') + '</u></b></div>';
    document.body.appendChild(f);
  }
  // Format matriks seperti lampiran Kaldik Kanwil: baris bulan, kolom tanggal 1-31, hari efektif bernomor urut per semester.
  const TANDA = [[/awal masuk/i, '#4ade80', 'Awal masuk'], [/pengenalan|matsama|matamuda|ta.aruf/i, '#fde047', 'Pengenalan lingkungan madrasah'], [UJIAN, '#c4b5fd', 'Asesmen / Ujian'], [/laporan hasil|rapor|raport/i, '#fb923c', 'Rapor'], [/puasa|ramadh?an/i, '#99f6e4', 'Kegiatan Ramadhan']];
  function matriks() {
    const awal = parseInt(currentTahunAjaran, 10), jumlah = { ganjil: 0, genap: 0 }, mulai = {};
    (allKalenderAkademik || []).forEach(a => { if (a && /awal masuk/i.test(a.judul)) { const s = +a.tanggalMulai.slice(5, 7) >= 7 ? 'ganjil' : 'genap'; if (a.tanggalMulai >= awal + '-07-01' && a.tanggalMulai <= (awal + 1) + '-06-30') mulai[s] = a.tanggalMulai; } });
    let baris = '';
    for (let i = 0; i < 13; i++) {
      const y = i < 6 ? awal : awal + 1, m = (6 + i) % 12, s = i < 6 ? 'ganjil' : 'genap', n = new Date(y, m + 1, 0).getDate();
      baris += '<tr><th>' + BLN[m] + ' ' + y + '</th>';
      for (let d = 1; d <= 31; d++) {
        if (d > n) { baris += '<td style="background:#9ca3af"></td>'; continue; }
        const t = iso(y, m, d), a = agenda(t), libur = a.find(x => x.jenis === 'libur');
        const tanda = TANDA.find(x => a.some(g => x[0].test(g.judul)));
        let isi = '', warna = '';
        if (new Date(y, m, d).getDay() === 0) { isi = 'LU'; warna = '#fca5a5'; }
        else if (libur) {
          const j = libur.judul;
          isi = /libur (semester|akhir tahun|kenaikan)/i.test(j) ? (m === 11 || m === 0 ? 'LS1' : 'LS2') : /cuti/i.test(j) ? 'CB' : /sekitar|seputar/i.test(j) ? 'LHR' : 'LHB';
          warna = '#fecaca';
        } else if (i < 12) {
          if (!mulai[s] || t >= mulai[s]) isi = ++jumlah[s];
          warna = tanda ? tanda[1] : (a.some(g => g.jenis === 'nonkbm') ? '#bae6fd' : '');
        }
        baris += '<td' + (warna ? ' style="background:' + warna + '"' : '') + '>' + isi + '</td>';
      }
      baris += '</tr>';
    }
    return { baris: baris, jumlah: jumlah };
  }
  function daftarAgenda(dari, sampai) {
    const f = t => +t.slice(8) + ' ' + BLN[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4);
    return (allKalenderAkademik || []).filter(a => a && a.tanggalMulai >= dari && a.tanggalMulai <= sampai).sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))
      .map(a => '<tr><td>' + f(a.tanggalMulai) + (a.tanggalSelesai && a.tanggalSelesai !== a.tanggalMulai ? ' – ' + f(a.tanggalSelesai) : '') + '</td><td>' + esc(a.judul) + '</td></tr>').join('');
  }
  function cetakResmi() {
    const awal = parseInt(currentTahunAjaran, 10), x = matriks();
    const kolom = Array.from({ length: 31 }, (_, i) => '<th>' + (i + 1) + '</th>').join('');
    const ket = '<b>KETERANGAN:</b> LU = Libur Umum · LHB = Libur Hari Besar · LHR = Libur Sekitar Hari Raya · CB = Cuti Bersama · LS1/LS2 = Libur Semester Gasal/Genap<br>' +
      TANDA.concat([[null, '#bae6fd', 'Non-KBM']]).map(t => '<i style="background:' + t[1] + '"></i>' + t[2]).join(' ');
    kirimCetak('<style>@page{size:A4 landscape;margin:8mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:9px Arial;margin:0}h2{text-align:center;font-size:13px;margin:0 0 6px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #000;padding:2px 1px;text-align:center}i{display:inline-block;width:10px;height:8px;border:1px solid #000;margin:0 3px 0 8px}.dua{display:flex;gap:8px;break-before:page}.dua>div{flex:1}.dua td{text-align:left;padding:2px 4px}.ttd{margin:10px 0 0 75%;break-inside:avoid}</style>' +
      '<h2>KALENDER PENDIDIKAN<br>' + esc(MADRASAH.nama) + '<br>TAHUN AJARAN ' + esc(currentTahunAjaran) + '</h2><table><tr><th rowspan="2">BULAN</th><th colspan="31">TANGGAL</th></tr><tr>' + kolom + '</tr>' + x.baris + '</table><p>' + ket + '</p>' +
      '<p><b>Semester Gasal: ' + x.jumlah.ganjil + ' hari · Semester Genap: ' + x.jumlah.genap + ' hari</b></p>' +
      '<div class="ttd">Kepala Madrasah,<br><br><br><br><b><u>' + esc(MADRASAH.kepala_sekolah || '........................') + '</u></b></div>' +
      '<div class="dua"><div><h2>SEMESTER GASAL</h2><table><tr><th>TANGGAL</th><th>KETERANGAN</th></tr>' + daftarAgenda(awal + '-07-01', awal + '-12-31') + '</table></div><div><h2>SEMESTER GENAP</h2><table><tr><th>TANGGAL</th><th>KETERANGAN</th></tr>' + daftarAgenda((awal + 1) + '-01-01', (awal + 1) + '-07-31') + '</table></div></div>');
  }
  function kirimCetak(html) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;';
    f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
    f.srcdoc = '<meta charset="utf-8"><title>Kalender Pendidikan</title>' + html;
    document.body.appendChild(f);
  }
  function gambar() {
    const grid = document.getElementById('kalenderGrid');
    if (!grid) return;
    if (!sem) sem = new Date().getMonth() >= 6 ? 'ganjil' : 'genap';
    let kartu = document.getElementById('kalRekapCard');
    if (!kartu) {
      kartu = document.createElement('div'); kartu.id = 'kalRekapCard'; kartu.className = 'card';
      grid.closest('.card').after(kartu);
    }
    kartu.innerHTML = '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;"><b>📊 Rekap Hari Efektif ' + esc(currentTahunAjaran) + '</b>' +
      '<select class="field" style="width:auto;margin:0;" aria-label="Semester"><option value="ganjil">Semester Ganjil</option><option value="genap">Semester Genap</option></select></div>' +
      '<div style="overflow-x:auto;">' + tabelRekap() + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><button type="button" class="btn btn-soft">🖨️ PDF bulan ini</button><button type="button" class="btn btn-success">🖨️ PDF satu semester</button><button type="button" class="btn btn-success">🏛️ PDF format Kaldik (setahun)</button></div>';
    const pilih = kartu.querySelector('select'), tombol = kartu.querySelectorAll('button');
    pilih.value = sem; pilih.onchange = () => { sem = pilih.value; gambar(); };
    tombol[0].onclick = () => cetak(false); tombol[1].onclick = () => cetak(true); tombol[2].onclick = cetakResmi;
  }
  function pasang() {
    const grid = document.getElementById('kalenderGrid');
    if (grid) new MutationObserver(gambar).observe(grid, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
