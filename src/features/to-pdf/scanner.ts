/**
 * Document scanner (inside To PDF): drag four corners onto the paper, the page is
 * straightened (perspective warp) and cleaned to colour, gray or black and white.
 */
import { busyMsg, job } from '../../core/busy';
import { $, rv } from '../../core/dom';
import { readImg } from '../../core/image';
import { toast } from '../../core/toast';
import { P, page, plist } from './to-pdf';

/* ---------- 4. Document scanner (inside To PDF) ---------- */
const scn = $('#scn'),
  scv = $('#scv'),
  scx2 = scv.getContext('2d');
let scImg = null,
  scQ = [],
  scS = 1,
  scO = [0, 0],
  scDrag = -1;
function scOpen(c) {
  scImg = c;
  const w = c.width,
    h = c.height,
    m = 0.06;
  scQ = [
    [w * m, h * m],
    [w * (1 - m), h * m],
    [w * (1 - m), h * (1 - m)],
    [w * m, h * (1 - m)],
  ];
  scn.hidden = false;
  scLayout();
}
function scLayout() {
  const W = Math.min(innerWidth, 520),
    H = Math.max(220, innerHeight - 230),
    d = devicePixelRatio || 1;
  scv.style.width = W + 'px';
  scv.style.height = H + 'px';
  scv.width = W * d;
  scv.height = H * d;
  scx2.setTransform(d, 0, 0, d, 0, 0);
  scS = Math.min((W - 36) / scImg.width, (H - 36) / scImg.height);
  scO = [(W - scImg.width * scS) / 2, (H - scImg.height * scS) / 2];
  scDraw();
}
const scP = ([x, y]) => [scO[0] + x * scS, scO[1] + y * scS];
function scDraw() {
  const W = parseFloat(scv.style.width),
    H = parseFloat(scv.style.height),
    x = scx2;
  x.fillStyle = '#0b0f0d';
  x.fillRect(0, 0, W, H);
  x.drawImage(scImg, scO[0], scO[1], scImg.width * scS, scImg.height * scS);
  const P = scQ.map(scP);
  x.save();
  x.beginPath();
  x.rect(0, 0, W, H);
  P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
  x.fillStyle = 'rgba(0,0,0,.5)';
  x.fill('evenodd');
  x.restore();
  x.strokeStyle = '#4ade80';
  x.lineWidth = 2;
  x.beginPath();
  P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
  x.stroke();
  P.forEach((p) => {
    x.beginPath();
    x.arc(p[0], p[1], 11, 0, 7);
    x.fillStyle = 'rgba(74,222,128,.35)';
    x.fill();
    x.lineWidth = 2;
    x.strokeStyle = '#fff';
    x.stroke();
  });
}
// homography from the output rectangle to the 4 picked corners (solve 8 equations)
function homog(src, dst) {
  const A = [],
    b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i],
      [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++)
      if (r != c) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
  }
  return b.map((v, i) => v / A[i][i]);
}
function scWarp() {
  const [a, b2, c2, d2] = scQ,
    dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  let W = Math.max(dist(a, b2), dist(d2, c2)),
    H = Math.max(dist(a, d2), dist(b2, c2));
  {
    const r = W / H,
      A4r = W < H ? 210 / 297 : 297 / 210;
    if (Math.abs(r - A4r) / A4r < 0.12) W = H * A4r;
  } /* close to A4: use exact A4 proportions */
  const z = Math.min(1, 2400 / Math.max(W, H));
  W = Math.round(W * z);
  H = Math.round(H * z);
  const h = homog(
      [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ],
      scQ,
    ),
    sw = scImg.width,
    sh = scImg.height,
    sd = scImg.getContext('2d').getImageData(0, 0, sw, sh).data,
    o = document.createElement('canvas');
  o.width = W;
  o.height = H;
  const og = o.getContext('2d'),
    od = og.createImageData(W, H),
    D = od.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const den = h[6] * x + h[7] * y + 1,
        u = (h[0] * x + h[1] * y + h[2]) / den,
        v = (h[3] * x + h[4] * y + h[5]) / den,
        i = (y * W + x) * 4;
      const x0 = Math.max(0, Math.min(sw - 2, u | 0)),
        y0 = Math.max(0, Math.min(sh - 2, v | 0)),
        fx = Math.min(1, Math.max(0, u - x0)),
        fy = Math.min(1, Math.max(0, v - y0)),
        p = (y0 * sw + x0) * 4,
        q = p + sw * 4;
      for (let k = 0; k < 3; k++)
        D[i + k] =
          (sd[p + k] * (1 - fx) + sd[p + 4 + k] * fx) * (1 - fy) +
          (sd[q + k] * (1 - fx) + sd[q + 4 + k] * fx) * fy;
      D[i + 3] = 255;
    }
  og.putImageData(od, 0, 0);
  return o;
}
// clean-up: divide by a blurred copy of the page to remove shadows and make the paper white
function scClean(c, mode) {
  const W = c.width,
    H = c.height,
    s2 = document.createElement('canvas');
  s2.width = Math.max(8, W >> 4);
  s2.height = Math.max(8, H >> 4);
  const g2 = s2.getContext('2d');
  g2.filter = 'blur(3px)';
  g2.drawImage(c, 0, 0, s2.width, s2.height);
  const b = document.createElement('canvas');
  b.width = W;
  b.height = H;
  const bg = b.getContext('2d');
  bg.imageSmoothingQuality = 'high';
  bg.drawImage(s2, 0, 0, W, H);
  const g = c.getContext('2d'),
    im = g.getImageData(0, 0, W, H),
    d = im.data,
    bd = bg.getImageData(0, 0, W, H).data;
  for (let i = 0; i < d.length; i += 4) {
    const L = 0.299 * bd[i] + 0.587 * bd[i + 1] + 0.114 * bd[i + 2] || 1,
      k = 245 / L;
    if (mode == 'color') {
      for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] * k);
    } else {
      let v = Math.min(255, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * k);
      if (mode == 'bw') v = v < 175 ? 0 : 255;
      else v = v > 235 ? 255 : (v * v) / 235;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  scv.onpointerdown = (e) => {
    const P = scQ.map(scP);
    let best = -1,
      bd = 34;
    P.forEach((p, i) => {
      const d = Math.hypot(p[0] - e.offsetX, p[1] - e.offsetY);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    scDrag = best;
    if (best >= 0) scv.setPointerCapture(e.pointerId);
  };
  scv.onpointermove = (e) => {
    if (scDrag < 0) return;
    scQ[scDrag] = [
      Math.max(0, Math.min(scImg.width, (e.offsetX - scO[0]) / scS)),
      Math.max(0, Math.min(scImg.height, (e.offsetY - scO[1]) / scS)),
    ];
    scDraw();
  };
  scv.onpointerup = scv.onpointercancel = () => (scDrag = -1);
  $('#scr').onclick = () => {
    const c = document.createElement('canvas');
    c.width = scImg.height;
    c.height = scImg.width;
    const g = c.getContext('2d');
    g.translate(c.width, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(scImg, 0, 0);
    scOpen(c);
  };
  $('#scx').onclick = () => {
    scn.hidden = true;
    scImg = null;
  };
  $('#scok').onclick = job(async () => {
    busyMsg('Straightening…');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const c = scClean(scWarp(), rv('scm'));
      const p = await page(c, {});
      p.src = p.jpg;
      P.push(p);
      scn.hidden = true;
      scImg = null;
      plist();
      toast('Page added. Tap Scan for the next page.');
    } finally {
      busyMsg('');
    }
  });
  $('#psc').onclick = () => $('#pinS').click();
  $('#pinS').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) readImg(f, (c) => (c ? scOpen(c) : toast('This photo could not be opened.')), 1);
  };
  addEventListener('resize', () => {
    if (!scn.hidden && scImg) scLayout();
  });
}
