/* Tahap 16: antarmuka ekspor PDF (satu cerita / seluruh / per bulan / per tahun; A4 atau Buku A5) */
const _mc=document.createElement('canvas').getContext('2d');
const pdfMeasure=(f,z,t)=>{_mc.font=PF[f](z);return _mc.measureText(t).width};
async function pdfPrefetchDims(ids,onP){
  const dims={};let i=0;
  for(const id of ids){onP('Menyiapkan foto',++i,ids.length);
    try{const b=(await DB.get('blobs',id))?.blob,bm=await createImageBitmap(b);dims[id]={w:bm.width,h:bm.height};bm.close&&bm.close()}catch{}}
  return dims;
}
async function exportPDF(entries,o){
  const media=await Data.list('media'),mediaOf=e=>media.filter(m=>m.diaryId===e.id).sort((a,b)=>a.created-b.created);
  const ids=o.photos?[...new Set(entries.flatMap(e=>mediaOf(e)).filter(m=>m.type==='photo').map(m=>m.id))]:[];
  const dims=await pdfPrefetchDims(ids,o.onP),owner=await DB.getSetting('name','Kirana');
  const L=pdfLayout(entries,{...o,measure:pdfMeasure,mediaOf,dims}),d=dims;
  const load=async id=>{try{const b=(await DB.get('blobs',id)).blob,w=d[id]?.w||0;return await createImageBitmap(b,w>1800?{resizeWidth:1800,resizeQuality:'high'}:undefined)}catch{return null}};
  const blob=await pdfRender(L,{title:o.title,owner},{load,onP:(i,n)=>o.onP('Membuat halaman',i,n)});
  return{blob,pages:L.pages.length};
}
views.ekspor=async p=>{
  const all=(await Data.list('diary')).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))||a.id-b.id),sid=p[1]==='cerita'?+p[2]:0,single=sid?all.find(e=>e.id===sid):null;
  if(sid&&!single){location.hash='#/diary';return}
  const years=[...new Set(all.map(e=>e.date.slice(0,4)))].sort(),now=today();
  app.innerHTML=`<div class="card"><a href="${sid?'#/diary/view/'+sid:'#/pengaturan'}" class="mut item">‹ Kembali</a><h2 style="margin:10px 0">📄 Ekspor PDF</h2>
  ${single?`<p>Satu cerita: <b>${esc(single.title||'Tanpa judul')}</b></p>`:`<p class="mut">${all.length} cerita tersimpan.</p><label>Cakupan<select id="sc"><option value="all">Seluruh diary</option><option value="month">Per bulan</option><option value="year">Per tahun</option></select></label>
  <label id="lm" hidden>Bulan<input type="month" id="mm" value="${now.slice(0,7)}"></label><label id="ly" hidden>Tahun<select id="yy">${(years.length?years:[now.slice(0,4)]).map(y=>`<option>${y}</option>`).join('')}</select></label>`}
  <label>Ukuran halaman<select id="sz"><option value="a4">A4 (21 × 29,7 cm)</option><option value="buku">Ukuran buku (A5, 14,8 × 21 cm)</option></select></label>
  <label><input type="checkbox" id="ph" checked> Sertakan foto</label><label><input type="checkbox" id="cv" ${single?'':'checked'}> Cover khusus Buku Harian Kirana</label>${single?'':'<label><input type="checkbox" id="tc" checked> Daftar isi</label>'}
  <button class="btn full" id="go">Buat PDF</button><p class="mut" id="pg"></p><div id="res"></div></div>
  <div class="card"><p class="mut">Teks di PDF berupa gambar, jadi tidak bisa diseleksi/dicari. Video tidak bisa dicetak (hanya dicantumkan namanya). File PDF TIDAK terenkripsi meski PIN aktif; simpan dengan hati-hati.</p></div>`;
  if(!single){const f=()=>{const v=$('#sc').value;$('#lm').hidden=v!=='month';$('#ly').hidden=v!=='year'};$('#sc').onchange=f;f()}
  $('#go').onclick=async()=>{
    let ents,title,tag;
    if(single){ents=[single];title=single.title||'Satu cerita';tag='cerita-'+single.date}
    else{const v=$('#sc').value;
      if(v==='month'){const m=$('#mm').value;ents=all.filter(e=>e.date.startsWith(m));const[yy,mo]=m.split('-');title=`${BULAN[+mo-1]} ${yy}`;tag=m}
      else if(v==='year'){const y=$('#yy').value;ents=all.filter(e=>e.date.startsWith(y));title='Tahun '+y;tag=y}
      else{ents=all;title='Seluruh Cerita';tag='lengkap'}}
    if(!ents.length)return $('#pg').textContent='Tidak ada cerita pada periode ini.';
    $('#go').disabled=true;$('#res').innerHTML='';
    try{
      const r=await exportPDF(ents,{size:$('#sz').value,photos:$('#ph').checked,cover:$('#cv').checked,toc:!single&&$('#tc').checked,title,onP:(l,i,n)=>$('#pg').textContent=`${l} ${i}/${n}`});
      $('#pg').textContent=`✓ Selesai: ${r.pages} halaman.`;$('#res').innerHTML=saveLink(r.blob,`buku-harian-kirana-${tag}.pdf`);
    }catch(e){$('#pg').textContent='Gagal: '+errMsg(e)}
    $('#go').disabled=false;
  };
};
