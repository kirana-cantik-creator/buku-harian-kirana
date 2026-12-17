/* Enkripsi berkas bertahap (AES-256-GCM, kunci dari kata sandi via PBKDF2). Tiap potongan 4 MB punya IV & AAD (nomor + penanda terakhir)
   sehingga potongan yang ditukar, dihapus, atau dipotong akhirnya terdeteksi. Format: "KRNENC1\0"+salt16+nonce8+[len4+ciphertext]... */
const CF=(()=>{
  const MAGIC=new TextEncoder().encode('KRNENC1\0'),CH=4194304,ITER=210000;
  const key=async(p,salt)=>{const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
  const iv=(nonce,i)=>{const v=new Uint8Array(12);v.set(nonce);new DataView(v.buffer).setUint32(8,i,false);return v};
  const aad=(i,last)=>{const a=new Uint8Array(5);new DataView(a.buffer).setUint32(0,i,false);a[4]=last?1:0;return a};
  async function encrypt(blob,pass,onP){
    const salt=crypto.getRandomValues(new Uint8Array(16)),nonce=crypto.getRandomValues(new Uint8Array(8)),k=await key(pass,salt),parts=[MAGIC,salt,nonce],n=Math.max(1,Math.ceil(blob.size/CH));
    for(let i=0;i<n;i++){const last=i===n-1,pt=await blob.slice(i*CH,(i+1)*CH).arrayBuffer();
      const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv(nonce,i),additionalData:aad(i,last)},k,pt)),len=new Uint8Array(4);
      new DataView(len.buffer).setUint32(0,ct.length,false);parts.push(len,ct);onP&&onP(i+1,n)}
    return new Blob(parts,{type:'application/octet-stream'});
  }
  async function decrypt(blob,pass,onP){
    const head=new Uint8Array(await blob.slice(0,32).arrayBuffer());
    if(head.length<32||!MAGIC.every((b,i)=>head[i]===b))throw new Error('Bukan berkas cadangan terenkripsi Kirana.');
    const k=await key(pass,head.slice(8,24)),nonce=head.slice(24,32),out=[];let pos=32,i=0;
    while(pos<blob.size){
      if(pos+4>blob.size)throw new Error('Berkas terpotong.');
      const L=new DataView(await blob.slice(pos,pos+4).arrayBuffer()).getUint32(0,false);pos+=4;
      if(L<16||pos+L>blob.size)throw new Error('Berkas terpotong atau rusak.');
      const last=pos+L>=blob.size;
      try{out.push(await crypto.subtle.decrypt({name:'AES-GCM',iv:iv(nonce,i),additionalData:aad(i,last)},k,await blob.slice(pos,pos+L).arrayBuffer()))}
      catch{throw new Error('Kata sandi salah, atau berkas rusak/terpotong.')}
      pos+=L;i++;onP&&onP(i);
    }
    if(!i)throw new Error('Berkas kosong.');
    return new Blob(out);
  }
  return{encrypt,decrypt};
})();
