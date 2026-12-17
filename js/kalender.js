/* Tahap 12: kalender bulanan, penanda cerita, buka diary lewat tanggal, peristiwa penting, ulang tahun (berulang tiap tahun) */
let selD='';
const evOn=(ev,k)=>ev.filter(x=>x.date===k||(x.type==='ulangtahun'&&x.date.slice(5)===k.slice(5)&&x.date<=k));
const evLabel=(x,k)=>x.type==='ulangtahun'?`🎂 ${esc(x.title)}${k.slice(0,4)>x.date.slice(0,4)?' — ulang tahun ke-'+(k.slice(0,4)-x.date.slice(0,4)):''}`:`📌 ${esc(x.title)}`;
const upcoming=(ev,n=30)=>{const o=[];for(let i=0;i<n;i++){const k=iso(nowMs()+i*864e5);evOn(ev,k).forEach(x=>o.push({k,x,i}))}return o};

function evSheet(k,x){
  sheet(`<h3>${x?'Ubah acara':'Acara baru'}</h3><br><label>Jenis<select id="et"><option value="peristiwa" ${x?.type!=='ulangtahun'?'selected':''}>📌 Peristiwa penting</option><option value="ulangtahun" ${x?.type==='ulangtahun'?'selected':''}>🎂 Ulang tahun (berulang tiap tahun)</option></select></label>
  <label>Nama / judul<input id="en" maxlength="80" value="${esc(x?.title)}"></label>
  <label>Tanggal (ulang tahun: tanggal lahir)<input id="ed" type="date" value="${x?.date||k}"></label>
  <label>Catatan<textarea id="eo" style="min-height:90px">${esc(x?.note)}</textarea></label>
  <div class="row"><button class="btn" id="es">Simpan</button>${x?'<button class="btn del" id="ex">Hapus</button>':''}<button class="btn alt" id="ec">Tutup</button></div>`);
  $('#ec').onclick=closeSheet;
  $('#es').onclick=async()=>{const title=$('#en').value.trim(),date=$('#ed').value;if(!title||!date)return alert('Isi nama dan tanggal dulu.');
    try{await Data.save('events',{id:x?.id,type:$('#et').value,title,date,note:$('#eo').value.trim(),created:x?.created||Date.now()});selD=date;calM=new Date(date+'T00:00');route()}catch(e){alert('Gagal menyimpan: '+errMsg(e))}};
  if(x)$('#ex').onclick=async()=>{if(confirm('Hapus acara ini? Tidak bisa dikembalikan.')){await DB.del('events',x.id);route()}};
}

views.kalender=async()=>{
  const [dr,ev]=await Promise.all([Data.list('diary'),Data.list('events')]);
  const m=calM,y=m.getFullYear(),mo=m.getMonth(),first=new Date(y,mo,1).getDay(),n=new Date(y,mo+1,0).getDate(),has=new Set(dr.map(e=>e.date)),td=today();
  let c=['M','S','S','R','K','J','S'].map(x=>`<span class="h">${x}</span>`).join('')+'<span></span>'.repeat(first);
  for(let d=1;d<=n;d++){const k=`${y}-${String(mo+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    c+=`<button class="d ${has.has(k)?'has':''} ${evOn(ev,k).length?'ev':''} ${k===td?'today':''} ${k===selD?'sel':''}" data-d="${k}" aria-label="${dstr(k)}"><span>${d}</span></button>`}
  const up=upcoming(ev).slice(0,5);
  app.innerHTML=`<div class="card"><div class="row between"><button class="btn alt" id="pv" aria-label="Bulan lalu">‹</button><h2 style="margin:0">${m.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</h2><button class="btn alt" id="nx" aria-label="Bulan depan">›</button></div><br><div class="cal">${c}</div>
  <p class="mut" style="margin-top:10px">Latar pink = ada cerita • titik ungu = ada acara</p></div>
  <div class="card"><h3>Akan datang (30 hari)</h3>${up.length?up.map(u=>`<p>${u.i===0?'Hari ini':u.i===1?'Besok':dstr(u.k)} — ${evLabel(u.x,u.k)}</p>`).join(''):'<p class="mut">Belum ada acara. Ketuk tanggal untuk menambah.</p>'}</div><div id="day"></div>`;
  $('#pv').onclick=()=>{calM=new Date(y,mo-1,1);route()};$('#nx').onclick=()=>{calM=new Date(y,mo+1,1);route()};
  const show=k=>{selD=k;app.querySelectorAll('.d').forEach(b=>b.classList.toggle('sel',b.dataset.d===k));
    const l=dr.filter(e=>e.date===k).sort(byDate),es=evOn(ev,k);
    $('#day').innerHTML=`<h2>${dstr(k)}</h2><div class="row" style="margin-bottom:12px"><a class="btn item" href="#/diary/new/${k}">✍️ Tulis cerita</a><button class="btn alt" id="ae">＋ Acara / ulang tahun</button></div>
    ${es.map(x=>`<button class="card item evb" data-e="${x.id}">${evLabel(x,k)}${x.note?`<p>${esc(x.note.slice(0,80))}</p>`:''}</button>`).join('')}
    ${l.length?l.map(diaryItem).join(''):'<p class="card empty">Belum ada cerita di hari ini.</p>'}`;
    $('#ae').onclick=()=>evSheet(k);app.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>evSheet(k,ev.find(x=>x.id===+b.dataset.e)))};
  app.querySelectorAll('.d').forEach(b=>b.onclick=()=>show(b.dataset.d));
  if(selD)show(selD);
};
