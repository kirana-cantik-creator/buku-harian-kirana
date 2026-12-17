/* Tahap 17: backup & restore. ZIP berisi backup.json (data mentah, field sensitif tetap terenkripsi bila PIN aktif) + media/ + thumbs/. */
const BK_APP='buku-harian-kirana',BK_FORMAT=1,BK_STORES=['diary','events','memories','letters','drafts'];
const b64e=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function bkPack(v,onBlob){
  if(v instanceof Blob)return{$f:onBlob(v)};
  if(v instanceof Uint8Array)return{$u8:b64e(v)};if(v instanceof ArrayBuffer)return{$ab:b64e(v)};
  if(Array.isArray(v))return v.map(x=>bkPack(x,onBlob));
  if(v&&typeof v==='object'){const o={};for(const k in v)if(v[k]!==undefined)o[k]=bkPack(v[k],onBlob);return o}
  return v;
}
function bkUnpack(v,get){
  if(Array.isArray(v))return v.map(x=>bkUnpack(x,get));
  if(v&&typeof v==='object'){
    if('$u8'in v)return b64d(v.$u8);if('$ab'in v)return b64d(v.$ab).buffer;if('$f'in v)return get(v.$f);
    const o={};for(const k in v)o[k]=bkUnpack(v[k],get);return o}
  return v;
}
const noBlob=()=>{throw new Error('Data tak terduga (Blob) di dalam database')};
async function bkCollect({photo=true,video=true,onP=()=>{}}){
  const S={},zw=new ZipWriter();
  for(const s of BK_STORES)S[s]=(await DB.all(s)).map(r=>bkPack(r,noBlob));
  S.settings=(await DB.all('settings')).filter(r=>!String(r.key).startsWith('cloud')).map(r=>bkPack(r,noBlob));
  const media=(await DB.all('media')).filter(m=>m.type==='photo'?photo:video),mm=[],missing=[];let i=0;
  for(const m of media){
    onP('Menyimpan media',++i,media.length);
    const bl=(await DB.get('blobs',m.id))?.blob;if(!bl){missing.push(m.id);continue}
    const ext=((m.name||'').match(/\.[a-z0-9]{1,5}$/i)||[''])[0].toLowerCase(),fn=`media/${m.id}${ext}`,pend=[];
    await zw.add(fn,bl);
    const rec=bkPack(m,b=>{const n=`thumbs/${m.id}.jpg`;pend.push([n,b]);return n});rec.$file=fn;
    for(const[n,b]of pend)await zw.add(n,b);mm.push(rec);
  }
  const man={app:BK_APP,format:BK_FORMAT,dbVersion:DB_VERSION,appVersion:typeof APP_VERSION!=='undefined'?APP_VERSION:'?',created:new Date().toISOString(),
    includes:{photo,video},encrypted:S.settings.some(r=>r.key==='auth'),missing,
    counts:{diary:S.diary.length,media:mm.length,events:S.events.length,memories:S.memories.length,letters:S.letters.length},stores:S,media:mm};
  return{man,zw};
}
async function buildBackup(o={}){
  const{man,zw}=await bkCollect(o),te=new TextEncoder();
  await zw.add('backup.json',te.encode(JSON.stringify(man)));
  await zw.add('BACA-SAYA.txt',te.encode('Backup Buku Harian Kirana\r\nbackup.json = data (teks yang dikunci PIN tetap terenkripsi). media/ = foto & video asli. thumbs/ = gambar kecil.\r\nPulihkan lewat aplikasi: Pengaturan > Backup & Restore. Jangan ubah isi arsip.\r\n'));
  return zw.finish();
}
async function buildBackupJson(o={}){const{man}=await bkCollect({...o,photo:false,video:false});man.includes.jsonOnly=true;return new Blob([JSON.stringify(man)],{type:'application/json'})}

