import { MAX } from './constants';

export function readImg(f,cb,quiet){const u=URL.createObjectURL(f),im=new Image();
 im.onload=()=>{const k=Math.min(1,MAX/Math.max(im.width,im.height)),c=document.createElement('canvas');
  c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);cb(c)};
 im.onerror=()=>{URL.revokeObjectURL(u);if(!quiet)alert('This image format is not supported. Ask the customer to resend as PNG or JPG.');cb(null)};im.src=u}

/* ---------- A4 page ---------- */
const gc=new WeakMap();
export function gray(c){if(gc.has(c))return gc.get(c);const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const x=t.getContext('2d');
 x.drawImage(c,0,0);const d=x.getImageData(0,0,t.width,t.height),a=d.data;
 for(let i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=.299*a[i]+.587*a[i+1]+.114*a[i+2];x.putImageData(d,0,0);gc.set(c,t);return t}
export function rot90(c){const d=document.createElement('canvas');d.width=c.height;d.height=c.width;const x=d.getContext('2d');x.translate(d.width,0);x.rotate(Math.PI/2);x.drawImage(c,0,0);return d}
export const toBlob=(c,q=.9)=>new Promise(r=>c.toBlob(r,'image/jpeg',q));
export async function toCanvas(b){const i=await createImageBitmap(b),c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);i.close&&i.close();return c}
export function thumb(c){const t=document.createElement('canvas'),k=240/Math.max(c.width,c.height);t.width=Math.max(1,Math.round(c.width*k));t.height=Math.max(1,Math.round(c.height*k));
 const x=t.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,t.width,t.height);x.drawImage(c,0,0,t.width,t.height);return t.toDataURL('image/jpeg',.7)}
   /* files that can't be converted on the phone (.doc, PDF, Excel…): sent to Synly as they are */
const readImgP=f=>new Promise(r=>readImg(f,r));
