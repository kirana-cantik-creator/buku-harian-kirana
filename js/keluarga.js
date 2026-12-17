/* Tahap 13: kenangan keluarga. Album Ayah/Ibu/Kirana/Keluarga/Liburan/Ulang Tahun = foto+video (media.album) + catatan (store memories). */
function noteSheet(alb,n){
  sheet(`<h3>${n?'Ubah catatan':'Catatan baru'}</h3><br><label>Judul<input id="nt" maxlength="100" value="${esc(n?.title)}"></label>
  <label>Tanggal kenangan<input id="nd" type="date" value="${n?.date||iso(nowMs())}"></label>
  <label>Catatan<textarea id="nx" style="min-height:160px">${esc(n?.text)}</textarea></label>
  <div class="row"><button class="btn" id="ns">Simpan</button>${n?'<button class="btn del" id="nl">Hapus</button>':''}<button class="btn alt" id="nc">Tutup</button></div>`);
  $('#nc').onclick=closeSheet;
  $('#ns').onclick=async()=>{const title=$('#nt').value.trim(),text=$('#nx').value;if(!title&&!text.trim())return alert('Isi judul atau catatan dulu.');
    try{await Data.save('memories',{id:n?.id,album:alb,title,text,date:$('#nd').value,created:n?.created||Date.now()});route()}catch(e){alert('Gagal menyimpan: '+errMsg(e))}};
  if(n)$('#nl').onclick=async()=>{if(confirm('Hapus catatan ini? Tidak bisa dikembalikan.')){await DB.del('memories',n.id);route()}};
}
views.keluarga=async p=>{
  const a=ALB[p[1]],[md,mem]=await Promise.all([Data.list('media'),Data.list('memories')]);
  if(!a){
    app.innerHTML=`<h2 style="margin-bottom:12px">Kenangan Keluarga</h2><div class="famgrid">${Object.entries(ALB).map(([k,v])=>`<a class="card item fam" href="#/keluarga/${k}"><span>${v[0]}</span><h3>${v[1]}</h3><p>${md.filter(m=>m.album===k).length} foto/video • ${mem.filter(n=>n.album===k).length} catatan</p></a>`).join('')}</div>
    <p class="mut">Foto dan video bisa ditambahkan dari dalam album, atau dari menu Album lalu ketuk file → “Album keluarga”.</p>`;return}
  const mm=md.filter(m=>m.album===p[1]).sort((x,y)=>y.created-x.created),nn=mem.filter(n=>n.album===p[1]).sort((x,y)=>(y.date||'').localeCompare(x.date||''));
  app.innerHTML=`<a href="#/keluarga" class="mut item">‹ Kembali</a><h2 style="margin:10px 0">${a[0]} ${a[1]}</h2>
  <div class="row" style="margin-bottom:14px"><label class="btn upl" style="flex:1;margin:0">＋ Foto/Video<input id="f" type="file" accept="image/*,video/*" multiple hidden></label><button class="btn alt" id="an" style="flex:1">＋ Catatan</button></div>
  <h3 style="margin-bottom:8px">Catatan kenangan</h3>${nn.length?nn.map(n=>`<button class="card item evb" data-n="${n.id}"><h3>${esc(n.title||'Tanpa judul')}</h3><p>${n.date?dstr(n.date):''}</p><p>${esc((n.text||'').slice(0,100))}</p></button>`).join(''):'<p class="card empty">Belum ada catatan.</p>'}
  <h3 style="margin:6px 0 8px">Foto dan video</h3><div class="card">${mm.length?'<div class="grid" id="g"></div>':'<p class="empty">Belum ada foto atau video.</p>'}</div>`;
  if(mm.length)renderGrid($('#g'),mm);
  $('#f').onchange=e=>{uploadSheet([...e.target.files],p[1]);e.target.value=''};
  $('#an').onclick=()=>noteSheet(p[1]);
  app.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>noteSheet(p[1],nn.find(x=>x.id===+b.dataset.n)));
};
