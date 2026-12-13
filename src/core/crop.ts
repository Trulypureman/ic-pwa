/**
 * The crop screen, shared by every feature: drag the corners, pinch or scroll to
 * zoom, rotate, and optionally keep a fixed shape. Features register what happens
 * with the result (see registerCropTarget).
 */
import { CH, CW, MAX, R } from './constants';
import { $ } from './dom';

/** A crop box in image pixels. */
export type CropBox = { x: number; y: number; w: number; h: number };

/**
 * What a feature does with the crop screen.
 * - title: shown after "Crop " at the top
 * - ratio: keep this width/height shape (passport photos)
 * - done: receives the cropped picture, the box, and the (possibly rotated) source
 */
export type CropTarget = {
  title: () => string;
  ratio?: () => number;
  done: (cropped: HTMLCanvasElement, box: CropBox, source: HTMLCanvasElement) => void;
};
const targets = new Map<string | number, CropTarget>();
const closedListeners: Array<() => void> = [];

/** Register what happens for a crop kind (0/1 = IC front/back, 'q' QR, 'p' page, 'a' sample, 'k' collage, 'h' passport). */
export function registerCropTarget(kind: string | number, target: CropTarget): void {
  targets.set(kind, target);
}
/** Run `fn` each time the crop screen closes. */
export function onCropClosed(fn: () => void): void {
  closedListeners.push(fn);
}

// crop screen state: which kind is being cropped, the picture, zoom (s), pan (ox, oy),
// canvas size (F), active fingers (ptrs), and the crop box in picture pixels
let cur: string | number = 0,
  img: HTMLCanvasElement,
  s = 1,
  s0 = 1,
  ox = 0,
  oy = 0,
  F = { W: 0, H: 0 },
  ptrs = new Map<number, { x: number; y: number }>(),
  lastTap = 0,
  box: CropBox,
  drag = null;
export const cv = $('#cv'),
  cx = cv.getContext('2d'),
  zm = $('#zm'),
  cr = $('#cr');

/* ---------- crop: free, resizable box (image coordinates) ---------- */
// cur = 0/1 for the IC cards, 'q' for the A5 QR image. box = {x,y,w,h} in image pixels.
const HS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ],
  PAD = 24;
function layout() {
  const W = Math.min(innerWidth, 520),
    H = Math.max(
      180,
      Math.round(Math.min(cr.clientHeight - $('#cr .bar').offsetHeight - $('#ct').offsetHeight - 30, 680)),
    ),
    d = devicePixelRatio || 1;
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  cv.width = W * d;
  cv.height = H * d;
  cx.setTransform(d, 0, 0, d, 0, 0);
  F = { W, H };
}
const lock = () => cur === 'h' || (typeof cur === 'number' && $('#lk').checked),
  cR = () => targets.get(cur)?.ratio?.() ?? R;
