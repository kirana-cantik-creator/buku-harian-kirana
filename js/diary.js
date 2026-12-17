/* Daftar, detail, dan editor diary */
const F={q:'',cat:'',from:'',to:'',fav:false};

async function dList(){
  const all=(await Data.list('diary')).sort(byDate);
  app.innerHTML=`<div class="row between" style="margin-bottom:12px"><h2 style="margin:0">Diary</h2><a class="btn item" href="#/diary/new">+ Tulis</a></div>
  <div class="card"><input id="q" type="search" placeholder="Cari judul atau isi…" value="${esc(F.q)}" aria-label="Cari">
  <div class="row"><select id="fc" aria-label="Kategori"><option value="">Semua kategori</option>${CATS.map(c=>`<option ${F.cat===c?'selected':''}>${c}</option>`).join('')}</select><button class="btn ${F.fav?'':'alt'}" id="ff">⭐ Favorit</button></div>
  <div class="row" style="margin-top:8px"><label>Dari<input id="d1" type="date" value="${F.from}"></label><label>Sampai<input id="d2" type="date" value="${F.to}"></label></div></div><div id="list"></div>`;
  const draw=()=>{const q=F.q.toLowerCase(),r=all.filter(e=>(!F.cat||e.cat===F.cat)&&(!F.fav||e.fav)&&(!F.from||e.date>=F.from)&&(!F.to||e.date<=F.to)&&(!q||((e.title||'')+' '+(e.body||'')).toLowerCase().includes(q)));
    $('#list').innerHTML=r.length?r.map(diaryItem).join(''):`<p class="card empty">${all.length?'Tidak ada cerita yang cocok.':'Belum ada cerita. Ketuk “+ Tulis” untuk memulai.'}</p>`};
  $('#q').oninput=e=>{F.q=e.target.value;draw()};$('#fc').onchange=e=>{F.cat=e.target.value;draw()};
  $('#d1').onchange=e=>{F.from=e.target.value;draw()};$('#d2').onchange=e=>{F.to=e.target.value;draw()};
  $('#ff').onclick=e=>{F.fav=!F.fav;e.target.classList.toggle('alt',!F.fav);draw()};
  draw();
}

async function dView(id){
  const e=await Data.get('diary',id);if(!e){location.hash='#/diary';return}
  const md=(await Data.list('media')).filter(m=>m.diaryId===id).sort((a,b)=>a.created-b.created),dc=e.deco||{};
  app.innerHTML=`<div class="card page" id="pg" style="${decoStyle(dc)}"><div class="row between"><a href="#/diary" class="mut item">‹ Kembali</a><button class="btn alt" id="fv">${e.fav?'⭐ Favorit':'☆ Favorit'}</button></div>
  <h2 style="margin-top:12px">${esc(e.title||'Tanpa judul')}</h2><p class="mut">${dstr(e.date)}${e.time?', '+esc(e.time):''}${e.cat?' • '+esc(e.cat):''} ${MOODS[e.mood]||''}${e.mood?' '+esc(LEG[e.mood]||e.mood):''}</p><p class="body">${esc(e.body)}</p><div class="deco" id="dl">${decoHTML(dc.items)}</div></div>
  ${md.length?'<div class="card"><h3>Lampiran</h3><br><div class="grid" id="att"></div></div>':''}
  <div class="row"><a class="btn item" href="#/diary/edit/${id}">Edit</a><button class="btn alt" id="dc">🎀 Dekorasi</button><a class="btn alt item" href="#/ekspor/cerita/${id}">📄 PDF</a><button class="btn del" id="del">Hapus</button></div><div id="dtool"></div>`;
  if(md.length)renderGrid($('#att'),md);
  $('#fv').onclick=async()=>{const f=await Data.favToggle(id);$('#fv').textContent=f?'⭐ Favorit':'☆ Favorit'};
  $('#dc').onclick=()=>decoEditor(id,dc);
  $('#del').onclick=async()=>{if(confirm('Hapus cerita ini? Cerita yang dihapus tidak bisa dikembalikan. Foto/video terlampir tetap ada di Album.')){await Data.delDiary(id);location.hash='#/diary'}};
}

