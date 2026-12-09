import { job } from './busy';
import { $ } from './dom';
import { rot90, toBlob } from './image';
import { A4H, A4W, buildPdf } from './pdf';
import { toast } from './toast';
import { paint, pg, raf } from '../features/ic-copy/ic-copy';

const jpeg=c=>new Promise(r=>{c=c||pg;if(c===pg&&raf){cancelAnimationFrame(raf);paint()}c.toBlob(r,'image/jpeg',.92)});
const name=(e,q)=>(typeof q=='string'?q:q?'QR-A5-':'IC-')+new Date().toISOString().slice(0,10)+'.'+e;
export function save(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(/\.pdf$/i.test(n)?new Blob([b],{type:'application/octet-stream'}):b);   /* generic type: phones store it instead of opening the PDF reader */
 a.download=n;a.rel='noopener';a.style.display='none';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},6e4)}
async function pdf(c){c=c||pg;const L=c.width>c.height,pw=L?A4H:A4W,ph=L?A4W:A4H;return buildPdf([{jpg:new Uint8Array(await(await jpeg(c)).arrayBuffer()),w:c.width,h:c.height,pw,ph,x:0,y:0,dw:pw,dh:ph}])}
export const outs=(c,q,[p,sh,j,t])=>{
 $(p).onclick=job(async()=>{save(await pdf(c),name('pdf',q));toast('PDF saved to Downloads')});
 $(j).onclick=job(async()=>{save(await jpeg(c),name('jpg',q));toast('JPEG saved to Downloads')});
 $(sh).onclick=job(async()=>{const f=new File([await pdf(c)],name('pdf',q),{type:'application/pdf'});
  if(navigator.canShare&&navigator.canShare({files:[f]}))try{await navigator.share({files:[f]})}catch(e){}else save(f,f.name)});
 $(t).onclick=job(async()=>{const pi=$('#pi'),u=URL.createObjectURL(await jpeg(c.width>c.height?rot90(c):c));   /* the printer page is portrait */
  await new Promise(r=>{pi.onload=r;pi.src=u});print();setTimeout(()=>{URL.revokeObjectURL(u);pi.removeAttribute('src')},6e4)})};
export const canShare=fs=>navigator.canShare&&navigator.canShare({files:fs});
// returns 'sent', 'cancel' (customer closed the share sheet) or 'fallback' (saved + WhatsApp opened)
export async function waSend(fs,cap){if(navigator.canShare&&navigator.canShare({files:fs})){try{await navigator.share({files:fs,text:cap});return'sent'}catch(e){if(e&&e.name=='AbortError')return'cancel';try{await navigator.share({files:fs});return'sent'}catch(x){return x&&x.name=='AbortError'?'cancel':'fallback'}}}
 fs.forEach(f=>save(f,f.name));toast('Saved to Downloads. Attach it in WhatsApp.');open('https://wa.me/?text='+encodeURIComponent(cap),'_blank','noopener');return'fallback'}
// after sending: clear for the next customer; after saving: clear in 6 s unless the cashier taps Keep order
export let nxT=0;
export function nextOrder(reset,how){clearTimeout(nxT);if(how=='send'){reset();toast('Sent. Ready for the next order.');return}
 nxT=setTimeout(()=>{reset();toast('Ready for the next order.')},6000);toast('Saved to Downloads. New order in 6 seconds.','Keep order',()=>clearTimeout(nxT))}
export const saveAll=fs=>{fs.forEach((f,i)=>setTimeout(()=>save(f,f.name),i*400));toast(fs.length>1?fs.length+' files saved to Downloads':fs[0].name+' saved to Downloads')};
export async function printAt(c,wmm,hmm){const st=document.createElement('style');st.textContent=`@page{size:${wmm}mm ${hmm}mm;margin:0}@media print{#pi{width:${wmm}mm!important;height:${hmm}mm!important}}`;document.head.append(st);
 const pi=$('#pi'),u=URL.createObjectURL(await toBlob(c,.95));await new Promise(r=>{pi.onload=r;pi.src=u});print();setTimeout(()=>{URL.revokeObjectURL(u);pi.removeAttribute('src');st.remove()},6e4)}
export const shareOrSave=async fs=>{if(navigator.canShare&&navigator.canShare({files:fs}))try{await navigator.share({files:fs})}catch(e){}else fs.forEach((f,i)=>setTimeout(()=>save(f,f.name),i*400))};
export const day=()=>new Date().toISOString().slice(0,10);

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
outs(pg,0,['#bp','#bs','#bj','#bt']);
}
