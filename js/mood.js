/* Tahap 11: grafik suasana hati dari mood yang dipilih di diary */
const MCOL={bahagia:'#ffd166',sedih:'#74a9e8',marah:'#ef6f6f',malu:'#f4a6c8',takut:'#a58be0',semangat:'#ff9f5a',bersyukur:'#7ecf9b',lelah:'#b8b8c8'};
const MSC={bahagia:5,semangat:5,bersyukur:5,malu:2,takut:2,sedih:1,marah:1,lelah:2};
let mDays=30;
views.mood=async()=>{
  const since=iso(nowMs()-mDays*864e5);
  const L=(await Data.list('diary')).filter(e=>e.mood&&e.date>=since).map(e=>({...e,m:LEG[e.mood]||e.mood})).sort(byDate);
  const cnt={};L.forEach(e=>cnt[e.m]=(cnt[e.m]||0)+1);
  const keys=[...MOOD7,'lelah'].filter(k=>cnt[k]),mx=Math.max(1,...Object.values(cnt)),top=keys.slice().sort((a,b)=>cnt[b]-cnt[a])[0];
  const day={};L.forEach(e=>(day[e.date]=day[e.date]||[]).push(MSC[e.m]||3));
  const pts=Object.entries(day).sort().map(([d,a])=>({d,v:a.reduce((s,x)=>s+x,0)/a.length}));
  const X=d=>26+Math.min(1,Math.max(0,(new Date(d+'T00:00')-new Date(since+'T00:00'))/(mDays*864e5)))*280,Y=v=>110-(v-1)*22;
  const svg=pts.length?`<svg viewBox="0 0 320 130" class="chart" role="img" aria-label="Grafik suasana hati"><text x="0" y="22" font-size="13">😊</text><text x="0" y="114" font-size="13">😢</text>${[1,2,3,4,5].map(v=>`<line x1="24" x2="316" y1="${Y(v)}" y2="${Y(v)}" stroke="#f0e4f5"/>`).join('')}<polyline fill="none" stroke="#f48fb1" stroke-width="2.5" points="${pts.map(p=>X(p.d).toFixed(1)+','+Y(p.v).toFixed(1)).join(' ')}"/>${pts.map(p=>`<circle cx="${X(p.d).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4" fill="#c9b6f0"/>`).join('')}</svg>`:'';
  app.innerHTML=`<h2 style="margin-bottom:12px">📊 Mood Tracker</h2><div class="tabs">${[7,30,90].map(n=>`<button data-n="${n}" class="${mDays===n?'on':''}">${n} hari</button>`).join('')}</div>
  ${L.length?`<div class="card"><h3>Grafik suasana hati</h3><p class="mut">Skor perkiraan per hari: perasaan positif tinggi, perasaan berat rendah.</p>${svg}</div>
  <div class="card"><h3>Seberapa sering</h3><p class="mut">${L.length} cerita bermood. Paling sering: ${MOODS[top]} ${top[0].toUpperCase()+top.slice(1)} (${cnt[top]}x)</p><br>${keys.map(k=>`<div class="bar2"><span>${MOODS[k]} ${k[0].toUpperCase()+k.slice(1)}</span><div class="trk"><i style="width:${cnt[k]/mx*100}%;background:${MCOL[k]}"></i></div><b>${cnt[k]}</b></div>`).join('')}</div>
  <div class="card"><h3>Terbaru</h3>${L.slice(0,8).map(e=>`<a class="item mrow" href="#/diary/view/${e.id}"><span>${MOODS[e.mood]}</span><div><b>${esc(e.title||'Tanpa judul')}</b><p class="mut">${dstr(e.date)}</p></div></a>`).join('')}</div>`
  :`<div class="card empty"><p>Belum ada mood tercatat dalam ${mDays} hari terakhir.</p><br><a class="btn item" href="#/diary/new">✍️ Tulis cerita &amp; pilih mood</a></div>`}`;
  app.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{mDays=+b.dataset.n;route()});
};
