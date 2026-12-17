/* Tahap 14: surat masa depan. Surat terkunci TIDAK dimasukkan ke layar sama sekali sebelum tanggalnya, dan setelah tanggal
   baru terbuka lewat tombol + konfirmasi. Penjaga mundurnya jam: tanggal "hari ini" tidak pernah lebih kecil dari yang pernah tercatat. */
const ENV={sealed:'💌',ready:'✉️',opened:'📜'};
const lState=l=>l.openedAt?'opened':l.openDate<=today()?'ready':'sealed';

async function sEdit(){
  const tm=iso(nowMs()+864e5);
  app.innerHTML=`<div class="card"><a href="#/surat" class="mut item">‹ Kembali</a><h2 style="margin:10px 0">Surat baru</h2>
  <label>Untuk siapa<input id="st" list="rc" maxlength="60" placeholder="Kirana di masa depan" aria-label="Penerima"></label><datalist id="rc"><option value="Kirana di masa depan"><option value="Ayah"><option value="Ibu"><option value="Keluarga"><option value="Sahabat"></datalist>
  <label>Judul<input id="sj" maxlength="100"></label><label>Isi surat<textarea id="sb" placeholder="Tulis suratmu…"></textarea></label>
  <label>Boleh dibuka pada<input id="sd" type="date" min="${tm}"></label>
  <div class="row"><button class="btn alt" data-y="1">+1 tahun</button><button class="btn alt" data-y="5">+5 tahun</button><button class="btn alt" data-y="10">+10 tahun</button></div><br>
  <p class="mut">Setelah disimpan, surat tidak bisa dibaca atau diubah sampai tanggal buka. Tanggal mengikuti jam perangkat.</p><br>
  <button class="btn full" id="ss">💌 Segel surat</button></div>`;
  app.querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{const d=new Date(nowMs());d.setFullYear(d.getFullYear()+ +b.dataset.y);$('#sd').value=iso(d)});
  $('#ss').onclick=async()=>{const to=$('#st').value.trim()||'Kirana di masa depan',body=$('#sb').value,od=$('#sd').value;
    if(!body.trim())return alert('Isi surat masih kosong.');
    if(!od||od<=today())return alert('Pilih tanggal buka setelah hari ini.');
    if(!confirm(`Segel surat untuk ${to}? Surat baru bisa dibuka pada ${dstr(od)}.`))return;
    try{const id=await Data.save('letters',{to,title:$('#sj').value.trim(),body,openDate:od,created:nowMs(),openedAt:null});location.hash='#/surat/lihat/'+id}catch(e){alert('Gagal menyimpan: '+errMsg(e))}};
}

async function sView(id){
  const l=await Data.get('letters',id);if(!l){location.hash='#/surat';return}
  const s=lState(l),del=async()=>{if(confirm(s==='sealed'?'Hapus surat yang masih tersegel? Isinya tidak akan pernah bisa dibaca lagi.':'Hapus surat ini? Tidak bisa dikembalikan.')){await DB.del('letters',id);location.hash='#/surat'}};
  if(s==='sealed'){
    app.innerHTML=`<div class="card env-big sealed"><a href="#/surat" class="mut item">‹ Kembali</a><div class="ee">💌</div><h2>Untuk ${esc(l.to)}</h2><p class="mut">Ditulis ${dstr(l.created)}</p><p>🔒 Terkunci sampai<br><b>${dstr(l.openDate)}</b></p><div id="cd" class="cd"></div></div><button class="btn del full" id="sx">Hapus surat</button>`;
    $('#sx').onclick=del;
    const tick=()=>{const ms=new Date(l.openDate+'T00:00')-nowMs();if(ms<=0){route();return}
      const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4),c=Math.floor(ms%6e4/1e3);
      const e=$('#cd');if(e)e.innerHTML=`<b>${d}</b> hari <b>${h}</b> jam <b>${m}</b> menit <b>${c}</b> detik`};
    tick();timer=setInterval(tick,1000);return;
  }
  if(!l.openedAt){
    app.innerHTML=`<div class="card env-big ready"><a href="#/surat" class="mut item">‹ Kembali</a><div class="ee">✉️</div><h2>Untuk ${esc(l.to)}</h2><p>Sudah waktunya! Surat ini boleh dibuka.</p><br><button class="btn" id="so">Buka amplop</button></div>`;
    $('#so').onclick=async()=>{if(l.openDate>today())return route();if(!confirm('Buka surat sekarang? Setelah dibuka, surat tidak bisa disegel lagi.'))return;
      const r=await DB.get('letters',id);r.openedAt=nowMs();await DB.put('letters',r);route()};return;
  }
  app.innerHTML=`<div class="card letter"><a href="#/surat" class="mut item">‹ Kembali</a><p class="mut" style="margin-top:10px">Untuk ${esc(l.to)} • ditulis ${dstr(l.created)} • dibuka ${dstr(l.openedAt)}</p>${l.title?`<h2>${esc(l.title)}</h2>`:''}<p class="body">${esc(l.body)}</p></div><button class="btn del full" id="sx">Hapus surat</button>`;
  $('#sx').onclick=del;
}

views.surat=async p=>{
  if(p[1]==='baru')return sEdit();
  if(p[1]==='lihat')return sView(+p[2]);
  const L=(await Data.list('letters')).sort((a,b)=>a.openDate.localeCompare(b.openDate));
  app.innerHTML=`<div class="row between" style="margin-bottom:12px"><h2 style="margin:0">Surat Masa Depan</h2><a class="btn item" href="#/surat/baru">+ Tulis</a></div>`+
  (L.length?L.map(l=>{const s=lState(l);return `<a class="card item env ${s}" href="#/surat/lihat/${l.id}"><span class="ee">${ENV[s]}</span><div><h3>Untuk ${esc(l.to)}</h3><p>${s==='sealed'?`Terkunci sampai ${dstr(l.openDate)} • ${daysTo(l.openDate)} hari lagi`:s==='ready'?'Sudah waktunya! Ketuk untuk membuka':`${esc(l.title||'Tanpa judul')} • dibuka ${dstr(l.openedAt)}`}</p></div></a>`}).join(''):'<p class="card empty">Belum ada surat. Tulis surat untuk dirimu atau keluargamu di masa depan.</p>');
};
