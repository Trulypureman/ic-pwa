/**
 * IC Copy: crop the front and back of an IC (MyKad) and place both on one A4 page,
 * with optional rounded corners, border, grayscale and a JPN-style watermark band.
 */
import { state } from '../../core/state';
import { CH, CW, MM, NM, PH, PW } from '../../core/constants';
import { cr, openCrop } from '../../core/crop';
import { $, closest } from '../../core/dom';
import { gray, readImg } from '../../core/image';
import { toast } from '../../core/toast';
import { onCropClosed, registerCropTarget } from '../../core/crop';
import { onBeforeExport, outs } from '../../core/output';
import { onRefresh, refresh } from '../../core/refresh';

export const pg = $('#pg'),
  pc = pg.getContext('2d'),
  cards = [null, null],
  src = [null, null],
  Q = [];

/* ---------- options (persisted) ---------- */
const OPT = ['rd', 'bd', 'gr', 'wm'];
function saveOpt() {
  $('#wmf').hidden = $('#wmh').hidden = !$('#wm').checked;
  try {
    const o = { sc: $('#sc').value, wt: $('#wt').value };
    OPT.forEach((k) => (o[k] = $('#' + k).checked));
    localStorage.opt = JSON.stringify(o);
  } catch (e) {}
}
export function thumbs() {
  [0, 1].forEach((i) => {
    const el = $('#s' + i),
      t = el.querySelector('img');
    el.classList.toggle('has', !!cards[i]);
    if (cards[i]) t.src = cards[i].toDataURL('image/jpeg', 0.7);
    else t.removeAttribute('src');
  });
}