function ratioBox() {
  const R = cR();
  let { x, y, w, h } = box;
  if (w / h > R) {
    const n = h * R;
    x += (w - n) / 2;
    w = n;
  } else {
    const n = w / R;
    y += (h - n) / 2;
    h = n;
  }
  box = { x, y, w, h };
}
export function openCrop(i: string | number, im: HTMLCanvasElement, st?: CropBox | null) {
  cur = i;
  img = im;
  $('#ct').textContent = 'Crop ' + targets.get(i).title();
  $('#lkw').hidden = typeof i !== 'number'; // IC card slots are numbered
  if (cr.hidden) {
    cr.hidden = false;
    history.pushState({ crop: 1 }, '');
  }
  layout();
  box = st ? { ...st } : { x: 0, y: 0, w: img.width, h: img.height };
  if (lock()) ratioBox();
  fit();
  $('#ok').focus();
}
function hideCrop() {
  if (cr.hidden) return;
  cr.hidden = true;
  ptrs.clear();
  drag = null;
  for (const fn of closedListeners) fn();
}
function closeCrop() {
  if (history.state && history.state.crop) history.back();
  else hideCrop();
}
function fit() {
  const { W, H } = F;
  s0 = s = Math.min((W - 2 * PAD) / img.width, (H - 2 * PAD) / img.height);
  ox = (W - img.width * s) / 2;
  oy = (H - img.height * s) / 2;
  zm.value = 1;
  draw();
}
function rot(d) {
  const c = document.createElement('canvas');
  c.width = img.height;
  c.height = img.width;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.rotate((d * Math.PI) / 2);
  x.drawImage(img, -img.width / 2, -img.height / 2);
  img = c;
  box = { x: 0, y: 0, w: img.width, h: img.height };
  if (lock()) ratioBox();
  fit();
}
const sb = () => ({ x: ox + box.x * s, y: oy + box.y * s, w: box.w * s, h: box.h * s });
function draw() {
  const { W, H } = F,
    b = sb();
  cx.fillStyle = '#111';
  cx.fillRect(0, 0, W, H);
  cx.drawImage(img, ox, oy, img.width * s, img.height * s);
  cx.fillStyle = 'rgba(0,0,0,.62)';
  cx.fillRect(0, 0, W, b.y);
  cx.fillRect(0, b.y + b.h, W, H - b.y - b.h);
  cx.fillRect(0, b.y, b.x, b.h);
  cx.fillRect(b.x + b.w, b.y, W - b.x - b.w, b.h);
  cx.strokeStyle = 'rgba(255,255,255,.35)';
  cx.lineWidth = 1;
  cx.beginPath();
  for (let k = 1; k < 3; k++) {
    cx.moveTo(b.x + (b.w * k) / 3, b.y);
    cx.lineTo(b.x + (b.w * k) / 3, b.y + b.h);
    cx.moveTo(b.x, b.y + (b.h * k) / 3);
    cx.lineTo(b.x + b.w, b.y + (b.h * k) / 3);
  }
  cx.stroke();
  cx.strokeStyle = '#fff';
  cx.lineWidth = 1.5;
  cx.strokeRect(b.x, b.y, b.w, b.h);
  if (cur === 'h') {
    cx.save();
    cx.setLineDash([6, 5]);
    cx.strokeStyle = 'rgba(120,255,180,.9)';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.ellipse(b.x + b.w / 2, b.y + b.h * 0.46, b.w * 0.31, b.h * 0.34, 0, 0, 7);
    cx.stroke();
    cx.setLineDash([]);
    cx.fillStyle = 'rgba(120,255,180,.95)';
    cx.font = '600 12px system-ui';
    cx.textAlign = 'center';
    cx.fillText('Fit the head inside the oval', b.x + b.w / 2, b.y + b.h - 8);
    cx.restore();
  }
  cx.fillStyle = '#fff';
  cx.strokeStyle = '#000';
  cx.lineWidth = 1;
  HS.forEach(([hx, hy], j) => {
    const z = j < 4 ? 14 : 10,
      px = b.x + (b.w * (hx + 1)) / 2 - z / 2,
      py = b.y + (b.h * (hy + 1)) / 2 - z / 2;
    cx.fillRect(px, py, z, z);
    cx.strokeRect(px, py, z, z);
  });
}

