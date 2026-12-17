/* Tahap 16: PDF tanpa pustaka luar. Halaman digambar di canvas (150 dpi) lalu dirangkai jadi PDF berisi gambar JPEG.
   Konsekuensi: teks di PDF berupa gambar (tidak bisa diseleksi/dicari). */
const PAGE={a4:{w:595.28,h:841.89,m:54,name:'A4'},buku:{w:419.53,h:595.28,m:38,name:'Buku A5'}};
const BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const PF={b:z=>`700 ${z}px system-ui,'Segoe UI',Roboto,sans-serif`,r:z=>`${z}px Georgia,'Times New Roman',serif`,i:z=>`italic ${z}px Georgia,serif`,s:z=>`${z}px system-ui,'Segoe UI',Roboto,sans-serif`};
class PdfWriter{
  constructor(w,h){this.w=w;this.h=h;const hd=new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34,0x0a,0x25,0xe2,0xe3,0xcf,0xd3,0x0a]);this.parts=[hd];this.len=hd.length;this.off={};this.kids=[];this.n=3}
  _w(x){const u=typeof x==='string'?new TextEncoder().encode(x):x;this.parts.push(u);this.len+=u.size!==undefined?u.size:u.length}
  _o(id,head,data){this.off[id]=this.len;this._w(`${id} 0 obj\n${head}\n`);if(data){this._w('stream\n');this._w(data);this._w('\nendstream\n')}this._w('endobj\n')}
  addJpeg(blob,wpx,hpx){
    const im=++this.n,ct=++this.n,pg=++this.n,W=this.w.toFixed(2),H=this.h.toFixed(2),c=`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    this._o(im,`<< /Type /XObject /Subtype /Image /Width ${wpx} /Height ${hpx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${blob.size} >>`,blob);
    this._o(ct,`<< /Length ${c.length} >>`,new TextEncoder().encode(c));
    this._o(pg,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);this.kids.push(pg);
  }
  finish(){
    this._o(1,'<< /Type /Catalog /Pages 2 0 R >>');
    this._o(2,`<< /Type /Pages /Kids [${this.kids.map(k=>k+' 0 R').join(' ')}] /Count ${this.kids.length} >>`);
    this._o(3,'<< /Title (Buku Harian Kirana) /Producer (Buku Harian Kirana PWA) >>');
    const xo=this.len;let x=`xref\n0 ${this.n+1}\n0000000000 65535 f \n`;
    for(let i=1;i<=this.n;i++)x+=String(this.off[i]).padStart(10,'0')+' 00000 n \n';
    this._w(x+`trailer\n<< /Size ${this.n+1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xo}\n%%EOF\n`);
    return new Blob(this.parts,{type:'application/pdf'});
  }
}
function pdfWrap(M,str,fk,z,maxW){
  const out=[];
  for(const para of String(str).split('\n')){
    if(!para.trim()){out.push('');continue}
    let line='';
    for(const word of para.split(/\s+/)){
      if(!word)continue;const t=line?line+' '+word:word;
      if(M(fk,z,t)<=maxW){line=t;continue}
      if(line){out.push(line);line=''}
      if(M(fk,z,word)<=maxW){line=word;continue}
      let seg='';for(const ch of word){if(seg&&M(fk,z,seg+ch)>maxW){out.push(seg);seg=ch}else seg+=ch}line=seg;
    }
    out.push(line);
  }
  return out;
}
/* Tata letak murni (tanpa canvas): mengubah cerita jadi daftar halaman berisi operasi gambar. */
function pdfLayout(entries,o){
  const P=PAGE[o.size],cw=P.w-2*P.m,top=P.m+8,bot=P.h-P.m-6,M=(f,z,t)=>o.measure(f,z,t)*1.02,pages=[],first=[];
  const tocPer=Math.max(1,Math.floor((bot-top-44)/20)),tocN=o.toc&&entries.length?Math.ceil(entries.length/tocPer):0,base=(o.cover?1:0)+tocN;
  entries.forEach((e,ei)=>{
    const bg=e.deco&&typeof BGS!=='undefined'&&BGS.includes(e.deco.bg)?e.deco.bg:null;let pg,y;
    const np=()=>{pg={kind:'entry',ops:[],bg,deco:null};pages.push(pg);y=top};
    const fit=h=>{if(y+h>bot&&y>top)np()},put=(op,h)=>{fit(h);op.y=y;pg.ops.push(op);y+=h};
    np();first[ei]=pages.length-1;pg.deco=e.deco&&Array.isArray(e.deco.items)?e.deco.items:null;
    const meta=[e.cat,e.mood?`${MOODS[e.mood]||''} ${LEG[e.mood]||e.mood}`:'',e.fav?'★ Favorit':''].filter(Boolean).join('  •  ');
    put({t:'txt',x:P.m,s:dstr(e.date)+(e.time?' • '+e.time:''),f:'s',z:10,c:'#c2185b'},16);
    for(const l of pdfWrap(M,e.title||'Tanpa judul','b',20,cw))put({t:'txt',x:P.m,s:l,f:'b',z:20,c:'#3b2a40'},26);
    if(meta)put({t:'txt',x:P.m,s:meta,f:'s',z:10,c:'#8a7690'},16);
    put({t:'rule',x:P.m,w:cw},14);
    for(const l of pdfWrap(M,e.body||'','r',12.5,cw))put({t:'txt',x:P.m,s:l,f:'r',z:12.5,c:'#2b2030'},l===''?10:19);
    const ms=(o.mediaOf?o.mediaOf(e):[]).filter(m=>m.type==='video'||o.photos),ph=ms.filter(m=>m.type==='photo'),vd=ms.filter(m=>m.type==='video');
    if(ms.length){
      put({t:'txt',x:P.m,s:'Foto & video',f:'b',z:11,c:'#c2185b'},26);
      const gap=12,cwid=(cw-gap)/2;
      for(let i=0;i<ph.length;i+=2){
        const row=ph.slice(i,i+2).map(m=>{const d=o.dims[m.id];if(!d)return{m,fail:true,tot:14};
          let w=cwid,h=w*d.h/d.w;const mx=cwid*1.25;if(h>mx){h=mx;w=h*d.w/d.h}
          const cap=m.cap?pdfWrap(M,m.cap,'i',9,cwid):[];return{m,w,h,cap,tot:h+(cap.length?cap.length*12+8:0)+(m.frame==='polaroid'?14:8)}});
        const H=Math.max(...row.map(r=>r.tot))+10;fit(H);
        row.forEach((r,k)=>{const x=P.m+k*(cwid+gap);
          if(r.fail)pg.ops.push({t:'txt',x,y,s:'[Foto tidak dapat ditampilkan: '+(r.m.name||'')+']',f:'s',z:9,c:'#8a7690'});
          else{pg.ops.push({t:'img',id:r.m.id,x:x+(cwid-r.w)/2,y:y+5,w:r.w,h:r.h,frame:r.m.frame||'none'});
            r.cap.forEach((l,j)=>pg.ops.push({t:'txt',x,y:y+r.h+13+j*12,s:l,f:'i',z:9,c:'#6a4fa3'}))}});
        y+=H;
      }
      for(const m of vd){const cap=m.cap?pdfWrap(M,m.cap,'i',9,cw-16):[],H=18+cap.length*12+6;fit(H);
        pg.ops.push({t:'txt',x:P.m,y,s:`🎬 Video: ${m.name||''} (${fsize(m.size)}) — tidak dapat dicetak`,f:'s',z:9.5,c:'#6a4fa3'});
        cap.forEach((l,j)=>pg.ops.push({t:'txt',x:P.m+12,y:y+14+j*12,s:l,f:'i',z:9,c:'#6a4fa3'}));y+=H}
    }
  });
  const out=[];if(o.cover)out.push({kind:'cover',ops:[]});
  for(let t=0;t<tocN;t++){
    const ops=[{t:'txt',x:P.m,y:top,s:'Daftar Isi',f:'b',z:22,c:'#3b2a40'}];
    entries.slice(t*tocPer,(t+1)*tocPer).forEach((e,k)=>{const idx=t*tocPer+k,[yy,mm,dd]=e.date.split('-');
      ops.push({t:'toc',x:P.m,y:top+44+k*20,w:cw,l:`${dd}/${mm}/${yy}   ${e.title||'Tanpa judul'}`,n:base+first[idx]+1})});
    out.push({kind:'toc',ops});
  }
  pages.forEach(p=>out.push(p));out.forEach((p,i)=>p.num=i+1);
  return{pages:out,P,tocN,first};
}
function pdfRR(g,x,y,w,h,r){g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)}
function pdfCover(g,P,o){
  const gr=g.createLinearGradient(0,0,P.w,P.h);gr.addColorStop(0,'#f7c6d9');gr.addColorStop(1,'#c9b6f0');g.fillStyle=gr;g.fillRect(0,0,P.w,P.h);
  const m=P.w*.1;g.fillStyle='rgba(255,255,255,.88)';pdfRR(g,m,P.h*.16,P.w-2*m,P.h*.66,22);g.fill();
  g.textAlign='center';const cx=P.w/2;
  g.font='56px serif';g.fillStyle='#000';g.fillText('🌸',cx,P.h*.21);
  g.font=PF.b(P.w*.062);g.fillStyle='#6a4fa3';g.fillText('BUKU HARIAN',cx,P.h*.36);g.fillText('KIRANA',cx,P.h*.36+P.w*.085);
  g.font=PF.i(P.w*.03);g.fillStyle='#c2185b';g.fillText('Cerita Hari Ini, Kenangan Selamanya.',cx,P.h*.36+P.w*.2);
  g.font=PF.b(P.w*.04);g.fillStyle='#3b2a40';g.fillText(String(o.title).slice(0,42),cx,P.h*.62);
  g.font=PF.s(P.w*.028);g.fillStyle='#8a7690';g.fillText(`Milik ${o.owner}`,cx,P.h*.70);g.fillText(`Dicetak ${dstr(Date.now())}`,cx,P.h*.735);g.textAlign='left';
}
function pdfFrame(g,op,pre){
  const{x,y,w,h,frame:f}=op;
  if(pre&&f==='polaroid'){g.save();g.shadowColor='rgba(0,0,0,.3)';g.shadowBlur=6;g.fillStyle='#fff';g.fillRect(x-5,y-5,w+10,h+16);g.restore()}
  if(!pre){if(f==='pink'){g.strokeStyle='#f7c6d9';g.lineWidth=6;g.strokeRect(x-1,y-1,w+2,h+2)}
    else if(f==='lav'){g.strokeStyle='#6a4fa3';g.lineWidth=1.5;g.strokeRect(x-3,y-3,w+6,h+6);g.strokeRect(x-1,y-1,w+2,h+2)}
    else if(f==='dotted'){g.save();g.strokeStyle='#f48fb1';g.lineWidth=2.5;g.setLineDash([1,4]);g.lineCap='round';g.strokeRect(x-4,y-4,w+8,h+8);g.restore()}}
}
async function pdfRender(L,o,env){
  const P=L.P,S=150/72,cv=document.createElement('canvas');cv.width=Math.round(P.w*S);cv.height=Math.round(P.h*S);
  const g=cv.getContext('2d'),W=new PdfWriter(P.w,P.h);g.imageSmoothingQuality='high';
  for(let i=0;i<L.pages.length;i++){
    const pg=L.pages[i];g.setTransform(S,0,0,S,0,0);g.textBaseline='top';g.textAlign='left';g.globalAlpha=1;
    g.fillStyle=pg.bg||'#fffafc';g.fillRect(0,0,P.w,P.h);
    if(pg.kind==='cover')pdfCover(g,P,o);
    else{
      g.fillStyle='#f48fb1';g.font=PF.s(8);g.fillText('Buku Harian Kirana',P.m,P.m*.5);g.strokeStyle='#f4c1d6';g.lineWidth=.8;g.beginPath();g.moveTo(P.m,P.m*.5+13);g.lineTo(P.w-P.m,P.m*.5+13);g.stroke();
      g.fillStyle='#8a7690';g.font=PF.s(9);g.textAlign='center';g.fillText(String(pg.num),P.w/2,P.h-P.m*.6);g.textAlign='left';
      if(pg.deco)for(const it of pg.deco.slice(0,60)){
        if(!it||!STKALL.includes(it.k))continue;const k=P.w/400,s=num(it.s,1,.4,4);
        g.save();g.translate(num(it.x,50,0,100)/100*P.w,num(it.y,20,0,100)/100*P.h);g.rotate(num(it.r,0,-360,360)*Math.PI/180);
        if(it.k.startsWith('tape:')){g.globalAlpha=.8;g.fillStyle=/^#[0-9a-f]{6}$/i.test(it.k.slice(5))?it.k.slice(5):'#f7c6d9';g.fillRect(-35*s*k,-11*s*k,70*s*k,22*s*k)}
        else{g.font=`${28*s*k}px serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#000';g.fillText(it.k,0,0)}
        g.restore();
      }
      g.textBaseline='top';g.textAlign='left';
      for(const op of pg.ops){
        if(op.t==='txt'){g.font=PF[op.f](op.z);g.fillStyle=op.c;g.fillText(op.s,op.x,op.y)}
        else if(op.t==='rule'){g.strokeStyle='#f4c1d6';g.lineWidth=1;g.beginPath();g.moveTo(op.x,op.y+4);g.lineTo(op.x+op.w,op.y+4);g.stroke()}
        else if(op.t==='toc'){
          g.font=PF.s(11);g.fillStyle='#3b2a40';let l=op.l;const av=op.w-60;while(l.length>4&&g.measureText(l).width>av)l=l.slice(0,-2);if(l!==op.l)l=l.trim()+'…';
          g.fillText(l,op.x,op.y);const lw=g.measureText(l).width;g.textAlign='right';g.fillText(String(op.n),op.x+op.w,op.y);g.textAlign='left';
          g.save();g.strokeStyle='#c9b6f0';g.lineWidth=1;g.setLineDash([1,3]);g.beginPath();g.moveTo(op.x+lw+6,op.y+11);g.lineTo(op.x+op.w-28,op.y+11);g.stroke();g.restore();
        }else if(op.t==='img'){
          const bm=await env.load(op.id);
          if(bm){pdfFrame(g,op,true);g.drawImage(bm,op.x,op.y,op.w,op.h);pdfFrame(g,op,false);bm.close&&bm.close()}
          else{g.fillStyle='#8a7690';g.font=PF.s(9);g.fillText('[Foto tidak dapat ditampilkan]',op.x,op.y)}
        }
      }
    }
    const jb=await new Promise(r=>cv.toBlob(r,'image/jpeg',.85));W.addJpeg(jb,cv.width,cv.height);
    env.onP(i+1,L.pages.length);await new Promise(r=>setTimeout(r,0));
  }
  return W.finish();
}