/* ---------- incoming images: picker, paste, drop, share target ---------- */
// slot = forced slot (picker / drop on a slot); otherwise fill empty slots first.
export function enqueue(fs: File[], slot?: number) {
  fs = fs.filter((f) => f && /^image\//.test(f.type || 'image/'));
  if (!fs.length) return;
  if (slot != null) Q.push([fs[0], slot]);
  else {
    const ord = [...[0, 1].filter((i) => !cards[i]), ...[0, 1].filter((i) => cards[i])];
    fs.slice(0, 2).forEach((f, j) => Q.push([f, ord[j]]));
    if (fs.length > 2) toast('Only the first 2 images were used.');
  }
  if (cr.hidden) next();
}
export function next() {
  if (!Q.length) return;
  const [f, i] = Q.shift();
  load(f, i);
}
function load(f, i) {
  readImg(f, (c) => (c ? openCrop(i, c) : next()));
}
function rr(x, y, w, h, r) {
  pc.beginPath();
  pc.moveTo(x + r, y);
  pc.arcTo(x + w, y, x + w, y + h, r);
  pc.arcTo(x + w, y + h, x, y + h, r);
  pc.arcTo(x, y + h, x, y, r);
  pc.arcTo(x, y, x + w, y, r);
  pc.closePath();
}
// JPN-style watermark: a slanted band across the card, two thin lines with the purpose written between them
function palang(x, y, w, h, t) {
  const L = w * 0.46,
    bh = h * 0.095,
    lw = Math.max(2, h * 0.009);
  pc.save();
  pc.translate(x + w * 0.055, y + h * 0.085);
  pc.rotate((-45 * Math.PI) / 180); /* short band across the top-left corner, like JPN's sample */
  pc.strokeStyle = pc.fillStyle = '#000';
  pc.lineWidth = lw;
  pc.beginPath();
  pc.moveTo(-L / 2, -bh / 2);
  pc.lineTo(L / 2, -bh / 2);
  pc.moveTo(-L / 2, bh / 2);
  pc.lineTo(L / 2, bh / 2);
  pc.stroke();
  let f = bh * 0.66;
  pc.font = `700 ${f}px Arial,"IBM Plex Sans",sans-serif`;
  const tw = pc.measureText(t).width;
  if (tw > L * 0.86) f *= (L * 0.86) / tw;
  pc.font = `700 ${f}px Arial,"IBM Plex Sans",sans-serif`;
  pc.textAlign = 'center';
  pc.textBaseline = 'middle';
  pc.fillText(t, 0, f * 0.04);
  pc.restore();
}
export let raf = 0;
export function render() {
  if (!raf) raf = requestAnimationFrame(refresh);
}
export function paint() {
  raf = 0;
  const v = Math.max(70, Math.min(130, +$('#sc').value || 100)),
    k = v / 100;
  saveOpt();
  pc.fillStyle = '#fff';
  pc.fillRect(0, 0, PW, PH);
  const L = [0, 1].filter((i) => cards[i]),
    n = L.length,
    GAP = 12,
    bh = n * 54 * k + (n - 1) * GAP,
    top = (297 - bh) / 2,
    w = CW * k,
    h = CH * k,
    x = (PW - w) / 2,
    r = 3.18 * MM * k;
  L.forEach((i, j) => {
    const y = (top + j * (54 * k + GAP)) * MM,
      c = cards[i];
    pc.save();
    if ($('#rd').checked) {
      rr(x, y, w, h, r);
      pc.clip();
    }
    pc.drawImage($('#gr').checked ? gray(c) : c, x, y, w, h);
    pc.restore();
    if ($('#bd').checked) {
      pc.strokeStyle = '#777';
      pc.lineWidth = 3;
      if ($('#rd').checked) {
        rr(x, y, w, h, r);
        pc.stroke();
      } else pc.strokeRect(x, y, w, h);
    }
    if ($('#wm').checked && $('#wt').value.trim()) palang(x, y, w, h, $('#wt').value.trim().toUpperCase());
  });
  ['#bp', '#bs', '#bj', '#bt', '#br'].forEach((b) => ($(b).disabled = !n || state.busy));
  $('#bw').disabled = !n;
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  for (const i of [0, 1]) {
    registerCropTarget(i, {
      title: () => NM[i],
      done: (c, box, img) => {
        cards[i] = c;
        src[i] = { img, st: { ...box } };
        thumbs();
        render();
      },
    });
  }
  onCropClosed(next);
  onRefresh(paint);
  // a redraw may be waiting for the next frame: finish it before saving
  onBeforeExport(pg, () => {
    if (raf) {
      cancelAnimationFrame(raf);
      refresh();
    }
  });
  try {
    const o = JSON.parse(localStorage.opt || '{}');
    OPT.forEach((k) => {
      if (k in o) $('#' + k).checked = o[k];
    });
    if (o.sc) $('#sc').value = o.sc;
    else if (localStorage.sc) $('#sc').value = localStorage.sc;
    if (typeof o.wt == 'string') $('#wt').value = o.wt;
  } catch (e) {}

  /* ---------- slots ---------- */
  [0, 1].forEach((i) => {
    const el = $('#s' + i),
      inp = el.querySelector('input');
    inp.onchange = () => {
      if (inp.files[0]) enqueue([inp.files[0]], i);
      inp.value = '';
    };
    el.onclick = (e) => {
      const a = closest(e, '[data-a]');
      if (!a) return inp.click();
      e.stopPropagation();
      if (a.dataset.a == 'e') openCrop(i, src[i].img, src[i].st);
      else {
        cards[i] = src[i] = null;
        thumbs();
        render();
      }
    };
    el.onkeydown = (e) => {
      if (e.target === el && (e.key == 'Enter' || e.key == ' ')) {
        e.preventDefault();
        inp.click();
      }
    };
    el.ondragover = (e) => {
      e.preventDefault();
      el.classList.add('drag');
    };
    el.ondragleave = () => el.classList.remove('drag');
    el.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('drag');
      enqueue([...e.dataTransfer.files], i);
    };
  });
  ['#rd', '#bd', '#gr', '#wm'].forEach((q) => ($(q).onchange = render));
  $('#wt').oninput = render;
  $('#sc').oninput = render;
  $('#sc').onchange = () => {
    const e = $('#sc');
    e.value = Math.max(70, Math.min(130, +e.value || 100));
    render();
  };
  $('#bw').onclick = () => {
    cards.reverse();
    src.reverse();
    thumbs();
    render();
  };
  $('#br').onclick = () => {
    if (!confirm('Clear both images?')) return;
    cards.fill(null);
    src.fill(null);
    thumbs();
    render();
  };
  outs(pg, 0, ['#bp', '#bs', '#bj', '#bt']);
}
