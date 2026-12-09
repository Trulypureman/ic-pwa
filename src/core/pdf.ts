import { toBlob } from './image';


/* ---------- export ---------- */
// Minimal PDF writer: one JPEG per page. pages: [{jpg:Uint8Array,w,h (pixels), pw,ph (page, pt), x,y,dw,dh (placement, pt)}]
export function buildPdf(pages){const enc=new TextEncoder(),parts=[],off=[],f=v=>(+v).toFixed(2);let len=0;
 const add=d=>{const b=typeof d=='string'?enc.encode(d):d;parts.push(b);len+=b.length};
 const obj=(n,b)=>{off[n]=len;add(`${n} 0 obj\n${b}\nendobj\n`)};
 add('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Kids[${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}]/Count ${pages.length}>>`);
 pages.forEach((p,i)=>{const o=3+i*3;
  obj(o,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(p.pw)} ${f(p.ph)}]/Resources<</XObject<</I ${o+1} 0 R>>>>/Contents ${o+2} 0 R>>`);
  off[o+1]=len;add(`${o+1} 0 obj\n<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>\nstream\n`);add(p.jpg);add('\nendstream\nendobj\n');
  const c=`q ${f(p.dw)} 0 0 ${f(p.dh)} ${f(p.x)} ${f(p.y)} cm /I Do Q`;obj(o+2,`<</Length ${c.length}>>\nstream\n${c}\nendstream`)});
 const N=3+pages.length*3,xr=len;let t=`xref\n0 ${N}\n0000000000 65535 f \n`;for(let i=1;i<N;i++)t+=String(off[i]).padStart(10,'0')+' 00000 n \n';
 add(t+`trailer\n<</Size ${N}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
export const A4W=595.28, A4H=841.89;

/* background: soft static green light (CSS only) */

/* ---------- shared: PDF / print for any paper size (mm) ---------- */
export async function pdfOf(c,wmm,hmm,q=.95){const pw=wmm*72/25.4,ph=hmm*72/25.4;return buildPdf([{jpg:new Uint8Array(await(await toBlob(c,q)).arrayBuffer()),w:c.width,h:c.height,pw,ph,x:0,y:0,dw:pw,dh:ph}])}
