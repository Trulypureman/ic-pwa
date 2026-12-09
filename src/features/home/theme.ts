import { $ } from '../../core/dom';


/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {

/* ---------- theme: dark by default, light on request (remembered) ---------- */
$('#thm').onclick=()=>{const d=document.documentElement.classList.toggle('dark');try{localStorage.theme=d?'dark':'light'}catch(e){}
 document.querySelector('meta[name=theme-color]').content=d?'#0e1913':'#eef5f0'};
if(document.documentElement.classList.contains('dark'))document.querySelector('meta[name=theme-color]').content='#0e1913';
}
