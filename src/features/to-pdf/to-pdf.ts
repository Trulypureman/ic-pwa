/**
 * To PDF: photos, scans and Word files become one PDF to send to Synly on WhatsApp.
 * Files that cannot be converted on the phone (.doc, Excel…) are sent as they are.
 */
import { state } from '../../core/state';
import { busyMsg, job } from '../../core/busy';
import { WA } from '../../core/constants';
import { openCrop } from '../../core/crop';
import { $, closest } from '../../core/dom';
import { fext, isDocx, isImgF, kb, sniffDocx } from '../../core/files';
import { gray, readImg, thumb, toBlob, toCanvas } from '../../core/image';
import { canShare, save } from '../../core/output';
import { A4H, A4W, buildPdf } from '../../core/pdf';
import { toast } from '../../core/toast';
import { qpaint } from '../qr-poster/qr-poster';
import { docxPages } from './docx';
import { registerCropTarget } from '../../core/crop';
import { onRefresh, refresh } from '../../core/refresh';

export let pi = 0;
export const P = [],
  pl = $('#pl'),
  pslot = $('#p0');
export async function page(c, doc) {
  return { jpg: await toBlob(c), w: c.width, h: c.height, th: thumb(c), ...doc };
}
const PX = [];
export async function padd(fs) {
  fs = [...fs].filter((f) => f && f.size);
  if (!fs.length || state.busy) return;
  state.busy = true;
  refresh();
  let bad = 0,
    pass = 0;
  try {
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      busyMsg(`Adding ${i + 1} of ${fs.length}…`);
      if (isDocx(f) || (!isImgF(f) && fext(f) != 'pdf' && (await sniffDocx(f)))) {
        try {
          P.push(...(await docxPages(f)));
        } catch (e) {
          PX.push(f);
          pass++;
        }
      } /* a .docx that won't convert is still sent */ else if (isImgF(f)) {
        const c = await new Promise((ok) => readImg(f, ok, 1));
        if (c) {
          const p = await page(c, {});
          p.src = p.jpg;
          P.push(p);
        } else {
          PX.push(f);
          pass++;
        }
      } else if (f.size <= 50e6) {
        PX.push(f);
        pass++;
      } else bad++;
    }
  } finally {
    state.busy = false;
    busyMsg('');
    plist();
    refresh();
  }
  if (pass)
    toast(
      pass == 1
        ? '1 file will be sent to Synly as it is.'
        : pass + ' files will be sent to Synly as they are.',
    );
  if (bad) toast(bad == 1 ? '1 file is too large (over 50 MB).' : bad + ' files are too large (over 50 MB).');
}
export function plist() {
  pl.innerHTML = '';
  P.forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'pv';
    d.innerHTML = `<img alt="Page ${i + 1}" src="${p.th}"><b>${i + 1}</b><div class="ctl"><button data-a="u" data-i="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>&#8593;</button><button data-a="d" data-i="${i}" aria-label="Move later" ${i < P.length - 1 ? '' : 'disabled'}>&#8595;</button>${p.doc ? '' : `<button data-a="e" data-i="${i}" aria-label="Crop">&#9986;</button>`}<button data-a="x" data-i="${i}" aria-label="Remove">&#10005;</button></div>`;
    pl.append(d);
  });
  pxlist();
}
export function pbtn() {
  ['#pw', '#ps', '#pp'].forEach((b) => ($(b).disabled = !(P.length || PX.length) || state.busy));
}
function pxlist() {
  const l = $('#pxl');
  l.innerHTML = '';
  PX.forEach((f, i) => {
    const d = document.createElement('div');
    d.className = 'af';
    d.innerHTML = `<div class="pdf">${(fext(f) || 'FILE').toUpperCase().slice(0, 4)}</div><span></span><button data-i="${i}" aria-label="Remove">&#10005;</button>`;
    const sp = d.querySelector('span');
    sp.textContent = f.name || 'file';
    const sm = document.createElement('small');
    sm.textContent = kb(f.size) + ' · sent as it is';
    sp.append(sm);
    l.append(d);
  });
  $('#pcr').hidden = !(P.length || PX.length);
  pbtn();
}
export async function pcrop(c, st) {
  const p = P[pi];
  if (!p) return;
  Object.assign(p, await page(c, {}), { st: { ...st } });
  plist();
}
const pinI = $('#pinI'),
  pinF = $('#pinF');
