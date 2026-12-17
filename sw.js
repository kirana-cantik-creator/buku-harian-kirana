/* Naikkan VERSION (dan APP_VERSION di js/pwa.js) setiap kali file aplikasi berubah, agar perangkat menerima pembaruan. */
const VERSION='1.0.0',CACHE='kirana-'+VERSION;
const PRE=['./','index.html','offline.html','manifest.json','css/style.css','js/crypto.js','js/cfile.js','js/db.js','js/zip.js','js/app.js','js/diary.js','js/media.js','js/deco.js','js/mood.js','js/kalender.js','js/keluarga.js','js/surat.js','js/backup.js','js/cloud.js','js/pdf.js','js/ekspor.js','js/pwa.js','icons/icon.svg','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(PRE))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('kirana-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  if(new URL(r.url).origin!==location.origin)return; /* permintaan ke server lain (cloud) tidak pernah dicache */
  if(r.mode==='navigate'){
    if(new URL(r.url).pathname.endsWith('/offline.html')){e.respondWith(caches.match('offline.html').then(x=>x||fetch(r)));return}
    e.respondWith((async()=>(await caches.match('index.html'))||fetch(r).catch(()=>caches.match('offline.html')))());return}
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(h=>h||fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(CACHE).then(c=>c.put(r,y))}return x}).catch(()=>new Response('',{status:504}))));
});
