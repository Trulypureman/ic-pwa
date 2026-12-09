let qmod=null;
function qload2(){return qmod=qmod||new Promise((ok,no)=>{const e=document.createElement('script');e.src='lib/qpdf.js';
 e.onload=()=>{const f=window.Module;try{delete window.Module}catch(x){}ok(f)};e.onerror=()=>{qmod=null;no(new Error('qpdf'))};document.head.append(e)})}
// a fresh qpdf instance per command keeps every run independent (no files or passwords linger in memory)
export async function qrun(files,args,outName){const make=await qload2();let log='';
 const q=await make({noInitialRun:true,locateFile:()=>'lib/qpdf.wasm',print:t=>log+=t+'\n',printErr:t=>log+=t+'\n'});
 for(const[n,d]of Object.entries(files))q.FS.writeFile('/'+n,d);let code=0;try{code=q.callMain(args)}catch(e){code=e&&e.status!=null?e.status:99}
 let out=null;if(outName)try{out=q.FS.readFile('/'+outName)}catch(e){}return{code,log,out}}
// page count from qpdf's JSON (written to a file: this build does not report text output)
export async function uPages(data){try{const r=await qrun({'c.pdf':data},['--json=2','--json-key=pages','c.pdf','c.json'],'c.json');return r.out?JSON.parse(new TextDecoder().decode(r.out)).pages.length:0}catch(e){return 0}}
export const isEnc=d=>/\/Encrypt[\s\/<\d]/.test(new TextDecoder('latin1').decode(d.length>4e6?d.subarray(d.length-4e6):d));
