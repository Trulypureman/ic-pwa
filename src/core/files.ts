export const isPdfF=f=>/pdf/.test(f.type||'')||/\.pdf$/i.test(f.name||'');
export const isDocx=f=>/\.docx$/i.test(f.name||'')||/wordprocessingml/.test(f.type||'');
export const fext=f=>((f.name||'').toLowerCase().match(/\.([a-z0-9]+)$/)||[])[1]||'';
export const isImgF=f=>/^image\//.test(f.type||'')||/^(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/.test(fext(f));
// Word files shared from some apps arrive with no proper type: look inside (a .docx is a zip holding word/document.xml)
export async function sniffDocx(f){try{if(f.size>30e6)return false;const b=new Uint8Array(await f.arrayBuffer());return b[0]==0x50&&b[1]==0x4B&&new TextDecoder('latin1').decode(b).includes('word/document.xml')}catch(e){return false}}
export const kb=b=>b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