async function ppdf() {
  const out = [],
    mg = $('#pm').checked ? 28.35 : 0,
    bw = $('#pb').checked;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    busyMsg(`Making PDF… page ${i + 1} of ${P.length}`);
    let b = p.jpg;
    if (bw) b = await toBlob(gray(await toCanvas(b)));
    const jpg = new Uint8Array(await b.arrayBuffer());
    if (p.doc) {
      out.push({ jpg, w: p.w, h: p.h, pw: p.pw, ph: p.ph, x: 0, y: 0, dw: p.pw, dh: p.ph });
      continue;
    }
    const L = p.w > p.h,
      pw = L ? A4H : A4W,
      ph = L ? A4W : A4H,
      k = Math.min((pw - 2 * mg) / p.w, (ph - 2 * mg) / p.h),
      dw = p.w * k,
      dh = p.h * k;
    out.push({ jpg, w: p.w, h: p.h, pw, ph, x: (pw - dw) / 2, y: (ph - dh) / 2, dw, dh });
  }
  const n =
    $('#pn')
      .value.trim()
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ') || 'Synly ' + new Date().toISOString().slice(0, 10);
  return new File([buildPdf(out)], n + '.pdf', { type: 'application/pdf' });
}
const pjob = (fn) =>
  job(async () => {
    try {
      await fn([...(P.length ? [await ppdf()] : []), ...PX]);
    } finally {
      busyMsg('');
    }
  });

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  registerCropTarget('p', { title: () => 'page ' + (pi + 1), done: (c, box) => pcrop(c, box) });
  onRefresh(pbtn);
  $('#pxl').onclick = (e) => {
    const b = closest(e, 'button[data-i]');
    if (b && !state.busy) {
      PX.splice(+b.dataset.i, 1);
      pxlist();
    }
  };
  pl.onclick = async (e) => {
    const a = closest(e, '[data-a]');
    if (!a || state.busy) return;
    const i = +a.dataset.i,
      t = a.dataset.a;
    if (t == 'u') [P[i - 1], P[i]] = [P[i], P[i - 1]];
    else if (t == 'd') [P[i + 1], P[i]] = [P[i], P[i + 1]];
    else if (t == 'x') P.splice(i, 1);
    else if (t == 'e') {
      pi = i;
      return openCrop('p', await toCanvas(P[i].src), P[i].st);
    }
    plist();
  };
  $('#pc').onclick = () => {
    if (confirm('Remove all pages and files?')) {
      P.length = 0;
      PX.length = 0;
      plist();
    }
  };
  pinI.onchange = () => {
    const f = [...pinI.files];
    pinI.value = '';
    padd(f);
  };
  pinF.onchange = () => {
    const f = [...pinF.files];
    pinF.value = '';
    padd(f);
  };
  $('#pph').onclick = () => pinI.click();
  $('#pfl').onclick = () => pinF.click();
  /* Photos opens the gallery; Word / files accepts anything */
  pslot.onclick = () => pinF.click();
  pslot.onkeydown = (e) => {
    if (e.key == 'Enter' || e.key == ' ') {
      e.preventDefault();
      pinF.click();
    }
  };
  pslot.ondragover = (e) => {
    e.preventDefault();
    pslot.classList.add('drag');
  };
  pslot.ondragleave = () => pslot.classList.remove('drag');
  pslot.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    pslot.classList.remove('drag');
    padd([...e.dataTransfer.files]);
  };
  try {
    $('#pm').checked = localStorage.pm !== '0';
    $('#pb').checked = localStorage.pb === '1';
  } catch (e) {}
  $('#pm').onchange = $('#pb').onchange = () => {
    try {
      localStorage.pm = $('#pm').checked ? 1 : 0;
      localStorage.pb = $('#pb').checked ? 1 : 0;
    } catch (e) {}
  };
  $('#pw').onclick = pjob(async (fs) => {
    const txt =
      'Print request for Synly Printing Services' +
      ($('#pn').value.trim() ? ' from ' + $('#pn').value.trim() : '');
    if (canShare(fs)) {
      try {
        await navigator.share({ files: fs, text: txt });
      } catch (e) {
        if (e && e.name != 'AbortError')
          try {
            await navigator.share({ files: fs });
          } catch (x) {}
      }
    } else {
      fs.forEach((f, i) => setTimeout(() => save(f, f.name), i * 400));
      toast((fs.length > 1 ? 'Files' : 'PDF') + ' saved. Attach in the WhatsApp chat.');
      open('https://wa.me/' + WA + '?text=' + encodeURIComponent(txt), '_blank', 'noopener');
    }
  });
  $('#ps').onclick = pjob(async (fs) => {
    if (canShare(fs))
      try {
        await navigator.share({ files: fs });
      } catch (e) {}
    else fs.forEach((f, i) => setTimeout(() => save(f, f.name), i * 400));
  });
  $('#pp').onclick = pjob(async (fs) => {
    fs.forEach((f, i) => setTimeout(() => save(f, f.name), i * 400));
    toast(fs.length > 1 ? fs.length + ' files saved to Downloads' : 'PDF saved to Downloads');
  });
  qpaint();
}