async function dEdit(id,pd){
  const isNew=!id,dk=isNew?'new':'e'+id;let e=isNew?{}:await Data.get('diary',id);
  if(!isNew&&!e){location.hash='#/diary';return}
  const dr=await Data.draftGet(dk);let msg='';
  if(dr){e={...e,...dr};msg='Draft dipulihkan. <button class="lnk" id="dd" type="button">Buang draft</button>'}
  const now=new Date(),v={date:e.date||pd||iso(now),time:e.time||now.toTimeString().slice(0,5),cat:e.cat||'Harian',mood:e.mood||'',title:e.title||'',body:e.body||''};
  let mood=LEG[v.mood]||v.mood,pend=[],tmr;
  app.innerHTML=`<div class="card"><div class="row between"><h2 style="margin:0">${isNew?'Cerita baru':'Edit cerita'}</h2><span class="mut" id="ds"></span></div><p class="mut" id="dm">${msg}</p>
  <input id="ti" placeholder="Judul cerita" maxlength="120" value="${esc(v.title)}" aria-label="Judul">
  <div class="row"><label>Tanggal<input id="dt" type="date" value="${v.date}"></label><label>Jam<input id="tm" type="time" value="${v.time}"></label></div>
  <label>Kategori<select id="ct">${CATS.map(c=>`<option ${v.cat===c?'selected':''}>${c}</option>`).join('')}</select></label>
  <p class="mut">Mood hari ini</p><div class="moods" id="mo">${MOOD7.concat(mood&&!MOOD7.includes(mood)?[mood]:[]).map(k=>[k,MOODS[k]]).map(([k,m])=>`<button type="button" data-m="${k}" class="${mood===k?'on':''}" aria-label="${k}" title="${k}">${m}</button>`).join('')}</div>
  <textarea id="bd" placeholder="Ceritakan harimu…" aria-label="Isi cerita">${esc(v.body)}</textarea>
  <label>Lampirkan foto/video<input id="fl" type="file" accept="image/*,video/*" multiple></label><p class="mut" id="pf"></p></div><div class="pad"></div>
  <div class="bar"><button class="btn" id="sv">Simpan</button><a class="btn alt item" href="#/diary${isNew?'':'/view/'+id}">Batal</a></div>`;
  const get=()=>({title:$('#ti').value.trim(),body:$('#bd').value,date:$('#dt').value||iso(new Date()),time:$('#tm').value,cat:$('#ct').value,mood});
  const flush=async()=>{clearTimeout(tmr);if(!$('#ti'))return;const f=get();if(f.title||f.body.trim()){await Data.draftSave(dk,f);const s=$('#ds');if(s)s.textContent='Draft tersimpan'}};
  const later=()=>{clearTimeout(tmr);$('#ds').textContent='…';tmr=setTimeout(flush,800)};
  window.flushDraft=flush;
  ['#ti','#bd','#dt','#tm','#ct'].forEach(s=>$(s).addEventListener('input',later));
  $('#mo').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;mood=mood===b.dataset.m?'':b.dataset.m;$('#mo').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.m===mood));later()};
  $('#fl').onchange=ev=>{pend=[...ev.target.files].filter(f=>/^(image|video)\//.test(f.type));$('#pf').textContent=pend.length?`${pend.length} file akan dilampirkan (${fsize(pend.reduce((s,f)=>s+f.size,0))})`:''};
  if($('#dd'))$('#dd').onclick=async()=>{window.flushDraft=null;await Data.draftDel(dk);route()};
  $('#sv').onclick=async()=>{const f=get();if(!f.title&&!f.body.trim())return alert('Isi judul atau cerita dulu.');
    $('#sv').disabled=true;clearTimeout(tmr);window.flushDraft=null;
    try{
      const nid=await Data.save('diary',{...f,id:e.id,created:e.created||Date.now(),fav:e.fav||false,updated:Date.now()});
      await Data.draftDel(dk);const bad=[];
      for(const file of pend){try{await addMediaFile(file,{diaryId:nid})}catch(x){bad.push(file.name+': '+errMsg(x))}}
      if(bad.length)alert('Cerita tersimpan, tetapi sebagian lampiran gagal:\n'+bad.join('\n'));
      location.hash='#/diary/view/'+nid;
    }catch(x){alert('Gagal menyimpan: '+errMsg(x));$('#sv').disabled=false;window.flushDraft=flush}};
}

views.diary=async p=>{
  if(p[1]==='view')return dView(+p[2]);
  if(p[1]==='new')return dEdit(0,/^\d{4}-\d{2}-\d{2}$/.test(p[2]||'')?p[2]:'');
  if(p[1]==='edit')return dEdit(+p[2]);
  return dList();
};
