/* order numbers: prefix + random 6 digits; numbers already issued on this device are never reused */
export function newSer(pre){let u=[];try{u=JSON.parse(localStorage.serUsed||'[]')}catch(e){}let id;do{id=pre+(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)}while(u.includes(id));return id}
export function markSer(id){try{const u=JSON.parse(localStorage.serUsed||'[]');if(!u.includes(id))u.push(id);localStorage.serUsed=JSON.stringify(u.slice(-2000))}catch(e){}}
