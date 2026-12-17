/* Tahap 18: cloud backup memakai Supabase (REST murni, tanpa SDK). Tidak ada kunci di kode: URL & kunci anon diisi pengguna dan disimpan di perangkat.
   Isi cadangan DIENKRIPSI di perangkat (kata sandi cloud, tidak disimpan) sebelum diunggah. Akses dibatasi RLS per pengguna (docs/supabase-setup.sql). */
const CL_BUCKET='kirana-backups',CL_MAX=50*1048576;
const cl={
  cfg:()=>DB.getSetting('cloud:cfg',null),
  keyCheck(k){k=String(k||'').trim();
    if(/^sb_secret_/i.test(k))return'Itu kunci RAHASIA (secret). Jangan dimasukkan ke aplikasi. Gunakan kunci anon/publishable.';
    if(/^sb_publishable_/i.test(k))return'';
    const p=k.split('.');if(p.length!==3)return'Format kunci tidak dikenali. Gunakan kunci anon/publishable dari Supabase.';
    try{const j=JSON.parse(atob(p[1].replace(/-/g,'+').replace(/_/g,'/')));
      if(j.role==='service_role')return'Itu kunci service_role (RAHASIA). Jangan dimasukkan ke aplikasi. Gunakan kunci anon.';
      if(j.role!=='anon')return'Kunci bukan kunci anon.'}catch{return'Kunci tidak valid.'}
    return'';},
  async setCfg(url,key){url=String(url||'').trim().replace(/\/+$/,'');key=String(key||'').trim();
    if(!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url))throw new Error('URL harus diawali https:// (contoh https://xxxx.supabase.co)');
    const e=cl.keyCheck(key);if(e)throw new Error(e);await DB.setSetting('cloud:cfg',{url,key})},
  async getSess(){const v=await DB.getSetting('cloud:sess',null);if(!v)return null;try{return(await Sec.open(v)).s}catch{return null}},
  async setSess(s){if(!s)return DB.del('settings','cloud:sess');const v={s};await Sec.seal(v,['s']);return DB.setSetting('cloud:sess',v)},
  async _store(j,old){const s={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Date.now()+(j.expires_in||3600)*1000,uid:j.user?.id||old?.uid,email:j.user?.email||old?.email};await cl.setSess(s);return s},
  async api(path,o={}){
    const c=await cl.cfg();if(!c)throw new Error('Cloud belum disiapkan.');
    const h={apikey:c.key,...(o.headers||{})};if(o.token)h.Authorization='Bearer '+o.token;
    try{return await fetch(c.url+path,{method:o.method||'GET',headers:h,body:o.body})}
    catch{throw new Error('Tidak ada koneksi internet atau server tidak terjangkau. Aplikasi tetap bisa dipakai tanpa cloud.')}
  },
  async err(r){let m='Kesalahan '+r.status;try{const j=await r.json();m=j.msg||j.error_description||j.message||j.error||m}catch{}return new Error(m)},
  async signIn(email,pw){const r=await cl.api('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw await cl.err(r);return cl._store(await r.json())},
  async signUp(email,pw){const r=await cl.api('/auth/v1/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw await cl.err(r);const j=await r.json();return j.access_token?cl._store(j):null},
  async signOut(){try{const s=await cl.getSess();if(s)await cl.api('/auth/v1/logout',{method:'POST',token:s.access_token})}catch{}await cl.setSess(null)},
  async token(){let s=await cl.getSess();if(!s)throw new Error('Belum masuk ke akun cloud.');
    if(s.expires_at-60000<Date.now()){
      const r=await cl.api('/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
      if(!r.ok){await cl.setSess(null);throw new Error('Sesi berakhir. Silakan masuk lagi.')}s=await cl._store(await r.json(),s)}
    return s},
  async put(path,blob){const s=await cl.token(),r=await cl.api(`/storage/v1/object/${CL_BUCKET}/${s.uid}/${path}`,{method:'POST',token:s.access_token,headers:{'x-upsert':'true','Content-Type':'application/octet-stream'},body:blob});if(!r.ok)throw await cl.err(r)},
  async get(path){const s=await cl.token(),r=await cl.api(`/storage/v1/object/authenticated/${CL_BUCKET}/${s.uid}/${path}`,{token:s.access_token});
    if(r.status===404)return null;
    if(r.status===400){const t=await r.text();if(/not.?found/i.test(t))return null;throw new Error(t)}
    if(!r.ok)throw await cl.err(r);return r.blob()}
};
async function clFp(){
  const o=[];for(const s of['diary','events','memories','letters'])o.push(await DB.all(s));
  o.push((await DB.all('media')).map(m=>{const x={...m};delete x.thumb;return x}));
  o.push((await DB.all('settings')).filter(r=>!String(r.key).startsWith('cloud')&&r.key!=='autolock'));
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(bkPack(o,()=>'t'))));
  return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
const clDecide=({remote,st,fp,hasLocal})=>{
  const lc=hasLocal&&(!st||st.fp!==fp),rc=!!remote&&(!st||st.rev!==remote.rev);
  if(!remote)return hasLocal?'upload':'none';
  if(!lc&&!rc)return'none';if(lc&&!rc)return'upload';if(!lc&&rc)return'download';return'conflict';
};
async function clDevice(){let d=await DB.getSetting('cloud:device',null);if(!d){d='HP-'+crypto.randomUUID().slice(0,6);await DB.setSetting('cloud:device',d)}return d}
async function clCounts(){const c={};for(const s of['diary','media','events','memories','letters'])c[s]=await DB.count(s);return c}
async function clBackup({photo,video,pass,onP=()=>{}}){
  await cl.token();const zip=await buildBackup({photo,video,onP});
  const enc=await CF.encrypt(zip,pass,(i,n)=>onP('Mengenkripsi',i,n));
  if(enc.size>CL_MAX)throw new Error(`Ukuran backup ${fsize(enc.size)} melebihi batas ${fsize(CL_MAX)} paket gratis. Matikan foto/video.`);
  const fp=await clFp(),meta={rev:crypto.randomUUID(),fp,created:new Date().toISOString(),device:await clDevice(),size:enc.size,counts:await clCounts()};
  onP('Mengunggah',1,2);await cl.put('latest.enc',enc);onP('Mengunggah',2,2);await cl.put('latest.meta.json',new Blob([JSON.stringify(meta)],{type:'application/json'}));
  await DB.setSetting('cloud:state',{rev:meta.rev,fp,at:Date.now()});return meta;
}
async function clRemoteMeta(){const b=await cl.get('latest.meta.json');if(!b)return null;try{const m=JSON.parse(await b.text());return m&&typeof m.rev==='string'?m:null}catch{return null}}
async function clDownload(pass,onP=()=>{}){
  const meta=await clRemoteMeta(),b=await cl.get('latest.enc');if(!b||!meta)throw new Error('Belum ada backup di cloud.');
  const zip=await CF.decrypt(b,pass,i=>onP('Mendekripsi',i,'…')),v=await verifyBackup(zip,onP);
  if(!v.ok)throw new Error('Backup cloud tidak valid: '+v.errors[0]);return{v,meta};
}
async function clPlan(){
  const remote=await clRemoteMeta(),st=await DB.getSetting('cloud:state',null),fp=await clFp(),c=await clCounts();
  const hasLocal=Object.values(c).some(n=>n>0);return{action:clDecide({remote,st,fp,hasLocal}),remote,st,fp,counts:c};
}
function askPass(twice,msg){
  return new Promise(res=>{
    const s=sheet(`<h3>Kata sandi enkripsi cloud</h3><p class="mut">${msg}</p><br><input id="cp1" type="password" autocomplete="off" placeholder="Kata sandi (min. 8 karakter)">${twice?'<input id="cp2" type="password" autocomplete="off" placeholder="Ulangi kata sandi">':''}<p class="err2" id="cpe"></p><div class="row"><button class="btn" id="cpo">Lanjut</button><button class="btn alt" id="cpc">Batal</button></div>`);
    s.onclick=e=>{if(e.target===s){closeSheet();res(null)}};
    $('#cpc').onclick=()=>{closeSheet();res(null)};
    $('#cpo').onclick=()=>{const v=$('#cp1').value;
      if(v.length<8)return $('#cpe').textContent='Minimal 8 karakter.';
      if(twice&&v!==$('#cp2').value)return $('#cpe').textContent='Ulangi kata sandi tidak sama.';
      closeSheet();res(v)};
  });
}
views.cloud=async()=>{
  const c=await cl.cfg(),s=c?await cl.getSess():null,st=await DB.getSetting('cloud:state',null);
  let h=`<div class="card"><a href="#/pengaturan" class="mut item">‹ Kembali</a><h2 style="margin:10px 0">☁️ Cloud Backup</h2><p class="mut">Opsional. Aplikasi tetap berfungsi penuh tanpa internet dan tanpa cloud. Cadangan dienkripsi di perangkat dengan kata sandi Anda sebelum diunggah.</p></div>`;
  if(!c)h+=`<div class="card"><h3>1. Hubungkan proyek Supabase Anda</h3><p class="mut">Buat proyek gratis di supabase.com, jalankan <b>docs/supabase-setup.sql</b>, lalu salin Project URL dan kunci <b>anon/publishable</b>.<br>⚠️ JANGAN memasukkan kunci service_role / secret.</p><br><label>Project URL<input id="cu" placeholder="https://xxxx.supabase.co" autocomplete="off"></label><label>Kunci anon / publishable<input id="ck" autocomplete="off"></label><button class="btn" id="csv">Simpan</button><p class="err2" id="cer"></p></div>`;
  else if(!s)h+=`<div class="card"><h3>2. Masuk ke akun pribadi</h3><p class="mut">Proyek: ${esc(c.url)}</p><br><label>Email<input id="ce" type="email" autocomplete="username"></label><label>Kata sandi akun<input id="cw" type="password" autocomplete="current-password"></label><div class="row"><button class="btn" id="cin">Masuk</button><button class="btn alt" id="cup">Daftar</button></div><p class="err2" id="cer"></p></div><div class="card"><button class="lnk" id="crm">Ganti proyek</button></div>`;
  else h+=`<div class="card"><p>Masuk sebagai <b>${esc(s.email||'')}</b></p><p class="mut">Sinkron terakhir: ${st?new Date(st.at).toLocaleString('id-ID'):'belum pernah'}</p><br>
    <label><input type="checkbox" id="cp"> Sertakan foto</label><label><input type="checkbox" id="cv"> Sertakan video</label><p class="mut">Paket gratis membatasi berkas 50 MB. Disarankan hanya teks.</p><br>
    <button class="btn full" id="csy">🔄 Sinkronkan</button><div class="row" style="margin-top:10px"><button class="btn alt" id="cbk">⬆️ Backup ke cloud</button><button class="btn alt" id="crs">⬇️ Pulihkan dari cloud</button></div><p class="mut" id="cst"></p></div>
    <div class="card"><button class="btn del" id="cso">Keluar</button> <button class="lnk" id="crm">Ganti proyek</button></div>`;
  app.innerHTML=h;
  const say=t=>{const e=$('#cst')||$('#cer');if(e)e.textContent=t},prog=(l,i,n)=>say(`${l} ${i}/${n}`);
  const run=async f=>{try{await f()}catch(e){say('❌ '+errMsg(e))}};
  if($('#crm'))$('#crm').onclick=async()=>{if(confirm('Hapus pengaturan & sesi cloud dari perangkat ini? (Data di cloud tidak dihapus)')){await cl.setSess(null);await DB.del('settings','cloud:cfg');await DB.del('settings','cloud:state');route()}};
  if(!c){$('#csv').onclick=()=>run(async()=>{await cl.setCfg($('#cu').value,$('#ck').value);route()});return}
  if(!s){
    const go=up=>run(async()=>{const e=$('#ce').value.trim(),w=$('#cw').value;if(!e||w.length<6)return say('Isi email dan kata sandi (min. 6 karakter).');
      say('Menghubungi server…');const r=up?await cl.signUp(e,w):await cl.signIn(e,w);
      if(!r)return say('Akun dibuat. Cek email untuk konfirmasi, lalu tekan Masuk.');route()});
    $('#cin').onclick=()=>go(false);$('#cup').onclick=()=>go(true);return}
  $('#cso').onclick=async()=>{await cl.signOut();route()};
  const upload=async()=>{const pass=await askPass(true,'Kata sandi ini mengenkripsi cadangan. Tidak disimpan di mana pun; jika lupa, cadangan cloud tidak bisa dibuka.');if(!pass)return;
    if(!confirm('Kirim cadangan TERENKRIPSI ke akun cloud Anda sekarang?'))return;
    const m=await clBackup({photo:$('#cp').checked,video:$('#cv').checked,pass,onP:prog});say('✓ Backup selesai ('+fsize(m.size)+').')};
  const download=async()=>{const pass=await askPass(false,'Masukkan kata sandi enkripsi cloud.');if(!pass)return;say('Mengunduh…');
    const r=await clDownload(pass,prog);say('');await bkRestoreSheet(r.v,{label:'Backup cloud',after:async()=>DB.setSetting('cloud:state',{rev:r.meta.rev,fp:await clFp(),at:Date.now()})})};
  $('#cbk').onclick=()=>run(upload);$('#crs').onclick=()=>run(download);
  $('#csy').onclick=()=>run(async()=>{say('Memeriksa cloud…');const d=await clPlan();
    if(d.action==='none')return say('✓ Sudah sinkron.');
    if(d.action==='upload')return upload();
    if(d.action==='download')return download();
    const r=d.remote;say('');
    sheet(`<h3>⚠️ Konflik data</h3><p class="mut">Data di HP ini dan di cloud sama-sama berubah sejak sinkron terakhir. Aplikasi tidak menggabungkan otomatis; pilih salah satu versi.</p>
    <table class="tb"><tr><th></th><th>HP ini</th><th>Cloud</th></tr><tr><td>Diary</td><td>${d.counts.diary}</td><td>${r.counts?.diary??'?'}</td></tr><tr><td>Foto/video</td><td>${d.counts.media}</td><td>${r.counts?.media??'?'}</td></tr><tr><td>Waktu</td><td>sekarang</td><td>${new Date(r.created).toLocaleString('id-ID')}</td></tr><tr><td>Perangkat</td><td>ini</td><td>${esc(r.device||'?')}</td></tr></table>
    <button class="btn full" id="cfl">Pakai versi HP (timpa cloud)</button><br><br><button class="btn del full" id="cfr">Pakai versi cloud (timpa HP)</button><br><br><button class="btn alt full" id="cfx">Batal, putuskan nanti</button>`);
    $('#cfx').onclick=closeSheet;$('#cfl').onclick=()=>{closeSheet();run(upload)};$('#cfr').onclick=()=>{closeSheet();run(download)}});
};
