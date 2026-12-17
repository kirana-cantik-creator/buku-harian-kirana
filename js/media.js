const FR={none:'Tanpa bingkai',polaroid:'Polaroid',pink:'Pink',lav:'Lavender',dotted:'Putus-putus'};
/* Album foto & video: thumbnail, pratinjau, keterangan, hubungan ke diary, ukuran file, batas ruang */
const snap=(el,w,h)=>{const s=Math.min(1,320/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
  c.getContext('2d').drawImage(el,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.7))};
async function mkThumb(f){let u;try{
  if(f.type.startsWith('image')){const b=await createImageBitmap(f),t=await snap(b,b.width,b.height);b.close&&b.close();return t}
  u=URL.createObjectURL(f);const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=u;
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no;setTimeout(no,5000)});
  v.currentTime=Math.min(1,(v.duration||2)/2);await new Promise(r=>{v.onseeked=r;setTimeout(r,2000)});
  return v.videoWidth?await snap(v,v.videoWidth,v.videoHeight):null;
}catch{return null}finally{u&&URL.revokeObjectURL(u)}}

async function addMediaFile(f,o={}){
  const type=f.type.startsWith('video')?'video':f.type.startsWith('image')?'photo':null;
  if(!type)throw new Error('Format tidak didukung');
  const meta={type,name:f.name,mime:f.type,size:f.size,created:Date.now(),diaryId:o.diaryId||null,album:o.album||'',frame:'none',cap:o.cap||'',thumb:await mkThumb(f)};
  await Sec.seal(meta,['cap']);return DB.addMedia(meta,f);
}

async function renderGrid(el,list){
  el.innerHTML=list.map(m=>`<div class="cell fr-${FR[m.frame]?m.frame:'none'}" data-id="${m.id}" role="button" tabindex="0"><img alt="${esc(m.cap||m.name)}" hidden><span class="ph">${m.type==='video'?'🎬':'🖼️'}</span>${m.type==='video'?`<b class="tag">▶ ${fsize(m.size)}</b>`:''}</div>`).join('');
  for(const m of list){const c=el.querySelector(`[data-id="${m.id}"]`);if(!c)continue;c.onclick=()=>openMedia(m.id);c.onkeydown=e=>{if(e.key==='Enter')openMedia(m.id)};
    const b=m.thumb||(m.type==='photo'?(await DB.get('blobs',m.id))?.blob:null); /* data lama (Tahap 5) belum punya thumbnail */
    if(b&&c.isConnected){const i=c.querySelector('img');i.src=url(b);i.hidden=false;c.querySelector('.ph').hidden=true}}
}

async function openMedia(id){
  const m=await Data.get('media',id);if(!m)return;
  const bl=(await DB.get('blobs',id))?.blob,ds=(await Data.list('diary')).sort(byDate);
  sheet(`<div class="row between"><h3>${m.type==='video'?'Video':'Foto'}</h3><button class="btn alt" id="mx">Tutup</button></div>
  <div id="frv" class="fr-${FR[m.frame]?m.frame:'none'}">${bl?(m.type==='video'?`<video src="${url(bl)}" controls playsinline></video>`:`<img class="big" src="${url(bl)}" alt="${esc(m.cap||m.name)}">`):'<p class="empty">File tidak ditemukan.</p>'}</div>
  <p class="mut">${esc(m.name)} • ${fsize(m.size)} • ${dstr(m.created)}</p><br>
  <label>Keterangan<input id="mc" maxlength="200" value="${esc(m.cap)}"></label>
  <label>Diary terkait<select id="mdy"><option value="">Tidak dihubungkan</option>${ds.map(d=>`<option value="${d.id}" ${d.id===m.diaryId?'selected':''}>${esc(d.date)} — ${esc(d.title||'Tanpa judul')}</option>`).join('')}</select></label>
  <label>Bingkai foto<select id="mfr">${Object.entries(FR).map(([k,n])=>`<option value="${k}" ${k===(m.frame||'none')?'selected':''}>${n}</option>`).join('')}</select></label>
  <label>Album keluarga<select id="mal"><option value="">Tidak ada</option>${Object.entries(ALB).map(([k,a])=>`<option value="${k}" ${k===m.album?'selected':''}>${a[1]}</option>`).join('')}</select></label>
  <div class="row"><button class="btn" id="ms">Simpan</button><button class="btn del" id="mdl">Hapus</button></div>`);
  $('#mx').onclick=closeSheet;$('#mfr').onchange=e=>{$('#frv').className='fr-'+e.target.value};
  $('#ms').onclick=async()=>{try{await Data.save('media',{...m,cap:$('#mc').value.trim(),diaryId:+$('#mdy').value||null,frame:$('#mfr').value,album:$('#mal').value});route()}catch(e){alert('Gagal menyimpan: '+errMsg(e))}};
  $('#mdl').onclick=async()=>{if(confirm(`Hapus ${m.type==='video'?'video':'foto'} ini? Tidak bisa dikembalikan.`)){await Data.delMedia(id);route()}};
}

