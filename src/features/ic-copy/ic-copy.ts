import { state } from '../../core/state';
import { CH, CW, MM, PH, PW } from '../../core/constants';
import { cr, openCrop } from '../../core/crop';
import { $ } from '../../core/dom';
import { gray, readImg } from '../../core/image';
import { toast } from '../../core/toast';
import { kbtn } from '../collage/collage';
import { phBtn } from '../passport/passport';
import { ptBtn } from '../pdf-tools/pdf-tools';
import { qbtn } from '../qr-poster/qr-poster';
import { rsBtn } from '../resize/resize';
import { SO, sReady } from '../stamp/stamp';
import { pbtn } from '../to-pdf/to-pdf';
import { ubtn } from '../unlock/unlock';

export const pg=$('#pg'), pc=pg.getContext('2d'), cards=[null,null], src=[null,null], Q=[];

/* ---------- options (persisted) ---------- */
const OPT=['rd','bd','gr','wm'];
function saveOpt(){$('#wmf').hidden=$('#wmh').hidden=!$('#wm').checked;try{const o={sc:$('#sc').value,wt:$('#wt').value};OPT.forEach(k=>o[k]=$('#'+k).checked);localStorage.opt=JSON.stringify(o)}catch(e){}}
export function thumbs(){[0,1].forEach(i=>{const el=$('#s'+i),t=el.querySelector('img');el.classList.toggle('has',!!cards[i]);
 if(cards[i])t.src=cards[i].toDataURL('image/jpeg',.7);else t.removeAttribute('src')})}

/* ---------- incoming images: picker, paste, drop, share target ---------- */
// slot = forced slot (picker / drop on a slot); otherwise fill empty slots first.
export function enqueue(fs,slot){fs=fs.filter(f=>f&&/^image\//.test(f.type||'image/'));if(!fs.length)return;
 if(slot!=null)Q.push([fs[0],slot]);else{const ord=[...[0,1].filter(i=>!cards[i]),...[0,1].filter(i=>cards[i])];
  fs.slice(0,2).forEach((f,j)=>Q.push([f,ord[j]]));if(fs.length>2)toast('Only the first 2 images were used.')}
 if(cr.hidden)next()}
export function next(){if(!Q.length)return;const[f,i]=Q.shift();load(f,i)}
function load(f,i){readImg(f,c=>c?openCrop(i,c):next())}
function rr(x,y,w,h,r){pc.beginPath();pc.moveTo(x+r,y);pc.arcTo(x+w,y,x+w,y+h,r);pc.arcTo(x+w,y+h,x,y+h,r);pc.arcTo(x,y+h,x,y,r);pc.arcTo(x,y,x+w,y,r);pc.closePath()}
// JPN-style watermark: a slanted band across the card, two thin lines with the purpose written between them
function palang(x,y,w,h,t){const L=w*.46,bh=h*.095,lw=Math.max(2,h*.009);pc.save();pc.translate(x+w*.055,y+h*.085);pc.rotate(-45*Math.PI/180);   /* short band across the top-left corner, like JPN's sample */
 pc.strokeStyle=pc.fillStyle='#000';pc.lineWidth=lw;pc.beginPath();pc.moveTo(-L/2,-bh/2);pc.lineTo(L/2,-bh/2);pc.moveTo(-L/2,bh/2);pc.lineTo(L/2,bh/2);pc.stroke();
 let f=bh*.66;pc.font=`700 ${f}px Arial,"IBM Plex Sans",sans-serif`;const tw=pc.measureText(t).width;if(tw>L*.86)f*=L*.86/tw;
 pc.font=`700 ${f}px Arial,"IBM Plex Sans",sans-serif`;pc.textAlign='center';pc.textBaseline='middle';pc.fillText(t,0,f*.04);pc.restore()}
export let raf=0;
export function render(){if(!raf)raf=requestAnimationFrame(paint)}
export function paint(){raf=0;const v=Math.max(70,Math.min(130,+$('#sc').value||100)),k=v/100;saveOpt();
 pc.fillStyle='#fff';pc.fillRect(0,0,PW,PH);
 const L=[0,1].filter(i=>cards[i]),n=L.length,GAP=12,bh=n*54*k+(n-1)*GAP,top=(297-bh)/2,w=CW*k,h=CH*k,x=(PW-w)/2,r=3.18*MM*k;
 L.forEach((i,j)=>{const y=(top+j*(54*k+GAP))*MM,c=cards[i];
  pc.save();if($('#rd').checked){rr(x,y,w,h,r);pc.clip()}pc.drawImage($('#gr').checked?gray(c):c,x,y,w,h);pc.restore();
  if($('#bd').checked){pc.strokeStyle='#777';pc.lineWidth=3;if($('#rd').checked){rr(x,y,w,h,r);pc.stroke()}else pc.strokeRect(x,y,w,h)}
  if($('#wm').checked&&$('#wt').value.trim())palang(x,y,w,h,$('#wt').value.trim().toUpperCase())});
 ['#bp','#bs','#bj','#bt','#br'].forEach(b=>$(b).disabled=!n||state.busy);$('#bw').disabled=!n;qbtn();pbtn();if(typeof sReady=='function')$('#sb').disabled=state.busy||!(sReady()||SO.length);if($('#tb'))$('#tb').disabled=state.busy;if(typeof ubtn=='function')ubtn();if(typeof kbtn=='function')kbtn();if(typeof phBtn=='function')phBtn();if(typeof rsBtn=='function')rsBtn();if(typeof ptBtn=='function')ptBtn()}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
try{const o=JSON.parse(localStorage.opt||'{}');OPT.forEach(k=>{if(k in o)$('#'+k).checked=o[k]});if(o.sc)$('#sc').value=o.sc;else if(localStorage.sc)$('#sc').value=localStorage.sc;if(typeof o.wt=='string')$('#wt').value=o.wt}catch(e){}

/* ---------- slots ---------- */
[0,1].forEach(i=>{const el=$('#s'+i),inp=el.querySelector('input');
 inp.onchange=()=>{if(inp.files[0])enqueue([inp.files[0]],i);inp.value=''};
 el.onclick=e=>{const a=e.target.closest('[data-a]');if(!a)return inp.click();e.stopPropagation();
  if(a.dataset.a=='e')openCrop(i,src[i].img,src[i].st);else{cards[i]=src[i]=null;thumbs();render()}};
 el.onkeydown=e=>{if(e.target===el&&(e.key=='Enter'||e.key==' ')){e.preventDefault();inp.click()}};
 el.ondragover=e=>{e.preventDefault();el.classList.add('drag')};el.ondragleave=()=>el.classList.remove('drag');
 el.ondrop=e=>{e.preventDefault();e.stopPropagation();el.classList.remove('drag');enqueue([...e.dataTransfer.files],i)}});
['#rd','#bd','#gr','#wm'].forEach(q=>$(q).onchange=render);
$('#wt').oninput=render;
$('#sc').oninput=render;
$('#sc').onchange=()=>{const e=$('#sc');e.value=Math.max(70,Math.min(130,+e.value||100));render()};
$('#bw').onclick=()=>{cards.reverse();src.reverse();thumbs();render()};
$('#br').onclick=()=>{if(!confirm('Clear both images?'))return;cards.fill(null);src.fill(null);thumbs();render()};
}