// what the finger grabbed: a handle, the box itself, or the picture
function hit(px, py) {
  const b = sb(),
    t = 22;
  for (const [hx, hy] of HS) {
    const x = b.x + (b.w * (hx + 1)) / 2,
      y = b.y + (b.h * (hy + 1)) / 2;
    if (Math.abs(px - x) < t && Math.abs(py - y) < t) return { k: 'h', hx, hy, dx: x - px, dy: y - py };
  }
  if (px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) return { k: 'm', dx: b.x - px, dy: b.y - py };
  return { k: 'p' };
}
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
function resize(d, px, py) {
  const R = cR(),
    iw = img.width,
    ih = img.height,
    mn = Math.max(8, 30 / s),
    X = (px + d.dx - ox) / s,
    Y = (py + d.dy - oy) / s;
  let L = box.x,
    T = box.y,
    Rt = box.x + box.w,
    B = box.y + box.h;
  if (d.hx < 0) L = cl(X, 0, Rt - mn);
  if (d.hx > 0) Rt = cl(X, L + mn, iw);
  if (d.hy < 0) T = cl(Y, 0, B - mn);
  if (d.hy > 0) B = cl(Y, T + mn, ih);
  if (lock()) {
    if (d.hx && d.hy) {
      let w = Rt - L,
        h = w / R,
        mh = d.hy < 0 ? B : ih - T;
      if (h > mh) {
        h = mh;
        w = h * R;
      }
      if (d.hx < 0) L = Rt - w;
      else Rt = L + w;
      if (d.hy < 0) T = B - h;
      else B = T + h;
    } else if (d.hx) {
      let w = Rt - L,
        h = w / R,
        c = (T + B) / 2,
        mh = 2 * Math.min(c, ih - c);
      if (h > mh) {
        h = mh;
        w = h * R;
        if (d.hx < 0) L = Rt - w;
        else Rt = L + w;
      }
      T = c - h / 2;
      B = c + h / 2;
    } else {
      let h = B - T,
        w = h * R,
        c = (L + Rt) / 2,
        mw = 2 * Math.min(c, iw - c);
      if (w > mw) {
        w = mw;
        h = w / R;
        if (d.hy < 0) T = B - h;
        else B = T + h;
      }
      L = c - w / 2;
      Rt = c + w / 2;
    }
  }
  box = { x: L, y: T, w: Rt - L, h: B - T };
}
function zoomAt(px, py, n) {
  n = Math.max(s0 * 0.5, Math.min(s0 * 12, n));
  ox = px - ((px - ox) * n) / s;
  oy = py - ((py - oy) * n) / s;
  s = n;
  zm.value = s / s0;
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  /* passport photos keep their exact shape */
  try {
    $('#lk').checked = !!localStorage.lk;
  } catch (e) {}
  $('#lk').onchange = () => {
    try {
      localStorage.lk = $('#lk').checked ? 1 : '';
    } catch (e) {}
    if (lock()) ratioBox();
    draw();
  };
  addEventListener('popstate', hideCrop);
  addEventListener('keydown', (e) => {
    if (!cr.hidden && e.key == 'Escape') closeCrop();
  });
  addEventListener('resize', () => {
    if (!cr.hidden) {
      layout();
      fit();
    }
  });
  $('#rotL').onclick = () => rot(-1);
  $('#rotR').onclick = () => rot(1);
  $('#fitB').onclick = fit;
  zm.oninput = () => {
    zoomAt(F.W / 2, F.H / 2, zm.value * s0);
    draw();
  };
  cv.onwheel = (e) => {
    e.preventDefault();
    zoomAt(e.offsetX, e.offsetY, s * (e.deltaY < 0 ? 1.1 : 0.9));
    draw();
  };
  cv.onpointerdown = (e) => {
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (ptrs.size == 1) {
      drag = hit(e.offsetX, e.offsetY);
      if (drag.k == 'p') {
        const t = e.timeStamp;
        if (t - lastTap < 300) {
          fit();
          lastTap = 0;
        } else lastTap = t;
      }
    } else drag = { k: 'z' };
  };
  cv.onpointermove = (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p || !drag) return;
    const o = [...ptrs.values()];
    if (o.length > 1) {
      const q = o.find((v) => v !== p),
        d0 = Math.hypot(p.x - q.x, p.y - q.y),
        d1 = Math.hypot(e.offsetX - q.x, e.offsetY - q.y);
      if (d0 > 0) zoomAt((e.offsetX + q.x) / 2, (e.offsetY + q.y) / 2, (s * d1) / d0);
    } else if (drag.k == 'p') {
      ox += e.offsetX - p.x;
      oy += e.offsetY - p.y;
    } else if (drag.k == 'm') {
      box.x = cl((e.offsetX + drag.dx - ox) / s, 0, img.width - box.w);
      box.y = cl((e.offsetY + drag.dy - oy) / s, 0, img.height - box.h);
    } else if (drag.k == 'h') resize(drag, e.offsetX, e.offsetY);
    p.x = e.offsetX;
    p.y = e.offsetY;
    draw();
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    ptrs.delete(e.pointerId);
    if (!ptrs.size) drag = null;
  };
  $('#cx').onclick = closeCrop;
  $('#ok').onclick = () => {
    const { x, y, w, h } = box,
      q = cur === 'q' || cur === 'p' || cur === 'a' || cur === 'k' || cur === 'h',
      k = q ? Math.min(1, MAX / Math.max(w, h)) : 0,
      c = document.createElement('canvas');
    c.width = q ? Math.round(w * k) : CW;
    c.height = q ? Math.round(h * k) : CH;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
    targets.get(cur).done(c, box, img);
    closeCrop();
  };
}
