/**
 * Resize Photo: shrink photos under a size limit (100 KB, 200 KB…) for online forms.
 */
import { state } from '../../core/state';
import { busyMsg, job } from '../../core/busy';
import { $, closest, rv } from '../../core/dom';
import { readImg, thumb, toBlob } from '../../core/image';
import { day, save, shareOrSave } from '../../core/output';
import { toast } from '../../core/toast';
import { onRefresh, refresh } from '../../core/refresh';
import { loadJsZip } from '../../core/load-script';

/* ---------- 2. Resize photo to a size limit ---------- */
const RS = [],
  rsl = $('#rsl');
let rsRun = 0;
const rsTarget = () => {
  const v = rv('rst');
  return (v == 'c' ? Math.max(20, +$('#rsc').value || 300) : +v) * 1000;
};
/* 1 KB = 1000 bytes: the stricter reading, so portals never reject the file */
// shrink: best JPEG quality under the limit; if even low quality is too big, reduce the pixel size and try again
async function rsShrink(src, limit, maxW) {
  let z = Math.min(1, maxW ? maxW / Math.max(src.width, src.height) : 1);
  for (let round = 0; round < 10; round++) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * z));
    c.height = Math.max(1, Math.round(src.height * z));
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    let lo = 0.35,
      hi = 0.92,
      best = null;
    const top = await toBlob(c, hi);
    if (top.size <= limit) return { b: top, w: c.width, h: c.height, q: hi };
    for (let k = 0; k < 7; k++) {
      const q = (lo + hi) / 2,
        b = await toBlob(c, q);
      if (b.size <= limit) {
        best = { b, w: c.width, h: c.height, q };
        lo = q;
      } else hi = q;
    }
    if (best) return best;
    const b2 = await toBlob(c, lo);
    if (b2.size <= limit) return { b: b2, w: c.width, h: c.height, q: lo };
    z *= 0.8;
    if (c.width < 120) break;
  }
  return null;
}
async function rsAll() {
  const run = ++rsRun,
    limit = rsTarget(),
    mw = +$('#rsw').value;
  state.busy = true;
  refresh();
  try {
    for (let i = 0; i < RS.length; i++) {
      if (run != rsRun) return;
      busyMsg(`Resizing ${i + 1} of ${RS.length}…`);
      RS[i].out = await rsShrink(RS[i].src, limit, mw);
    }
  } finally {
    if (run == rsRun) {
      state.busy = false;
      busyMsg('');
      rsList();
      refresh();
    }
  }
}
export async function rsAdd(fs) {
  fs = [...fs].filter((f) => f && /^image\//.test(f.type || 'image/'));
  if (!fs.length || state.busy) return;
  let bad = 0;
  for (const f of fs) {
    const c = await new Promise<HTMLCanvasElement | null>((ok) => readImg(f, ok, 1));
    if (c) RS.push({ f, src: c, th: thumb(c), out: null });
    else bad++;
  }
  if (bad) toast(bad + ' photo' + (bad > 1 ? 's' : '') + ' could not be opened.');
  rsAll();
}
const rsName = (it) =>
    (it.f.name || 'photo').replace(/\.[^.]+$/, '') + '-' + Math.round(rsTarget() / 1000) + 'KB.jpg',
  kb10 = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB');
function rsList() {
  rsl.innerHTML = '';
  RS.forEach((it, i) => {
    const d = document.createElement('div');
    d.className = 'rs af';
    const o = it.out;
    d.innerHTML = `<img alt="" src="${it.th}"><span><b></b><small class="${o ? 'ok' : 'bad'}"></small></span><button data-s="${i}" ${o ? '' : 'disabled'}>Save</button><button data-x="${i}" aria-label="Remove">&#10005;</button>`;
    d.querySelector('b').textContent = it.f.name || 'photo';
    d.querySelector('small').textContent = o
      ? `${kb10(it.f.size)} → ${kb10(o.b.size)} · ${o.w}×${o.h}`
      : 'Could not reach this size; try a bigger limit';
    rsl.append(d);
  });
  rsBtn();
}
export function rsBtn() {
  ['#rss', '#rsh', '#rsz'].forEach((b) => ($(b).disabled = state.busy || !RS.some((x) => x.out)));
}
const rsFiles = () =>
  RS.filter((x) => x.out).map((x) => new File([x.out.b], rsName(x), { type: 'image/jpeg' }));

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  onRefresh(rsBtn);
  rsl.onclick = (e) => {
    const sv = closest(e, '[data-s]'),
      x = closest(e, '[data-x]');
    if (sv) {
      const it = RS[+sv.dataset.s];
      save(it.out.b, rsName(it));
    } else if (x) {
      RS.splice(+x.dataset.x, 1);
      rsList();
    }
  };
  $('#rsa').onclick = () => $('#rsi').click();
  $('#rsi').onchange = (e) => {
    const f = [...e.target.files];
    e.target.value = '';
    rsAdd(f);
  };
  document
    .querySelectorAll('input[name=rst]')
    .forEach((e) => e.addEventListener('change', () => RS.length && rsAll()));
  $('#rsw').addEventListener('change', () => RS.length && rsAll());
  $('#rsc').addEventListener('change', () => {
    document.querySelector<HTMLInputElement>('input[name=rst][value=c]')!.checked = true;
    RS.length && rsAll();
  });
  $('#rss').onclick = () => {
    const fs = rsFiles();
    fs.forEach((f, i) => setTimeout(() => save(f, f.name), i * 400));
    toast(fs.length + ' photo' + (fs.length > 1 ? 's' : '') + ' saved to Downloads');
  };
  $('#rsh').onclick = job(async () => shareOrSave(rsFiles()));
  $('#rsz').onclick = job(async () => {
    busyMsg('Making ZIP…');
    await loadJsZip();
    const z = new JSZip(),
      seen = {};
    rsFiles().forEach((f) => {
      let n = f.name,
        k = 1;
      while (seen[n]) n = f.name.replace(/\.jpg$/, '') + `-${++k}.jpg`;
      seen[n] = 1;
      z.file(n, f);
    });
    save(await z.generateAsync({ type: 'blob' }), `Resized-${day()}.zip`);
    busyMsg('');
  });
}
