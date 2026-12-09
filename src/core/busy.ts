import { state } from './state';
import { $ } from './dom';
import { toast } from './toast';
import { paint } from '../features/ic-copy/ic-copy';

export const job=fn=>async()=>{if(state.busy)return;state.busy=true;paint();try{await fn()}catch(e){toast('Something went wrong. Please try again.')}finally{state.busy=false;paint()}};
const bz=$('#bz');
export const busyMsg=m=>{bz.hidden=!m;if(m)bz.querySelector('span').textContent=m};
