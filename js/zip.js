/* ZIP tanpa kompresi (store). CRC32 dihitung bertahap agar video besar tidak dimuat sekaligus. Batas: <4 GB, <65535 berkas (tanpa ZIP64). */
const _crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const _crcU=(c,u)=>{for(let i=0;i<u.length;i++)c=_crcT[(c^u[i])&255]^(c>>>8);return c>>>0};
const crc32Bytes=u=>(_crcU(0xFFFFFFFF,u)^0xFFFFFFFF)>>>0;
async function crc32Blob(b){let c=0xFFFFFFFF;const CH=4194304;for(let o=0;o<b.size;o+=CH)c=_crcU(c,new Uint8Array(await b.slice(o,o+CH).arrayBuffer()));return(c^0xFFFFFFFF)>>>0}
class ZipWriter{
  constructor(){this.parts=[];this.off=0;this.ents=[]}
  _p(u,n){this.parts.push(u);this.off+=n??u.length}
  async add(name,data){
    const nm=new TextEncoder().encode(name),isB=data instanceof Blob,size=isB?data.size:data.length;
    if(size>0xFFFFFFF0||this.off>0xFFFFFFF0)throw new Error('Backup melebihi batas 4 GB format ZIP. Matikan video atau buat dua backup.');
    const crc=isB?await crc32Blob(data):crc32Bytes(data),off=this.off,h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);
    h.setUint32(14,crc,true);h.setUint32(18,size,true);h.setUint32(22,size,true);h.setUint16(26,nm.length,true);
    this._p(new Uint8Array(h.buffer));this._p(nm);this._p(data,size);this.ents.push({nm,crc,size,off});
  }
  finish(){
    if(this.ents.length>65534)throw new Error('Terlalu banyak berkas untuk satu ZIP.');
    const cdOff=this.off;let cdSize=0;
    for(const e of this.ents){const h=new DataView(new ArrayBuffer(46));
      h.setUint32(0,0x02014b50,true);h.setUint16(4,20,true);h.setUint16(6,20,true);h.setUint16(8,0x0800,true);h.setUint16(14,0x21,true);
      h.setUint32(16,e.crc,true);h.setUint32(20,e.size,true);h.setUint32(24,e.size,true);h.setUint16(28,e.nm.length,true);h.setUint32(42,e.off,true);
      this.parts.push(new Uint8Array(h.buffer),e.nm);cdSize+=46+e.nm.length}
    const t=new DataView(new ArrayBuffer(22));t.setUint32(0,0x06054b50,true);t.setUint16(8,this.ents.length,true);t.setUint16(10,this.ents.length,true);t.setUint32(12,cdSize,true);t.setUint32(16,cdOff,true);
    this.parts.push(new Uint8Array(t.buffer));return new Blob(this.parts,{type:'application/zip'});
  }
}
async function zipOpen(blob){
  const n=blob.size;if(n<22)throw new Error('File terlalu kecil, bukan arsip ZIP.');
  const tl=Math.min(n,65557),tail=new DataView(await blob.slice(n-tl).arrayBuffer());let i=tl-22;
  while(i>=0&&tail.getUint32(i,true)!==0x06054b50)i--;
  if(i<0)throw new Error('Bukan arsip ZIP yang valid (atau file terpotong).');
  const cnt=tail.getUint16(i+10,true),cdSize=tail.getUint32(i+12,true),cdOff=tail.getUint32(i+16,true);
  if(cdOff+cdSize>n)throw new Error('Arsip rusak: direktori berada di luar file.');
  const cd=new DataView(await blob.slice(cdOff,cdOff+cdSize).arrayBuffer()),ents={};let p=0;
  for(let k=0;k<cnt;k++){
    if(p+46>cd.byteLength||cd.getUint32(p,true)!==0x02014b50)throw new Error('Arsip rusak: direktori tidak terbaca.');
    const method=cd.getUint16(p+10,true),crc=cd.getUint32(p+16,true),size=cd.getUint32(p+24,true),nl=cd.getUint16(p+28,true),el=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true),off=cd.getUint32(p+42,true);
    const name=new TextDecoder().decode(new Uint8Array(cd.buffer,p+46,nl));
    if(method!==0)throw new Error('Arsip memakai kompresi yang tidak didukung: '+name);
    ents[name]={crc,size,off};p+=46+nl+el+cl;
  }
  return{ents,async blob(name,type){
    const e=ents[name];if(!e)throw new Error('Berkas tidak ada di arsip: '+name);
    const lh=new DataView(await blob.slice(e.off,e.off+30).arrayBuffer());
    if(lh.byteLength<30||lh.getUint32(0,true)!==0x04034b50)throw new Error('Arsip rusak: header berkas '+name);
    const s=e.off+30+lh.getUint16(26,true)+lh.getUint16(28,true);
    if(s+e.size>n)throw new Error('Arsip terpotong: '+name);return blob.slice(s,s+e.size,type);
  }};
}