function bkValidate(man,zip){
  const E=[],isArr=Array.isArray;
  if(!man||typeof man!=='object'||man.app!==BK_APP)return['Ini bukan file backup Buku Harian Kirana.'];
  if(!Number.isInteger(man.format)||man.format<1)return['Format backup tidak dikenali.'];
  if(man.format>BK_FORMAT||man.dbVersion>DB_VERSION)return['Backup dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi dulu.'];
  if(!man.stores||typeof man.stores!=='object')return['Isi backup tidak lengkap (stores).'];
  for(const s of[...BK_STORES,'settings'])if(!isArr(man.stores[s]))E.push(`Bagian "${s}" hilang atau rusak.`);
  if(!isArr(man.media))E.push('Bagian "media" hilang atau rusak.');
  if(E.length)return E;
  for(const s of['diary','events','memories','letters']){const ids=new Set();
    for(const r of man.stores[s]){if(!r||!Number.isInteger(r.id)||r.id<1||ids.has(r.id)){E.push(`Data "${s}" memuat id tidak valid atau ganda.`);break}ids.add(r.id)}}
  for(const s of['drafts','settings'])for(const r of man.stores[s])if(!r||typeof r.key!=='string'){E.push(`Data "${s}" memuat kunci tidak valid.`);break}
  const mids=new Set();
  for(const m of man.media){
    if(!m||!Number.isInteger(m.id)||m.id<1||mids.has(m.id)||!['photo','video'].includes(m.type)){E.push('Data media memuat entri tidak valid.');break}
    mids.add(m.id);
    if(!zip){E.push('Backup JSON tidak boleh memuat media.');break}
    const e=zip.ents[m.$file];if(!e){E.push('Berkas media hilang di arsip: '+m.$file);break}
    if(typeof m.size==='number'&&e.size!==m.size){E.push('Ukuran berkas tidak cocok: '+m.$file);break}
  }
  return E;
}
async function verifyBackup(file,onP=()=>{}){
  const r={ok:false,errors:[],warnings:[],man:null,zip:null,sum:[0,0,0,0,0]};
  try{
    const head=new Uint8Array(await file.slice(0,2).arrayBuffer());let man,zip=null;
    try{
      if(head[0]===0x50&&head[1]===0x4B){
        zip=await zipOpen(file);const e=zip.ents['backup.json'];if(!e)throw new Error('Tidak ada backup.json di dalam arsip.');
        if(e.size>300*1048576)throw new Error('backup.json terlalu besar.');
        const jb=await zip.blob('backup.json');if(await crc32Blob(jb)!==e.crc)throw new Error('backup.json rusak (CRC tidak cocok).');
        man=JSON.parse(await jb.text());
      }else{if(file.size>300*1048576)throw new Error('File terlalu besar untuk JSON.');man=JSON.parse(await file.text())}
    }catch(e){if(e instanceof SyntaxError)throw new Error('File bukan backup yang valid (isi tidak terbaca).');throw e}
    r.errors=bkValidate(man,zip);r.man=man;r.zip=zip;
    if(!r.errors.length){
      if(zip){const L=man.media;for(let i=0;i<L.length;i++){onP('Memeriksa berkas',i+1,L.length);
        const e=zip.ents[L[i].$file];if(await crc32Blob(await zip.blob(L[i].$file))!==e.crc){r.errors.push('Berkas rusak (CRC tidak cocok): '+L[i].$file);break}}}
      if(man.missing&&man.missing.length)r.warnings.push(`${man.missing.length} foto/video tidak ikut karena berkasnya hilang saat backup dibuat.`);
      if(!man.includes?.photo)r.warnings.push('Backup ini tidak memuat FOTO. Foto yang ada sekarang akan terhapus.');
      if(!man.includes?.video)r.warnings.push('Backup ini tidak memuat VIDEO. Video yang ada sekarang akan terhapus.');
      r.sum=[man.stores.diary.length,man.media.length,man.stores.events.length,man.stores.memories.length,man.stores.letters.length];
    }
  }catch(e){r.errors.push(e.message)}
  r.ok=!r.errors.length;return r;
}
/* Semua tulis dalam SATU transaksi: gagal di tengah (mis. ruang penuh) = data lama utuh. */
async function applyRestore(v,onP=()=>{}){
  const man=v.man,zip=v.zip,names=['diary','media','blobs','settings','drafts','events','memories','letters'],pre=[];
  const cloud=(await DB.all('settings')).filter(r=>String(r.key).startsWith('cloud'));
  let i=0;for(const m of man.media){onP('Menyiapkan media',++i,man.media.length);
    const files=new Map(),thumbs=[];const rec=bkUnpack(m,n=>{thumbs.push(n);return n});
    const blob=await zip.blob(m.$file,m.mime||'application/octet-stream');delete rec.$file;
    for(const n of thumbs)files.set(n,await zip.blob(n,'image/jpeg'));
    if(rec.thumb)rec.thumb=files.get(rec.thumb);pre.push({rec,blob})}
  onP('Menulis ke database',1,1);
  const d=await openDB();
  return new Promise((res,rej)=>{
    const t=d.transaction(names,'readwrite');
    t.oncomplete=()=>res();t.onerror=t.onabort=()=>rej(t.error||new Error('Pemulihan dibatalkan; data lama tetap utuh.'));
    try{ /* galat sinkron (mis. DataCloneError) TIDAK otomatis membatalkan transaksi: harus abort() manual, kalau tidak data setengah tertulis */
      names.forEach(n=>t.objectStore(n).clear());
      for(const s of BK_STORES)for(const r of man.stores[s])t.objectStore(s).put(bkUnpack(r));
      for(const r of man.stores.settings)t.objectStore('settings').put(bkUnpack(r));
      cloud.forEach(r=>t.objectStore('settings').put(r));
      for(const p of pre){t.objectStore('media').put(p.rec);t.objectStore('blobs').put({id:p.rec.id,blob:p.blob})}
    }catch(e){try{t.abort()}catch{}rej(e)}
  });
}
async function bkAfter(){Sec.lock();clearTimeout(idle);AUTH=await DB.getSetting('auth',null);AL=await DB.getSetting('autolock',2);location.hash='#/beranda';await route()}
const saveLink=(blob,name)=>`<a class="btn full item" href="${url(blob)}" download="${name}">⬇️ Unduh ${esc(name)} (${fsize(blob.size)})</a>`;
const stamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`};

async function bkRestoreSheet(v,o={}){
  const m=v.man,cur=await Promise.all(['diary','media','events','memories','letters'].map(s=>DB.count(s)));
  const rows=['Diary','Foto/video','Acara','Catatan keluarga','Surat'].map((n,i)=>`<tr><td>${n}</td><td>${cur[i]}</td><td>→</td><td><b>${v.sum[i]}</b></td></tr>`).join('');
  sheet(`<h3>Pulihkan backup?</h3><p class="mut">${esc(o.label||'File backup')} • dibuat ${new Date(m.created).toLocaleString('id-ID')} • aplikasi v${esc(m.appVersion)}</p>
  <table class="tb"><tr><th></th><th>Sekarang</th><th></th><th>Backup</th></tr>${rows}</table>
  ${v.warnings.map(w=>`<p class="warn">⚠️ ${esc(w)}</p>`).join('')}
  <p class="warn">⚠️ SEMUA data di perangkat ini akan DIGANTI isi backup. ${m.encrypted?'PIN mengikuti backup (PIN saat backup dibuat).':'Backup ini tanpa PIN, jadi PIN saat ini akan dihapus.'}</p>
  <label><input type="checkbox" id="rok"> Saya mengerti, data saat ini akan diganti</label><br>
  <button class="btn alt full" id="rsafe">⬇️ Unduh backup data saat ini dulu</button><div id="rsl"></div>
  <div class="row" style="margin-top:12px"><button class="btn del" id="rgo" disabled>Timpa &amp; pulihkan</button><button class="btn alt" id="rcx">Batal</button></div><p class="mut" id="rst"></p>`);
  $('#rcx').onclick=closeSheet;$('#rok').onchange=e=>$('#rgo').disabled=!e.target.checked;
  $('#rsafe').onclick=async()=>{try{$('#rst').textContent='Membuat backup…';const b=await buildBackup({onP:(l,i,n)=>$('#rst').textContent=`${l} ${i}/${n}`});$('#rsl').innerHTML=saveLink(b,`kirana-sebelum-restore-${stamp()}.zip`);$('#rst').textContent='Siap diunduh.'}catch(e){$('#rst').textContent='Gagal: '+errMsg(e)}};
  $('#rgo').onclick=async()=>{
    if(!confirm('Terakhir kali: timpa semua data di perangkat ini dengan isi backup?'))return;
    $('#rgo').disabled=true;
    try{await applyRestore(v,(l,i,n)=>$('#rst').textContent=`${l} ${i}/${n}`);if(o.after)await o.after();alert('Pemulihan selesai.');await bkAfter()}
    catch(e){$('#rst').textContent='Gagal, data lama tetap utuh: '+errMsg(e);$('#rgo').disabled=false}
  };
}

views.backup=async()=>{
  const[nd,nm]=await Promise.all([DB.count('diary'),DB.count('media')]);
  app.innerHTML=`<div class="card"><a href="#/pengaturan" class="mut item">‹ Kembali</a><h2 style="margin:10px 0">💾 Backup &amp; Restore</h2><h3>Buat backup</h3><p class="mut">${nd} diary • ${nm} foto/video</p><br>
  <label><input type="checkbox" id="bp" checked> Sertakan foto</label><label><input type="checkbox" id="bv" checked> Sertakan video</label>
  <label>Format<select id="bf"><option value="zip">ZIP lengkap (data JSON + arsip media)</option><option value="json">JSON saja (tanpa foto/video)</option></select></label>
  <button class="btn full" id="bk">Buat &amp; periksa backup</button><p class="mut" id="bs"></p><div id="bl"></div></div>
  <div class="card"><h3>Pulihkan dari backup</h3><p class="mut">File diperiksa dulu (struktur + CRC tiap berkas). Data baru ditimpa hanya setelah Anda konfirmasi.</p><label>Pilih file backup (.zip / .json)<input type="file" id="rf"></label><div id="rs"></div></div>
  <div class="card"><p class="mut">Teks yang dikunci PIN tetap terenkripsi di dalam backup. Foto/video di dalam backup TIDAK terenkripsi. Simpan backup di tempat aman.</p></div>`;
  const prog=(l,i,n)=>$('#bs').textContent=`${l} ${i}/${n}`;
  $('#bk').onclick=async()=>{$('#bk').disabled=true;$('#bl').innerHTML='';
    try{
      const json=$('#bf').value==='json',o={photo:$('#bp').checked,video:$('#bv').checked,onP:prog};
      $('#bs').textContent='Membuat backup…';const b=json?await buildBackupJson(o):await buildBackup(o);
      $('#bs').textContent='Memeriksa backup yang baru dibuat…';const v=await verifyBackup(b,prog);
      if(!v.ok)throw new Error('Verifikasi GAGAL: '+v.errors[0]);
      $('#bs').textContent=`✓ Terverifikasi: ${v.sum[0]} diary, ${v.sum[1]} foto/video, CRC cocok.`;
      $('#bl').innerHTML=saveLink(b,`kirana-backup-${stamp()}.${json?'json':'zip'}`);
    }catch(e){$('#bs').textContent='Gagal: '+errMsg(e)}$('#bk').disabled=false};
  $('#rf').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#rs').innerHTML='<p class="mut" id="rp">Memeriksa…</p>';
    const v=await verifyBackup(f,(l,i,n)=>{const p=$('#rp');if(p)p.textContent=`${l} ${i}/${n}`});
    if(!v.ok){$('#rs').innerHTML=`<p class="warn">❌ File tidak bisa dipulihkan:<br>${v.errors.map(esc).join('<br>')}</p>`;return}
    $('#rs').innerHTML=`<p class="mut">✓ File valid: ${v.sum[0]} diary, ${v.sum[1]} foto/video.</p><button class="btn full" id="rgo2">Lanjut ke pemulihan…</button>`;
    $('#rgo2').onclick=()=>bkRestoreSheet(v,{label:f.name})};
};
