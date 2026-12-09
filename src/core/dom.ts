export const $=s=>document.querySelector(s);
export const sv=id=>$('#'+id).value.trim(), sck=id=>$('#'+id).checked;
export const rv=n=>document.querySelector(`input[name=${n}]:checked`).value;
