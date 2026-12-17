const $=s=>document.querySelector(s),app=$('#app'),views={};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dstr=d=>new Date(typeof d==='string'&&d.length===10?d+'T00:00':d).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const iso=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const fsize=b=>b<1024?b+' B':b<1048576?(b/1024).toFixed(0)+' KB':b<1073741824?(b/1048576).toFixed(1)+' MB':(b/1073741824).toFixed(2)+' GB';
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{}};
const CATS=['Harian','Sekolah','Keluarga','Cita-cita','Perjalanan','Lainnya'];
const MOODS={bahagia:'😊',sedih:'😢',marah:'😡',malu:'😳',takut:'😨',semangat:'🤩',bersyukur:'🙏',lelah:'😴',senang:'😊',cinta:'🥰',cemas:'😰'};
const MOOD7=['bahagia','sedih','marah','malu','takut','semangat','bersyukur'],LEG={senang:'bahagia',cinta:'bersyukur',cemas:'takut'};
const ALB={ayah:['👨','Album Ayah'],ibu:['👩','Album Ibu'],kirana:['🌸','Album Kirana'],keluarga:['👨‍👩‍👧','Album Keluarga'],liburan:['🏖️','Cerita Liburan'],ultah:['🎂','Ulang Tahun']};
/* Jam: "hari ini" tidak pernah mundur dari yang pernah tercatat (penjaga surat masa depan) */
const nowMs=()=>{const m=Math.max(Date.now(),+ls('cmax')||0);ls('cmax',m);return m};
const today=()=>iso(nowMs());
const daysTo=d=>Math.ceil((new Date(d+'T00:00')-nowMs())/864e5);
const Q=["Setiap hari adalah halaman baru untuk ceritamu.","Kenangan kecil hari ini adalah harta esok hari.","Tulislah, karena perasaanmu berharga.","Langkah kecil tetap membawamu maju."];
let urls=[],timer=null,calM=new Date(),AUTH=null,AL=2,idle=null,hiddenAt=0;
const url=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
const byDate=(a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||'')||b.id-a.id;
const diaryItem=e=>`<a class="card item" href="#/diary/view/${e.id}"><div class="row between"><h3>${esc(e.title||'Tanpa judul')}</h3><span>${e.fav?'⭐ ':''}${MOODS[e.mood]||''}</span></div><p>${dstr(e.date)}${e.time?' • '+esc(e.time):''}${e.cat?' • '+esc(e.cat):''}</p><p>${esc((e.body||'').slice(0,90))}</p></a>`;
const quota=async()=>{try{const e=await navigator.storage.estimate();return{u:e.usage,q:e.quota}}catch{return null}};
const errMsg=e=>e&&e.name==='QuotaExceededError'?'Ruang penyimpanan penuh. Hapus file lain atau pilih file yang lebih kecil.':(e&&e.message)||'Terjadi kesalahan';
function sheet(h){closeSheet();const s=document.createElement('div');s.id='sheet';s.innerHTML=`<div class="panel">${h}</div>`;s.onclick=e=>{if(e.target===s)closeSheet()};document.body.appendChild(s);return s}
function closeSheet(){$('#sheet')?.remove()}

/* ---------- Kunci ---------- */
function showLock(){
  const l=$('#lock');l.hidden=false;
  l.innerHTML=`<div class="logo">🔒</div><h2>Buku Harian Kirana</h2><p class="mut">Masukkan PIN untuk membuka</p><input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" aria-label="PIN"><p id="lerr" class="err"></p><button class="btn" id="go">Buka</button>`;
  const err=t=>$('#lerr').textContent=t,pin=$('#pin');pin.focus();
  const go=async()=>{
    const w=(+ls('kt')||0)-Date.now();if(w>0)return err(`Terlalu banyak percobaan. Tunggu ${Math.ceil(w/1000)} detik.`);
    err('Memeriksa…');
    if(await Sec.unlock(pin.value,AUTH)){ls('kf',0);ls('kt',0);l.hidden=true;l.innerHTML='';resetIdle();route()}
    else{const f=(+ls('kf')||0)+1;ls('kf',f);if(f>=5)ls('kt',Date.now()+Math.min(30*2**(f-5),900)*1000);pin.value='';err('PIN salah.')}};
  $('#go').onclick=go;pin.onkeydown=e=>{if(e.key==='Enter')go()};
}
async function lockNow(){
  if(!AUTH||!Sec.unlocked)return;
  try{await window.flushDraft?.()}catch{}
  Sec.lock();closeSheet();clearTimeout(idle);clearInterval(timer);urls.forEach(u=>URL.revokeObjectURL(u));urls=[];app.innerHTML='';showLock();
}
function resetIdle(){clearTimeout(idle);if(AUTH&&Sec.unlocked)idle=setTimeout(lockNow,AL*60000)}
['pointerdown','keydown','scroll'].forEach(t=>addEventListener(t,resetIdle,{passive:true}));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();window.flushDraft?.()}
  else if(AUTH&&Sec.unlocked&&Date.now()-hiddenAt>AL*60000)lockNow();
});