async function uploadSheet(files,alb=''){
  files=files.filter(f=>/^(image|video)\//.test(f.type));if(!files.length)return alert('Pilih file foto atau video.');
  const total=files.reduce((s,f)=>s+f.size,0),qa=await quota();
  if(qa&&total>(qa.q-qa.u)*.95)return alert(`Ruang penyimpanan tidak cukup. Dibutuhkan ${fsize(total)}, tersisa ±${fsize(Math.max(0,qa.q-qa.u))}. Pilih file yang lebih sedikit atau lebih kecil.`);
  const ds=(await Data.list('diary')).sort(byDate);
  sheet(`<h3>Tambah ${files.length} file • ${fsize(total)}</h3><br><div id="ul"></div>
  <label>Hubungkan ke diary<select id="ud"><option value="">Tidak dihubungkan</option>${ds.map(d=>`<option value="${d.id}">${esc(d.date)} — ${esc(d.title||'Tanpa judul')}</option>`).join('')}</select></label>
  <label>Album keluarga<select id="ual"><option value="">Tidak ada</option>${Object.entries(ALB).map(([k,a])=>`<option value="${k}" ${k===alb?'selected':''}>${a[1]}</option>`).join('')}</select></label>
  <div class="row"><button class="btn" id="us">Simpan</button><button class="btn alt" id="uc">Batal</button></div><p id="up" class="mut"></p>`);
  files.forEach((f,i)=>{const d=document.createElement('div');d.className='up';
    d.innerHTML=`${f.type.startsWith('video')?`<video src="${url(f)}" muted preload="metadata"></video>`:`<img src="${url(f)}" alt="">`}<div><b>${esc(f.name)}</b><p class="mut">${fsize(f.size)}</p><input data-i="${i}" placeholder="Keterangan (opsional)" maxlength="200"></div>`;$('#ul').appendChild(d)});
  $('#uc').onclick=closeSheet;
  $('#us').onclick=async()=>{$('#us').disabled=true;const bad=[],did=+$('#ud').value||null,caps=[...document.querySelectorAll('#ul input')].map(i=>i.value.trim());
    for(let i=0;i<files.length;i++){$('#up').textContent=`Menyimpan ${i+1}/${files.length}…`;
      try{await addMediaFile(files[i],{diaryId:did,cap:caps[i],album:$('#ual').value})}catch(e){bad.push(files[i].name+': '+errMsg(e));if(e&&e.name==='QuotaExceededError')break}}
    if(bad.length)alert('Sebagian file gagal disimpan:\n'+bad.join('\n'));route()};
}

let tab='photo';
views.album=async()=>{
  const md=(await Data.list('media')).sort((a,b)=>b.created-a.created),L=md.filter(m=>m.type===tab),qa=await quota(),tot=md.reduce((s,m)=>s+m.size,0);
  app.innerHTML=`<div class="card"><h2>Album</h2><p class="mut">${md.length} file • ${fsize(tot)}${qa?` • browser terpakai ${fsize(qa.u)} dari ±${fsize(qa.q)}`:''}</p><br>
  <label class="btn full upl">＋ Pilih foto / video<input id="f" type="file" accept="image/*,video/*" multiple hidden></label></div>
  <div class="tabs"><button data-t="photo" class="${tab==='photo'?'on':''}">🖼️ Foto</button><button data-t="video" class="${tab==='video'?'on':''}">🎬 Video</button></div>
  <div class="card">${L.length?'<div class="grid" id="g"></div>':`<p class="empty">Belum ada ${tab==='photo'?'foto':'video'}. Pilih file di atas.</p>`}</div>`;
  if(L.length)renderGrid($('#g'),L);
  $('#f').onchange=e=>{uploadSheet([...e.target.files]);e.target.value=''};
  app.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;route()});
};
