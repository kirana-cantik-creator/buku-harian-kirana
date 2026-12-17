/* IndexedDB Kirana. Versi 2: + store 'blobs' (file dipisah dari metadata) dan 'drafts'. Migrasi v1->v2 memindahkan blob lama. */
const DB_NAME='kirana-db',DB_VERSION=3;
let _db=null;
function openDB(){
  if(_db)return Promise.resolve(_db);
  return new Promise((res,rej)=>{
    const q=indexedDB.open(DB_NAME,DB_VERSION);
    q.onupgradeneeded=e=>{
      const d=q.result,old=e.oldVersion;
      if(old<1){
        d.createObjectStore('diary',{keyPath:'id',autoIncrement:true}).createIndex('date','date');
        const m=d.createObjectStore('media',{keyPath:'id',autoIncrement:true});
        m.createIndex('type','type');m.createIndex('created','created');
        d.createObjectStore('settings',{keyPath:'key'});
      }
      if(old<2){
        d.createObjectStore('blobs',{keyPath:'id'});
        d.createObjectStore('drafts',{keyPath:'key'});
        if(old>=1){const t=q.transaction,m=t.objectStore('media'),b=t.objectStore('blobs');
          m.openCursor().onsuccess=ev=>{const c=ev.target.result;if(!c)return;const v=c.value;
            if(v.blob){b.put({id:v.id,blob:v.blob});delete v.blob;v.diaryId=v.diaryId||null;v.cap=v.cap||'';c.update(v)}c.continue()}}
      }
      if(old<3){
        d.createObjectStore('events',{keyPath:'id',autoIncrement:true}).createIndex('date','date');
        d.createObjectStore('memories',{keyPath:'id',autoIncrement:true}).createIndex('album','album');
        d.createObjectStore('letters',{keyPath:'id',autoIncrement:true}).createIndex('openDate','openDate');
      }
    };
    q.onsuccess=()=>{_db=q.result;_db.onversionchange=()=>{_db.close();_db=null};res(_db)};
    q.onerror=()=>rej(q.error);q.onblocked=()=>rej(new Error('Database terblokir tab lain'));
  });
}
async function tx(store,mode,fn){
  const d=await openDB();
  return new Promise((res,rej)=>{
    const t=d.transaction(store,mode),s=t.objectStore(store);let out;
    const r=fn(s);if(r)r.onsuccess=()=>out=r.result;
    t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error||new Error('Transaksi gagal'));
  });
}
const DB={
  add:(s,v)=>tx(s,'readwrite',o=>o.add(v)),
  put:(s,v)=>tx(s,'readwrite',o=>o.put(v)),
  get:(s,k)=>tx(s,'readonly',o=>o.get(k)),
  del:(s,k)=>tx(s,'readwrite',o=>o.delete(k)),
  all:(s)=>tx(s,'readonly',o=>o.getAll()),
  count:(s)=>tx(s,'readonly',o=>o.count()),
  async getSetting(k,def){const r=await DB.get('settings',k);return r?r.value:def},
  setSetting:(k,v)=>DB.put('settings',{key:k,value:v}),
  /* Beberapa operasi dalam SATU transaksi (semua berhasil atau semua batal). ops: [store,'put',nilai] | [store,'del',kunci] */
  async batch(ops){const d=await openDB(),n=[...new Set(ops.map(o=>o[0]))];
    return new Promise((res,rej)=>{const t=d.transaction(n,'readwrite');
      t.oncomplete=()=>res();t.onerror=t.onabort=()=>rej(t.error||new Error('Transaksi gagal'));
      try{ops.forEach(([s,k,v])=>t.objectStore(s)[k==='put'?'put':'delete'](v))}catch(e){try{t.abort()}catch{}rej(e)}})},
  /* Simpan metadata + file dalam satu transaksi, agar tidak ada metadata tanpa file jika ruang penuh. */
  async addMedia(meta,blob){const d=await openDB();
    return new Promise((res,rej)=>{const t=d.transaction(['media','blobs'],'readwrite'),r=t.objectStore('media').add(meta);
      r.onsuccess=()=>t.objectStore('blobs').put({id:r.result,blob});
      t.oncomplete=()=>res(r.result);t.onerror=t.onabort=()=>rej(t.error||new Error('Gagal menyimpan'))})}
};
/* Lapisan data: field sensitif otomatis dienkripsi/didekripsi bila PIN aktif. */
const DF={diary:['title','body'],media:['cap'],drafts:['title','body'],events:['title','note'],memories:['title','text'],letters:['to','title','body']};
const Data={
  list:async s=>Promise.all((await DB.all(s)).map(r=>Sec.open(r))),
  get:async(s,id)=>{const r=await DB.get(s,id);return r&&Sec.open(r)},
  async save(s,rec){const r={...rec};if(!r.id)delete r.id;await Sec.seal(r,DF[s]);return DB.put(s,r)},
  async draftSave(k,o){const r={...o,key:k,at:Date.now()};await Sec.seal(r,DF.drafts);return DB.put('drafts',r)},
  draftGet:async k=>{const r=await DB.get('drafts',k);return r&&Sec.open(r)},
  draftDel:k=>DB.del('drafts',k),
  async setDeco(id,d){const r=await DB.get('diary',id);r.deco=d;return DB.put('diary',r)},
  async favToggle(id){const r=await DB.get('diary',id);r.fav=!r.fav;await DB.put('diary',r);return r.fav},
  async delDiary(id){const ops=[['diary','del',id],['drafts','del','e'+id]];
    (await DB.all('media')).filter(m=>m.diaryId===id).forEach(m=>ops.push(['media','put',{...m,diaryId:null}]));
    return DB.batch(ops)},
  async delMedia(id){return DB.batch([['media','del',id],['blobs','del',id]])},
  /* Buat / ubah PIN: semua rekaman dienkripsi ulang lalu ditulis ATOMIK; kunci baru dipakai hanya jika berhasil. */
  async setPin(pin){
    const L={};for(const s in DF)L[s]=await Data.list(s);
    const {auth,k}=await Sec.create(pin),ops=[];
    for(const s in L)for(const r of L[s]){await Sec.seal(r,DF[s],k);ops.push([s,'put',r])}
    ops.push(['settings','put',{key:'auth',value:auth}]);
    await DB.batch(ops);Sec.setKey(k);return auth}
};
