/**
 * Collage: two or more photos arranged automatically on one A4 page.
 */
import { state } from '../../core/state';
import { busyMsg } from '../../core/busy';
import { MM, PH, PW } from '../../core/constants';
import { openCrop } from '../../core/crop';
import { $, closest, rv } from '../../core/dom';
import { readImg, thumb } from '../../core/image';
import { outs } from '../../core/output';
import { toast } from '../../core/toast';
import { registerCropTarget } from '../../core/crop';
import { onRefresh, refresh } from '../../core/refresh';

/* ---------- Collage: 2+ photos arranged automatically on one A4 page ---------- */
const K = [],
  kl = $('#kl'),
  k0 = $('#k0'),
  kin = k0.querySelector('input'),
  kgv = $('#kgv'),
  kx = kgv.getContext('2d'),
  KMAX = 2400,
  KO = ['kf', 'kb'];
export let ki = 0;
const kshrink = (c) => {
  const z = Math.min(1, KMAX / Math.max(c.width, c.height));
  if (z == 1) return c;
  const d = document.createElement('canvas');
  d.width = Math.round(c.width * z);
  d.height = Math.round(c.height * z);
  d.getContext('2d').drawImage(c, 0, 0, d.width, d.height);
  return d;
};
export async function kadd(fs) {
  fs = [...fs].filter((f) => f && /^image\//.test(f.type || 'image/'));
  if (!fs.length || state.busy) return;
  state.busy = true;
  refresh();
  let bad = 0;
  try {
    for (let i = 0; i < fs.length; i++) {
      if (K.length >= 20) {
        toast('Up to 20 photos on one page.');
        break;
      }
      busyMsg(`Adding ${i + 1} of ${fs.length}…`);
      const c = await new Promise((ok) => readImg(fs[i], ok, 1));
      if (c) {
        const s2 = kshrink(c);
        K.push({ src: s2, st: null, img: s2, th: thumb(s2) });
      } else bad++;
    }
  } finally {
    state.busy = false;
    busyMsg('');
    klist();
    refresh();
  }
  if (bad) toast(bad + ' photo' + (bad > 1 ? 's' : '') + ' could not be opened (try PNG or JPG).');
}
function klist() {
  kl.innerHTML = '';
  K.forEach((k, i) => {
    const d = document.createElement('div');
    d.className = 'pv';
    d.innerHTML = `<img alt="Photo ${i + 1}" src="${k.th}"><b>${i + 1}</b><div class="ctl"><button data-a="u" data-i="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>&#8593;</button><button data-a="d" data-i="${i}" aria-label="Move later" ${i < K.length - 1 ? '' : 'disabled'}>&#8595;</button><button data-a="e" data-i="${i}" aria-label="Crop">&#9986;</button><button data-a="x" data-i="${i}" aria-label="Remove">&#10005;</button></div>`;
    kl.append(d);
  });
  $('#kcr').hidden = !K.length;
  kpaint();
}
export function kcrop(c, st) {
  const k = K[ki];
  if (!k) return;
  k.img = kshrink(c);
  k.st = { ...st };
  k.th = thumb(k.img);
  klist();
}
// pick the number of columns that shows the photos biggest, then centre a short last row
function kpaint() {
  try {
    const o = { kg: $('#kg').value, ko: rv('ko') };
    KO.forEach((k) => (o[k] = $('#' + k).checked));
    localStorage.kopt = JSON.stringify(o);
  } catch (e) {}
  const L = rv('ko') == 'Landscape',
    W = L ? PH : PW,
    H = L ? PW : PH;
  if (kgv.width != W) {
    kgv.width = W;
    kgv.height = H;
  }
  kx.fillStyle = '#fff';
  kx.fillRect(0, 0, W, H);
  const n = K.length,
    m = 8 * MM,
    g = { none: 0, small: 3, large: 8 }[$('#kg').value] * MM,
    fill = $('#kf').checked,
    bd = $('#kb').checked;
  if (n) {
    const AW = W - 2 * m,
      AH = H - 2 * m;
    let best = null;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c),
        cw = (AW - (c - 1) * g) / c,
        ch = (AH - (r - 1) * g) / r;
      if (cw <= 0 || ch <= 0) continue;
      let sc = 0;
      K.forEach((k) => {
        const z = Math.min(cw / k.img.width, ch / k.img.height);
        sc += z * z * k.img.width * k.img.height;
      });
      if (!best || sc > best.sc) best = { c, r, cw, ch, sc };
    }
    const { c, cw, ch } = best;
    kx.imageSmoothingQuality = 'high';
    kx.strokeStyle = '#999';
    kx.lineWidth = 3;
    K.forEach((k, i) => {
      const row = Math.floor(i / c),
        col = i % c,
        inRow = Math.min(c, n - row * c),
        off = (AW - (inRow * cw + (inRow - 1) * g)) / 2,
        X = m + off + col * (cw + g),
        Y = m + row * (ch + g),
        im = k.img;
      if (fill) {
        const z = Math.max(cw / im.width, ch / im.height),
          sw = cw / z,
          sh = ch / z;
        kx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, X, Y, cw, ch);
        if (bd) kx.strokeRect(X, Y, cw, ch);
      } else {
        const z = Math.min(cw / im.width, ch / im.height),
          dw = im.width * z,
          dh = im.height * z,
          dx = X + (cw - dw) / 2,
          dy = Y + (ch - dh) / 2;
        kx.drawImage(im, dx, dy, dw, dh);
        if (bd) kx.strokeRect(dx, dy, dw, dh);
      }
    });
  }
  kbtn();
}
export function kbtn() {
  ['#kp', '#ks', '#kj', '#kt'].forEach((b) => ($(b).disabled = K.length < 2 || state.busy));
  $('#kh').textContent =
    K.length < 2
      ? `Add at least 2 photos${K.length ? ' (1 more needed)' : ''}. Use the arrows to change the order and ✂ to crop.`
      : `${K.length} photos on one A4 page. Use the arrows to change the order and ✂ to crop.`;
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  registerCropTarget('k', { title: () => 'photo ' + (ki + 1), done: (c, box) => kcrop(c, box) });
  onRefresh(kbtn);
  try {
    const o = JSON.parse(localStorage.kopt || '{}');
    KO.forEach((k) => {
      if (k in o) $('#' + k).checked = o[k];
    });
    if (o.kg) $('#kg').value = o.kg;
    if (o.ko) document.querySelector<HTMLInputElement>(`input[name=ko][value=${o.ko}]`)!.checked = true;
  } catch (e) {}
  kl.onclick = (e) => {
    const a = closest(e, '[data-a]');
    if (!a || state.busy) return;
    const i = +a.dataset.i,
      t = a.dataset.a;
    if (t == 'u') [K[i - 1], K[i]] = [K[i], K[i - 1]];
    else if (t == 'd') [K[i + 1], K[i]] = [K[i], K[i + 1]];
    else if (t == 'x') K.splice(i, 1);
    else if (t == 'e') {
      ki = i;
      return openCrop('k', K[i].src, K[i].st);
    }
    klist();
  };
  $('#kc').onclick = () => {
    if (confirm('Remove all photos?')) {
      K.length = 0;
      klist();
    }
  };
  ['kf', 'kb', 'kg'].forEach((id) => ($('#' + id).onchange = kpaint));
  document.querySelectorAll<HTMLInputElement>('input[name=ko]').forEach((e) => (e.onchange = kpaint));
  kin.onchange = () => {
    const f = [...kin.files];
    kin.value = '';
    kadd(f);
  };
  k0.onclick = () => kin.click();
  k0.onkeydown = (e) => {
    if (e.key == 'Enter' || e.key == ' ') {
      e.preventDefault();
      kin.click();
    }
  };
  k0.ondragover = (e) => {
    e.preventDefault();
    k0.classList.add('drag');
  };
  k0.ondragleave = () => k0.classList.remove('drag');
  k0.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    k0.classList.remove('drag');
    kadd([...e.dataTransfer.files]);
  };
  outs(kgv, 'Collage-', ['#kp', '#ks', '#kj', '#kt']);
  kpaint();
}
