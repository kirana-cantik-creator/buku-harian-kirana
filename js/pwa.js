/* Tahap 19: PWA — registrasi service worker, banner pembaruan, tombol pasang, kartu info aplikasi */
const APP_VERSION='1.0.0';
let _dip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();_dip=e;const b=document.querySelector('#inst');if(b)b.hidden=false});
addEventListener('appinstalled',()=>{_dip=null});
function updBanner(w){
  if(document.querySelector('#upd'))return;
  const b=document.createElement('div');b.id='upd';b.innerHTML='🌸 Versi baru tersedia <button class="btn">Perbarui</button>';
  b.querySelector('button').onclick=async()=>{try{await window.flushDraft?.()}catch{}w.postMessage('SKIP_WAITING')};document.body.appendChild(b);
}
function initSW(){
  if(!('serviceWorker'in navigator))return;
  const had=!!navigator.serviceWorker.controller;let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||reloading)return;reloading=true;location.reload()});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    if(reg.waiting&&navigator.serviceWorker.controller)updBanner(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)updBanner(w)})});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(()=>{});
}
const _pgSet=views.pengaturan;
views.pengaturan=async p=>{
  await _pgSet(p);
  const c=document.createElement('div');c.className='card';
  c.innerHTML='<h3>Data &amp; cadangan</h3><div class="stkrow" style="margin-top:8px"><a class="btn alt item" href="#/ekspor">📄 Ekspor PDF</a><a class="btn alt item" href="#/backup">💾 Backup &amp; Restore</a><a class="btn alt item" href="#/cloud">☁️ Cloud</a></div>';
  const d=document.createElement('div');d.className='card';
  d.innerHTML=`<h3>Aplikasi</h3><p class="mut">Versi ${APP_VERSION}<br>Mode: ${matchMedia('(display-mode: standalone)').matches?'terpasang':'browser'}<br>Offline: ${navigator.serviceWorker?.controller?'siap':'belum aktif (muat ulang sekali)'}</p><br><button class="btn" id="inst" ${_dip?'':'hidden'}>📲 Pasang aplikasi</button> <button class="btn alt" id="upc">Periksa pembaruan</button><p class="mut" id="ums">Jika tombol pasang tidak muncul: menu ⋮ Chrome → “Instal aplikasi”.</p>`;
  const ref=[...app.children].find(x=>x.textContent.includes('Yang dilindungi'));app.insertBefore(c,ref||null);app.insertBefore(d,ref||null);
  $('#inst').onclick=async()=>{if(!_dip)return;_dip.prompt();await _dip.userChoice;_dip=null;$('#inst').hidden=true};
  $('#upc').onclick=async()=>{const m=$('#ums');try{const r=await navigator.serviceWorker.getRegistration();if(!r)return m.textContent='Service worker belum aktif.';await r.update();
    if(r.waiting){updBanner(r.waiting);m.textContent='Versi baru siap. Ketuk “Perbarui” di bawah.'}else m.textContent='✓ Sudah versi terbaru.'}catch{m.textContent='Tidak bisa memeriksa (offline?).'}};
};
