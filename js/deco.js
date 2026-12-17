/* Tahap 15: stiker, dekorasi, warna halaman, font, kertas scrapbook. Disimpan di diary.deco (data tata letak, bukan teks cerita). */
const STK={'Bunga':['🌸','🌷','🌹','🌼','🌺'],'Hati':['💗','💖','💕','💜','❤️'],'Bintang':['⭐','🌟','✨','💫'],'Pita':['🎀','🎗️'],'Kupu-kupu':['🦋'],'Scrapbook':['tape:#f7c6d9','tape:#c9b6f0','tape:#ffe9a8','📌','✂️','🧸']};
const STKALL=Object.values(STK).flat();
const BGS=['#ffffff','#fff0f6','#f3ebff','#fff8e1','#e8f6ff','#eafaf1','#ffe9e0'];
const PAT={polos:['Polos','none','auto'],garis:['Bergaris','repeating-linear-gradient(transparent 0 27px,rgba(201,182,240,.55) 27px 28px)','auto'],titik:['Titik-titik','radial-gradient(rgba(244,143,177,.4) 1.5px,transparent 1.5px)','16px 16px'],kotak:['Kotak-kotak','linear-gradient(rgba(201,182,240,.4) 1px,transparent 1px),linear-gradient(90deg,rgba(201,182,240,.4) 1px,transparent 1px)','22px 22px']};
const FONTS={bawaan:['Bawaan','inherit'],serif:['Serif','Georgia,serif'],sans:['Sans','system-ui,sans-serif'],tulisan:['Tulisan tangan','cursive'],mesin:['Mesin ketik','monospace'],santai:['Santai',"'Comic Sans MS','Chalkboard SE',casual"]};
const num=(v,d,a,b)=>{v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d};
/* Semua nilai disaring dari daftar tetap, jadi data rusak tidak bisa menyisipkan kode. */
const decoStyle=d=>{d=d||{};const p=PAT[d.pat]||PAT.polos,f=FONTS[d.font]||FONTS.bawaan;
  return `background-color:${BGS.includes(d.bg)?d.bg:'#ffffff'};background-image:${p[1]};background-size:${p[2]};font-family:${f[1]}`};
const decoHTML=items=>(Array.isArray(items)?items:[]).slice(0,60).map((it,i)=>{
  if(!it||!STKALL.includes(it.k))return'';
  const x=num(it.x,50,0,100),y=num(it.y,20,0,100),s=num(it.s,1,.4,4),r=num(it.r,0,-360,360),h=num(it.h,0,0,360),t=it.k.startsWith('tape:');
  const st=`left:${x}%;top:${y}%;transform:translate(-50%,-50%) rotate(${r}deg);filter:hue-rotate(${h}deg);`+(t?`background:${it.k.slice(5)};width:${70*s}px;height:${22*s}px`:`font-size:${28*s}px`);
  return `<span class="stk${t?' tape':''}" data-i="${i}" style="${st}">${t?'':it.k}</span>`}).join('');

function decoEditor(id,d0){
  const d=JSON.parse(JSON.stringify(d0||{}));d.items=Array.isArray(d.items)?d.items:[];
  let sel=-1,drag=false;const L=$('#dl'),pg=$('#pg'),T=$('#dtool');L.classList.add('edit');
  const draw=()=>{L.innerHTML=decoHTML(d.items);const e=L.querySelector(`[data-i="${sel}"]`);e&&e.classList.add('sel');pg.setAttribute('style',decoStyle(d))};
  T.innerHTML=`<div class="dpanel"><h3>Stiker (ketuk untuk menambah)</h3>${Object.entries(STK).map(([c,l])=>`<p class="mut">${c}</p><div class="stkrow">${l.map(k=>k.startsWith('tape:')?`<button data-add="${k}" class="tp" style="background:${k.slice(5)}" aria-label="Selotip"></button>`:`<button data-add="${k}">${k}</button>`).join('')}</div>`).join('')}
  <h3 style="margin-top:12px">Stiker terpilih (ketuk lalu seret di halaman)</h3><div class="stkrow"><button data-a="big">➕ Besar</button><button data-a="small">➖ Kecil</button><button data-a="rot">↻ Putar</button><button data-a="hue">🎨 Warna</button><button data-a="del">🗑️ Hapus</button></div>
  <h3 style="margin-top:12px">Halaman</h3><div class="stkrow">${BGS.map(c=>`<button data-bg="${c}" class="sw" style="background:${c}" aria-label="Warna ${c}"></button>`).join('')}</div>
  <label>Kertas<select id="dp">${Object.entries(PAT).map(([k,v])=>`<option value="${k}" ${(d.pat||'polos')===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>
  <label>Font<select id="df">${Object.entries(FONTS).map(([k,v])=>`<option value="${k}" ${(d.font||'bawaan')===k?'selected':''}>${v[0]}</option>`).join('')}</select></label>
  <div class="row"><button class="btn" data-a="save">Simpan</button><button class="btn alt" data-a="cancel">Batal</button></div></div><div style="height:46vh"></div>`;
  draw();
  T.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.add){if(d.items.length>=60)return alert('Maksimal 60 stiker per halaman.');d.items.push({k:b.dataset.add,x:50,y:25,s:1,r:0,h:0});sel=d.items.length-1;draw();return}
    if(b.dataset.bg){d.bg=b.dataset.bg;draw();return}
    const a=b.dataset.a,it=d.items[sel];
    if(a==='save'){try{await Data.setDeco(id,d);route()}catch(x){alert('Gagal menyimpan: '+errMsg(x))}return}
    if(a==='cancel')return route();
    if(!it)return alert('Ketuk sebuah stiker dulu.');
    if(a==='big')it.s=Math.min(4,it.s*1.25);else if(a==='small')it.s=Math.max(.4,it.s/1.25);else if(a==='rot')it.r=(it.r+15)%360;else if(a==='hue')it.h=(it.h+60)%360;else if(a==='del'){d.items.splice(sel,1);sel=-1}
    draw()};
  T.onchange=e=>{if(e.target.id==='dp')d.pat=e.target.value;if(e.target.id==='df')d.font=e.target.value;draw()};
  L.onpointerdown=e=>{const s=e.target.closest('.stk');if(!s)return;sel=+s.dataset.i;drag=true;s.setPointerCapture(e.pointerId);
    L.querySelectorAll('.stk').forEach(x=>x.classList.toggle('sel',+x.dataset.i===sel));e.preventDefault()};
  L.onpointermove=e=>{if(!drag||sel<0)return;const r=L.getBoundingClientRect(),it=d.items[sel],s=L.querySelector(`[data-i="${sel}"]`);if(!s)return;
    it.x=num((e.clientX-r.left)/r.width*100,50,0,100);it.y=num((e.clientY-r.top)/r.height*100,50,0,100);s.style.left=it.x+'%';s.style.top=it.y+'%'};
  L.onpointerup=L.onpointercancel=()=>{drag=false};
}

views.dekorasi=async()=>{
  const all=(await Data.list('diary')).sort(byDate);
  app.innerHTML=`<div class="card"><h2>🎀 Dekorasi</h2><p class="mut">Pilih sebuah cerita, lalu ketuk tombol “Dekorasi” di halaman cerita. Tambahkan stiker bunga, hati, bintang, pita, kupu-kupu, selotip, ubah warna halaman, kertas, dan font. Foto bisa diberi bingkai dari menu Album.</p></div>`+(all.length?all.map(diaryItem).join(''):'<p class="card empty">Belum ada cerita untuk didekorasi. <a href="#/diary/new">Tulis cerita</a></p>');
};
