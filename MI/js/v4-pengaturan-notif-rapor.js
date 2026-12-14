// ============================================================
// v4-pengaturan-notif-rapor.js -- TARIF HONOR, PENGATURAN ABSEN QR, NOTIFIKASI, PERSETUJUAN, RAPOR V4 (dipecah dari app.js, tahap 5)
// ============================================================
// Isi: form tarif honor V4 (v4RenderHonorConfig/v4SaveHonorRates), pengaturan Absen QR (token, lokasi, cetak QR),
// notifikasi V4, persetujuan (v4LoadApprovals/v4ProcessApproval), v4RefreshTasks, dan Rapor V4
// (hitung sholat/pramuka/ekskul siswa, pratinjau, finalisasi, cetak).
// Dimuat SESUDAH js/app.js (index.html). Tidak ada kode yang jalan saat dimuat.
// TETAP di app.js: v4HitungJarakMeter() (dipakai verifikasi lokasi Absen QR guru), pemuat inti V4.
// ============================================================

    // -------- Guru Pengganti (jadwal mengajar): DIHAPUS --------
    // Sistem request/offer/accept/eskalasi V4 (substitution_requests_v4,
    // substitution_daily_claims_v4) dihapus karena duplikat & tidak sinkron dengan
    // validasi "mewakili" yang sudah berjalan di Jurnal Mengajar (lihat
    // lookupJadwalUntukJurnal, terapkanJadwalPilihan, checkBentrokJurnal, dan
    // VALIDASI B/C/E di dalam simpanJurnal): guru diwakili wajib punya jadwal di
    // kelas+jam itu, dibatasi MAX_MEWAKILI_PER_HARI per hari, dan dicek bentrok jam.
    // Jalur jurnal itu sekarang SATU-SATUNYA cara mencatat "mewakili guru lain",
    // dan tetap dihonor lewat rate V4.rates.substitute (lihat v4GetHonorRates()/v4HitungHonor())
    // yang diatur di halaman Honor > Tarif Honor Terpusat.
    // (Fitur "Pengganti PIC Kegiatan" -- v4ToggleAppointSubstitute /
    // v4RemoveActivitySubstitute, state V4.activitySubstitutes -- TIDAK ikut dihapus,
    // itu fitur berbeda untuk kegiatan/amalan harian, bukan jadwal mengajar.)

    // -------- Gerbang peran Admin (satu pintu) --------
    // Sebelumnya file ini memakai isAdmin() / v4IsAdmin() / v4CanAdmin() bercampur. Semua pengecekan
    // "khusus Admin" sekarang lewat v4AdminGate(), dengan v4CanAdmin() sebagai acuan (sama dengan yang
    // dipakai v4SaveHonorRates). Pemilihan SESI Firebase (adminSesiSiap vs guruSesiSiap) sengaja tetap
    // memakai isAdmin() karena itu soal jenis sesi, bukan izin.
    function v4AdminGate(){
      try{
        if(typeof v4CanAdmin==='function')return !!v4CanAdmin();
        if(typeof v4IsAdmin==='function')return !!v4IsAdmin();
        return typeof isAdmin==='function'&&!!isAdmin();
      }catch(e){return false;}
    }

    // -------- Honor configuration: guru asli, pengganti, kegiatan --------
    function v4RenderHonorConfig(){
      const card=document.getElementById('ekskulRateCard'); if(!card)return;
      if(v4AdminGate()){
        let host=document.getElementById('v4HonorConfig');
        if(!host){host=document.createElement('div');host.id='v4HonorConfig';host.className='card';host.setAttribute('data-menutab','ekskul');const tabAktif=document.querySelector('#honorMenuTabs .honor-tab-btn.aktif');host.style.display=(tabAktif&&tabAktif.getAttribute('data-menutab')!=='ekskul')?'none':'';card.parentElement.insertBefore(host,card);}
        host.innerHTML=`<div class="v4-section-title"><h3>⚙️ Tarif Honor Terpusat</h3><span class="v4-chip blue">Admin</span></div><div class="v4-grid-3"><div><label class="label">Honor Guru Asli / sesi</label><input id="v4RateOriginal" type="number" class="field" value="${V4.rates.original||V4_TARIF_DEFAULT.original}"></div><div><label class="label">Honor Guru Pengganti / sesi</label><input id="v4RateSubstitute" type="number" class="field" value="${V4.rates.substitute||V4_TARIF_DEFAULT.substitute}"></div><div><label class="label">Honor Kegiatan / sesi (Lembur-Rapat &amp; Ujian)</label><input id="v4RateActivity" type="number" class="field" value="${V4.rates.activity||0}"></div><div><label class="label">Honor Sholat Dhuha / hadir</label><input id="v4RateDluha" type="number" class="field" value="${V4.rates.dluha||V4_TARIF_DEFAULT.dluha}"></div><div><label class="label">Honor Sholat Dzuhur / hadir</label><input id="v4RateDzuhur" type="number" class="field" value="${V4.rates.dzuhur||V4_TARIF_DEFAULT.dzuhur}"></div><div><label class="label">Honor Tetap Kepala Madrasah / bulan</label><input id="v4RateKepsek" type="number" min="0" class="field" value="${V4.rates.kepsek ?? V4_TARIF_DEFAULT.kepsek}"></div><div><label class="label">Honor Tetap Ketua Yayasan / bulan</label><input id="v4RateYayasan" type="number" min="0" class="field" value="${V4.rates.yayasan ?? V4_TARIF_DEFAULT.yayasan}"></div><div><label class="label">Rate Ekskul default / jam</label><input id="v4RateEkstra" type="number" min="1" step="1000" class="field" value="${V4.rates.ekstra||V4_TARIF_DEFAULT.ekstra}"></div></div><p class="v4-muted" style="margin-top:8px;">Honor Guru Asli &amp; Guru Pengganti langsung berlaku ke semua perhitungan honor. Honor Kegiatan hanya jadi <strong>nilai default</strong> yang otomatis terisi saat Admin membuat acara Lembur/Rapat atau Ujian baru di menu masing-masing -- tetap bisa diubah manual per acara, dan tidak mengubah honor acara yang sudah dibuat sebelumnya. Honor Sholat Dhuha &amp; Dzuhur langsung berlaku ke semua perhitungan honor bulan berjalan (dihitung per kehadiran "Hadir" guru pada absen religi). Honor Tetap Kepala Madrasah &amp; Ketua Yayasan adalah nominal bulanan di dua baris paling atas rekap Honor (tabel, PDF, dan laporan); isi 0 bila tidak ada honor tetap. Rate Ekskul default dipakai untuk kegiatan ekstrakurikuler yang belum diatur ratenya di kartu Rate Ekstrakurikuler; kegiatan yang sudah punya rate sendiri tidak berubah. Perubahan berlaku untuk perhitungan semua bulan yang dibuka sesudahnya.</p><button class="btn btn-success" style="margin-top:9px;" onclick="v4SaveHonorRates()">💾 Simpan Tarif</button>`;
      }
    }
    // Validasi tarif: kosong / bukan angka / negatif SELALU ditolak; nilai 0 ditolak untuk tarif yang
    // dipakai v4GetHonorRates() (original, substitute, dluha, dzuhur) karena pembacanya memakai
    // `|| 7000/5000` -- nilai 0 yang tersimpan akan DIAM-DIAM dibaca sebagai tarif default, sementara
    // toast tetap bilang "diperbarui". Hanya `activity` (default prefill acara) yang boleh 0.
    function v4SaveHonorRates(){
      if(!v4AdminGate())return toast('Hanya Admin!',true);
      const defs=[
        ['original','v4RateOriginal','Honor Guru Asli',false,null],
        ['substitute','v4RateSubstitute','Honor Guru Pengganti',false,null],
        ['activity','v4RateActivity','Honor Kegiatan',true,null],
        ['dluha','v4RateDluha','Honor Sholat Dhuha',false,V4_TARIF_DEFAULT.dluha],
        ['dzuhur','v4RateDzuhur','Honor Sholat Dzuhur',false,V4_TARIF_DEFAULT.dzuhur],
        ['kepsek','v4RateKepsek','Honor Tetap Kepala Madrasah',true,V4_TARIF_DEFAULT.kepsek],
        ['yayasan','v4RateYayasan','Honor Tetap Ketua Yayasan',true,V4_TARIF_DEFAULT.yayasan],
        ['ekstra','v4RateEkstra','Rate Ekskul default',false,V4_TARIF_DEFAULT.ekstra]
      ];
      const rates={};
      for(const [k,id,label,bolehNol,fallback] of defs){
        const el=document.getElementById(id);
        if(!el){ // input tak ada di DOM: pertahankan nilai lama (0 yang sah untuk kepsek/yayasan/activity TIDAK dianggap kosong)
          const lama=V4.rates&&V4.rates[k];
          rates[k]=(lama!=null)?lama:(fallback!==null?fallback:(V4_TARIF_DEFAULT[k]!=null?V4_TARIF_DEFAULT[k]:0));
          continue;
        }
        const raw=String(el.value).trim(),n=Number(raw);
        if(raw===''||!isFinite(n)||n<0||(!bolehNol&&n===0)){
          toast(`⚠️ ${label} harus berupa angka ${bolehNol?'0 atau lebih':'lebih dari 0'}.`,true);
          el.focus();
          return;
        }
        rates[k]=n;
      }
      rates.updatedBy=currentUser.name;rates.updatedAt=new Date().toISOString();
      adminSesi().then(()=>db.ref('honor_rates_v4').set(rates)).then(()=>{V4.rates=rates;v4Audit('UPDATE_HONOR_RATES','HONOR_RATE','global',null,rates);toast('✅ Tarif honor diperbarui');}).catch(err => { console.error('[SI MAMBA] Gagal simpan:', err); toast('❌ ' + honorPesanGagalTulis(err, 'Gagal menyimpan tarif'), true, 7000); });
    }

    // ============================================================
    // ABSEN GURU VIA QR + LOKASI (tanpa foto)
    // ============================================================
    function v4GenerateAbsenQrToken(){
      return 'SIMAMBA-ABSEN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,10).toUpperCase();
    }
    function v4LoadAbsenQrSettings(){
      return db.ref('absen_qr_settings').once('value').then(s => { V4.absenQr = s.val() || null; v4CacheAbsenQr(V4.absenQr); });
    }
    function v4RenderAbsenQrSettingsForm(){
      if(!isAdmin()) return;
      const q = V4.absenQr;
      document.getElementById('absenQrLat').value = q && q.lat != null ? q.lat : '';
      document.getElementById('absenQrLng').value = q && q.lng != null ? q.lng : '';
      document.getElementById('absenQrRadius').value = q && q.radius != null ? q.radius : 150;
      const info = document.getElementById('absenQrTokenInfo');
      if (q && q.token) info.textContent = `Token QR aktif: ...${q.token.slice(-8)} (dibuat ${q.updatedBy || '-'}, ${q.updatedAt ? new Date(q.updatedAt).toLocaleString('id-ID') : '-'})`;
      else info.textContent = 'Token QR: belum dibuat. Klik "Buat Token QR Baru" lalu "Simpan Lokasi & QR".';
    }
    function v4GunakanLokasiSaya(){
      if (!navigator.geolocation) return toast('⚠️ Perangkat tidak mendukung GPS.', true);
      toast('📍 Mengambil lokasi Anda...', false, 2000);
      navigator.geolocation.getCurrentPosition(pos => {
        document.getElementById('absenQrLat').value = pos.coords.latitude.toFixed(6);
        document.getElementById('absenQrLng').value = pos.coords.longitude.toFixed(6);
        toast('✅ Lokasi saat ini terisi. Pastikan Anda sedang berada di madrasah sebelum menyimpan.');
      }, err => {
        toast('❌ Gagal ambil lokasi: ' + err.message, true);
      }, { enableHighAccuracy: true, timeout: 10000 });
    }
    function v4RegenerateAbsenQrToken(){
      if (!isAdmin()) return toast('Hanya Admin!', true);
      if (!confirm('QR lama yang sudah dicetak/ditempel akan langsung tidak berlaku lagi. Lanjutkan buat token baru?')) return;
      V4.absenQr = V4.absenQr || {};
      V4.absenQr.token = v4GenerateAbsenQrToken();
      v4RenderAbsenQrSettingsForm();
      toast('🔄 Token baru dibuat. Klik "Simpan Lokasi & QR" untuk menerapkan, lalu cetak QR yang baru.');
    }
    function v4SaveAbsenQrSettings(){
      if (!isAdmin()) return toast('Hanya Admin!', true);
      const lat = parseFloat(document.getElementById('absenQrLat').value);
      const lng = parseFloat(document.getElementById('absenQrLng').value);
      const radius = parseInt(document.getElementById('absenQrRadius').value) || 150;
      if (isNaN(lat) || isNaN(lng)) return toast('⚠️ Isi Latitude & Longitude dulu (atau klik "Pakai Lokasi Saya Sekarang").', true);
      const token = (V4.absenQr && V4.absenQr.token) || v4GenerateAbsenQrToken();
      const data = { lat, lng, radius, token, updatedBy: currentUser.name, updatedAt: new Date().toISOString() };
      db.ref('absen_qr_settings').set(data, err => {
        if (err) return toast('Gagal: ' + err.message, true);
        V4.absenQr = data; v4CacheAbsenQr(data);
        v4RenderAbsenQrSettingsForm();
        v4Audit('UPDATE_ABSEN_QR_SETTINGS','ABSEN_QR','global',null,data);
        toast('✅ Lokasi & QR Absensi disimpan!');
      });
    }
    function v4CetakQrAbsensi(){
      if (!isAdmin()) return toast('Hanya Admin!', true);
      const token = V4.absenQr && V4.absenQr.token;
      if (!token) return toast('⚠️ Token QR belum dibuat. Klik "Buat Token QR Baru" lalu "Simpan Lokasi & QR" dulu.', true);
      const tmp = document.createElement('div');
      tmp.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
      document.body.appendChild(tmp);
      try { new QRCode(tmp, { text: token, width: 300, height: 300, correctLevel: QRCode.CorrectLevel.H }); }
      catch (e) { document.body.removeChild(tmp); return toast('❌ Gagal membuat QR: ' + e.message, true); }
      setTimeout(() => {
        const canvasEl = tmp.querySelector('canvas'), imgEl = tmp.querySelector('img');
        const dataUrl = canvasEl ? canvasEl.toDataURL('image/png') : (imgEl ? imgEl.src : '');
        document.body.removeChild(tmp);
        if (!dataUrl) return toast('❌ Gagal membuat gambar QR.', true);
        const w = window.open('', '_blank', 'width=700,height=900');
        if (!w) return toast('Popup diblokir browser.', true);
        w.document.write(`<html><head><title>QR Absensi Guru - SI MAMBA</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:40px;color:#111}img{width:320px;height:320px;border:1px solid #ddd;padding:12px;border-radius:12px;}h1{font-size:22px;margin-bottom:4px;}p{color:#444;}@media print{button,.no-print{display:none}}</style></head><body><h1>📍 QR Absensi Guru</h1><p>MI Mambaul Ulum — tempel di lokasi madrasah</p><img src="${dataUrl}"><p style="margin-top:20px;font-size:13px;color:#666;max-width:360px;margin-left:auto;margin-right:auto;">Scan QR ini lewat menu <b>Absen Guru</b> di aplikasi SI MAMBA. Lokasi GPS akan diverifikasi otomatis saat scan — pastikan absen dilakukan di lokasi ini.</p><button onclick="window.print()" style="margin-top:20px;padding:10px 24px;font-size:14px;">🖨️ Cetak</button></body></html>`);
        w.document.close();
      }, 150);
    }

    // -------- Notifications / tasks / approval --------
    function v4LoadNotifications(){
      if(!currentUser)return Promise.resolve();
      const seq=++v4NotifSeq;
      const penuh=v4IsAdmin()||v4IsHead();
      // Admin/Kepsek melihat semua notifikasi (baca node penuh). Pengguna lain hanya mengunduh miliknya + 'system'
      // lewat query per userKey (hemat kuota Spark; makin hemat bila Rules punya ".indexOn": ["userKey"] di notifications_v4).
      const ref=db.ref('notifications_v4');
      const tarik=penuh
        ? ref.once('value').then(s=>{const a=[];s.forEach(c=>{const x=c.val()||{};x.key=c.key;a.push(x)});return a})
        : Promise.all([...new Set([currentUser.key,currentUser.name,'system'].filter(Boolean))].map(k=>
            ref.orderByChild('userKey').equalTo(k).once('value').then(s=>{const a=[];s.forEach(c=>{const x=c.val()||{};x.key=c.key;a.push(x)});return a})
          )).then(r=>{const m=new Map();r.flat().forEach(x=>m.set(x.key,x));return [...m.values()]});
      return fbTimeout(tarik.then(a=>{if(seq!==v4NotifSeq)return;V4.notifications=a;v4RenderNotifications();}), 7000, 'notifications_v4');
    }
    function v4RenderNotifications(){const el=document.getElementById('v4NotificationList');if(!el)return;const milikku=x=>!!currentUser&&(x.userKey===currentUser.key||x.userKey===currentUser.name);const unread=V4.notifications.filter(x=>milikku(x)&&!x.isRead).length;document.getElementById('v4NotifDot')?.classList.toggle('show',unread>0);el.innerHTML=V4.notifications.slice().sort((a,b)=>COLLATOR_ID.compare(String(b.createdAt), String(a.createdAt))).slice(0,100).map(x=>`<div class="v4-notif ${(milikku(x)&&!x.isRead)?'unread':''}" ${(milikku(x)&&!x.isRead)?`onclick="v4MarkNotifRead('${escapeJs(x.key)}')" title="Ketuk untuk menandai dibaca"`:''}><div class="v4-notif-icon">${x.type==='ACTION'?'🚨':x.type==='SUCCESS'?'✅':x.type==='ALERT'?'⚠️':x.type==='REMINDER'?'⏰':'🔔'}</div><div style="flex:1"><div style="font-weight:800;font-size:13px;">${v4Safe(x.title)}</div><div style="font-size:12px;margin-top:3px;line-height:1.45;">${v4Safe(x.message)}</div><div class="v4-muted" style="margin-top:4px;">${x.createdAt?new Date(x.createdAt).toLocaleString('id-ID'):''}</div></div></div>`).join('')||'<p class="v4-muted">Belum ada notifikasi.</p>';}
    function v4MarkNotifRead(key){if(!currentUser||!key)return;const x=V4.notifications.find(n=>n.key===key);if(!x||x.isRead)return;if(!(x.userKey===currentUser.key||x.userKey===currentUser.name))return;x.isRead=true;v4RenderNotifications();db.ref('notifications_v4').update({[key+'/isRead']:true}).then(()=>{v4NotifSeq++;}).catch(err=>{x.isRead=false;v4RenderNotifications();console.error('[SI MAMBA] Gagal simpan:',err);toast('❌ Gagal menyimpan: '+(err&&err.message||err),true);});}
    function v4MarkAllNotificationsRead(){if(!currentUser)return;const updates={};V4.notifications.filter(x=>!x.isRead && (x.userKey===currentUser.key||x.userKey===currentUser.name)).forEach(x=>updates[x.key+'/isRead']=true);if(Object.keys(updates).length)db.ref('notifications_v4').update(updates).then(()=>{v4NotifSeq++;V4.notifications.forEach(x=>x.isRead=true);v4RenderNotifications();toast('✓ Semua notifikasi dibaca');}).catch(err => { console.error('[SI MAMBA] Gagal simpan:', err); toast('❌ Gagal menyimpan: ' + (err && err.message || err), true); });}
    function v4LoadApprovals(){const seq=++v4ApprSeq;return fbTimeout(db.ref('approval_requests_v4').once('value').then(s=>{if(seq!==v4ApprSeq)return;V4.approvals=[];s.forEach(c=>{const x=c.val()||{};x.key=c.key;if(v4CanHead()||x.requestedByKey===currentUser?.key)V4.approvals.push(x)});v4RenderApprovals();}), 7000, 'approval_requests_v4');}
    // Pusat Approval: gabungan permintaan yang menunggu -- Jurnal Susulan, Pulang Duluan, Koreksi Raport.
    // Tombol memanggil fungsi approve/reject yang sama dengan halaman asalnya (satu sumber logika).
    function v4RenderApprovals(){
      const el=document.getElementById('v4ApprovalList'); if(!el||!currentUser) return;
      const head=v4CanHead(), me=currentUser;
      const milikku=o=>head||(o.guruKey?o.guruKey===me.key:o.guru===me.name);
      const jam=k=>(typeof jamSettings==='object'&&jamSettings&&jamSettings[k])||{mulai:'-',selesai:'-'};
      const items=[];
      (allJournals||[]).filter(j=>j.status==='pending'&&milikku(j)).forEach(j=>items.push({jenis:'JURNAL',key:j.key,ikon:'📓',judul:`Jurnal susulan — ${j.subject||'-'} (${j.kelas||'-'})`,meta:`${j.tanggal||'-'} · Jam ke-${j.jam_ke||'-'} (${jam(j.jam_ke).mulai}–${jam(j.jam_ke).selesai}) · 👤 ${j.guru||'-'}`,isi:j.activity||'',waktu:j.requestedAt||j.dibuat||''}));
      (allEarlyLeaveRequests||[]).filter(r=>r.status==='pending'&&milikku(r)).forEach(r=>items.push({jenis:'PULANG',key:r.key,ikon:'🚪',judul:`Pulang duluan — ${r.guru||'-'}`,meta:`${r.tanggal||'-'}`,isi:r.alasan||'',waktu:r.createdAt||''}));
      (V4.approvals||[]).filter(x=>x.status==='PENDING').forEach(x=>items.push({jenis:'RAPORT',key:x.key,ikon:'↩️',judul:x.title||'Koreksi raport',meta:`Pengaju: ${x.requestedBy||'-'}`,isi:x.reason||'',waktu:x.createdAt||''}));
      items.sort((a,b)=>COLLATOR_ID.compare(String(b.waktu), String(a.waktu)));
      const cnt=t=>items.filter(x=>x.jenis===t).length;
      const chip=document.getElementById('v4ApprovalCount'); if(chip) chip.textContent=items.length+' menunggu';
      const sum=document.getElementById('v4ApprovalSummary');
      if(sum) sum.innerHTML=`<div class="v4-card"><div class="v4-muted">Jurnal Susulan</div><div class="v4-kpi">${cnt('JURNAL')}</div></div><div class="v4-card"><div class="v4-muted">Pulang Duluan</div><div class="v4-kpi">${cnt('PULANG')}</div></div><div class="v4-card"><div class="v4-muted">Koreksi Raport</div><div class="v4-kpi">${cnt('RAPORT')}</div></div>`;
      const btn=(cls,label,fn,key)=>`<button class="btn ${cls}" style="padding:5px 9px;font-size:11px;min-height:34px;" data-key="${escapeHtml(key)}" onclick="${fn}">${label}</button>`;
      const aksi=x=>{
        if(!head) return '<span class="v4-final-badge">⏳ Menunggu</span>';
        if(x.jenis==='JURNAL') return btn('btn-success','Setujui','approveJournal(this.dataset.key)',x.key)+btn('btn-danger','Tolak','rejectJournal(this.dataset.key)',x.key);
        if(x.jenis==='PULANG') return btn('btn-success','Setujui','approveEarlyLeave(this.dataset.key)',x.key)+btn('btn-danger','Tolak','rejectEarlyLeave(this.dataset.key)',x.key);
        return btn('btn-success','Setujui',"v4ProcessApproval(this.dataset.key,'APPROVED')",x.key)+btn('btn-danger','Tolak',"v4ProcessApproval(this.dataset.key,'REJECTED')",x.key);
      };
      let html=items.length?items.map(x=>`<div class="v4-task"><div class="v4-task-main"><div class="v4-task-title">${x.ikon} ${escapeHtml(x.judul)}</div><div class="v4-task-meta">${escapeHtml(x.meta)}</div>${x.isi?`<div class="text-strong" style="font-size:13px;margin-top:4px;white-space:pre-wrap;">${escapeHtml(x.isi)}</div>`:''}</div><div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">${aksi(x)}</div></div>`).join(''):'<div class="text-muted border-muted" style="padding:16px;text-align:center;background:#f9fafb;border-radius:8px;">✅ Tidak ada permintaan yang menunggu persetujuan.</div>';
      const riwayat=(V4.approvals||[]).filter(x=>x.status!=='PENDING').slice().reverse().slice(0,10);
      if(riwayat.length) html+=`<h4 style="font-weight:700;margin:16px 0 8px;">🕘 Riwayat Koreksi Raport (10 terakhir)</h4>`+riwayat.map(x=>`<div class="v4-task"><div class="v4-task-main"><div class="v4-task-title">↩️ ${escapeHtml(x.title||x.type||'Koreksi raport')}</div><div class="v4-task-meta">Pengaju: ${escapeHtml(x.requestedBy||'-')} · ${x.createdAt?escapeHtml(new Date(x.createdAt).toLocaleString('id-ID')):''}${x.reason?' · '+escapeHtml(x.reason):''}</div></div><span class="v4-final-badge">${escapeHtml(x.status)}</span></div>`).join('');
      el.innerHTML=html;
    }
    // Sesi tulis menurut peran: Admin -> sesi_admin; Kepala -> sesi_kepsek (Kunci Kepala; kredGuruSiap() TIDAK menyiapkan sesi Kepala, jadi dulu
    // Kepala ditolak Rules saat finalisasi/menyetujui koreksi/menulis catatan raport); selain itu -> sesi_guru.
    function v4SesiTulisSiap(){
      if(typeof isAdmin==='function'&&isAdmin())return adminSesiSiap();
      if(typeof isKepsek==='function'&&isKepsek()&&typeof window.kredKepsekSiap==='function')return window.kredKepsekSiap();
      return guruSesiSiap();
    }
    // Cabut semua QR verifikasi (ttd_qr) milik satu raport: dicari lewat field ref = kunci raport. Mengembalikan jumlah yang dicabut.
    // QR yang dicetak SEBELUM field ref ada tidak ikut tercabut (tidak punya ref).
    function v4CabutQrRaport(kunci,alasan){
      if(!kunci)return Promise.resolve(0);
      return db.ref('ttd_qr').orderByChild('ref').equalTo(kunci).once('value').then(snap=>{
        const up={},at=new Date().toISOString();let n=0;
        snap.forEach(c=>{const v=c.val()||{};if(v.dicabut)return;
          up[c.key+'/dicabut']=true;up[c.key+'/alasanDicabut']=String(alasan||'').slice(0,200);
          up[c.key+'/dicabutOleh']=String((currentUser&&currentUser.name)||'').slice(0,100);up[c.key+'/dicabutAt']=at;n++;});
        return n?db.ref('ttd_qr').update(up).then(()=>n):0;
      });
    }
    function v4ProcessApproval(key,status){
      if(!v4CanHead())return toast('Tidak berwenang!',true);
      const x=V4.approvals.find(a=>a.key===key); if(!x)return;
      // Batal pada prompt = batalkan aksi (dulu tetap menolak dengan "Tanpa catatan").
      let reason='';
      if(status==='REJECTED'){const p=prompt('Alasan penolakan/perbaikan:');if(p===null)return;reason=p.trim()||'Tanpa catatan';}
      const approvedAt=new Date().toISOString();
      const statusLama=x.status;
      // Koreksi raport DISETUJUI -> buka kunci raport siswa tsb (nilai bisa diedit & raport bisa difinalisasi ulang).
      // Status approval dan pembukaan kunci ditulis dalam SATU update atomik: berhasil keduanya atau gagal keduanya,
      // sehingga tidak ada lagi keadaan "disetujui tapi raport tetap terkunci" tanpa pemberitahuan.
      const kunciRaport=(status==='APPROVED'&&x.type==='CORRECTION'&&x.studentId)
        ?raporKunciKey(x.studentId,x.tahunAjaran||currentTahunAjaran,x.semester||currentSemesterAktif):null;
      const base='approval_requests_v4/'+key+'/';
      const updates={};
      updates[base+'status']=status;updates[base+'approvedBy']=currentUser.name;updates[base+'approvedAt']=approvedAt;updates[base+'reason']=reason;
      if(kunciRaport){
        const lk='report_locks_v4/'+kunciRaport+'/';
        updates[lk+'status']='UNLOCKED';updates[lk+'unlockedBy']=currentUser.name;updates[lk+'unlockedAt']=approvedAt;updates[lk+'unlockRequestKey']=key;
      }
      const siap=kunciRaport?v4SesiTulisSiap():Promise.resolve();
      siap.then(()=>db.ref().update(updates)).then(()=>{
        if(kunciRaport){window._raporKunciCache=null;window._raporLockInfo=null;
          // QR verifikasi raport lama dicabut: lembar yang sudah tercetak tidak lagi dinyatakan sah (raport dikoreksi lalu difinalisasi ulang -> QR baru).
          v4CabutQrRaport(kunciRaport,'Raport dibuka kembali untuk koreksi ('+v4TglPanjang(approvedAt)+'). Gunakan raport terbaru.').then(n=>{if(n)toast('🔒 '+n+' QR verifikasi raport lama dicabut.',false,4000);}).catch(e=>{console.warn('[SI MAMBA] Pencabutan QR raport gagal:',e);toast('⚠️ Raport dibuka, tetapi QR lama belum bisa dicabut ('+(e&&e.message||e)+'). Cek Rules ttd_qr.',true,7000);});
        }
        // FIX: perbarui salinan lokal & render halaman SEKARANG JUGA, tidak menunggu v4LoadCore()
        // (~15 query) selesai -- kartu langsung pindah dari daftar menunggu ke riwayat.
        x.status=status; x.approvedBy=currentUser.name; x.approvedAt=approvedAt; x.reason=reason;
        v4RenderApprovals();
        // FIX: notifikasi & audit dibungkus terpisah. Dulu kalau salah satunya melempar error,
        // .catch() di bawah menampilkan "Gagal menyimpan" padahal status SUDAH tersimpan, dan
        // v4LoadCore() (yang menyegarkan halaman) di baris berikutnya TIDAK PERNAH jalan.
        try{
          v4Notify(status==='APPROVED'?'Approval disetujui':'Approval ditolak',`${x.title||x.type}: ${status}.`,'SUCCESS',x.requestedByKey,x.type,key);
          v4Audit('APPROVAL_'+status,x.type,key,{status:statusLama},{status});
        }catch(e){ console.warn('[SI MAMBA] Notifikasi/audit approval gagal (status sudah tersimpan):',e); }
        toast(status==='APPROVED'?'✅ Disetujui':'↩️ Ditolak');
        v4LoadCore();
      }).catch(err => { console.error('[SI MAMBA] Gagal simpan:', err); toast('❌ Gagal menyimpan: ' + (err && err.message || err), true); });
    }
    function v4RefreshTasks(){
      const tasks=[]; const today=v4Date();
      const journals=(allJournals||[]).filter(x=>x.tanggal===today&&(x.guruKey?x.guruKey===currentUser?.key:x.guru===currentUser?.name)&&(!x.status||x.status==='DRAFT'));
      journals.forEach(x=>tasks.push({title:'Jurnal belum selesai',meta:`${x.kelas||'-'} · ${x.mataPelajaran||x.subject||'-'}`,page:'journal',type:'ACTION'}));
      V4.approvals.filter(x=>x.status==='PENDING'&&v4CanHead()).forEach(x=>tasks.push({title:`Approval ${x.type}`,meta:x.title||'Menunggu tindakan',page:'approval-v4',type:'APPROVAL'}));
      if(v4CanHead()){ (allJournals||[]).filter(j=>j.status==='pending').forEach(j=>tasks.push({title:'Approval jurnal susulan',meta:`${j.guru||'-'} · ${j.kelas||'-'} · ${j.tanggal||''}`,page:'approval-v4',type:'APPROVAL'})); (allEarlyLeaveRequests||[]).filter(r=>r.status==='pending').forEach(r=>tasks.push({title:'Approval pulang duluan',meta:`${r.guru||'-'} · ${r.tanggal||''}`,page:'approval-v4',type:'APPROVAL'})); }
      V4.tasks=tasks;const summary=document.getElementById('v4TaskSummary');if(summary)summary.innerHTML=`<div class="v4-card"><div class="v4-muted">Perlu tindakan</div><div class="v4-kpi">${tasks.length}</div></div><div class="v4-card"><div class="v4-muted">Hari ini</div><div class="v4-kpi">${tasks.filter(x=>x.meta?.includes(today)).length}</div></div>`;const list=document.getElementById('v4TaskList');if(list)list.innerHTML=tasks.map(t=>`<div class="v4-task"><div class="v4-task-main"><div class="v4-task-title">${t.type==='APPROVAL'?'👑':'📝'} ${v4Safe(t.title)}</div><div class="v4-task-meta">${v4Safe(t.meta)}</div></div><button class="btn btn-primary" style="padding:6px 10px;font-size:11px;min-height:36px;" onclick="navigateTo('${t.page}')">Buka</button></div>`).join('')||'<p class="v4-muted">🎉 Tidak ada tugas mendesak.</p>';
    }

    // -------- Raport --------
    function v4IsiSiswaRaport(keepKey){const c=document.getElementById('v4ReportClass'),s=document.getElementById('v4ReportStudent');if(!c||!s)return;const cls=c.value;const list=(allSiswa||[]).filter(x=>x.kelas===cls).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'id'));s.innerHTML=list.map(x=>`<option value="${v4Safe(x.key)}">${v4Safe(x.name)}</option>`).join('');if(keepKey&&list.some(x=>x.key===keepKey))s.value=keepKey;else if(list.length)s.selectedIndex=0;}
    function v4ReportKelasBerubah(){v4IsiSiswaRaport();v4RenderReportPreview();try{v4MuatSaklarPortal();}catch(e){}}
    function v4PopulateReport(){const c=document.getElementById('v4ReportClass'),s=document.getElementById('v4ReportStudent');if(!c||!s)return;const scope=siswaScopeKelas();const classes=[...new Set((allSiswa||[]).map(x=>x.kelas).filter(k=>k&&scope.includes(k)))];const kelasLama=c.value,siswaLama=s.value;c.innerHTML=classes.map(x=>`<option>${v4Safe(x)}</option>`).join('');if(classes.includes(kelasLama))c.value=kelasLama;v4IsiSiswaRaport(siswaLama);v4RenderReportPreview();try{if(c.value&&window._portalNilaiCache&&window._portalNilaiCache[c.value]===undefined&&document.getElementById('btnPortalNilai'))v4MuatSaklarPortal();else if(typeof v4SaklarPortalLabel==='function')v4SaklarPortalLabel();}catch(e){}}
    // Ringkasan absensi Sholat Dhuha/Dzuhur seorang siswa untuk tahun ajaran berjalan --
    // dipakai di preview raport & disimpan ke snapshot saat raport difinalisasi.
    // Status absensi kegiatan: 'H' (format input saat ini); 'Hadir' diterima untuk data lama.
    // v8.401: data raport per SEMESTER aktif (konsisten dengan kehadiran & nilai). Tahun ajaran dicocokkan lewat
    // sesuaiTahunAjaranTermasukDataLama; semester dari tanggal catatan (Jan-Jun Genap, Jul-Des Ganjil). Tanggal tak terbaca = tetap ikut.
    function v4DalamSemester(r){return !!r&&sesuaiTahunAjaranTermasukDataLama(r)&&((v4SemesterDariTanggal(r.tanggal)||currentSemesterAktif)===currentSemesterAktif);}
    function v4StatusHadir(r) { return r && (r.status === 'H' || r.status === 'Hadir'); }
    function v4HitungSholatSiswa(studentKey) {
      const dluhaTypes = v4CariJenisKegiatanSholat('Dluha').map(t => t.key);
      const dzuhurTypes = v4CariJenisKegiatanSholat('Dzuhur').map(t => t.key);
      const recs = (V4.activityAttendance || []).filter(r => r.studentId === studentKey && r.tahunAjaran === currentTahunAjaran && v4DalamSemester(r));
      // FIX: status absensi kegiatan disimpan sebagai kode 'H'/'S'/'I'/'A' (lihat v4SaveActivityAttendance),
      // bukan 'Hadir' -- perbandingan lama membuat jumlah hadir selalu 0. Record berstatus null
      // (pilihan dibatalkan guru) tidak dihitung sebagai tercatat.
      const dluhaRecs = recs.filter(r => r.status && dluhaTypes.includes(r.activityTypeId));
      const dzuhurRecs = recs.filter(r => r.status && dzuhurTypes.includes(r.activityTypeId));
      return {
        dluhaHadir: dluhaRecs.filter(v4StatusHadir).length, dluhaTotal: dluhaRecs.length,
        dzuhurHadir: dzuhurRecs.filter(v4StatusHadir).length, dzuhurTotal: dzuhurRecs.length,
        records: recs
      };
    }
    // Ringkasan progres SKU Pramuka seorang siswa -- dipakai di preview raport & snapshot
    // finalisasi. Pakai v4PramukaProgress() yang sama dengan yang dipakai di halaman Pramuka,
    // supaya angka yang tampil di raport selalu konsisten dengan yang pembina isi di sana.
    function v4HitungPramukaSiswa(studentKey, kelas) {
      const tingkat = pramukaTingkatForKelas(kelas);
      const prog = v4PramukaProgress(studentKey, tingkat);
      return { tingkat, tingkatLabel: PRAMUKA_SKU[tingkat].label, done: prog.done, totalItems: prog.totalItems, pct: prog.pct };
    }
    // Ringkasan kehadiran Ekskul (di luar Pramuka) seorang siswa untuk tahun ajaran berjalan --
    // dikelompokkan per nama ekskul, karena satu siswa bisa ikut lebih dari satu ekskul sekaligus
    // (mis. Drumband & Silat). Sumbernya V4.ekskulAttendance, yang sebelumnya ditulis oleh
    // v4SaveEkskulAttendance tapi tidak pernah dimuat balik ke aplikasi -- sekarang dimuat di
    // v4LoadCore() supaya bisa dipakai di sini.
    function v4HitungEkskulSiswa(studentKey) {
      const recs = (V4.ekskulAttendance || []).filter(r => r.studentId === studentKey && r.tahunAjaran === currentTahunAjaran && v4DalamSemester(r));
      const grouped = {};
      recs.forEach(r => {
        if (!grouped[r.ekskulName]) grouped[r.ekskulName] = { nama: r.ekskulName, hadir: 0, total: 0 };
        grouped[r.ekskulName].total += 1;
        if (v4StatusHadir(r)) grouped[r.ekskulName].hadir += 1; // terima 'H' dan 'Hadir' (sama dengan sholat)
      });
      return Object.values(grouped);
    }
    // ===== PERBAIKAN RAPORT v8.400: kehadiran per siswa, Catatan Wali Kelas, header Tahun Ajaran/Semester =====
    // Semester dari tanggal "YYYY-MM-DD": Jan-Jun = Genap, Jul-Des = Ganjil (sama dengan getSemesterOtomatis()).
    function v4SemesterDariTanggal(t){const m=/^(\d{4})-(\d{1,2})/.exec(String(t||'').trim());if(!m)return null;return parseInt(m[2],10)<=6?'Genap':'Ganjil';}
    // Jumlah H/S/I/A SATU siswa pada semester aktif (bukan jumlah catatan kelas). Kode status: H, S, I, A (Alfa).
    // v8.673: hari Non-KBM (Kalender Akademik) tidak dihitung di raport: absensi hari itu tetap tersimpan, tapi tidak menambah Sakit/Izin/Alfa/Hadir.
    // Kalender dimuat malas; v4KalenderSiap/v4PastikanKalender memastikan sudah termuat (dicoba SEKALI, agar tidak berulang bila gagal/offline).
    let _v4KalenderDicoba=false;
    function v4KalenderSiap(){try{if(_v4KalenderDicoba)return true;return typeof lazyLoadedSet==='undefined'||lazyLoadedSet.has('kalenderAkademik')||typeof ensureLazyDatasets!=='function';}catch(e){return true;}}
    function v4PastikanKalender(cb){_v4KalenderDicoba=true;try{ensureLazyDatasets(['kalenderAkademik'],()=>{try{cb();}catch(e){console.warn('[raport] kalender',e);}});}catch(e){cb();}}
    function v4HitungKehadiranSiswa(st){
      const r={H:0,S:0,I:0,A:0,total:0};
      (allAttendance||[]).forEach(a=>{
        if(!a||a.kelas!==st.kelas||!sesuaiTahunAjaranTermasukDataLama(a))return;
        if((typeof hariNonKbmSinkron==='function'&&hariNonKbmSinkron(a.tanggal))||(typeof hariLiburSinkron==='function'&&hariLiburSinkron(a.tanggal)))return;
        if(v4SemesterDariTanggal(a.tanggal)!==currentSemesterAktif)return;
        const s=a.data&&a.data[st.key];
        if(typeof s==='string'&&['H','S','I','A'].includes(s)){r[s]++;r.total++;}
      });
      return r;
    }
    function v4KehadiranRaporHtml(k){
      if(!k.total)return '<p class="v4-muted">Belum ada catatan kehadiran semester '+v4Safe(currentSemesterAktif)+'.</p>';
      const pct=Math.round(k.H/k.total*100);
      return '<div class="v4-table-wrap"><table><thead><tr><th>Sakit</th><th>Izin</th><th>Alfa</th><th>Hadir</th></tr></thead><tbody><tr><td>'+k.S+' hari</td><td>'+k.I+' hari</td><td>'+k.A+' hari</td><td>'+k.H+' hari ('+pct+'%)</td></tr></tbody></table></div><p class="v4-muted">Dari '+k.total+' hari absensi tercatat.</p>';
    }
    // Catatan Wali Kelas: node report_notes_v4/<kunci raport> (lihat _catatan/rules-report_notes_v4.txt).
    // Cache di memori; gagal baca (mis. Rules belum dipasang) = dianggap kosong, tidak mengulang.
    window._raporCatatanCache=window._raporCatatanCache||{};
    function v4MuatCatatanRapor(kunci){
      const C=window._raporCatatanCache;
      const baca=db.ref('report_notes_v4/'+kunci).once('value').then(s=>{const v=s.val();C[kunci]=(v&&typeof v.catatan==='string')?v.catatan:'';},()=>{if(C[kunci]===undefined)C[kunci]='';}); // gagal baca: JANGAN timpa catatan yang sudah ada di cache
      return Promise.race([baca,new Promise(r=>setTimeout(r,8000))]).then(()=>{if(C[kunci]===undefined)C[kunci]='';});
    }
    // Versi KETAT untuk finalisasi: gagal jaringan/timeout = batalkan finalisasi (jangan membekukan catatan kosong
    // ke snapshot permanen). PERMISSION_DENIED (Rules belum dipasang) tetap dianggap kosong/cache, karena
    // dalam kondisi itu catatan memang tidak mungkin pernah tersimpan.
    function v4BacaCatatanRaporKetat(kunci){
      const C=window._raporCatatanCache;
      const baca=db.ref('report_notes_v4/'+kunci).once('value').then(s=>{
        const v=s.val();const t=(v&&typeof v.catatan==='string')?v.catatan:'';C[kunci]=t;return t;
      },err=>{
        const denied=err&&(err.code==='PERMISSION_DENIED'||/permission_denied/i.test(String(err.message||err)));
        if(denied)return C[kunci]||'';
        throw err;
      });
      return Promise.race([baca,new Promise((_,rej)=>setTimeout(()=>rej(new Error('Timeout membaca catatan wali kelas, finalisasi dibatalkan')),8000))]);
    }
    function v4PastikanCatatan(st){
      const k=raporKunciKey(st.key,currentTahunAjaran,currentSemesterAktif);
      if(window._raporCatatanCache[k]!==undefined)return;
      window._raporCatatanMuat=window._raporCatatanMuat||{};
      if(window._raporCatatanMuat[k])return;
      window._raporCatatanMuat[k]=true;
      v4MuatCatatanRapor(k).then(()=>{delete window._raporCatatanMuat[k];v4RenderReportPreview();});
    }
    function v4RaporCatatanHtml(c){
      return '<h4 style="margin:12px 0 6px;">📝 Catatan Wali Kelas</h4>'+(c===undefined?'<p class="v4-muted">Memuat catatan...</p>':(c?'<p style="white-space:pre-wrap;">'+v4Safe(c)+'</p>':'<p class="v4-muted">Belum ada catatan wali kelas.</p>'));
    }
    // ===== v8.406: SAKLAR NILAI RAPORT KE PORTAL ORTU, PER KELAS (node portal_nilai_v4/<kelas>; lihat _catatan/rules-portal_nilai_v4.txt) =====
    window._portalNilaiCache=window._portalNilaiCache||{};
    function v4PortalKelasKey(k){return String(k||'').replace(/[.#$\[\]\/]/g,'_').trim();}
    function v4SaklarPortalLabel(){
      const b=document.getElementById('btnPortalNilai'),c=document.getElementById('v4ReportClass');if(!b||!c)return;
      const v=window._portalNilaiCache[c.value];
      b.textContent=v===undefined?'🌐 Portal Ortu: memuat...':(v?'🌐 Portal Ortu: TERBUKA':'🌐 Portal Ortu: TERTUTUP');
      b.className='btn '+(v?'btn-success':'btn-soft');
    }
    function v4MuatSaklarPortal(){
      const c=document.getElementById('v4ReportClass');if(!c||!c.value)return;const kls=c.value;
      window._portalNilaiCache[kls]=undefined;v4SaklarPortalLabel();
      db.ref('portal_nilai_v4/'+v4PortalKelasKey(kls)).once('value')
        .then(sn=>{const v=sn.val();window._portalNilaiCache[kls]=!!(v&&v.buka===true);},()=>{window._portalNilaiCache[kls]=false;})
        .then(v4SaklarPortalLabel);
    }
    function v4TambahTombolPortal(){
      const fin=document.querySelector('button[onclick="v4FinalizeReport()"]');
      if(!fin||document.getElementById('btnPortalNilai'))return;
      const b=document.createElement('button');b.id='btnPortalNilai';b.className='btn btn-soft';b.textContent='🌐 Portal Ortu: memuat...';b.onclick=v4TogglePortalNilai;fin.parentNode.appendChild(b);
      try{if(v4AdminGate()&&!document.getElementById('btnSkalaPredikat')){const p=document.createElement('button');p.id='btnSkalaPredikat';p.className='btn btn-soft';p.textContent='⚙️ Skala Predikat';p.onclick=v4AturSkalaPredikat;(document.getElementById('rpSlotSkala')||fin.parentNode).appendChild(p);}}catch(e){}
      try{if(v4AdminGate()&&!document.getElementById('btnFormatRapor')){const f=document.createElement('button');f.id='btnFormatRapor';f.className='btn btn-soft';f.textContent='🧾 Format Raport';f.onclick=v4BukaPengaturanFormatRapor;(document.getElementById('rpSlotFormat')||fin.parentNode).appendChild(f);}}catch(e){}
      v4MuatSaklarPortal();
    }
    function v4TogglePortalNilai(){
      const c=document.getElementById('v4ReportClass');const kls=c&&c.value;
      if(!kls)return toast('Pilih kelas!',true);
      if(!(v4AdminGate()||v4IsHead()||(isWaliKelasAssigned()&&currentUser.waliKelasOf===kls)))return toast('Hanya Admin, Kepala Madrasah, atau Wali Kelas '+kls+'!',true);
      const sekarang=window._portalNilaiCache[kls];if(sekarang===undefined)return toast('Status masih dimuat, coba sebentar lagi.',true);
      const baru=!sekarang;
      const pesan=baru?'BUKA nilai raport '+kls+' ke Portal Orang Tua?\n\nOrang tua siswa '+kls+' akan bisa melihat nilai anaknya. Nilai yang belum final tetap tampil berlabel "sementara".':'TUTUP nilai raport '+kls+' dari Portal Orang Tua?\n\nOrang tua tidak akan melihat nilai sampai dibuka lagi.';
      if(!confirm(pesan))return;
      const ref=db.ref('portal_nilai_v4/'+v4PortalKelasKey(kls));
      return v4SesiTulisSiap()
        .then(()=>ref.set({buka:baru,kelas:kls,oleh:currentUser.name||'',ts:new Date().toISOString()}))
        .then(()=>{window._portalNilaiCache[kls]=baru;v4SaklarPortalLabel();toast(baru?'🌐 Nilai '+kls+' DIBUKA ke Portal Ortu':'🔒 Nilai '+kls+' DITUTUP dari Portal Ortu');})
        .catch(err=>{
          console.error('[SI MAMBA] Gagal ubah saklar portal nilai:',err);
          const denied=err&&(err.code==='PERMISSION_DENIED'||/permission_denied/i.test(String(err.message||err)));
          toast(denied?'❌ Ditolak server. Pasang blok Rules portal_nilai_v4 dulu (lihat _catatan/rules-portal_nilai_v4.txt).':'❌ Gagal: '+(err&&err.message||err),true,7000);
        });
    }
    function v4TambahTombolCatatan(){
      const fin=document.querySelector('button[onclick="v4FinalizeReport()"]');
      if(!fin||document.getElementById('btnCatatanRaport'))return;
      const b=document.createElement('button');b.id='btnCatatanRaport';b.className='btn btn-soft';b.textContent='📝 Catatan Wali Kelas';b.onclick=v4EditCatatanRapor;fin.parentNode.insertBefore(b,fin.nextSibling);
    }
    function v4EditCatatanRapor(){
      const s=document.getElementById('v4ReportStudent');const st=(allSiswa||[]).find(x=>x.key===s?.value);
      if(!st)return toast('Pilih siswa!',true);
      if(!(v4AdminGate()||(isWaliKelasAssigned()&&currentUser.waliKelasOf===st.kelas)))return toast('Hanya Wali Kelas dari kelas siswa ini atau Admin!',true);
      if(!v4RaporPeriode().aktif)return toast('Catatan hanya bisa diubah pada periode aktif.',true);
      const kunci=raporKunciKey(st.key,currentTahunAjaran,currentSemesterAktif);
      raporTerkunciSet(true).then(set=>{
        if(set.has(kunci))return toast('🔒 Raport sudah difinalisasi. Ubah lewat tombol "Ajukan Koreksi".',true,6000);
        const lama=window._raporCatatanCache[kunci]||'';
        const baru=prompt('Catatan Wali Kelas untuk '+st.name+' (maks. 300 karakter; kosongkan untuk menghapus):',lama);
        if(baru===null)return;
        const teks=baru.trim();
        if(teks.length>300)return toast('Catatan terlalu panjang ('+teks.length+' karakter). Maksimal 300.',true,5000);
        const ref=db.ref('report_notes_v4/'+kunci);
        return v4SesiTulisSiap()
          .then(()=>teks?ref.set({studentId:st.key,kelas:st.kelas,tahunAjaran:currentTahunAjaran,semester:currentSemesterAktif,catatan:teks,oleh:currentUser.name||'',ts:new Date().toISOString()}):ref.remove())
          .then(()=>{window._raporCatatanCache[kunci]=teks;toast(teks?'📝 Catatan tersimpan':'Catatan dihapus');v4RenderReportPreview();});
      }).catch(err=>{
        console.error('[SI MAMBA] Gagal simpan catatan raport:',err);
        const denied=err&&(err.code==='PERMISSION_DENIED'||/permission_denied/i.test(String(err.message||err)));
        toast(denied?'❌ Ditolak server. Pasang blok Rules report_notes_v4 dulu (lihat _catatan/rules-report_notes_v4.txt).':'❌ Gagal menyimpan: '+(err&&err.message||err),true,7000);
      });
    }
    // ===== v8.401: raport final dibaca dari SNAPSHOT, pilihan periode, Sikap per semester =====
    // Data selalu per SEMESTER. Bila raport periode itu sudah LOCKED (report_locks_v4), isi diambil dari report_cards_v4/<snapshotKey>
    // sehingga tidak berubah walau absensi/tahfidz/sikap diisi atau dikoreksi sesudah finalisasi, dan raport semester lama tetap bisa dicetak.
    function v4RaporAktif(){return currentTahunAjaran+'|'+currentSemesterAktif;}
    function v4RaporPeriode(){
      const v=String(window._raporPeriodeSel||v4RaporAktif()).split('|');
      return {tahun:v[0],semester:v[1],aktif:(v[0]===currentTahunAjaran&&v[1]===currentSemesterAktif)};
    }
    function v4TahunAjaranSebelum(ta){const m=/^(\d{4})\/(\d{4})$/.exec(String(ta||''));return m?(parseInt(m[1],10)-1)+'/'+(parseInt(m[2],10)-1):null;}
    function v4TambahPilihPeriode(){
      const sSiswa=document.getElementById('v4ReportStudent');if(!sSiswa)return;
      let sel=document.getElementById('v4ReportPeriode');
      if(sel&&sel.dataset.aktif===v4RaporAktif())return;
      const opsi=[[currentTahunAjaran,currentSemesterAktif]];
      if(currentSemesterAktif==='Genap')opsi.push([currentTahunAjaran,'Ganjil']);
      const sebelum=v4TahunAjaranSebelum(currentTahunAjaran);
      if(sebelum){opsi.push([sebelum,'Genap']);opsi.push([sebelum,'Ganjil']);}
      const html=opsi.map((o,i)=>'<option value="'+v4Safe(o[0])+'|'+o[1]+'">'+v4Safe(o[0])+' · '+o[1]+(i===0?' (aktif)':'')+'</option>').join('');
      if(!sel){
        const box=document.createElement('div');box.style.marginTop='10px';
        box.innerHTML='<label class="label">Periode Raport</label><select id="v4ReportPeriode" class="field" onchange="window._raporPeriodeSel=this.value;v4RenderReportPreview()"></select>';
        (sSiswa.closest('.v4-grid-2')||sSiswa.parentNode).insertAdjacentElement('afterend',box);
        sel=box.querySelector('select');
      }
      sel.innerHTML=html;sel.dataset.aktif=v4RaporAktif();sel.value=v4RaporAktif();window._raporPeriodeSel=v4RaporAktif();
    }
    function v4InfoKunciCache(kunci){const C=window._raporLockInfo;const c=C&&C[kunci];return(c&&Date.now()-c.t<10000)?c:null;}
    function v4InfoKunciRapor(kunci){
      const hit=v4InfoKunciCache(kunci);if(hit)return Promise.resolve(hit.v);
      const C=window._raporLockInfo||(window._raporLockInfo={});
      return Promise.race([db.ref('report_locks_v4/'+kunci).once('value').then(s=>{const v=s.val()||null;C[kunci]={t:Date.now(),v};return v;}),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),8000))]);
    }
    function v4MuatSnapshotRapor(key){
      const C=window._raporSnapCache||(window._raporSnapCache={});
      if(C[key])return Promise.resolve(C[key]);
      return Promise.race([db.ref('report_cards_v4/'+key).once('value').then(s=>{const v=s.val();if(!v)throw new Error('snapshot kosong');C[key]=v;return v;}),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),8000))]);
    }
    // Sikap & Kedisiplinan: SEMESTER aktif saja (v8.401; sebelumnya akumulasi semua waktu). Predikat = panduan cepat wali kelas, bukan nilai baku.
    function v4HitungSikapSiswa(siswaKey){
      const items=(allKedisiplinan||[]).filter(d=>d.siswaKey===siswaKey&&v4DalamSemester(d));
      const sum=j=>items.filter(d=>d.jenis===j).reduce((s,d)=>s+(d.poin||0),0);
      const rincian=items.slice().sort((a,b)=>COLLATOR_ID.compare((b.tanggal||''),(a.tanggal||''))).slice(0,10).map(d=>({jenis:d.jenis||'',kategori:d.kategori||'-',poin:d.poin||0,tanggal:d.tanggal||'-'}));
      return {pelanggaran:sum('pelanggaran'),prestasi:sum('prestasi'),rincian};
    }
    function v4RaporSikapHtmlDari(sk){
      if(sk&&sk.tidakTersimpan)return '<h4 style="margin:12px 0 6px;">🌟 Sikap &amp; Kedisiplinan</h4><p class="v4-muted">Data sikap tidak tersimpan pada arsip raport ini.</p>';
      const pel=Number(sk.pelanggaran)||0,pres=Number(sk.prestasi)||0,net=pres-pel;
      const predikat=net>=0?'Baik':(net>=-20?'Cukup':'Perlu Perhatian Khusus');
      const warna=net>=0?'#059669':(net>=-20?'#d97706':'#dc2626');
      const rincian=sk.rincian&&sk.rincian.length?sk.rincian.map(d=>'<p class="v4-muted">'+(d.jenis==='prestasi'?'🌟':'⚠️')+' '+v4Safe(d.kategori)+' ('+(Number(d.poin)||0)+' poin) — '+v4Safe(d.tanggal)+'</p>').join(''):'<p class="v4-muted">Belum ada catatan sikap semester ini.</p>';
      return '<h4 style="margin:12px 0 6px;">🌟 Sikap &amp; Kedisiplinan</h4><p>Predikat: <strong style="color:'+warna+';">'+predikat+'</strong> (Poin pelanggaran: '+pel+', Poin prestasi: '+pres+')</p>'+rincian;
    }
    function v4RaporSikapHtml(siswaKey){return v4RaporSikapHtmlDari(v4HitungSikapSiswa(siswaKey));}
    // Cadangan bila thfRaporHtml() (tahfidz-grafik.js) tidak termuat: tabel 10 setoran terbaru, bukan sekadar jumlah.
    function v4TahfidzRaporFallback(t){
      if(!t.length)return '<p class="v4-muted">Belum ada catatan tahfidz semester ini.</p>';
      const baris=t.slice().sort((a,b)=>COLLATOR_ID.compare(String(b.tanggal||''),String(a.tanggal||''))).slice(0,10).map(x=>'<tr><td>'+v4Safe(x.tanggal||'-')+'</td><td>'+v4Safe(x.surah||'-')+'</td><td>'+v4Safe(x.ayat||'-')+'</td><td>'+v4Safe(x.type||'-')+'</td></tr>').join('');
      return '<div class="v4-table-wrap"><table><thead><tr><th>Tanggal</th><th>Surah</th><th>Ayat</th><th>Jenis</th></tr></thead><tbody>'+baris+'</tbody></table></div><p class="v4-muted">'+t.length+' catatan setoran/murojaah'+(t.length>10?' (10 terbaru ditampilkan)':'')+'.</p>';
    }
    function v4RaporDataLive(st){
      const kunci=raporKunciKey(st.key,currentTahunAjaran,currentSemesterAktif);
      return {
        tahun:currentTahunAjaran,semester:currentSemesterAktif,
        grades:(allGrades||[]).filter(x=>x.siswaKey===st.key&&(!x.semester||x.semester===currentSemesterAktif)&&sesuaiTahunAjaranTermasukDataLama(x)),
        kehadiran:v4HitungKehadiranSiswa(st),
        tahfidz:(V4.tahfidz||[]).filter(x=>x.studentId===st.key&&v4DalamSemester(x)),
        sholat:v4HitungSholatSiswa(st.key),pramuka:v4HitungPramukaSiswa(st.key,st.kelas),ekskul:v4HitungEkskulSiswa(st.key),
        sikap:v4HitungSikapSiswa(st.key),catatan:window._raporCatatanCache[kunci],final:null
      };
    }
    function v4RaporDataSnap(st,snap){
      const src=snap.source||{};const A=x=>Array.isArray(x)?x:(x&&typeof x==='object'?Object.values(x):[]);
      let keh=src.kehadiran;
      if(!keh){keh={H:0,S:0,I:0,A:0,total:0};A(src.attendance).forEach(a=>{if(!a||v4SemesterDariTanggal(a.tanggal)!==snap.semester)return;const sv=a.data&&a.data[st.key];if(typeof sv==='string'&&['H','S','I','A'].includes(sv)){keh[sv]++;keh.total++;}});}
      const sk=src.sikap?{pelanggaran:src.sikap.pelanggaran||0,prestasi:src.sikap.prestasi||0,rincian:A(src.sikap.rincian)}:null;
      return {
        tahun:snap.tahunAjaran,semester:snap.semester,grades:A(src.grades),kehadiran:keh,
        tahfidz:A(src.tahfidz).filter(x=>x&&(v4SemesterDariTanggal(x.tanggal)||snap.semester)===snap.semester),
        sholat:src.sholat||{dluhaHadir:0,dluhaTotal:0,dzuhurHadir:0,dzuhurTotal:0},pramuka:src.pramuka||null,ekskul:A(src.ekskul),
        sikap:sk||((snap.tahunAjaran===currentTahunAjaran&&snap.semester===currentSemesterAktif)?v4HitungSikapSiswa(st.key):{pelanggaran:0,prestasi:0,rincian:[],tidakTersimpan:true}),catatan:src.catatanWaliKelas||'',
        final:{oleh:snap.finalizedBy||'',waktu:snap.finalizedAt||''},
        ekstra:src.ekstra||null
      };
    }
    // ===== v8.410: PREDIKAT & DESKRIPSI CAPAIAN (Kurikulum Merdeka tidak memakai KKM) =====
    // Madrasah belum punya skala resmi, jadi batas bawah predikat bisa diatur Admin (MADRASAH.predikatBatas = {sb,b,c}).
    // Bawaan: A Sangat Baik >= 90, B Baik >= 80, C Cukup >= 70, D Perlu Bimbingan < 70.
    function v4PredikatBatas(){
      const b=(typeof MADRASAH!=='undefined'&&MADRASAH.predikatBatas)||null;
      const sb=b?Number(b.sb):NaN,bb=b?Number(b.b):NaN,cc=b?Number(b.c):NaN;
      return (sb<=100&&sb>bb&&bb>cc&&cc>0)?{sb:sb,b:bb,c:cc}:{sb:90,b:80,c:70};
    }
    function v4Predikat(n){const t=v4PredikatBatas();return n>=t.sb?{k:'A',label:'Sangat Baik'}:n>=t.b?{k:'B',label:'Baik'}:n>=t.c?{k:'C',label:'Cukup'}:{k:'D',label:'Perlu Bimbingan'};}
    function v4DeskripsiCapaian(mapel,pr){
      const m=String(mapel||'mata pelajaran ini');
      return pr.k==='A'?'Ananda sangat baik dalam memahami dan menerapkan materi '+m+'.'
        :pr.k==='B'?'Ananda baik dalam memahami materi '+m+'; terus tingkatkan penerapannya.'
        :pr.k==='C'?'Ananda cukup memahami materi '+m+'; perlu latihan lebih agar penguasaannya meningkat.'
        :'Ananda masih perlu bimbingan dalam memahami materi '+m+'; perlu pendampingan dan latihan rutin.';
    }
    function v4AturSkalaPredikat(){
      if(!v4AdminGate())return toast('Hanya Admin yang bisa mengubah skala predikat!',true);
      const t=v4PredikatBatas();
      const v=prompt('Batas bawah nilai untuk predikat A (Sangat Baik), B (Baik), C (Cukup), dipisah koma.\nDi bawah batas C = D (Perlu Bimbingan).\nContoh: 90,80,70',t.sb+','+t.b+','+t.c);
      if(v===null)return;
      const a=v.split(',').map(x=>Number(String(x).trim()));
      if(a.length!==3||a.some(x=>!isFinite(x))||!(a[0]<=100&&a[0]>a[1]&&a[1]>a[2]&&a[2]>0))return toast('Format salah. Contoh benar: 90,80,70 (urut menurun, 1–100).',true);
      tulisSettingsAdmin('school_settings',{predikatBatas:{sb:a[0],b:a[1],c:a[2]}},err=>{
        if(err)return toast('Gagal: '+err.message,true);
        MADRASAH.predikatBatas={sb:a[0],b:a[1],c:a[2]};addLog('simpan_skala_predikat_raport',a.join(','));
        toast('✅ Skala predikat disimpan: A ≥ '+a[0]+', B ≥ '+a[1]+', C ≥ '+a[2]);v4RenderReportPreview();
      });
    }
    function v4TglPanjang(d){try{const t=new Date(d);return isNaN(t)?'':t.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});}catch(e){return '';}}
    function v4RaporIdentitasHtml(st){
      const baris=[];const add=(k,v)=>{if(v)baris.push('<div>'+k+'</div><div>: '+v4Safe(v)+'</div>');};
      add('Nama',st.name);add('NIS',st.nis);add('NISN',st.nisn);
      const ttl=[st.tempatLahir,st.tglLahir?v4TglPanjang(st.tglLahir+'T00:00:00'):''].filter(Boolean).join(', ');
      add('Tempat, Tgl. Lahir',ttl);add('Kelas',st.kelas);add('Orang Tua/Wali',st.namaOrtu);
      return '<div style="display:grid;grid-template-columns:auto 1fr;gap:2px 8px;font-size:13px;margin:10px 0 4px;">'+baris.join('')+'</div>';
    }
    function v4RaporTtdHtml(st,D){
      const M=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      let kota=String((typeof MADRASAH!=='undefined'&&MADRASAH.kabupaten)||'').replace(/^\s*(kabupaten|kab\.?\/?kota|kab\.?|kota)\s*/i,'').trim();if(/\.\.\./.test(kota))kota='';
      const tgl=v4TglPanjang((D.final&&D.final.waktu)||new Date());
      let wali='';try{const g=(typeof allGuru!=='undefined'?allGuru:[]).find(x=>x&&x.waliKelasOf===st.kelas);wali=g?g.name:'';}catch(e){}
      const garis=n=>'<p style="margin:0;text-decoration:underline;">'+(n?v4Safe(n):'(................................)')+'</p>';
      const kol=(judul,isi)=>'<div style="flex:1 1 90px;text-align:center;font-size:12px;"><p style="margin:0;">'+judul+'</p>'+isi+'</div>';
      const ruang='<div style="height:48px;"></div>';
      const final=!!(D&&D.final);   // v8.415: tanda tangan digital dan tanggal hanya setelah raport FINAL
      const ttdK=(final&&typeof MADRASAH!=='undefined'&&MADRASAH.ttdKepalaBase64)?'<img src="'+MADRASAH.ttdKepalaBase64+'" alt="Tanda tangan" style="max-height:45px;display:block;margin:3px auto;">':ruang;
      const nip=(typeof MADRASAH!=='undefined'&&MADRASAH.nip_kepala_sekolah&&String(MADRASAH.nip_kepala_sekolah).replace(/[\s\-–]/g,''))?'<p style="margin:0;">NIP. '+v4Safe(MADRASAH.nip_kepala_sekolah)+'</p>':'';
      return '<div style="margin-top:24px;">'+(final?'<p style="text-align:right;font-size:12px;margin:0 0 10px;">'+(kota?v4Safe(kota)+', ':'')+v4Safe(tgl)+'</p>':'<p style="text-align:center;font-size:12px;font-style:italic;color:#6b7280;margin:0 0 10px;">Raport belum final (draf) — belum ditandatangani.</p>')
        +'<div style="display:flex;flex-wrap:wrap;gap:12px;">'
        +kol('Orang Tua/Wali',ruang+garis(st.namaOrtu))
        +kol('Wali Kelas',ruang+garis(wali))
        +kol('Mengetahui,<br>Kepala '+v4Safe(M.nama||''),ttdK+garis(M.kepala_sekolah)+nip)
        +'</div></div>';
    }
    // ===== v8.420: FORMAT RAPORT MODEL KEMENAG (halaman 1: Capaian Hasil Belajar | halaman 2: Kokurikuler s.d. tanda tangan) =====
    // Pengaturan opsional di objek MADRASAH (school_settings): formatRapor ('lama' = format lama), kokurikuler (teks umum),
    // capaianTopik ({ 'Fikih':'Hikmah ...', 'II.A|Genap|Fikih':'...' }), kenaikanOtomatis (true = Genap otomatis "NAIK ke kelas ..."),
    // alamat, nip_kepala_sekolah. NIP wali kelas diambil dari allGuru[].nip.
    function v4RaporNormalisasi(D){
      const nn=v=>Number(v)||0,_k=D.kehadiran||{},_s=D.sholat||{},_p=D.pramuka;
      return Object.assign({},D,{
        kehadiran:{H:nn(_k.H),S:nn(_k.S),I:nn(_k.I),A:nn(_k.A),total:nn(_k.total)},
        sholat:{dluhaHadir:nn(_s.dluhaHadir),dluhaTotal:nn(_s.dluhaTotal),dzuhurHadir:nn(_s.dzuhurHadir),dzuhurTotal:nn(_s.dzuhurTotal)},
        pramuka:_p?Object.assign({},_p,{done:nn(_p.done),totalItems:nn(_p.totalItems),pct:nn(_p.pct)}):null,
        ekskul:(D.ekskul||[]).map(x=>({nama:x&&x.nama,hadir:nn(x&&x.hadir),total:nn(x&&x.total)}))
      });
    }
    function v4RaporKelasAngka(kelas){
      const s=String(kelas||'').trim().toUpperCase();
      const d=/^(\d{1,2})/.exec(s);if(d)return parseInt(d[1],10);
      const m=/^(VI|V|IV|III|II|I)/.exec(s);if(!m)return 0;
      return {I:1,II:2,III:3,IV:4,V:5,VI:6}[m[1]]||0;
    }
    function v4RaporRomawi(n){return ['','I','II','III','IV','V','VI'][n]||'';}
    function v4RaporFase(kelas){const n=v4RaporKelasAngka(kelas);return !n?'':(n<=2?'A':(n<=4?'B':'C'));}
    // Urutan & pengelompokan mapel (dicocokkan lewat nama; mapel yang tidak cocok tetap tampil di bagian akhir).
    function v4RaporSusunMapel(grades){
      const S=[
        {g:'Pendidikan Agama Islam',a:[/qur.?an.*hadis|hadis/i,/akidah|aqidah/i,/fikih|fiqih/i,/\bski\b|sejarah kebudayaan/i]},
        {m:/arab/i},{m:/pancasila|ppkn|pkn/i},{m:/indonesia/i},{m:/matematika/i},{m:/ipas|alam dan sosial|ilmu pengetahuan/i},
        {m:/jasmani|pjok|olahraga/i},{m:/seni|prakarya/i},{m:/inggris/i},
        {g:'Muatan Lokal',a:[/daerah|jawa|madura/i,/tahfid|tahfiz/i]}
      ];
      const pakai=new Set(),rows=[];let no=0;
      const cari=re=>{const i=grades.findIndex((g,ix)=>!pakai.has(ix)&&re.test(String(g.subject||'')));if(i>=0)pakai.add(i);return i>=0?grades[i]:null;};
      S.forEach(s=>{
        if(s.g){
          const anak=s.a.map(re=>cari(re)).filter(Boolean);if(!anak.length)return;
          no++;rows.push({tipe:'grup',no,nama:s.g});
          anak.forEach((g,i)=>rows.push({tipe:'anak',huruf:String.fromCharCode(65+i),g}));
        }else{const g=cari(s.m);if(!g)return;no++;rows.push({tipe:'tunggal',no,g});}
      });
      grades.forEach((g,i)=>{if(!pakai.has(i)){no++;rows.push({tipe:'tunggal',no,g});}});
      return rows;
    }
    function v4RaporTopikKey(kelas,semester,mapel){return (String(kelas||'')+'|'+String(semester||'')+'|'+String(mapel||'')).replace(/[.#$\[\]\/]/g,'_');}
    // v8.668: CAPAIAN PER SISWA. Bila topik sebuah mapel ditulis dipisah titik koma ("Wudhu ; Sholat ; Puasa"), topik ke-1/2/3
    // dikaitkan dengan NH1/NH2/NH3 siswa itu. Tiap topik dinilai dari NH-nya: >= batas "Baik" = penguasaan baik,
    // < batas "Cukup" = perlu bimbingan, di antaranya = cukup baik. Bila nilai akhir siswa predikat D, topik "baik" diturunkan ke "cukup baik"
    // supaya kalimat tidak bertentangan dengan nilai akhir. Tanpa titik koma / tanpa NH terisi: kalimat lama (satu kalimat per predikat).
    function v4CapaianPerTopik(g,pr,mentah){
      const bagi=String(mentah||'').split(';').map(x=>x.trim()).slice(0,3);
      const d=(g&&g.data)||{},na=typeof nilaiAngka==='function'?nilaiAngka:(v=>{const n=Number(v);return v===''||v==null||!isFinite(n)?null:n;});
      const nh=[d.h1,d.h2,d.h3].map(na),t=v4PredikatBatas();
      const baik=[],cukup=[],kurang=[];
      bagi.forEach((nama,i)=>{
        if(!nama||nh[i]===null||nh[i]===undefined)return;
        const n=nh[i];
        if(n>=t.b)(pr.k==='D'?cukup:baik).push(nama);else if(n>=t.c)cukup.push(nama);else kurang.push(nama);
      });
      if(!baik.length&&!cukup.length&&!kurang.length)return '';
      const out=[];
      if(baik.length)out.push('Menunjukkan penguasaan yang baik dalam '+v4GabungTopik(baik));
      if(cukup.length)out.push((out.length?'cukup baik dalam ':'Menunjukkan penguasaan yang cukup baik dalam ')+v4GabungTopik(cukup));
      if(kurang.length)out.push((out.length?'perlu bimbingan dalam ':'Perlu bimbingan dalam ')+v4GabungTopik(kurang));
      return out.join('; ')+'.';
    }
    function v4RaporCapaianKemenag(g,r,kelas,semester,peta){
      if(r.nilai===null)return '';
      const pr=v4Predikat(r.nilai);
      const mentah=String((peta&&peta[v4RaporTopikKey(kelas,semester,g.subject)])||'');
      if(mentah.indexOf(';')>=0){
        const khusus=v4CapaianPerTopik(g,pr,mentah);if(khusus)return khusus;
      }
      const kata=pr.k==='A'?'sangat baik':pr.k==='B'?'baik':pr.k==='C'?'cukup baik':'';
      const daftar=mentah.split(';').map(x=>x.trim()).filter(Boolean);
      const nama=daftar.length?v4GabungTopik(daftar):String(g.subject||'mata pelajaran ini');
      return kata?('Menunjukkan penguasaan yang '+kata+' dalam '+nama+'.'):('Perlu bimbingan dalam '+nama+'.');
    }
    // ===== v8.664: KOKURIKULER OTOMATIS per siswa (pembiasaan sholat berjamaah + tahfidz) =====
    // Aktif bila MADRASAH.kokurikulerOtomatis===true (checkbox di Pengaturan Format Raport). Ditambahkan DI BAWAH teks umum Admin.
    // Raport final memakai teks yang sudah dibekukan (ekstra.kokurikuler), jadi raport lama tidak berubah.
    function v4KokurikulerOtomatis(sholat,tahfidz){
      const n=v=>Number(v)||0,bagian=[];
      const s=sholat||{};
      const sh=(nama,h,t)=>{h=n(h);t=n(t);return t>0?nama+' (hadir '+h+' dari '+t+' pertemuan, '+Math.round(h/t*100)+'%)':'';};
      const sl=[sh('sholat Dhuha berjamaah',s.dluhaHadir,s.dluhaTotal),sh('sholat Dzuhur berjamaah',s.dzuhurHadir,s.dzuhurTotal)].filter(Boolean);
      if(sl.length)bagian.push('Ananda mengikuti pembiasaan '+sl.join(' dan ')+'.');
      const th=Array.isArray(tahfidz)?tahfidz.filter(x=>x):[];
      if(th.length){
        const seen=new Set(),sur=[];
        th.slice().sort((a,b)=>String(a.tanggal||'')<String(b.tanggal||'')?-1:1).forEach(x=>{const k=String(x.surah||'').trim();if(k&&!seen.has(k.toLowerCase())){seen.add(k.toLowerCase());sur.push(k);}});
        bagian.push('Pada kegiatan tahfidz tercatat '+th.length+' setoran/murojaah'+(sur.length?', antara lain surah '+v4GabungTopik(sur.slice(-4))+'.':'.'));
      }
      return bagian.join(' ');
    }
    function v4KokurikulerGabung(M,sholat,tahfidz){
      const umum=String((M&&M.kokurikuler)||'').trim();
      if(!M||M.kokurikulerOtomatis!==true)return umum;
      let oto='';try{oto=v4KokurikulerOtomatis(sholat,tahfidz);}catch(e){console.warn('[SI MAMBA] Kokurikuler otomatis gagal:',e);}
      return umum&&oto?umum+'\n'+oto:(umum||oto);
    }
    function v4RaporKenaikan(kelas,semester,M){
      if(semester!=='Genap'||!M||M.kenaikanOtomatis!==true)return '';
      const n=v4RaporKelasAngka(kelas);if(!n)return '';
      return n<6?'NAIK ke kelas '+v4RaporRomawi(n+1):'LULUS';
    }
    // Isi yang DIBEKUKAN ke snapshot saat finalisasi (supaya raport final tidak berubah bila pengaturan diubah kemudian).
    function v4RaporEkstraDari(st,grades,semester){
      const M=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      const capaian=[];
      (grades||[]).forEach(g=>{const r=g&&g.data?statusRapor(g.data):{nilai:null,final:false};
        if(r.nilai!==null&&r.final)capaian.push({subject:String(g.subject||''),teks:v4RaporCapaianKemenag(g,r,st.kelas,semester,M.capaianTopik)});});
      let koko=String(M.kokurikuler||'');
      try{koko=v4KokurikulerGabung(M,v4HitungSholatSiswa(st.key),(V4.tahfidz||[]).filter(t=>t.studentId===st.key&&v4DalamSemester(t)));}catch(e){}
      return {kokurikuler:koko,kenaikan:v4RaporKenaikan(st.kelas,semester,M),alamat:String(M.alamat||st.alamat||''),capaian};
    }
    function v4RaporHtmlKemenag(st,D){
      const M=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      const T=v=>v4Safe(v==null?'':v);
      const final=!!(D&&D.final);
      const X=D.ekstra||null;   // hanya ada pada raport final yang dibekukan (v8.421); selain itu pakai pengaturan live
      const beku=X&&X.capaian?(Array.isArray(X.capaian)?X.capaian:Object.values(X.capaian)):null;
      const koko=X?String(X.kokurikuler||''):v4KokurikulerGabung(M,D.sholat,D.tahfidz);
      const teksCapaian=(g,r)=>{const c=beku&&beku.find(x=>x&&x.subject===String(g.subject||''));return c?String(c.teks||''):v4RaporCapaianKemenag(g,r,st.kelas,D.semester,M.capaianTopik);};
      const rows=v4RaporSusunMapel(D.grades.slice(0,30));
      let jumlah=0,adaSem=false,adaNilai=false;
      const trNilai=rows.map(w=>{
        if(w.tipe==='grup')return '<tr><td class="c">'+w.no+'</td><td>'+T(w.nama)+'</td><td></td><td></td></tr>';
        const g=w.g,r=g.data?statusRapor(g.data):{nilai:null,final:false};
        if(r.nilai!==null){adaNilai=true;jumlah+=Number(r.nilai)||0;if(!r.final)adaSem=true;}
        const angka=r.nilai!==null?(r.final?T(r.nilai):raporSementaraHtml(r.nilai)):'-';
        const cap=r.nilai===null?'':(r.final?T(teksCapaian(g,r)):'<i style="color:#6b7280;">Nilai sementara</i>');
        if(w.tipe==='anak')return '<tr><td></td><td class="ind">'+w.huruf+'. '+T(g.subject)+'</td><td class="c">'+angka+'</td><td class="j">'+cap+'</td></tr>';
        return '<tr><td class="c">'+w.no+'</td><td>'+T(g.subject)+'</td><td class="c">'+angka+'</td><td class="j">'+cap+'</td></tr>';
      }).join('')||'<tr><td colspan="4" class="c">Belum ada nilai.</td></tr>';
      const trJumlah=adaNilai?'<tr><td colspan="2"><b>Jumlah</b></td><td class="c"><b>'+jumlah+'</b></td><td></td></tr>':'';
      // Ekstrakurikuler (ekskul + Pramuka) & Prestasi (dari catatan sikap jenis "prestasi")
      const ek=[];
      (D.ekskul||[]).forEach(x=>ek.push({n:x.nama,k:'Hadir '+x.hadir+'/'+x.total+' pertemuan'+(x.total?' ('+Math.round(x.hadir/x.total*100)+'%)':'')}));
      if(D.pramuka)ek.push({n:'Pramuka ('+D.pramuka.tingkatLabel+')',k:'SKU tercapai '+D.pramuka.done+'/'+D.pramuka.totalItems+' poin ('+D.pramuka.pct+'%)'});
      while(ek.length<2)ek.push({n:'',k:''});
      const trEk=ek.map((x,i)=>'<tr><td class="c b">'+(i+1)+'</td><td>'+T(x.n)+'</td><td></td><td>'+T(x.k)+'</td></tr>').join('');
      const pres=((D.sikap&&D.sikap.rincian)||[]).filter(d=>d&&d.jenis==='prestasi').slice(0,3).map(d=>({j:d.kategori,k:d.tanggal&&d.tanggal!=='-'?'Tanggal '+d.tanggal:''}));
      while(pres.length<3)pres.push({j:'',k:''});
      const trPres=pres.map((x,i)=>'<tr><td class="c b">'+(i+1)+'</td><td>'+T(x.j)+'</td><td>'+T(x.k)+'</td></tr>').join('');
      const k=D.kehadiran;
      const naik=X?String(X.kenaikan||''):v4RaporKenaikan(st.kelas,D.semester,M);
      // Tanda tangan (tanggal & TTD digital Kepala hanya setelah raport FINAL)
      let kota=String(M.kabupaten||'').replace(/^\s*(kabupaten|kab\.?\/?kota|kab\.?|kota)\s*/i,'').trim();if(/\.\.\./.test(kota))kota='';
      const tgl=v4TglPanjang((D.final&&D.final.waktu)||new Date());
      let wali='',nipW='';try{const g=(typeof allGuru!=='undefined'?allGuru:[]).find(x=>x&&x.waliKelasOf===st.kelas);if(g){wali=g.name||'';nipW=g.nip||'';}}catch(e){}
      const nipK=M.nip_kepala_sekolah&&String(M.nip_kepala_sekolah).replace(/[\s\-–]/g,'')?String(M.nip_kepala_sekolah):'';
      const ttdK=(final&&M.ttdKepalaBase64)?'<img src="'+T(M.ttdKepalaBase64)+'" alt="Tanda tangan" style="max-height:45px;display:block;margin:3px 0;">':'<div style="height:48px;"></div>';
      const alamat=X?String(X.alamat||''):(M.alamat||st.alamat||'');
      const kelasNis=T(st.name?String(st.name).toUpperCase():'')+' _ '+T(st.nisn||'');
      // QR verifikasi di pojok kiri bawah halaman 2, HANYA untuk raport FINAL. Kotak kosong ini diisi QR sungguhan
      // saat dicetak (v4IsiQrCetak -> TTD.htmlBlok, catatan di ttd_qr), bukan di pratinjau, supaya tiap render tidak membuat catatan baru.
      const qrMeta=final?{jenis:'Raport Peserta Didik',ket:['Raport '+(st.name||''),'Kelas '+(st.kelas||''),'TA '+(D.tahun||''),'Semester '+(D.semester||''),'Final '+tgl].concat(adaNilai?['Jumlah nilai '+jumlah]:[]).join(' | '),ref:(typeof raporKunciKey==='function'&&st.key)?raporKunciKey(st.key,D.tahun,D.semester):''}:null;
      const qrBox=n=>(n===2&&qrMeta)?'<span class="rp-qr" data-qr="'+encodeURIComponent(JSON.stringify(qrMeta))+'"></span>':'';
      const foot=n=>'<div class="rp-foot"><span class="rp-fl">'+qrBox(n)+'<span>'+T(st.kelas)+' _ '+kelasNis+'</span></span><span>Halaman '+n+'</span></div>';
      const css='<style>.rp-wrap{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:12px}'
        +'.rp-page{display:flex;flex-direction:column;break-after:page;page-break-after:always}.rp-page:last-child{break-after:auto;page-break-after:auto}'
        +'@media print{.rp-page{min-height:268mm}}@page{size:A4;margin:12mm}'
        +'.rp-id{width:100%;border-collapse:collapse;border-top:1px solid #111;border-bottom:1px solid #111;margin:8px 0 0}.rp-id td{padding:4px 6px;font-size:12px;border:0}'
        +'.rp-h{text-align:center;font-size:15px;font-weight:700;margin:22px 0 10px}.rp-s{font-size:13px;font-weight:700;margin:10px 0 3px}'
        +'.rp-t{width:100%;border-collapse:collapse}.rp-t th,.rp-t td{border:1px solid #111;padding:4px 6px;font-size:11px;background:#fff;vertical-align:middle}'
        +'.rp-t th{text-align:center;font-weight:700}.rp-t td.c{text-align:center}.rp-t td.b{font-weight:700}.rp-t td.ind{padding-left:10px}.rp-t td.j{text-align:justify;font-size:10px}'
        +'.rp-box{border:1px solid #111;padding:5px 7px;font-size:10.5px;min-height:34px;white-space:pre-wrap}.rp-m{color:#6b7280;font-style:italic}'
        +'.rp-foot{display:flex;justify-content:space-between;align-items:flex-end;font-size:11px;margin-top:auto;padding-top:18px}'
        +'.rp-fl{display:flex;align-items:flex-end;gap:3mm}'
        +'.rp-page{position:relative}.rp-wm{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);width:58%;max-width:130mm;opacity:.07;pointer-events:none;z-index:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
        +'@media screen{.rp-qr:empty{display:inline-block;width:17mm;height:17mm;border:1px dashed #9ca3af;border-radius:2px}}@media print{.rp-qr:empty{display:none}}'
        +'.rp-ttd{display:flex;justify-content:space-between;margin-top:22px;font-size:12px}.rp-ttd .ln{border-top:1px solid #111;width:180px;margin-top:2px}'
        +'.rp-kep{margin:6px 0 0 42%;font-size:12px}</style>';
      const p1=(typeof generateKopSuratHTML==='function'?generateKopSuratHTML():'')
        +'<table class="rp-id"><tr><td style="width:12%">NAMA</td><td style="width:38%">: '+T(st.name?String(st.name).toUpperCase():'')+'</td><td style="width:16%">Kelas</td><td>: '+T(st.kelas)+'</td></tr>'
        +'<tr><td>NIS/NISN</td><td>: '+T(st.nis||'')+' / '+T(st.nisn||'')+'</td><td>Fase</td><td>: '+T(v4RaporFase(st.kelas))+'</td></tr>'
        +'<tr><td>Madrasah</td><td>: '+T(M.nama||'')+'</td><td>Semester</td><td>: '+T(D.semester)+'</td></tr>'
        +'<tr><td>Alamat</td><td>: '+T(alamat)+'</td><td>Tahun Ajaran</td><td>: '+T(D.tahun)+'</td></tr></table>'
        +'<div class="rp-h">CAPAIAN HASIL BELAJAR</div>'
        +'<table class="rp-t"><thead><tr><th style="width:5%">&nbsp;</th><th style="width:27%">Mata Pelajaran</th><th style="width:11%">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>'+trNilai+trJumlah+'</tbody></table>'
        +(adaSem?'<p style="color:#6b7280;font-size:11px;font-style:italic;margin:4px 0 0;">Nilai berlabel sementara belum final. Angka menjadi final setelah minimal satu NH, MID, dan PAS terisi.</p>':'')
        +foot(1);
      const p2='<div class="rp-s" style="margin-top:0">Kokurikuler</div><div class="rp-box">'+T(koko)+'</div>'
        +'<div class="rp-s">Ekstrakurikuler</div><table class="rp-t"><thead><tr><th style="width:6%">No</th><th style="width:34%">Kegiatan Ekstrakurikuler</th><th style="width:16%">Nilai</th><th>Keterangan</th></tr></thead><tbody>'+trEk+'</tbody></table>'
        +'<div class="rp-s">Prestasi</div><table class="rp-t"><thead><tr><th style="width:6%">No</th><th style="width:44%">Jenis Prestasi</th><th>Keterangan</th></tr></thead><tbody>'+trPres+'</tbody></table>'
        +'<div class="rp-s">Ketidakhadiran</div><table class="rp-t"><tbody><tr><td class="b" style="width:50%">Sakit</td><td class="c" style="width:12%">'+k.S+'</td><td>Hari</td></tr><tr><td class="b">Izin</td><td class="c">'+k.I+'</td><td>Hari</td></tr><tr><td class="b">Alpa</td><td class="c">'+k.A+'</td><td>Hari</td></tr></tbody></table>'
        +'<div class="rp-s">Catatan Wali Kelas</div><div class="rp-box" style="min-height:44px;">'+(D.catatan===undefined?'<span class="rp-m">Memuat catatan...</span>':T(D.catatan))+'</div>'
        +'<div class="rp-s">Tanggapan Orang Tua/Wali</div><div class="rp-box" style="min-height:70px;"></div>'
        +(D.semester==='Genap'?'<div class="rp-box" style="min-height:0;margin-top:10px;">Keterangan Kenaikan Kelas: <b>'+T(naik)+'</b></div>':'')
        +(final?'':'<p class="rp-m" style="text-align:center;font-size:11px;margin:12px 0 0;">Raport belum final (draf) — belum ditandatangani.</p>')
        +'<div class="rp-ttd"><div style="padding-left:10px;"><div>Orang Tua/Wali</div><div style="height:58px;"></div><div class="ln"></div></div>'
        +'<div style="width:40%;"><div>'+(final?(kota?T(kota)+', ':'')+T(tgl):',')+'</div><div>Wali Kelas</div><div style="height:48px;"></div><b>'+T(wali)+'</b><div>NIP. '+T(nipW)+'</div></div></div>'
        +'<div class="rp-kep"><div>Mengetahui</div><div>Kepala Madrasah</div>'+ttdK+'<b>'+T(M.kepala_sekolah||'')+'</b><div>NIP. '+T(nipK)+'</div></div>'
        +foot(2);
      const wm='<img class="rp-wm" src="logo/logo-lembaga.png" alt="" onerror="this.style.visibility=\'hidden\'">';   // watermark logo; disembunyikan bila berkas logo tak ada (saat cetak diganti sumber logo kop, lihat v4IsiQrCetak)
      return css+'<div class="rp-wrap"><div class="rp-page">'+wm+p1+'</div><div class="rp-page">'+wm+p2+'</div></div>';
    }
    // ===== v8.421: PENGATURAN FORMAT RAPORT (Admin): alamat, kokurikuler, kenaikan otomatis, topik capaian per kelas =====
    // Disimpan di school_settings lewat tulisSettingsAdmin (jalur yang sama dengan Skala Predikat).
    // Kunci capaianTopik: "<kelas>|<semester>|<mapel>" dengan karakter terlarang Firebase (. # $ [ ] /) diganti "_".

    // ===== v8.663: ISI OTOMATIS TOPIK CAPAIAN dari Jurnal Mengajar + Materi Belajar =====
    // Hasilnya hanya DRAF di kotak teks (Admin tetap bisa mengedit sebelum Simpan). Baris yang sudah terisi tidak ditimpa.
    // Sumber: journal (status disetujui, kelas+mapel+semester sama, ambil dari kolom "activity") dan materi_belajar (kolom "judul").
    const V4_TOPIK_MAKS_ITEM=4, V4_TOPIK_MAKS_HURUF=200;
    function v4NormMapel(x){return typeof normMapel==='function'?normMapel(x):String(x||'').toLowerCase().replace(/\s+/g,' ').trim();}
    function v4TopikHurufKecil(t){return (t.length>1&&t[1]===t[1].toUpperCase()&&t[1]!==t[1].toLowerCase())?t:t.charAt(0).toLowerCase()+t.slice(1);}
    function v4TopikDariKegiatan(teks){
      let t=String(teks||'').replace(/\s+/g,' ').trim();
      t=t.replace(/\((?:[^)]*)\)/g,' ').replace(/\b(?:halaman|hal\.?|hlm\.?)\s*\d+(?:\s*[-–]\s*\d+)?/gi,' ').replace(/\bbuku (?:paket|siswa|teks)\b/gi,' ');
      const KERJA='menjelaskan|menerangkan|membahas|mempelajari|memahami|melatih|membimbing|mempraktikkan|mempraktekkan|mengerjakan|mengulas|mengenalkan|memperkenalkan|mengajarkan|menyampaikan|mendiskusikan|menyimak|mengamati|mengulang|melanjutkan|membuat|menyelesaikan|menulis|membaca|menghafal|menghafalkan|menghapal|melafalkan|mengidentifikasi|menganalisis|menerapkan|mengenal|belajar|siswa|peserta didik|murid';
      for(let i=0;i<3;i++)t=t.replace(new RegExp('^\\s*(?:'+KERJA+')\\s+','i'),'');
      t=t.replace(/^(?:materi|tentang|mengenai|cara|pengertian dan)\s+/i,'').replace(/^(?:materi|tentang|mengenai)\s+/i,'');
      t=t.replace(/\s*(?:[,;.]|\bdan\b|\blalu\b|\bkemudian\b|\bserta\b|\bsetelah itu\b|\bdilanjutkan\b)\s*(?:latihan|tanya jawab|evaluasi|mengerjakan|praktik|praktek|diskusi|kuis|tugas|me[a-z]+|di[a-z]+|ber[a-z]+)\b.*$/i,'');
      t=t.replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g,'').replace(/\s+/g,' ');
      if(t.length<3||/^(?:latihan|soal|evaluasi|ulangan|tugas|review|pengulangan)(?:\s+soal)?$/i.test(t))return '';
      if(t.length>70)t=t.slice(0,70).replace(/\s+\S*$/,'');
      return v4TopikHurufKecil(t);
    }
    function v4TopikDariJudulMateri(j){
      let t=String(j||'').replace(/\s+/g,' ').trim().replace(/^(?:bab|materi|tema|unit|pertemuan|pekan|minggu)\s*(?:ke-?)?\s*[\dIVXivx]+\s*[-–:.]?\s*/i,'').replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g,'');
      if(t.length<3)return '';
      if(t.length>70)t=t.slice(0,70).replace(/\s+\S*$/,'');
      return v4TopikHurufKecil(t);
    }
    function v4GabungTopik(arr){return arr.length<=1?(arr[0]||''):arr.slice(0,-1).join(', ')+' dan '+arr[arr.length-1];}
    // Kembalikan teks topik untuk satu kelas+mapel+semester, atau '' bila tidak ada bahan.
    // Daftar topik unik berurutan tanggal (jurnal disetujui + judul materi) untuk satu kelas+mapel+semester. Dipakai juga oleh nilai-harian.js.
    function v4DaftarTopikSemester(kelas,semester,mapel){
      const nm=v4NormMapel(mapel),butir=[];
      (typeof allJournals!=='undefined'&&allJournals||[]).forEach(j=>{
        if(!j||j.kelas!==kelas||v4NormMapel(j.subject)!==nm)return;
        if(j.status&&j.status!=='approved')return;
        if(v4SemesterDariTanggal(j.tanggal)!==semester)return;
        const t=v4TopikDariKegiatan(j.activity);if(t)butir.push({tgl:String(j.tanggal||''),t});
      });
      (typeof allMateri!=='undefined'&&allMateri||[]).forEach(m=>{
        if(!m||m.kelas!==kelas||v4NormMapel(m.mapel)!==nm)return;
        if(v4SemesterDariTanggal(m.tanggal)!==semester)return;
        const t=v4TopikDariJudulMateri(m.judul);if(t)butir.push({tgl:String(m.tanggal||''),t});
      });
      butir.sort((a,b)=>a.tgl<b.tgl?-1:a.tgl>b.tgl?1:0);
      const seen=new Set(),uniq=[];
      butir.forEach(b=>{const k=b.t.toLowerCase();if(!seen.has(k)){seen.add(k);uniq.push(b.t);}});
      return uniq;
    }
    function v4TopikOtomatis(kelas,semester,mapel){
      const uniq=v4DaftarTopikSemester(kelas,semester,mapel);
      if(!uniq.length)return '';
      let pilih=uniq;
      if(uniq.length>V4_TOPIK_MAKS_ITEM){ // ambil merata sepanjang semester, bukan hanya yang awal
        pilih=[];for(let i=0;i<V4_TOPIK_MAKS_ITEM;i++)pilih.push(uniq[Math.round(i*(uniq.length-1)/(V4_TOPIK_MAKS_ITEM-1))]);
      }
      let hasil=v4GabungTopik(pilih);
      while(hasil.length>V4_TOPIK_MAKS_HURUF&&pilih.length>1){pilih=pilih.slice(0,-1);hasil=v4GabungTopik(pilih);}
      return hasil.length>V4_TOPIK_MAKS_HURUF?hasil.slice(0,V4_TOPIK_MAKS_HURUF).replace(/\s+\S*$/,''):hasil;
    }
    // v8.688: SUMBER TOPIK OTOMATIS (tombol "Isi otomatis"): (1) ATP guru pengampu (perangkat_tp_v4), (2) Bank TP (js/data-tp-mi.js, data-tp-umum.js),
    // (3) Jurnal/Materi sebagai cadangan terakhir. Hasil dibagi per NH: "topik NH1 ; topik NH2 ; topik NH3" (maks 3 bagian, tiap bagian maks dua topik).
    // Huruf awal dikecilkan hanya bila frasa tidak memuat nama diri (kata berhuruf besar di tengah), mis. "Alif Lam Qamariyah" tetap.
    function v4TopikKecil(t){t=String(t||'');return (/^[A-Z0-9]{2,}(\s|$)/.test(t)||/\s[A-Z]/.test(t))?t:t.charAt(0).toLowerCase()+t.slice(1);}
    function v4TopikDariTp(x){
      if(!x)return '';
      let t=String(x.m||'').trim();
      if(!t)t=String(x.t||'').trim().replace(/^murid\s+(mampu|dapat)\s+/i,'');
      return t.replace(/\s+/g,' ').replace(/[;]+/g,',').replace(/[.\s]+$/,'').slice(0,70);
    }
    function v4BagiTopikNH(daftar){
      const seen=new Set(),d=[];
      (daftar||[]).forEach(x=>{const t=String(x||'').replace(/\s+/g,' ').replace(/[;]+/g,',').replace(/[.\s]+$/,'').trim(),k=t.toLowerCase();if(t&&!seen.has(k)){seen.add(k);d.push(t);}});
      if(!d.length)return '';
      const n=d.length,bagian=[];
      if(n<=3)d.forEach(x=>bagian.push([x]));
      else for(let k=0;k<3;k++)bagian.push(d.slice(Math.round(k*n/3),Math.round((k+1)*n/3)));
      const MAKS=64,GANTUNG=/\s+(dan|serta|sampai|dengan|tentang|yang|untuk|di|pada|ke|dari|atau|soal|dalam)$/i;
      const rapi=t=>{
        if(t.length>MAKS)t=t.slice(0,MAKS).replace(/\s+\S*$/,'');
        let u;do{u=t;t=t.replace(/[\s,:(\-]+$/,'').replace(GANTUNG,'');}while(t!==u);
        // buang tanda kurung yang terpotong
        if((t.match(/\(/g)||[]).length>(t.match(/\)/g)||[]).length)t=t.replace(/\s*\([^)]*$/,'');
        return t;
      };
      // Dua topik digabung dengan "serta" (bukan "dan", karena topiknya sendiri sering memuat "dan"); bila kepanjangan, pakai topik pertama saja.
      const gabung=a=>{
        if(a.length<2)return rapi(a[0]||'');
        const dua=a[0]+' serta '+v4TopikKecil(a[a.length-1]);
        return dua.length<=MAKS?dua:rapi(a[0]);
      };
      return bagian.map(gabung).filter(Boolean).join(' ; ').slice(0,V4_TOPIK_MAKS_HURUF);
    }
    // Topik semester ini dari ATP guru pengampu kelas+mapel (dicari lewat Jadwal). Hasil: array topik berurutan, atau null.
    function v4AtpTopik(kelas,semester,mapel,tahun){
      const R=window.rpeUtil;
      if(!R||typeof R.slug!=='function'||typeof db==='undefined'||!db)return Promise.resolve(null);
      const nm=v4NormMapel(mapel),ids=new Set();
      (typeof allJadwal!=='undefined'&&allJadwal||[]).forEach(j=>{
        if(!j||j.kelas!==kelas||!j.guruKey||v4NormMapel(j.mapel)!==nm)return;
        [j.mapel,mapel].forEach(mp=>ids.add([R.slug(tahun),R.slug(j.guruKey),R.slug(mp),R.slug(kelas)].join('_')));
      });
      if(!ids.size)return Promise.resolve(null);
      const semKode=/genap/i.test(String(semester))?'genap':'ganjil';
      return Promise.all([...ids].map(id=>db.ref('perangkat_tp_v4/'+id).once('value').then(sn=>sn.val(),()=>null))).then(arr=>{
        for(let i=0;i<arr.length;i++){
          const v=arr[i];if(!v||!v.items)continue;
          const items=Array.isArray(v.items)?v.items:Object.keys(v.items).map(k=>v.items[k]);
          const d=items.filter(x=>x&&x.t&&(x.sem==='genap'?'genap':'ganjil')===semKode).map(v4TopikDariTp).filter(Boolean);
          if(d.length)return d;
        }
        return null;
      });
    }
    // Bank TP: dibagi dua semester seperti bawaan Perangkat Pembelajaran (separuh pertama = Ganjil). Hasil: array topik atau null.
    function v4BankTopik(kelas,semester,mapel){
      const U=window.atpUtil,B=window.BANK_TP_MI;
      if(!U||!B||!B.mapel||typeof U.fase!=='function'||typeof U.kunciMapel!=='function')return null;
      const f=U.fase(kelas),k=U.kunciMapel(mapel);if(!f||!k)return null;
      const bank=(B.mapel[k]&&B.mapel[k].tp&&B.mapel[k].tp[f])||[];if(!bank.length)return null;
      const sisa=Math.ceil(bank.length/2),genap=/genap/i.test(String(semester));
      const d=(genap?bank.slice(sisa):bank.slice(0,sisa)).map(x=>v4TopikDariTp({m:x[2],t:x[1]})).filter(Boolean);
      return d.length?d:null;
    }
    function v4BukaPengaturanFormatRapor(){
      if(!v4AdminGate())return toast('Hanya Admin!',true);
      if(document.getElementById('v4FormatRaporModal'))return;
      const M=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      const semester=currentSemesterAktif,tahun=currentTahunAjaran;
      const kelasList=[...new Set((allSiswa||[]).map(x=>x.kelas).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'id'));
      const peta=Object.assign({},M.capaianTopik||{});
      // v8.684: daftar mapel = mapel yang sudah ada nilainya + mapel dari Jurnal/Materi semester ini + yang topiknya sudah tersimpan,
      // supaya topik bisa diisi SEBELUM nilai masuk. Nama dari Jurnal/Materi disamakan dengan daftar mapel di halaman Nilai.
      const resmi=new Map();
      try{
        const d=document.createElement('select');d.innerHTML=typeof daftarMapelNilaiAsli==='function'?daftarMapelNilaiAsli():'';
        d.querySelectorAll('option').forEach(o=>{const v=String(o.value||'').trim();if(v)resmi.set(v4NormMapel(v),v);});
      }catch(e){}
      const mapelKelas=kelas=>{
        const keys=new Set((allSiswa||[]).filter(x=>x.kelas===kelas).map(x=>x.key));
        const daftar=[...new Set((allGrades||[]).filter(g=>keys.has(g.siswaKey)&&(!g.semester||g.semester===semester)).map(g=>String(g.subject||'').trim()).filter(Boolean))];
        const sudah=new Set(daftar.map(v4NormMapel));
        const tambah=nama=>{const nm=v4NormMapel(nama),baku=resmi.get(nm);if(baku&&!sudah.has(nm)){sudah.add(nm);daftar.push(baku);}};
        (typeof allJournals!=='undefined'&&allJournals||[]).forEach(j=>{if(j&&j.kelas===kelas&&(!j.status||j.status==='approved')&&v4SemesterDariTanggal(j.tanggal)===semester)tambah(j.subject);});
        (typeof allMateri!=='undefined'&&allMateri||[]).forEach(m=>{if(m&&m.kelas===kelas&&v4SemesterDariTanggal(m.tanggal)===semester)tambah(m.mapel);});
        resmi.forEach(baku=>{if(peta[v4RaporTopikKey(kelas,semester,baku)])tambah(baku);});
        return daftar;
      };
      const ov=document.createElement('div');ov.id='v4FormatRaporModal';
      ov.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px;';
      ov.innerHTML='<div style="background:#fff;border-radius:12px;max-width:680px;width:100%;padding:16px;margin:auto;">'
        +'<h3 style="margin:0 0 10px;">⚙️ Pengaturan Format Raport</h3>'
        +'<label class="label">Alamat madrasah (tampil di identitas raport)</label><input id="frAlamat" class="field" maxlength="200">'
        +'<label class="label" style="margin-top:8px;">Kokurikuler (satu teks untuk semua siswa)</label><textarea id="frKoko" class="field" rows="4" maxlength="600"></textarea>'
        +'<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;font-size:13px;"><input type="checkbox" id="frKokoOto" style="margin-top:3px;"><span>Tambahkan otomatis ke Kokurikuler: ringkasan pembiasaan sholat Dhuha/Dzuhur berjamaah dan setoran tahfidz tiap siswa semester ini (di bawah teks di atas).</span></label>'
        +'<label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px;font-size:13px;"><input type="checkbox" id="frNaik" style="margin-top:3px;"><span>Isi otomatis "Keterangan Kenaikan Kelas" pada semester Genap (NAIK ke kelas berikutnya / LULUS untuk kelas 6). Hilangkan centang bila kenaikan diisi tangan.</span></label>'
        +'<label class="label" style="margin-top:10px;">Topik capaian kompetensi · '+v4Safe(tahun)+' · '+v4Safe(semester)+'</label>'
        +'<select id="frKelas" class="field"></select>'
        +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"><button class="btn btn-soft" id="frOto" type="button">✨ Isi otomatis kelas ini</button><button class="btn btn-soft" id="frOtoSemua" type="button">✨ Isi otomatis semua kelas</button></div>'
        +'<p class="v4-muted" style="margin-top:4px;">Otomatis mengambil dari ATP guru, lalu Bank TP (bila ATP belum disusun), lalu Jurnal Mengajar &amp; Materi Belajar. Hasilnya dibagi per NH dengan titik koma. Bawaannya hanya baris yang masih kosong yang diisi; periksa dulu lalu tekan Simpan.</p>'
        +'<label style="display:flex;gap:6px;align-items:flex-start;margin-top:6px;font-size:12px;"><input type="checkbox" id="frOtoTimpa" style="margin-top:2px;"><span>Timpa juga topik yang sudah terisi (berguna di tahun ajaran baru: topik tahun lalu tersimpan dengan kunci yang sama). Topik tetap tidak berubah bila tidak ada bahan baru.</span></label>'
        +'<div id="frOtoLapor" style="display:none;margin-top:6px;padding:8px 10px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;font-size:12px;"></div>'
        +'<textarea id="frTopik" class="field" rows="10" style="margin-top:6px;font-family:monospace;font-size:12px;"></textarea>'
        +'<p class="v4-muted" style="margin-top:6px;">Satu mapel per baris: <b>Nama Mapel = topik</b>. Nama mapel jangan diubah. Hasil di raport: "Menunjukkan penguasaan yang baik dalam <i>topik</i>." Baris tanpa topik memakai nama mapel.<br><b>Capaian berbeda tiap siswa:</b> tulis topik dipisah titik koma urut sesuai NH, mis. <code>Fikih = Wudhu ; Sholat ; Puasa</code> (topik 1 = NH1, topik 2 = NH2, topik 3 = NH3). Topik yang NH-nya tinggi disebut "dikuasai", yang rendah "perlu bimbingan".</p>'
        +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;"><button class="btn btn-soft" id="frBatal" type="button">Batal</button><button class="btn btn-success" id="frSimpan" type="button">💾 Simpan</button></div></div>';
      document.body.appendChild(ov);
      const $=id=>document.getElementById(id);
      $('frAlamat').value=M.alamat||'';$('frKoko').value=M.kokurikuler||'';$('frNaik').checked=M.kenaikanOtomatis===true;$('frKokoOto').checked=M.kokurikulerOtomatis===true;
      const sel=$('frKelas');
      kelasList.forEach(k=>{const o=document.createElement('option');o.value=k;o.textContent=k;sel.appendChild(o);});
      let kelasAktif=sel.value||'';
      const muat=kelas=>{
        $('frTopik').value=mapelKelas(kelas).map(m=>m+' = '+(peta[v4RaporTopikKey(kelas,semester,m)]||'')).join('\n');
      };
      // Terapkan isi textarea ke peta untuk kelas tertentu; kembalikan daftar nama baris yang tidak cocok dengan mapel kelas itu.
      const terapkan=kelas=>{
        const ada=new Set(mapelKelas(kelas)),tak=[],isi={};
        String($('frTopik').value||'').split('\n').forEach(b=>{
          const i=b.indexOf('=');if(i<0)return;
          const nama=b.slice(0,i).trim(),topik=b.slice(i+1).trim().slice(0,200);
          if(!nama)return;
          if(!ada.has(nama)){if(topik)tak.push(nama);return;}
          isi[nama]=topik;
        });
        ada.forEach(m=>{const k=v4RaporTopikKey(kelas,semester,m);if(isi[m])peta[k]=isi[m];else delete peta[k];});
        return tak;
      };
      if(kelasAktif)muat(kelasAktif);
      // Isi otomatis: hanya mengisi topik yang kosong; tidak pernah menimpa isian Admin.
      // Mengembalikan jumlah terisi, daftar mapel yang tetap kosong (tidak ada bahan), dan nama mapel di jurnal/materi
      // yang TIDAK cocok dengan satu pun mapel di nilai kelas itu (biasanya penyebab: nama mapel berbeda penulisan).
      const atpCache=new Map();   // 'kelas|mapel' -> array topik ATP | null
      const siapkanAtp=kls=>{
        const jobs=[];
        kls.forEach(kelas=>mapelKelas(kelas).forEach(m=>{
          const key=kelas+'|'+v4NormMapel(m);if(atpCache.has(key))return;
          jobs.push(v4AtpTopik(kelas,semester,m,tahun).then(d=>{atpCache.set(key,d);},()=>{atpCache.set(key,null);}));
        }));
        return Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,10000))]);
      };
      // Urutan sumber: ATP guru -> Bank TP -> Jurnal/Materi. Mengembalikan {t:teks, s:nama sumber}
      const sumberTopik=(kelas,m)=>{
        let t=v4BagiTopikNH(atpCache.get(kelas+'|'+v4NormMapel(m)));if(t)return {t,s:'ATP guru'};
        t=v4BagiTopikNH(v4BankTopik(kelas,semester,m));if(t)return {t,s:'Bank TP'};
        t=v4TopikOtomatis(kelas,semester,m);if(t)return {t,s:'Jurnal/Materi'};
        return {t:'',s:''};
      };
      const otomatisKelas=(kelas)=>{
        let n=0;const sumber={};const timpa=!!$('frOtoTimpa').checked;const tanpa=[],mapelKls=mapelKelas(kelas),kenal=new Set(mapelKls.map(v4NormMapel));
        mapelKls.forEach(m=>{const k=v4RaporTopikKey(kelas,semester,m);if(peta[k]&&!timpa)return;const sb=sumberTopik(kelas,m),t=sb.t;if(t){if(peta[k]!==t){peta[k]=t;n++;sumber[sb.s]=(sumber[sb.s]||0)+1;}}else if(!peta[k])tanpa.push(m);});
        const asing=new Map();
        const catat=(nama,tgl)=>{const nm=v4NormMapel(nama);if(nm&&!kenal.has(nm)&&v4SemesterDariTanggal(tgl)===semester&&!asing.has(nm))asing.set(nm,String(nama).trim());};
        (typeof allJournals!=='undefined'&&allJournals||[]).forEach(j=>{if(j&&j.kelas===kelas&&(!j.status||j.status==='approved'))catat(j.subject,j.tanggal);});
        (typeof allMateri!=='undefined'&&allMateri||[]).forEach(m=>{if(m&&m.kelas===kelas)catat(m.mapel,m.tanggal);});
        return {n,tanpa,asing:[...asing.values()],sumber};
      };
      const laporkan=(hasil)=>{
        const box=$('frOtoLapor');let h='';
        hasil.forEach(x=>{
          if(!x.r.tanpa.length&&!x.r.asing.length)return;
          h+='<div style="margin-bottom:6px;"><b>'+v4Safe(x.kelas)+'</b>'
            +(x.r.tanpa.length?'<br>Belum ada bahan topik: '+x.r.tanpa.map(v4Safe).join(', '):'')
            +(x.r.asing.length?'<br>Ada di jurnal/materi tetapi namanya tidak ada di daftar mapel Nilai: '+x.r.asing.map(v4Safe).join(', '):'')+'</div>';
        });
        if(!h){box.style.display='none';box.innerHTML='';return;}
        box.innerHTML='<b>⚠️ Perlu dicek</b><div style="margin-top:4px;">'+h+'</div><div class="v4-muted" style="margin-top:2px;">Kalau namanya hanya beda penulisan, samakan nama mapel di jurnal/nilai, atau isi topiknya manual.</div>';
        box.style.display='block';
      };
      const ringkasSumber=sb=>Object.keys(sb).map(k=>k+' '+sb[k]).join(', ');
      $('frOto').onclick=()=>{
        if(!kelasAktif)return toast('Pilih kelas dulu.',true);
        toast('⏳ Mengambil ATP dan Bank TP...',false,3000);
        terapkan(kelasAktif);
        siapkanAtp([kelasAktif]).then(()=>{
          const r=otomatisKelas(kelasAktif);muat(kelasAktif);laporkan([{kelas:kelasAktif,r}]);
          toast(r.n?'✨ '+r.n+' topik terisi ('+ringkasSumber(r.sumber)+'). Periksa lalu tekan Simpan.':'Tidak ada bahan baru dari ATP, Bank TP, atau Jurnal/Materi (atau semua baris sudah terisi).',!r.n,6000);
        });
      };
      $('frOtoSemua').onclick=()=>{
        if(kelasAktif)terapkan(kelasAktif);
        toast('⏳ Mengambil ATP dan Bank TP semua kelas...',false,4000);
        siapkanAtp(kelasList).then(()=>{
          let n=0;const hasil=[],tot={};kelasList.forEach(k=>{const r=otomatisKelas(k);n+=r.n;hasil.push({kelas:k,r});Object.keys(r.sumber).forEach(x=>{tot[x]=(tot[x]||0)+r.sumber[x];});});
          if(kelasAktif)muat(kelasAktif);laporkan(hasil);
          toast(n?'✨ '+n+' topik terisi di '+kelasList.length+' kelas ('+ringkasSumber(tot)+'). Periksa per kelas lalu tekan Simpan.':'Tidak ada bahan baru dari ATP, Bank TP, atau Jurnal/Materi (atau semua baris sudah terisi).',!n,7000);
        });
      };
      sel.onchange=()=>{terapkan(kelasAktif);kelasAktif=sel.value;muat(kelasAktif);};
      const tutup=()=>{if(ov.parentNode)ov.parentNode.removeChild(ov);};
      $('frBatal').onclick=tutup;
      $('frSimpan').onclick=()=>{
        const tak=kelasAktif?terapkan(kelasAktif):[];
        const data={alamat:$('frAlamat').value.trim().slice(0,200),kokurikuler:$('frKoko').value.trim().slice(0,600),kenaikanOtomatis:!!$('frNaik').checked,kokurikulerOtomatis:!!$('frKokoOto').checked,capaianTopik:peta};
        tulisSettingsAdmin('school_settings',data,err=>{
          if(err)return toast('Gagal: '+err.message,true);
          MADRASAH.alamat=data.alamat;MADRASAH.kokurikuler=data.kokurikuler;MADRASAH.kenaikanOtomatis=data.kenaikanOtomatis;MADRASAH.kokurikulerOtomatis=data.kokurikulerOtomatis;MADRASAH.capaianTopik=peta;
          try{addLog('simpan_format_raport',tahun+' '+semester);}catch(e){}
          toast(tak.length?'✅ Disimpan. '+tak.length+' baris tidak cocok dengan nama mapel dan dilewati: '+tak.slice(0,3).join(', ')+(tak.length>3?', ...':''):'✅ Pengaturan format raport disimpan',false,tak.length?7000:undefined);
          tutup();v4RenderReportPreview();
        });
      };
    }
    function v4RaporHtml(st,D){
      const M=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      D=v4RaporNormalisasi(D);
      if(M.formatRapor==='lama')return v4RaporHtmlLama(st,D);
      try{return v4RaporHtmlKemenag(st,D);}
      catch(e){console.warn('[SI MAMBA] Format raport Kemenag gagal, memakai format lama:',e);return v4RaporHtmlLama(st,D);}
    }
    function v4RaporHtmlLama(st,D){
      // Angka dari snapshot/DB dipaksa jadi Number sebelum disisipkan ke HTML (cegah markup dari data tak tepercaya).
      const nn=v=>Number(v)||0,_k=D.kehadiran||{},_s=D.sholat||{},_p=D.pramuka;
      D=Object.assign({},D,{
        kehadiran:{H:nn(_k.H),S:nn(_k.S),I:nn(_k.I),A:nn(_k.A),total:nn(_k.total)},
        sholat:{dluhaHadir:nn(_s.dluhaHadir),dluhaTotal:nn(_s.dluhaTotal),dzuhurHadir:nn(_s.dzuhurHadir),dzuhurTotal:nn(_s.dzuhurTotal)},
        pramuka:_p?Object.assign({},_p,{done:nn(_p.done),totalItems:nn(_p.totalItems),pct:nn(_p.pct)}):null,
        ekskul:(D.ekskul||[]).map(x=>({nama:x&&x.nama,hadir:nn(x&&x.hadir),total:nn(x&&x.total)}))
      });
      const adaSem=D.grades.slice(0,30).some(g=>g.data&&statusRapor(g.data).nilai!==null&&!statusRapor(g.data).final);
      const capaian=[];
      const nilaiRows=D.grades.slice(0,30).map(g=>{
        const r=g.data?statusRapor(g.data):{nilai:null};
        let angka='-',pred='-';
        if(r.nilai!==null){angka=r.final?v4Safe(r.nilai):raporSementaraHtml(r.nilai);
          const pr0=v4Predikat(r.nilai);
          // v8.412: predikat tampil juga untuk nilai sementara, berlabel abu-abu "sementara" (deskripsi capaian tetap hanya untuk nilai final)
          pred=r.final?('<b>'+pr0.k+'</b> · '+pr0.label):('<span style="color:#6b7280;font-style:italic;"><b>'+pr0.k+'</b> · '+pr0.label+' <small>sementara</small></span>');
          if(r.final){const pr=pr0;capaian.push('<p style="margin:4px 0;font-size:13px;"><b>'+v4Safe(g.subject||'-')+'</b>: '+v4Safe(v4DeskripsiCapaian(g.subject,pr))+'</p>');}}
        return '<tr><td>'+v4Safe(g.subject||'-')+'</td><td>'+angka+'</td><td>'+pred+'</td></tr>';
      }).join('')||'<tr><td colspan="3">Belum ada nilai.</td></tr>';
      const tPred=v4PredikatBatas();
      const ketPredikat='<p class="v4-muted" style="font-size:11px;margin:4px 0 0;">Predikat: A Sangat Baik (≥ '+tPred.sb+'), B Baik ('+tPred.b+'–'+(tPred.sb-1)+'), C Cukup ('+tPred.c+'–'+(tPred.b-1)+'), D Perlu Bimbingan (&lt; '+tPred.c+').</p>';
      const capaianHtml=capaian.length?'<h4 style="margin:12px 0 6px;">Deskripsi Capaian</h4>'+capaian.join(''):'';
      const ekskulHtml=D.ekskul.length?D.ekskul.map(x=>'<p class="v4-muted">'+v4Safe(x.nama)+': '+x.hadir+'/'+x.total+' hadir'+(x.total?' ('+Math.round(x.hadir/x.total*100)+'%)':'')+'</p>').join(''):'<p class="v4-muted">Belum ada catatan kehadiran ekskul.</p>';
      let tahfidzHtml;try{tahfidzHtml=typeof thfRaporHtml==='function'?thfRaporHtml(st,D.tahfidz):v4TahfidzRaporFallback(D.tahfidz);}catch(e){console.warn('[SI MAMBA] thfRaporHtml gagal:',e);tahfidzHtml=v4TahfidzRaporFallback(D.tahfidz);}
      const s=D.sholat,p=D.pramuka;
      const pct=(h,t)=>t?' ('+Math.round(h/t*100)+'%)':'';
      const pramukaHtml=p?'<h4 style="margin:12px 0 6px;">🏕️ Pramuka ('+v4Safe(p.tingkatLabel)+')</h4><p class="v4-muted">SKU tercapai: '+p.done+'/'+p.totalItems+' poin ('+p.pct+'%)</p>':'';
      const finalHtml=D.final?'<p style="font-size:12px;color:#6b7280;margin:2px 0 0;text-align:center;">🔒 Raport final'+(D.final.oleh?' · difinalisasi oleh '+v4Safe(D.final.oleh):'')+(D.final.waktu?' · '+v4Safe(new Date(D.final.waktu).toLocaleDateString('id-ID')):'')+'</p>':'';
      return (typeof generateKopSuratHTML==='function'?generateKopSuratHTML():'')
        +'<div class="header">RAPORT PESERTA DIDIK</div><div class="sub-header">'+v4Safe(st.name)+' · '+v4Safe(st.kelas)+'</div>'
        +'<div class="sub-header" style="font-size:13px;">Tahun Ajaran '+v4Safe(D.tahun)+' · Semester '+v4Safe(D.semester)+'</div>'+finalHtml+v4RaporIdentitasHtml(st)
        +'<h4 style="margin:10px 0 6px;">Nilai</h4><div class="v4-table-wrap"><table><thead><tr><th>Mapel</th><th>Nilai</th><th>Predikat</th></tr></thead><tbody>'+nilaiRows+'</tbody></table></div>'+ketPredikat+capaianHtml
        +(adaSem?'<p style="color:#6b7280;font-size:12px;font-style:italic;margin:4px 0 0;">Nilai berlabel sementara belum final. Angka menjadi final setelah minimal satu NH, MID, dan PAS terisi.</p>':'')
        +'<h4 style="margin:12px 0 6px;">Kehadiran</h4>'+v4KehadiranRaporHtml(D.kehadiran)
        +'<h4 style="margin:12px 0 6px;">Tahfidz</h4>'+tahfidzHtml
        +'<h4 style="margin:12px 0 6px;">☀️🕌 Sholat Dhuha &amp; Dzuhur</h4><p class="v4-muted">Dhuha: '+s.dluhaHadir+'/'+s.dluhaTotal+' hadir'+pct(s.dluhaHadir,s.dluhaTotal)+' · Dzuhur: '+s.dzuhurHadir+'/'+s.dzuhurTotal+' hadir'+pct(s.dzuhurHadir,s.dzuhurTotal)+'</p>'
        +pramukaHtml
        +'<h4 style="margin:12px 0 6px;">🎯 Ekstrakurikuler Lain</h4>'+ekskulHtml
        +v4RaporSikapHtmlDari(D.sikap)+v4RaporCatatanHtml(D.catatan)
        +v4RaporTtdHtml(st,D);
    }
    function v4RenderLive(st,el,peringatan){
      try{v4PastikanCatatan(st);}catch(e){}
      if(!v4KalenderSiap()){el.innerHTML='<p class="v4-muted">⏳ Memuat kalender akademik...</p>';v4PastikanKalender(()=>v4RenderReportPreview());return;}
      if(!v4ActSiap(v4ActBulanTahunAjaran())){el.innerHTML='<p class="v4-muted">⏳ Memuat absensi sholat satu tahun ajaran...</p>';v4ActPastikan(v4ActBulanTahunAjaran()).then(()=>v4RenderReportPreview());return;}
      el.innerHTML=(peringatan?'<p class="no-print" style="color:#b45309;font-size:12px;margin:0 0 8px;">'+v4Safe(peringatan)+'</p>':'')+v4RaporHtml(st,v4RaporDataLive(st));
    }
    function v4RenderReportPreview(){
      const c=document.getElementById('v4ReportClass'),s=document.getElementById('v4ReportStudent'),el=document.getElementById('v4ReportPreview');
      if(!c||!s||!el)return;
      // v8.414: TTD Kepala dimuat lazy dari school_assets/ttdKepala (ensureTtdKepala di app.js). Muat dulu, lalu gambar ulang raport sekali bila ternyata ada.
      try{if(!MADRASAH.ttdKepalaBase64&&typeof ensureTtdKepala==='function'&&!window._ttdRaporDicoba){window._ttdRaporDicoba=true;ensureTtdKepala().then(v=>{if(v)v4RenderReportPreview();});}}catch(e){}
      try{v4TambahTombolAdminKunci();}catch(e){}try{v4TambahTombolCatatan();}catch(e){}try{v4TambahTombolPortal();}catch(e){}try{v4TambahPilihPeriode();}catch(e){}
      const st=(allSiswa||[]).find(x=>x.key===s.value);
      if(!st){el.innerHTML='<p class="v4-muted">Pilih siswa.</p>';return;}
      const per=v4RaporPeriode(),kunci=raporKunciKey(st.key,per.tahun,per.semester);
      const seq=(window._raporRenderSeq=(window._raporRenderSeq||0)+1),masihBerlaku=()=>seq===window._raporRenderSeq;
      if(!v4InfoKunciCache(kunci))el.innerHTML='<p class="v4-muted">⏳ Memuat raport...</p>';
      const periodeTeks='Tahun Ajaran '+per.tahun+' · Semester '+per.semester;
      v4InfoKunciRapor(kunci).then(lock=>{
        if(!masihBerlaku())return;
        if(lock&&lock.status==='LOCKED'&&lock.snapshotKey){
          return v4MuatSnapshotRapor(lock.snapshotKey).then(snap=>{if(masihBerlaku())el.innerHTML=v4RaporHtml(st,v4RaporDataSnap(st,snap));},err=>{
            console.warn('[SI MAMBA] Snapshot raport gagal dimuat:',err);if(!masihBerlaku())return;
            if(per.aktif)v4RenderLive(st,el,'⚠️ Arsip raport final gagal dimuat; yang tampil data terbaru, bukan arsip. Muat ulang untuk mencoba lagi.');
            else el.innerHTML='<p class="v4-muted">⚠️ Arsip raport '+v4Safe(periodeTeks)+' gagal dimuat. Periksa koneksi lalu pilih periode lagi.</p>';
          });
        }
        if(!per.aktif){el.innerHTML='<p class="v4-muted">Raport '+v4Safe(periodeTeks)+' belum difinalisasi, jadi belum ada arsip yang bisa ditampilkan. Pilih periode aktif untuk melihat data terbaru.</p>';return;}
        v4RenderLive(st,el,'');
      },err=>{
        console.warn('[SI MAMBA] Status kunci raport tidak terbaca:',err);if(!masihBerlaku())return;
        if(per.aktif)v4RenderLive(st,el,'⚠️ Status kunci raport tidak terbaca; yang tampil data terbaru.');
        else el.innerHTML='<p class="v4-muted">⚠️ Status raport '+v4Safe(periodeTeks)+' gagal dimuat. Periksa koneksi lalu pilih periode lagi.</p>';
      });
    }
    function v4FinalizeReport(){const s=document.getElementById('v4ReportStudent');const st=(allSiswa||[]).find(x=>x.key===s?.value);if(!st)return toast('Pilih siswa!',true);if(!v4RaporPeriode().aktif)return toast('Finalisasi hanya untuk periode aktif. Pilih periode yang bertanda (aktif).',true,5000);if(!v4KalenderSiap()){toast('Memuat kalender akademik, mohon tunggu...',false,3000);v4PastikanKalender(()=>v4FinalizeReport());return;}if(!v4ActSiap(v4ActBulanTahunAjaran())){toast('Memuat absensi sholat satu tahun ajaran, mohon tunggu...',false,4000);v4ActPastikan(v4ActBulanTahunAjaran()).then(ok=>{if(ok)v4FinalizeReport();else toast('Gagal memuat absensi sholat setahun. Periksa koneksi lalu coba lagi.',true);});return;}
      // Wali Kelas hanya boleh finalisasi raport siswa DI KELAS YANG DIA AMPU -- sebelumnya
      // cek cuma "apakah dia wali kelas di kelas mana pun" (isWaliKelasAssigned()), sehingga
      // wali kelas 1A misalnya bisa mengunci raport siswa 6B kalau tahu cara memanggil fungsi
      // ini langsung. Sekarang harus cocok persis dengan kelas siswa yang dipilih.
      if(!(v4AdminGate()||v4IsHead()||(isWaliKelasAssigned()&&currentUser.waliKelasOf===st.kelas)))return toast('Hanya Wali Kelas dari kelas siswa ini/Admin/Kepala!',true);
      // PERINGATAN: nilai yang masih SEMENTARA (NH, MID, atau PAS belum lengkap) ikut terkunci kalau raport difinalisasi sekarang.
      const _mapelSem=(allGrades||[]).filter(x=>x.siswaKey===st.key&&x.data&&(!x.semester||x.semester===currentSemesterAktif)&&sesuaiTahunAjaranTermasukDataLama(x)).map(x=>({m:x.subject||'-',s:statusRapor(x.data)})).filter(o=>o.s.nilai!==null&&!o.s.final).map(o=>o.m);
      if(_mapelSem.length&&!confirm(`⚠️ ${_mapelSem.length} mapel masih bernilai SEMENTARA (NH, MID, atau PAS belum lengkap):\n\n- ${_mapelSem.join('\n- ')}\n\nJika difinalisasi sekarang, raport ${st.name} dikunci dengan nilai yang belum lengkap dan koreksinya harus lewat pengajuan Approval.\n\nTetap finalisasi?`))return;
      // v8.665: PERINGATAN topik capaian & kokurikuler yang masih kosong (format Kemenag). Bukan penghalang: wali kelas boleh lanjut.
      // Topik kosong = kalimat capaian memakai nama mapel saja; setelah final teksnya terkunci, jadi lebih baik dilengkapi Admin dulu.
      const _Mk=(typeof MADRASAH!=='undefined'&&MADRASAH)||{};
      if(_Mk.formatRapor!=='lama'){
        const _kosong=[];
        (allGrades||[]).filter(x=>x.siswaKey===st.key&&x.data&&(!x.semester||x.semester===currentSemesterAktif)&&sesuaiTahunAjaranTermasukDataLama(x)).forEach(x=>{
          const r=statusRapor(x.data);if(r.nilai===null||!r.final)return;
          if(!(_Mk.capaianTopik&&_Mk.capaianTopik[v4RaporTopikKey(st.kelas,currentSemesterAktif,x.subject)]))_kosong.push(String(x.subject||'-'));
        });
        let _kokoKosong=false;
        try{_kokoKosong=!v4KokurikulerGabung(_Mk,v4HitungSholatSiswa(st.key),(V4.tahfidz||[]).filter(t=>t.studentId===st.key&&v4DalamSemester(t))).trim();}catch(e){}
        if(_kosong.length||_kokoKosong){
          const baris=[];
          if(_kosong.length)baris.push('Topik capaian belum diisi untuk '+_kosong.length+' mapel (kalimat capaian hanya memakai nama mapel):\n- '+_kosong.join('\n- '));
          if(_kokoKosong)baris.push('Kokurikuler masih kosong.');
          if(!confirm('⚠️ Raport '+st.name+' belum lengkap:\n\n'+baris.join('\n\n')+'\n\nAdmin dapat melengkapinya di Pengaturan Format Raport (tombol "✨ Isi otomatis"). Setelah final, teks ini terkunci dan perubahan harus lewat pengajuan Approval.\n\nTetap finalisasi sekarang?'))return;
        }
      }
      const tahunFin=currentTahunAjaran,semFin=currentSemesterAktif,kunciFin=raporKunciKey(st.key,tahunFin,semFin);
      v4SesiTulisSiap().then(()=>Promise.all([db.ref('report_locks_v4/'+kunciFin).once('value'),v4BacaCatatanRaporKetat(kunciFin)]).then(r=>r[0])).then(ls=>{
        const lv=ls.val();
        if(lv&&lv.status==='LOCKED')return toast('🔒 Raport '+st.name+' semester '+semFin+' sudah difinalisasi. Untuk mengubahnya klik "Ajukan Koreksi" dan tunggu persetujuan Admin/Kepala.',true,7000);
        const ref=db.ref('report_cards_v4').push();
        // Snapshot HANYA memuat data siswa ini (bukan seluruh kelas): nilai semester/tahun ajaran ini + kehadiran miliknya.
        const snapshot={studentId:st.key,studentName:st.name,kelas:st.kelas,finalizedBy:currentUser.name,finalizedAt:new Date().toISOString(),status:'LOCKED',tahunAjaran:tahunFin,semester:semFin,source:{grades:(allGrades||[]).filter(g=>g.siswaKey===st.key&&(!g.semester||g.semester===semFin)&&sesuaiTahunAjaranTermasukDataLama(g)),attendance:(allAttendance||[]).filter(a=>a.kelas===st.kelas&&sesuaiTahunAjaranTermasukDataLama(a)&&a.data&&a.data[st.key]!==undefined).map(a=>Object.assign({},a,{data:{[st.key]:a.data[st.key]}})),tahfidz:(V4.tahfidz||[]).filter(t=>t.studentId===st.key&&v4DalamSemester(t)),sholat:v4HitungSholatSiswa(st.key),pramuka:v4HitungPramukaSiswa(st.key,st.kelas),ekskul:v4HitungEkskulSiswa(st.key),kehadiran:v4HitungKehadiranSiswa(st),catatanWaliKelas:(window._raporCatatanCache||{})[kunciFin]||'',sikap:v4HitungSikapSiswa(st.key),ekstra:v4RaporEkstraDari(st,(allGrades||[]).filter(g=>g.siswaKey===st.key&&(!g.semester||g.semester===semFin)&&sesuaiTahunAjaranTermasukDataLama(g)),semFin)}};
        const updates={};updates['report_cards_v4/'+ref.key]=snapshot;updates['report_locks_v4/'+kunciFin]={studentId:st.key,studentName:st.name,kelas:st.kelas,tahunAjaran:tahunFin,semester:semFin,status:'LOCKED',snapshotKey:ref.key,lockedBy:currentUser.name,lockedAt:snapshot.finalizedAt};
        return db.ref().update(updates).then(()=>{window._raporKunciCache=null;window._raporLockInfo=null;v4Audit('FINALIZE_REPORT','REPORT',ref.key,null,snapshot);v4Notify('Raport difinalisasi',`Raport ${st.name} telah dikunci.`,'SUCCESS',currentUser.key,'REPORT',ref.key);toast('🔒 Raport difinalisasi');v4RenderReportPreview();});
      }).catch(err=>{console.error('[SI MAMBA] Gagal finalisasi raport:',err);toast('❌ Gagal finalisasi: '+(err&&err.message||err),true);});}
    // ADMIN: buat node kunci (report_locks_v4) dari raport yang difinalisasi SEBELUM fitur pengunci ada.
    // Aman dijalankan berulang: kunci yang sudah ada (termasuk UNLOCKED) tidak ditimpa.
    function v4TambahTombolAdminKunci(){
      if(!v4AdminGate())return;const fin=document.querySelector('button[onclick="v4FinalizeReport()"]');
      if(!fin||document.getElementById('btnKunciRaportLama'))return;
      const b=document.createElement('button');b.id='btnKunciRaportLama';b.className='btn';b.textContent='🛠️ Kunci Raport Lama';b.title='Admin: buat penanda kunci untuk raport yang sudah difinalisasi sebelum fitur pengunci ada';b.onclick=v4BuatKunciRaportLama;(document.getElementById('rpSlotKunci')||fin.parentNode).appendChild(b);
    }
    function v4BuatKunciRaportLama(){
      if(!v4AdminGate())return toast('Hanya Admin!',true);
      if(!confirm('Buat penanda kunci untuk semua raport yang sudah difinalisasi sebelumnya?\n\nKunci yang sudah ada tidak diubah. Proses membaca seluruh arsip raport, mungkin butuh beberapa detik.'))return;
      toast('⏳ Membaca arsip raport...',false,3000);
      db.ref('report_cards_v4').once('value').then(snap=>{
        const terbaru={};
        snap.forEach(ch=>{const r=ch.val();if(!r||!r.studentId||r.status!=='LOCKED'||!r.semester)return;const k=raporKunciKey(r.studentId,r.tahunAjaran,r.semester);if(!terbaru[k]||String(r.finalizedAt||'')>String(terbaru[k].finalizedAt||''))terbaru[k]={snapshotKey:ch.key,studentId:r.studentId,studentName:r.studentName||'',kelas:r.kelas||'',tahunAjaran:r.tahunAjaran||'',semester:r.semester,lockedBy:r.finalizedBy||'',lockedAt:r.finalizedAt||''};});
        const kunci=Object.keys(terbaru);if(!kunci.length)return toast('Tidak ada raport lama yang perlu dikunci.');
        return db.ref('report_locks_v4').once('value').then(ls=>{
          const ada=ls.val()||{};const updates={};let n=0;
          kunci.forEach(k=>{if(ada[k])return;updates['report_locks_v4/'+k]=Object.assign({status:'LOCKED'},terbaru[k]);n++;});
          if(!n)return toast('Semua raport lama sudah punya kunci.');
          return adminSesiSiap().then(()=>db.ref().update(updates)).then(()=>{window._raporKunciCache=null;window._raporLockInfo=null;toast('🔒 '+n+' raport lama dikunci.');});
        });
      }).catch(err=>{console.error('[SI MAMBA] Gagal membuat kunci raport lama:',err);toast('❌ Gagal: '+(err&&err.message||err),true);});
    }
    function v4RequestReportCorrection(){const s=document.getElementById('v4ReportStudent');const st=(allSiswa||[]).find(x=>x.key===s?.value);if(!st)return toast('Pilih siswa!',true);const per=v4RaporPeriode();const reason=prompt('Bagian raport yang perlu dikoreksi ('+per.tahun+' · '+per.semester+'):');if(!reason)return;db.ref('approval_requests_v4').push().set({type:'CORRECTION',title:`Koreksi raport ${st.name}`,requestedBy:currentUser.name,requestedByKey:currentUser.key||currentUser.name,status:'PENDING',studentId:st.key,semester:per.semester,reason,createdAt:new Date().toISOString(),tahunAjaran:per.tahun}).then(()=>{v4Notify('Pengajuan koreksi raport','Pengajuan koreksi telah dikirim.','ACTION',null,'REPORT_CORRECTION','');toast('📤 Pengajuan koreksi dikirim');v4LoadCore();}).catch(err => { console.error('[SI MAMBA] Gagal simpan:', err); toast('❌ Gagal menyimpan: ' + (err && err.message || err), true); });}
    // ganti kotak .rp-qr (raport final) dengan QR verifikasi dari TTD.htmlBlok (ttd-digital.js). Hanya QR-nya yang diambil
    // (tanpa gambar TTD mode 'keduanya'); mode 'gambar' = Admin tidak mau QR -> kotak dibiarkan kosong (disembunyikan saat cetak).
    // Gagal apa pun = raport tetap tercetak tanpa QR. Tiap cetak menghasilkan satu catatan ttd_qr (kode unik, mencatat pencetak & waktu).
    function v4IsiQrCetak(el){
      const tmp=document.createElement('div');tmp.innerHTML=el.innerHTML;
      // Watermark memakai sumber gambar yang SAMA dengan logo kop yang sudah termuat (termasuk hasil v4LogoFallback di js/logo-fallback.js), jadi tak ikut hilang bila logo/logo-lembaga.png tak ada.
      const kop=tmp.querySelector('.logo-kop-img'),srcKop=kop&&kop.getAttribute('src');
      tmp.querySelectorAll('.rp-wm').forEach(w=>{if(srcKop)w.setAttribute('src',srcKop);w.style.visibility='';});
      const kotak=tmp.querySelectorAll('.rp-qr[data-qr]');
      if(!kotak.length||!window.TTD||typeof TTD.htmlBlok!=='function'||typeof TTD.config!=='function')return Promise.resolve(tmp.innerHTML);
      let meta;try{meta=JSON.parse(decodeURIComponent(kotak[0].getAttribute('data-qr')));}catch(e){return Promise.resolve(tmp.innerHTML);}
      return TTD.config().then(cfg=>{
        if(cfg.mode==='gambar')return tmp.innerHTML;
        return TTD.htmlBlok('kepala',meta,{mm:17}).then(h=>{
          const t=document.createElement('div');t.innerHTML=h;
          const im=t.querySelector('img[alt="QR verifikasi"]'),qr=im&&(im.closest('span')||im);
          if(qr)kotak.forEach(b=>{b.removeAttribute('data-qr');b.innerHTML=qr.outerHTML;});
          return tmp.innerHTML;
        });
      }).catch(e=>{console.warn('[SI MAMBA] QR raport gagal dibuat, raport dicetak tanpa QR:',e);return tmp.innerHTML;});
    }
    function v4PrintReport(){const el=document.getElementById('v4ReportPreview');if(!el)return;
      // v8.413: judul jendela cetak = nama file PDF bawaan saat "Simpan sebagai PDF" -> Raport - NAMA - Kelas - TA Semester
      let judul='Raport SI MAMBA';
      try{const sSel=document.getElementById('v4ReportStudent');const st0=(allSiswa||[]).find(x=>x.key===(sSel&&sSel.value));const per0=v4RaporPeriode();
        if(st0){judul=['Raport',st0.name,st0.kelas,String(per0.tahun||'').replace(/\//g,'-')+' '+(per0.semester||'')].map(x=>String(x||'').replace(/[\\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean).join(' - ');}
      }catch(e){}
      const w=window.open('','_blank','width=900,height=700');if(!w)return toast('Popup diblokir browser.',true);
      // FIX: jendela popup kosong (window.open('', ...)) berbasis "about:blank", BUKAN alamat
      // halaman aplikasi. Akibatnya path relatif di dalam el.innerHTML (mis. logo kop surat
      // <img src="logo/logo-lembaga.png">) gagal dimuat di jendela cetak ini walau tampil normal
      // di preview halaman utama. Tag <base href> di bawah membuat SEMUA path relatif di jendela
      // cetak ini di-resolve relatif terhadap lokasi halaman utama, sehingga logo (dan aset
      // relatif lain) ikut muncul saat dicetak.
      // FIX: sebelumnya ikut menempelkan blok "Aturan Honor Guru Pengganti" (#aturan-honor-pengganti-v4)
      v4IsiQrCetak(el).then(html=>{if(w.closed)return;w.document.write(`<html><head><base href="${document.baseURI}"><title>${v4Safe(judul)}</title><style>body{font-family:Arial,sans-serif;color:#111}@media screen{body{padding:30px}}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:7px}th{background:#eee}@media print{button,.no-print{display:none}}</style></head><body>${html}</body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),300);});}

