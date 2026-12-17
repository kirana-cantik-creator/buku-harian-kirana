/* Perlindungan data: PIN -> PBKDF2-SHA256 -> kunci AES-256-GCM (non-extractable, hanya di memori).
   PIN tidak pernah disimpan. Verifikasi PIN = berhasil mendekripsi teks uji. */
const Sec=(()=>{
const C=globalThis.crypto,E=new TextEncoder(),D=new TextDecoder(),ITER=210000,OK='kirana-ok';
let key=null;
async function derive(pin,salt,iter){
  const m=await C.subtle.importKey('raw',E.encode(pin),'PBKDF2',false,['deriveKey']);
  return C.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encJ(k,o){const iv=C.getRandomValues(new Uint8Array(12));return{iv,ct:await C.subtle.encrypt({name:'AES-GCM',iv},k,E.encode(JSON.stringify(o)))}}
async function decJ(k,p){return JSON.parse(D.decode(await C.subtle.decrypt({name:'AES-GCM',iv:p.iv},k,p.ct)))}
return{
  get unlocked(){return !!key},
  async create(pin){const salt=C.getRandomValues(new Uint8Array(16)),k=await derive(pin,salt,ITER);
    return{auth:{salt,iter:ITER,v:await encJ(k,OK)},k}},
  setKey(k){key=k},
  async unlock(pin,auth){try{const k=await derive(pin,auth.salt,auth.iter);if(await decJ(k,auth.v)!==OK)return false;key=k;return true}catch{return false}},
  lock(){key=null},
  /* Pindahkan field sensitif ke rec.enc. Tanpa kunci: dibiarkan apa adanya (belum ada PIN). */
  async seal(rec,fields,k=key){if(!k)return rec;const o={};fields.forEach(f=>{o[f]=rec[f];delete rec[f]});rec.enc=await encJ(k,o);return rec},
  async open(rec){if(!rec||!rec.enc)return rec;const o=await decJ(key,rec.enc),r={...rec,...o};delete r.enc;return r}
};})();
if(typeof module!=='undefined')module.exports=Sec;