/* ---------- Router ---------- */
async function route(){
  try{await window.flushDraft?.()}catch{}window.flushDraft=null;
  clearInterval(timer);closeSheet();urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
  if(AUTH&&!Sec.unlocked){app.innerHTML='';showLock();return}
  const p=location.hash.replace(/^#\/?/,'').split('/'),v=views[p[0]]?p[0]:'beranda';
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===v));
  app.classList.remove('in');void app.offsetWidth;app.classList.add('in');scrollTo(0,0);
  try{await views[v](p)}catch(e){app.innerHTML=`<p class="card">Terjadi kesalahan: ${esc(e.message)}. Muat ulang halaman.</p>`}
}

/* ---------- Beranda ---------- */
views.beranda=async()=>{
  const [name,dr,md,lt]=await Promise.all([DB.getSetting('name','Kirana'),Data.list('diary'),Data.list('media'),DB.all('letters')]);
  const ready=lt.filter(l=>!l.openedAt&&l.openDate<=today()).length;
  dr.sort(byDate);const ph=md.filter(m=>m.type==='photo').sort((a,b)=>b.created-a.created),vd=md.length-ph.length;
  const h=new Date().getHours(),g=h<11?'Selamat pagi':h<15?'Selamat siang':h<18?'Selamat sore':'Selamat malam';
  app.innerHTML=`<div class="card hero"><div class="row between"><h2>${g}, ${esc(name)} 🌸</h2>${AUTH?'<button class="btn alt" id="lk" aria-label="Kunci">🔒</button>':''}</div><div>${dstr(Date.now())}</div><div class="clock" id="clock"></div></div>
  <div class="stats"><div><b>${dr.length}</b>Diary</div><div><b>${ph.length}</b>Foto</div><div><b>${vd}</b>Video</div></div>
  <a class="btn full item" style="text-align:center;margin-bottom:14px" href="#/diary/new">✍️ Tulis cerita</a>
  <div class="short"><a href="#/mood"><i>📊</i>Mood</a><a href="#/keluarga"><i>👨‍👩‍👧</i>Keluarga</a><a href="#/surat"><i>💌</i>Surat</a><a href="#/dekorasi"><i>🎀</i>Dekorasi</a></div>
  ${ready?`<a class="card item" href="#/surat"><p>✉️ ${ready} surat sudah waktunya dibuka!</p></a>`:''}
  ${AUTH?'':'<div class="card"><p>🔒 Lindungi diarymu dengan PIN. <a href="#/pengaturan">Buat PIN</a></p></div>'}
  <div class="card"><h2>Cerita terbaru</h2>${dr[0]?diaryItem(dr[0]).replace('card item','item'):'<p class="empty">Belum ada cerita. Mulai tulis hari ini.</p>'}</div>
  <div class="card"><h2>Foto terbaru</h2>${ph.length?'<div class="grid" id="g"></div>':'<p class="empty">Belum ada foto. Tambahkan di Album.</p>'}</div>
  <div class="card"><p>“${Q[new Date().getDate()%Q.length]}”</p></div>`;
  if(ph.length)renderGrid($('#g'),ph.slice(0,6));
  $('#lk')&&($('#lk').onclick=lockNow);
  const tick=()=>{const c=$('#clock');if(c)c.textContent=new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',second:'2-digit'})};
  tick();timer=setInterval(tick,1000);
};

/* ---------- Pengaturan ---------- */
views.pengaturan=async()=>{
  const [name,nd,nm,qa]=await Promise.all([DB.getSetting('name','Kirana'),DB.count('diary'),DB.count('media'),quota()]);
  const per=navigator.storage?.persisted?await navigator.storage.persisted():false,pi='type="password" inputmode="numeric" maxlength="12" autocomplete="off"';
  app.innerHTML=`<div class="card"><h2>Pengaturan</h2><label>Nama panggilan<input id="nm" maxlength="40" value="${esc(name)}"></label><button class="btn" id="sv">Simpan nama</button></div>
  <div class="card"><h3>Keamanan</h3><p class="mut">${AUTH?'PIN aktif.':'PIN belum dibuat.'}</p><br>
  ${AUTH?`<label>PIN lama<input id="p0" ${pi}></label>`:''}
  <label>${AUTH?'PIN baru':'Buat PIN'} (6–12 angka)<input id="p1" ${pi}></label><label>Ulangi PIN<input id="p2" ${pi}></label>
  <button class="btn" id="pn">${AUTH?'Ubah PIN':'Aktifkan PIN'}</button><p class="mut" id="pm"></p>
  ${AUTH?`<br><label>Kunci otomatis<select id="al">${[1,5,15].map(x=>`<option value="${x}" ${AL===x?'selected':''}>Setelah ${x} menit tidak aktif</option>`).join('')}</select></label><button class="btn alt full" id="lk">🔒 Kunci sekarang</button>`:''}</div>
  <div class="card"><h3>Penyimpanan</h3><p class="mut">${nd} diary, ${nm} foto/video.${qa?`<br>Terpakai ${fsize(qa.u)} dari ±${fsize(qa.q)}.`:''}<br>Penyimpanan permanen: ${per?'aktif':'belum aktif'}.</p><br><button class="btn alt" id="ps">Minta penyimpanan permanen</button></div>
  <div class="card"><h3>Yang dilindungi</h3><p class="mut">Dienkripsi AES-256-GCM (kunci dari PIN via PBKDF2): judul dan isi diary, keterangan foto/video, draft, judul dan catatan acara, catatan kenangan keluarga, serta penerima, judul, dan isi surat.<br>Belum dienkripsi: file foto/video, thumbnail, tanggal, kategori, mood, favorit, album, bingkai, dekorasi, tanggal acara, dan tanggal buka surat. Bagian ini hanya dihalangi layar kunci.<br>Surat terkunci dijaga di dalam aplikasi, bukan kunci kriptografis berbasis waktu: yang bisa membuka database perangkat bisa membaca isinya jika PIN tidak aktif.<br>Jika PIN lupa, data terenkripsi tidak bisa dipulihkan. Gunakan PIN 6 angka atau lebih. Backup hadir di tahap berikutnya.</p></div>`;
  $('#sv').onclick=async()=>{await DB.setSetting('name',$('#nm').value.trim()||'Kirana');alert('Tersimpan.')};
  $('#ps').onclick=async()=>{const ok=navigator.storage?.persist?await navigator.storage.persist():false;alert(ok?'Penyimpanan permanen aktif.':'Browser belum memberi izin. Coba pasang aplikasi ke layar utama.');route()};
  $('#pn').onclick=async()=>{const m=$('#pm'),p1=$('#p1').value;
    if(!/^\d{6,12}$/.test(p1))return m.textContent='PIN harus 6–12 angka.';
    if(p1!==$('#p2').value)return m.textContent='Ulangi PIN tidak sama.';
    if(AUTH&&!(await Sec.unlock($('#p0').value,AUTH)))return m.textContent='PIN lama salah.';
    m.textContent='Memproses, jangan tutup halaman…';
    try{AUTH=await Data.setPin(p1);resetIdle();alert('PIN tersimpan. Data terlindungi.');route()}catch(e){m.textContent='Gagal: '+errMsg(e)}};
  if(AUTH){$('#al').onchange=async()=>{AL=+$('#al').value;await DB.setSetting('autolock',AL);resetIdle()};$('#lk').onclick=lockNow}
};

addEventListener('hashchange',route);
addEventListener('load',async()=>{
  try{await openDB();AUTH=await DB.getSetting('auth',null);AL=await DB.getSetting('autolock',2)}
  catch(e){app.innerHTML=`<p class="card">Penyimpanan lokal tidak tersedia: ${esc(e.message)}</p>`;return}
  await route();setTimeout(()=>$('#splash').classList.add('hide'),700);
  typeof initSW==='function'&&initSW();
});
