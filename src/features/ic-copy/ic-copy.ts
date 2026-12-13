/**
 * IC Copy: crop the front and back of an IC (MyKad) and place both on one A4 page,
 * with optional rounded corners, border, grayscale and a JPN-style watermark band.
 *
 * Up to 4 people fit on one page ("Add another person"). Card slots are numbered
 * 0-7: person p has front 2p and back 2p + 1. Person 1 uses the slots in index.html;
 * the others are built here.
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
import { MULTI_MAX_SCALE, multiLayout } from './layout';

export const pg = $('#pg'),
  pc = pg.getContext('2d'),
  cards = Array(8).fill(null),
  src = Array(8).fill(null),
  Q = [];

/** Most people on one A4 page. */
const MAX_PEOPLE = 4;
/** How many people are shown on the screen (1-4). */
let people = 1;
const range = (n: number) => [...Array(n).keys()];
const slotsShown = () => range(people * 2);
const PLUS =
  '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
/** Crop screen title, e.g. "Front" or "Back · person 2". */
const slotName = (i: number) => NM[i % 2] + (i > 1 ? ' · person ' + (Math.floor(i / 2) + 1) : '');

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
  slotsShown().forEach((i) => {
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
    // more photos than slots on screen: add people (up to 4) to fit them
    while (fs.length > people * 2 && people < MAX_PEOPLE) addPerson();
    const shown = slotsShown(),
      ord = [...shown.filter((i) => !cards[i]), ...shown.filter((i) => cards[i])];
    fs.slice(0, shown.length).forEach((f, j) => Q.push([f, ord[j]]));
    if (fs.length > shown.length) toast(`Only the first ${shown.length} images were used.`);
  }
  if (cr.hidden) next();
}
export { clearAll };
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
  const filled = range(people).filter((p) => cards[2 * p] || cards[2 * p + 1]);
  $('#sch').hidden = !(filled.length > 1 && k > MULTI_MAX_SCALE);
  if (filled.length > 1) {
    for (const c of multiLayout(filled, k, (p, side) => !!cards[2 * p + side]))
      card(cards[2 * c.person + c.side], c.x * MM, c.y * MM, c.w * MM, c.h * MM, 3.18 * MM * (c.w / 85.6));
    buttons(true);
    return;
  }
  const L = slotsShown().filter((i) => cards[i]),
    n = L.length,
    GAP = 12,
    bh = n * 54 * k + (n - 1) * GAP,
    top = (297 - bh) / 2,
    w = CW * k,
    h = CH * k,
    x = (PW - w) / 2,
    r = 3.18 * MM * k;
  L.forEach((i, j) => card(cards[i], x, (top + j * (54 * k + GAP)) * MM, w, h, r));
  buttons(n > 0);
}
function buttons(any: boolean) {
  ['#bp', '#bs', '#bj', '#bt', '#br'].forEach((b) => ($(b).disabled = !any || state.busy));
  $('#bw').disabled = !any;
}
/** Draw one card with the chosen corners, border, grayscale and watermark (all in pixels). */
function card(c, x, y, w, h, r) {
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
}

/* ---------- people 2-4 ---------- */
function slotHtml(i: number) {
  const side = NM[i % 2],
    p = Math.floor(i / 2) + 1;
  return `<div class="slot" id="s${i}" tabindex="0" role="button" aria-label="Choose ${side.toLowerCase()} image, person ${p}"><b>${side}</b>${PLUS}Tap to choose<img alt="${side} of IC, person ${p}"><div class="act"><button data-a="e">Crop</button><button data-a="x" aria-label="Remove">&#10005;</button></div><input type="file" accept="image/*" hidden></div>`;
}
/** Redraw the person 2-4 rows from the current state. */
function drawPeople() {
  const box = $('#icp');
  box.innerHTML = range(people)
    .slice(1)
    .map(
      (p) =>
        `<div class="icp"><div class="icph"><b>Person ${p + 1}</b><button class="lnk" data-rm="${p}">Remove</button></div><div class="row">${slotHtml(2 * p)}${slotHtml(2 * p + 1)}</div></div>`,
    )
    .join('');
  range(people * 2)
    .slice(2)
    .forEach(wire);
  $('#ic1').hidden = people < 2;
  $('#ba').hidden = people >= MAX_PEOPLE;
  thumbs();
}
function addPerson() {
  if (people >= MAX_PEOPLE) return;
  people++;
  drawPeople();
}
function removePerson(p: number) {
  cards.splice(2 * p, 2);
  src.splice(2 * p, 2);
  cards.push(null, null);
  src.push(null, null);
  people--;
  drawPeople();
  render();
}
function clearAll() {
  cards.fill(null);
  src.fill(null);
  people = 1;
  drawPeople();
}

/** Picker, crop / remove buttons, keyboard and drag-and-drop for one card slot. */
function wire(i: number) {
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
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  for (const i of range(8)) {
    registerCropTarget(i, {
      title: () => slotName(i),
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
  wire(0);
  wire(1);
  $('#ba').onclick = () => {
    addPerson();
    $('#s' + (people * 2 - 2)).scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  $('#icp').onclick = (e) => {
    const b = closest(e, '[data-rm]');
    if (b) removePerson(+b.dataset.rm);
  };
  ['#rd', '#bd', '#gr', '#wm'].forEach((q) => ($(q).onchange = render));
  $('#wt').oninput = render;
  $('#sc').oninput = render;
  $('#sc').onchange = () => {
    const e = $('#sc');
    e.value = Math.max(70, Math.min(130, +e.value || 100));
    render();
  };
  // swap front and back for every person
  $('#bw').onclick = () => {
    for (const p of range(people)) {
      [cards[2 * p], cards[2 * p + 1]] = [cards[2 * p + 1], cards[2 * p]];
      [src[2 * p], src[2 * p + 1]] = [src[2 * p + 1], src[2 * p]];
    }
    thumbs();
    render();
  };
  $('#br').onclick = () => {
    if (!confirm(people > 1 ? 'Clear all images?' : 'Clear both images?')) return;
    clearAll();
    render();
  };
  outs(pg, 0, ['#bp', '#bs', '#bj', '#bt']);
}
